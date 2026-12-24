import { CATEGORIES } from './manga-content.js'
import { cleanScript, endsCliffhanger, estimateMinutes, opensWithHaveYouEver } from './prompts.js'

const OUTLINE_FIELDS = ['setup', 'choice', 'ending']
const boundedInt = (value, fallback, low, high) => Number.isInteger(value) ? Math.min(high, Math.max(low, value)) : fallback

export function storySettings(value = {}) {
  return {
    mode: value?.mode === 'standard' ? 'standard' : 'excellence',
    threshold: boundedInt(value?.threshold, 90, 80, 100),
    revisions: boundedInt(value?.revisions, 3, 0, 3),
    candidates: boundedInt(value?.candidates, 3, 3, 5),
    maxCalls: boundedInt(value?.maxCalls, 12, 5, 20),
  }
}

function objectReply(raw) {
  const text = String(raw ?? '').trim().replace(/^```(?:json)?\s*|\s*```$/gi, '')
  try { return JSON.parse(text) } catch { return null }
}

function shortLine(value) {
  return typeof value === 'string' && value.trim() && value.trim().length <= 250 && !/[\r\n]/.test(value.trim())
}

function parseOutlines(raw, count) {
  const plots = objectReply(raw)?.plots
  if (!Array.isArray(plots) || plots.length !== count) return null
  if (plots.some((plot) => !OUTLINE_FIELDS.every((field) => shortLine(plot?.[field])))) return null
  const outlines = plots.map((plot) => Object.fromEntries(OUTLINE_FIELDS.map((field) => [field, plot[field].trim()])))
  const distinct = new Set(outlines.map((plot) => Object.values(plot).join('').normalize('NFC').replace(/\s+/g, '')))
  return distinct.size === count ? outlines : null
}

function parseOutlineScores(raw, count) {
  const scores = objectReply(raw)?.scores
  if (!Array.isArray(scores) || scores.length !== count) return null
  if (scores.some((item) => !Number.isInteger(item?.plot) || item.plot < 1 || item.plot > count
    || !Number.isInteger(item.score) || item.score < 0 || item.score > 100 || !shortLine(item.reason))) return null
  if (new Set(scores.map((item) => item.plot)).size !== count) return null
  return scores.map(({ plot, score, reason }) => ({ plot, score, reason: reason.trim() }))
}

const asData = (value) => JSON.stringify(value)
const complexityBudget = (minutes) => minutes <= 1.5
  ? 'งบ 1–1.5 นาที: ตัวละครสำคัญ 1–3 คน ปมหลัก เป้าหมาย และความขัดแย้งหลักอย่างละหนึ่ง จุดตัดสินใจหนึ่งจุด กฎแฟนตาซีไม่เกินหนึ่ง หักมุมได้หนึ่งครั้ง'
  : 'รักษาปมหลักและเป้าหมายหลักอย่างละหนึ่ง เพิ่มตัวละครหรือรายละเอียดเท่าที่ช่วยให้เข้าใจการตัดสินใจและผลลัพธ์'
const storyBrief = ({ title, category, targetMinutes, language, theme }) => {
  const genre = CATEGORIES.find((entry) => entry.id === category || entry.name === category)
  return { title, genre: genre ? `${genre.name} · ${genre.topics}` : 'อนุมานแนวที่เหมาะกับชื่อเรื่อง', targetMinutes, language, theme }
}

function outlinePrompt(context, count) {
  return `วางโครงเรื่องมังงะต้นฉบับ ${count} ทางเลือกสำหรับคลิปจบในตอนเดียว ให้ทางเลือกต่างกันทั้งอุปสรรค การตัดสินใจ และผลลัพธ์
โจทย์: ${asData(storyBrief(context))}
${complexityBudget(context.targetMinutes)}
กันซ้ำกับเรื่องก่อนหน้า: ${asData(context.history ?? [])}
แต่ละพล็อตมีเพียงสามบรรทัดสั้น ๆ: ตัวเอกและเป้าหมาย (setup), อุปสรรคและการตัดสินใจ (choice), ผลของการตัดสินใจ (ending)
คืน JSON ล้วน {"plots":[{"setup":"หนึ่งบรรทัด","choice":"หนึ่งบรรทัด","ending":"หนึ่งบรรทัด"}]} ให้ครบ ${count} พล็อต ไม่ให้คะแนน และยังไม่เขียนบทพากย์`
}

function outlineScorePrompt(context, plots) {
  return `ให้คะแนนโครงเรื่องสั้นทุกข้อ 0–100 โดยเทียบความน่าติดตาม ความสดใหม่ เหตุและผล ตอนจบ และความเหมาะกับความยาวคลิป
โจทย์: ${asData(storyBrief(context))}
โครงเรื่องตามลำดับ: ${asData(plots.map((outline, index) => ({ plot: index + 1, ...outline })))}
คืน JSON ล้วน {"scores":[{"plot":1,"score":85,"reason":"เหตุผลสั้นหนึ่งบรรทัด"}]} ให้ครบทุกหมายเลข หมายเลขละหนึ่งคะแนน`
}

export function narrationCheck(raw, { targetMinutes, wordsPerMinute = 150, pace = 'normal', diagnose = () => null }) {
  const text = String(raw ?? '')
  const script = cleanScript(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean).join('\n')
  const minutes = estimateMinutes(script, wordsPerMinute, pace)
  const critical = []
  if (!script) critical.push('ไม่มีบทพากย์')
  if (/^\s*(?:#{1,6}\s|```|[-*+]\s|\d+[.)]\s|\|)|^\s*(?:แผนเรื่อง|พล็อต|ฉากที่\s*\d+|คะแนน|ฉบับร่าง|บทพากย์|scene\s*\d+|narration|editorial|score)\s*[:：–—-]|^\s*[\[{]|\[(?:pause|หยุด|เสียง[^\]]*|ภาพ[^\]]*)\]/im.test(text)) {
    critical.push('คำตอบมีหัวข้อ มาร์กอัป คำกำกับฉาก หรือข้อมูลแผนและตรวจบทปนกับเสียงพากย์')
  }
  if (/[เแโใไ]$/.test(script)) critical.push('บทจบกลางคำ')
  if (opensWithHaveYouEver(script)) critical.push('เปิดด้วยคำถามสำเร็จรูปแทนเหตุการณ์')
  if (endsCliffhanger(script)) critical.push('บทจบค้างและชวนติดตามตอนต่อไป')
  if (minutes < targetMinutes * 0.75 || minutes > targetMinutes * 1.25) {
    critical.push(`ความยาวประมาณ ${minutes.toFixed(2)} นาที เป้าหมาย ${targetMinutes} นาที`)
  }
  const problem = diagnose(script)
  if (problem) critical.push(problem)
  return { script, minutes, critical }
}

/** Score the outlines once, then produce narration from the strongest candidate. */
export async function developStory({ ask, basePrompt, context, settings, diagnose, onUpdate = () => {}, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) {
  const options = storySettings(settings)
  const count = options.mode === 'standard' ? 3 : options.candidates
  const report = { version: 4, status: 'running', calls: 0, options, brief: storyBrief(context), plans: [], drafts: [], best: null }
  const started = Date.now()
  const publish = (phase, actor = 'chatgpt') => onUpdate({ ...report, phase, actor, elapsedMs: Date.now() - started })
  let failedActor
  async function request(prompt, phase, actor, reserve = 0) {
    for (let attempt = 0; ; attempt++) {
      report.calls++
      publish(attempt ? `${phase} · ลองส่งใหม่` : phase, actor)
      try {
        return await ask(prompt, phase, actor)
      } catch (error) {
        if (attempt === 0 && report.calls + reserve < options.maxCalls
          && /ChatGPT ตอบไม่สำเร็จ|This response couldn[\u2019']t load/i.test(error.message)) {
          publish(`${phase} · รอ 10 วินาทีแล้วส่งใหม่`, actor)
          await sleep(10_000)
          continue
        }
        report.status = 'request_failed'
        report.failedPhase = phase
        failedActor = actor
        throw error
      }
    }
  }

  async function structured(prompt, phase, actor, parse, reserve) {
    let result = parse(await request(prompt, phase, actor, reserve))
    if (!result && report.calls + reserve < options.maxCalls) {
      result = parse(await request(prompt + '\nคำตอบก่อนหน้าอ่านไม่ได้ ส่ง JSON ตามรูปแบบให้ครบโดยไม่ใส่ข้อความประกอบ', phase, actor, reserve))
    }
    if (!result) throw new Error(`${phase}: อ่านผลลัพธ์ไม่ครบตามรูปแบบ`)
    return result
  }

  try {
    const plots = await structured(outlinePrompt(context, count), 'เสนอพล็อตสั้น', 'chatgpt', (raw) => parseOutlines(raw, count), 2)
    const plan = { round: 0, plots, scores: [], selected: null }
    report.plans.push(plan)
    plan.scores = await structured(outlineScorePrompt(context, plots), 'ให้คะแนนพล็อตสั้น', 'review', (raw) => parseOutlineScores(raw, count), 1)
    const ranked = [...plan.scores].sort((a, b) => b.score - a.score || a.plot - b.plot)
    const winning = ranked[0]
    plan.selected = winning.plot
    const plot = plots[winning.plot - 1]
    const assignment = `${basePrompt}\n\nเขียนบทพากย์ฉบับเต็มต่อจากโครงเรื่องหมายเลข ${winning.plot} เท่านั้น รักษาตัวเอก ปมหลัก การเลือก และผลลัพธ์เดิมให้ชัด\nโครงเรื่องที่เลือก: ${asData(plot)}\nเหตุผลที่พล็อตนี้ได้คะแนนสูงสุด: ${asData(winning.reason)}\nส่งเฉพาะบทพากย์ฉบับเต็มที่อ่านออกเสียงได้ทันที`
    for (let round = 0; round <= options.revisions && report.calls < options.maxCalls; round++) {
      const previous = report.drafts.at(-1)
      const corrections = previous
        ? `\nแก้บทเดิมให้ยังอยู่ในโครงเดิม ตามปัญหานี้: ${asData(previous.critical)} · เป้าหมายความยาว ${context.targetMinutes} นาที (รอบก่อน ${previous.minutes.toFixed(2)} นาที)`
        : ''
      const raw = await request(assignment + corrections, round ? `แก้บทมังงะ รอบ ${round}` : `เขียนบทจากพล็อตคะแนนสูงสุด ${winning.score}/100`, 'chatgpt')
      const check = narrationCheck(raw, { ...context, diagnose })
      const draft = { round, action: round ? 'rewrite' : 'initial', narration: check.script, minutes: check.minutes, critical: check.critical, planRound: plan.round }
      report.drafts.push(draft)
      if (draft.narration) report.best = round
      if (!draft.critical.length) {
        report.status = 'approved'
        publish(`บทพร้อมใช้ · พล็อต ${winning.score}/100`)
        return { script: draft.narration, report }
      }
      publish('ปรับบทให้พร้อมพากย์')
    }
  } catch (error) {
    report.error = error.message
  }
  if (report.status === 'request_failed') {
    publish(`${report.failedPhase} · ขอคำตอบไม่สำเร็จ`, failedActor)
    return { script: null, report }
  }
  report.status = 'needs_review'
  publish('Needs Review · ต้องตรวจบท', 'review')
  return { script: null, report }
}
