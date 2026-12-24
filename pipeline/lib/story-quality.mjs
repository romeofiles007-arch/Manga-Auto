import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { developStory } from '../../extension/story-engine.js'
import { estimateMinutes, paceOf } from '../../extension/prompts.js'
import { projectDir, ROOT, slugify } from './config.mjs'
import { scriptPrompt } from './prompts.mjs'
import { scriptProblem } from './stage2.mjs'
import { recentTopics } from './topic-guard.mjs'
import { themeOf } from './topics.mjs'

const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const headAndTail = (script) => [script.slice(0, 380), script.slice(-480)]
const reportName = 'story-quality.json'

export function storyReviewFailure(report) {
  const plot = report.plans.find((candidate) => candidate.round === report.fallbackPlanRound) ?? report.plans.at(-1)
  if (report.status === 'request_failed') return `${report.failedPhase} · ขอคำตอบไม่สำเร็จ · ${report.error}`
  const draft = report.drafts.at(-1)
  const score = draft?.review?.score
  const lowScore = score != null && score < report.options?.threshold
    ? `บทได้ ${score}/100 ต่ำกว่าเกณฑ์ ${report.options.threshold}/100`
    : null
  const reason = report.error ?? draft?.critical[0] ?? lowScore ?? plot?.clarity?.issues[0] ??
    (plot?.clarity ? `ความชัดเจนของพล็อต ${plot.clarity.score}/10 · ${plot.clarity.summary}` : 'ผลตรวจพล็อตหรือบทไม่ครบ')
  return `Needs Review · ${reason}`
}

function storyHistory(rows) {
  return rows.map(({ slug, title, theme }) => {
    const dir = join(ROOT, 'projects', slug, '01_script')
    try {
      const report = json(join(dir, reportName))
      const best = report.drafts.find((draft) => draft.round === report.best)
      const plan = report.plans.find((plan) => plan.round === best?.planRound)
      if (report.status === 'approved' && plan) return { title, theme, plot: plan.plots[plan.selected - 1] }
    } catch { /* เรื่องจากระบบเดิมยังไม่มีรายงาน */ }
    try {
      return { title, theme, excerpts: headAndTail(readFileSync(join(dir, `script_${slug}.txt`), 'utf8')) }
    } catch { return { title, theme } }
  })
}

export function storyTiming(config, rows) {
  const { language, wordsPerMinute } = config.script
  const engine = config.tts?.engine
  // ค่าจากเสียงพูดปกติในระบบเดิมเป็นฐาน ปรับตามความเร็ว Edge ที่ผู้ใช้เลือก
  const speed = engine === 'edge' ? Number(config.tts?.myVoice?.speed) || 1 : 1
  const rates = []
  for (const { slug } of rows) {
    const dir = join(ROOT, 'projects', slug)
    try {
      const usage = json(join(dir, 'usage.json')).tts
      const meta = json(join(dir, '01_script', 'meta.json'))
      if (engine !== 'edge' || usage?.engine !== engine || usage.voice !== config.tts?.edge?.voice || meta.language !== language) continue
      const segments = json(join(dir, '02_audio', 'segments.json'))
      if (segments.length !== usage.segments) continue
      const seconds = json(join(dir, '03_timecode', 'timecode.json')).totalDuration
      const minutes = estimateMinutes(segments.map((part) => part.text).join('\n'), wordsPerMinute)
      const rate = minutes * 60 / seconds
      if (rate >= 0.75 && rate <= 1.3 && seconds >= 45) rates.push(rate)
    } catch { /* ไม่มีเสียงหรือ Timecode ที่ใช้สอบเทียบได้ */ }
  }
  rates.sort((a, b) => a - b)
  // ประวัติรุ่นเดิมไม่ได้เก็บค่าความเร็ว จึงใช้กับความเร็วปกติเท่านั้น
  const measured = speed === 1 ? rates[Math.floor(rates.length / 2)] : null
  return {
    wordsPerMinute: Math.round(wordsPerMinute * (measured ?? speed)),
    source: measured ? `timecode ${rates.length} คลิป` : 'ค่าอ้างอิง TTS ของระบบ',
  }
}

export async function produceStory(config, title, profile, { ask, onProgress = () => {}, reportDir } = {}) {
  const slug = slugify(title)
  const recent = recentTopics(20)
  const history = recent.filter((row) => row.slug !== slug)
  const timing = storyTiming(config, recent)
  const context = {
    title, category: profile?.category, language: config.script.language, targetMinutes: config.script.targetMinutes,
    theme: themeOf(slug), history: storyHistory(history.slice(0, 8)), pace: paceOf(profile), ...timing,
  }
  const dir = reportDir ?? projectDir(slug, 'script')
  const reportFile = join(dir, reportName)
  const run = randomUUID()
  mkdirSync(dir, { recursive: true })
  let prior
  try { prior = json(reportFile) } catch { /* ยังไม่เคยผลิตบทด้วย V2 */ }
  if (prior) {
    const archive = join(dir, 'story-reviews')
    mkdirSync(archive, { recursive: true })
    renameSync(reportFile, join(archive, `${run}.json`))
  }
  const tuned = { ...config, script: { ...config.script, wordsPerMinute: timing.wordsPerMinute } }
  const result = await developStory({
    ask, context, basePrompt: scriptPrompt(tuned, title, profile), settings: config.script.storyQuality,
    diagnose: scriptProblem,
    onUpdate(report) {
      const pending = join(dir, `${run}.tmp`)
      writeFileSync(pending, JSON.stringify({ ...report, run, timing }, null, 2), 'utf8')
      renameSync(pending, reportFile)
      onProgress(report)
    },
  })
  return { ...result, reportFile }
}
