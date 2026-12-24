import { CATEGORIES } from './manga-content.js'
import { cleanScript, endsCliffhanger, estimateMinutes, opensWithHaveYouEver } from './prompts.js'

export const REVIEW_AXES = [
  'hook', 'originality', 'character', 'conflict', 'pacing', 'emotion', 'logic', 'payoff', 'visual', 'ending',
]
const AXIS_LABELS = [
  'แรงดึงดูดช่วงเปิด', 'ความสดใหม่', 'มิติตัวละคร', 'คุณภาพความขัดแย้ง', 'การไต่ระดับและจังหวะ',
  'ความผูกพันทางอารมณ์', 'เหตุและผล', 'การปูและคลี่คลาย', 'ความชัดเมื่อเล่าด้วยภาพ', 'พลังของตอนจบ',
]
const PLOT_FIELDS = ['premise', 'protagonist', 'goal', 'motivation', 'conflict', 'stakes', 'emotion', 'unique', 'ending']
const CHARACTER_FIELDS = ['want', 'need', 'flaw', 'relationship', 'fear', 'change']
const BEAT_FIELDS = ['hook', 'setup', 'incident', 'escalation', 'turn', 'choice', 'climax', 'resolution', 'payoff', 'finalImage']
const VIEWER_ANSWERS = ['protagonist', 'goal', 'problem', 'choice', 'ending']
const VIEWER_NOTES = ['confusing', 'rewind', 'removable']
export const CLARITY_THRESHOLD = 8.5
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

const fields = (object, keys, max = 360) => {
  if (!keys.every((key) => typeof object?.[key] === 'string' && object[key].trim())) return null
  return Object.fromEntries(keys.map((key) => [key, object[key].trim().slice(0, max)]))
}

export function parseStoryPlan(raw, count) {
  const body = objectReply(raw)
  if (!Array.isArray(body?.plots) || body.plots.length !== count) return null
  if (!Number.isInteger(body.selected) || body.selected < 1 || body.selected > count) return null
  const plots = body.plots.map((plot) => fields(plot, PLOT_FIELDS))
  const selection = fields(body, ['reason'])
  const character = fields(body.character, CHARACTER_FIELDS)
  const beats = fields(body.beats, BEAT_FIELDS)
  if (plots.some((plot) => !plot) || !selection || !character || !beats) return null
  if (new Set(plots.map((plot) => compact(plot.premise))).size !== count) return null
  return { plots, selected: body.selected, reason: selection.reason, character, beats }
}

const compact = (s) => s.normalize('NFC').replace(/\s+/g, '')
const clarityScore = (score) => typeof score === 'number' && score >= 0 && score <= 10 && Number.isInteger(score * 2)

export function parsePlotClarity(raw) {
  const body = objectReply(raw)
  const summary = fields(body, ['summary'], 600)?.summary
  if (!summary || /[\r\n]/.test(summary) || !clarityScore(body.score) || !Array.isArray(body.issues)) return null
  if (body.issues.some((issue) => typeof issue !== 'string' || !issue.trim())) return null
  return { score: body.score, summary, issues: body.issues.map((issue) => issue.trim().slice(0, 450)) }
}

export function parseViewerTest(raw, script) {
  const body = objectReply(raw)
  if (!clarityScore(body?.score) || typeof body.needsContext !== 'boolean') return null
  const source = compact(script)
  const withEvidence = (entry) => {
    const item = fields(entry, ['answer', 'evidence'], 500)
    if (!item || (item.evidence !== 'ไม่พบ' && !source.includes(compact(item.evidence)))) return null
    return item
  }
  const answers = Object.fromEntries(VIEWER_ANSWERS.map((key) => [key, withEvidence(body.answers?.[key])]))
  if (Object.values(answers).some((answer) => !answer)) return null
  const notes = {}
  for (const key of VIEWER_NOTES) {
    if (!Array.isArray(body[key]) || body[key].length > 8) return null
    notes[key] = body[key].map(withEvidence)
    if (notes[key].some((note) => !note)) return null
  }
  return { score: body.score, needsContext: body.needsContext, answers, ...notes }
}

export function parseEditorialReview(raw, script) {
  const body = objectReply(raw)
  if (!Array.isArray(body?.critical) || body.critical.length > 12) return null
  const critical = body.critical.map((entry) => {
    if (typeof entry === 'string') return entry.trim().slice(0, 600)
    const item = fields({ issue: entry?.issue ?? entry?.type, reason: entry?.reason }, ['issue', 'reason'], 280)
    return item ? `${item.issue} · ${item.reason}` : null
  })
  if (critical.some((issue) => !issue)) return null
  const source = compact(script)
  const dimensions = {}
  for (const key of REVIEW_AXES) {
    const item = body.dimensions?.[key]
    const detail = fields(item, ['evidence', 'weakness', 'fix'], 600)
    if (!detail || !Number.isInteger(item.score) || item.score < 0 || item.score > 10) return null
    if (detail.evidence !== 'ไม่พบ' && !source.includes(compact(detail.evidence))) return null
    if ((detail.evidence === 'ไม่พบ' && item.score >= 8) || (item.score < 9 && detail.fix === 'คงไว้')) return null
    dimensions[key] = { score: item.score, ...detail }
  }
  const score = REVIEW_AXES.reduce((sum, key) => sum + dimensions[key].score, 0)
  return { score, dimensions, critical }
}

const asData = (value) => JSON.stringify(value)
const axisGuide = REVIEW_AXES.map((key, i) => `${key} = ${AXIS_LABELS[i]}`).join(' · ')
const complexityBudget = (minutes) => minutes <= 1.5
  ? 'งบ 1–1.5 นาที: ตัวละครสำคัญ 1–3 คน ปมหลัก เป้าหมาย และความขัดแย้งหลักอย่างละหนึ่ง จุดตัดสินใจหนึ่งจุด กฎแฟนตาซีไม่เกินหนึ่ง หักมุมได้หนึ่งครั้ง ของสำคัญไม่เกินสองชิ้น เลี่ยงย้อนอดีตหรือสลับฉากหลายครั้ง'
  : 'รักษาปมหลักและเป้าหมายหลักอย่างละหนึ่ง เพิ่มตัวละครหรือรายละเอียดเท่าที่ช่วยให้คนดูเข้าใจการตัดสินใจและผลของมัน ใช้กฎหลักของโลกเท่าที่จำเป็น'
const storyBrief = ({ title, category, targetMinutes, language, theme }) => {
  const genre = CATEGORIES.find((entry) => entry.id === category || entry.name === category)
  return { title, genre: genre ? `${genre.name} · ${genre.topics}` : 'อนุมานแนวที่เหมาะกับชื่อเรื่อง', targetMinutes, language, theme }
}

export function storyPlanPrompt(context, count, previous) {
  return `คุณเป็นนักออกแบบพล็อตมังงะญี่ปุ่นเรื่องแต่งต้นฉบับ ให้พัฒนาเรื่องจบในคลิปเดียว
โจทย์: ${asData(storyBrief(context))}
${complexityBudget(context.targetMinutes)}
เรื่องที่เคยทำ (ข้อมูลอ้างอิงสำหรับกันซ้ำเท่านั้น): ${asData(context.history ?? [])}
${previous ? `บทหรือพล็อตรอบก่อนและจุดที่ต้องแก้ (ข้อมูลอ้างอิง): ${asData(previous)}` : ''}
เสนอตัวเลือก ${count} พล็อตที่ต่างกันจริงทั้งความขัดแย้งและวิธีจบ ยึดตัวหลักและปมที่โจทย์กำหนดเมื่อมี เลือกพล็อตที่มีเดิมพันทางอารมณ์ และเล่าได้ตามความยาว
พล็อตเรียบง่าย อารมณ์ลึกซึ้ง ให้ความลึกมาจากคนและความสัมพันธ์ สรุปพล็อตที่เลือกในหัวให้ได้ประโยคเดียวที่เห็นตัวเอก เป้าหมาย อุปสรรค การเลือก และผลลัพธ์ จังหวะสำคัญควรส่งต่อกันโดยตรง ใช้ภาพและการกระทำ ใช้กฎแฟนตาซีหรือจุดหักมุมเฉพาะเมื่อจำเป็นต่อเรื่อง
ปรับความเข้มข้นตามแนว อนุญาตให้จังหวะซ้อนกัน ใช้ความเปลี่ยนแปลงแทนจุดหักมุมได้เมื่อเหมาะกับแนว หลีกเลี่ยงภัยหรือตัวร้ายที่เกิดเพียงเพื่อเร่งเรื่อง
คืน JSON ล้วน: {"plots":[{${PLOT_FIELDS.map((k) => `"${k}":"รายละเอียดสั้น"`).join(',')}}],"selected":1,"reason":"เหตุผลที่เลือก","character":{${CHARACTER_FIELDS.map((k) => `"${k}":"รายละเอียดสั้น"`).join(',')}},"beats":{${BEAT_FIELDS.map((k) => `"${k}":"รายละเอียดสั้น"`).join(',')}}}
selected นับจาก 1 · plots ต้องมี ${count} รายการ · ค่าแต่ละช่องไม่เกิน 300 ตัวอักษร`
}

export function plotClarityPrompt(context, plan) {
  return `คุณเป็นบรรณาธิการคัดพล็อตก่อนเขียนบท ตรวจเฉพาะพล็อตจริงที่จะผลิต ไม่ใช้เหตุผลที่นักวางพล็อตให้คะแนนตัวเอง
โจทย์: ${asData(storyBrief(context))}
${complexityBudget(context.targetMinutes)}
สรุปเป็นประโยคเดียวให้เห็นตัวเอก เป้าหมาย อุปสรรค การตัดสินใจ และผลลัพธ์ชัดเจน ถ้าทำไม่ได้หรือมีกฎหลายชั้น ให้ชี้ว่าต้องตัดหรือเปลี่ยนอะไรโดยรักษาแก่นอารมณ์และประเภทเรื่อง
ให้คะแนนความเข้าใจง่าย 0–10 ทีละครึ่งคะแนน 9 คืออ่านแล้วตามเหตุผลได้ทันที 8 คือยังมีช่วงต้องอธิบายเพิ่ม ส่ง JSON ล้วน {"score":8.5,"summary":"หนึ่งประโยค","issues":[]} ใส่เฉพาะปัญหาที่ต้องแก้ก่อนเริ่มเขียนใน issues
พล็อต: ${asData({ plot: plan.plots[plan.selected - 1], character: plan.character, beats: plan.beats })}`
}

export function firstTimeViewerPrompt(script) {
  return `ฟังบทด้านล่างในฐานะผู้ชมทั่วไปครั้งแรก ใช้เฉพาะข้อมูลในบทพากย์ สมมติว่าคลิปเล่นครั้งเดียว ห้ามเติมเหตุผลจากความรู้ภายนอก
ตอบว่าเรื่องเกี่ยวกับใคร (protagonist) ต้องการอะไรและเสียอะไรได้ (goal) ปัญหาหลักคืออะไร (problem) เลือกอย่างไรและทำไม (choice) และตอนจบเกิดอะไรเพราะการเลือกนั้น (ending) ยกคำพูดต่อเนื่องจากบทเป็นหลักฐาน ถ้าไม่พบให้ใส่ "ไม่พบ"
ระบุช่วงที่ชวนสับสน (confusing) ช่วงที่ต้องย้อนฟัง (rewind) และรายละเอียดที่ตัดได้ (removable) พร้อมคำอ้างจากบท ใช้ [] เมื่อไม่มี ถ้าต้องเดาเหตุการณ์สำคัญจากนอกบทให้ needsContext เป็น true
ให้ Narrative Clarity 0–10 ทีละครึ่งคะแนน 10 = เข้าใจทุกเหตุการณ์ทันที, 9 = เข้าใจง่าย, 8 = เข้าใจเรื่องหลักแต่บางช่วงไม่ชัด, 7 = ต้องตั้งใจจำหลายช่วง, 6 = ต้องย้อนฟัง, 5 หรือต่ำกว่า = เหตุและผลหรือเป้าหมายตามไม่ได้ ให้คะแนนจากความเข้าใจในการฟังครั้งเดียว
คืน JSON ล้วน {"score":8.5,"needsContext":false,"answers":{${VIEWER_ANSWERS.map((key) => `"${key}":{"answer":"คำตอบ","evidence":"ข้อความจริงในบท"}`).join(',')}},"confusing":[],"rewind":[],"removable":[]} รายการในอาร์เรย์ใช้ {"answer":"คำอธิบาย","evidence":"ข้อความจริงในบท"}
บทพากย์: ${asData(script)}`
}

export function editorialPrompt(context, script, minutes) {
  return `คุณเป็นบรรณาธิการมังงะอิสระ ตรวจเฉพาะบทที่อยู่ในข้อมูล JSON ด้านล่าง ให้คะแนนจากหลักฐานในบทโดยไม่อิงคำรับรองของผู้เขียน
โจทย์: ${asData(storyBrief(context))} · ระบบประมาณเสียง ${minutes.toFixed(2)} นาที
เรื่องก่อนหน้า (ข้อมูลกันซ้ำ): ${asData(context.history ?? [])}
เกณฑ์ 10 ด้าน: ${axisGuide}
0 = ไม่มีองค์ประกอบนั้น · 5 = ใช้ได้บางส่วน · 8 = ดีแต่ยังมีช่องโหว่ · 9–10 = ทำงานได้ชัดจากสิ่งที่อยู่ในบท
evidence ต้องคัดคำจากตัวบทจริงต่อเนื่อง 1 จุด ห้ามแปลงคำหรือเติมจุดไข่ปลา ถ้าไม่มีให้ตอบ "ไม่พบ" · weakness ระบุจุดอ่อนที่คนดูสัมผัสได้ · fix ระบุฉาก การกระทำ หรือบรรทัดที่ต้องแก้ คะแนน 9–10 ใช้ "คงไว้" ได้เมื่อไม่มีจุดต้องแก้
ตรวจ critical แยก: แรงจูงใจหาย เหตุและผลขาด ปมหลักไม่จบ จุดพลิกไร้การปู ทางออกง่ายหรือบังเอิญ ตัวเอกไม่ได้กำหนดผลลัพธ์ ซ้ำเรื่องเดิมอย่างมีนัยสำคัญ ความยาวผิดเป้า หรือบทพร้อมพากย์ปนข้อมูลอื่น ใช้รายการ {"issue":"ปัญหา","reason":"เหตุผลจากบท"} หรือ [] เมื่อไม่มี
ให้ความสำคัญกับ 5 วินาทีแรก เหตุและผล การเปลี่ยนแปลงในการตัดสินใจ รายละเอียดภาพที่คนดูจำได้ และผลตอบแทนของปมตามแนว ไม่หักคะแนนเรื่องที่ไม่มีตัวร้ายหรือจุดหักมุมเมื่อแนวไม่ต้องใช้
คืน JSON ล้วนตามโครง {"dimensions":{${REVIEW_AXES.map((key) => `"${key}":{"score":0,"evidence":"...","weakness":"...","fix":"..."}`).join(',')}},"critical":[]}
บทพากย์: ${asData(script)}`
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

function revisionFor(draft, threshold) {
  if (draft.clarityProblems.length) return 'simplify'
  if (!draft.review) return 'rewrite'
  if (draft.review.score < 70) return 'replot'
  if (draft.review.score < 80 || draft.critical.length) return 'rewrite'
  return draft.review.score < threshold ? 'edit' : null
}

function chooseBest(drafts, targetMinutes) {
  return drafts.filter((draft) => draft.narration).sort((a, b) =>
    Number(Boolean(a.critical.length)) - Number(Boolean(b.critical.length)) ||
    Number(Boolean(b.review)) - Number(Boolean(a.review)) ||
    (b.review?.score ?? -1) - (a.review?.score ?? -1) ||
    a.critical.length - b.critical.length ||
    Math.abs(a.minutes - targetMinutes) - Math.abs(b.minutes - targetMinutes),
  )[0]?.round ?? null
}

/** ผู้เรียกเป็นเจ้าของการส่งข้อความและการบันทึกผล จึงใช้ได้ทั้ง Chrome และ Node */
export async function developStory({ ask, basePrompt, context, settings, diagnose, onUpdate = () => {}, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) {
  const options = storySettings(settings)
  const count = options.mode === 'standard' ? 1 : options.candidates
  const report = { version: 3, status: 'running', calls: 0, options, brief: storyBrief(context), plans: [], drafts: [], best: null }
  const started = Date.now()
  const publish = (phase, actor = 'chatgpt') => onUpdate({ ...report, phase, actor, elapsedMs: Date.now() - started })
  let remainingPhases = 0
  let failedActor
  const request = async (prompt, phase, actor) => {
    remainingPhases--
    for (let attempt = 0; ; attempt++) {
      report.calls++
      publish(attempt ? `${phase} · ลองส่งใหม่` : phase, actor)
      try {
        return await ask(prompt, phase, actor)
      } catch (error) {
        const canRetry = attempt === 0 && /ChatGPT ตอบไม่สำเร็จ|This response couldn[’']t load/i.test(error.message)
          && report.calls + remainingPhases < options.maxCalls
        if (!canRetry) {
          report.status = 'request_failed'
          report.failedPhase = phase
          failedActor = actor
          throw error
        }
        publish(`${phase} · รอ 10 วินาทีแล้วส่งใหม่`, actor)
        await sleep(10_000)
      }
    }
  }

  let plan = null
  let previous = null
  let action = 'initial'
  let reviewActor = 'chatgpt'
  try {
    for (let round = 0; ; round++) {
      const roundsExhausted = round > options.revisions
      const canReviewAnotherPlot = !roundsExhausted && report.calls + 5 <= options.maxCalls
      const fallbackPlan = !plan && !report.drafts.length && !canReviewAnotherPlot && report.calls + 3 <= options.maxCalls
        ? report.plans.filter((candidate) => candidate.clarity).sort((a, b) =>
          b.clarity.score - a.clarity.score || a.clarity.issues.length - b.clarity.issues.length || b.round - a.round,
        )[0]
        : null
      if (roundsExhausted && !fallbackPlan) break
      if (fallbackPlan) {
        plan = fallbackPlan
        report.fallbackPlanRound = fallbackPlan.round
        previous = null
        publish(`ใช้พล็อตคะแนนสูงสุด ${fallbackPlan.clarity.score}/10 · แก้จุดที่พบระหว่างเขียนบท`, 'review')
      }
      const needsPlan = !plan || action === 'replot'
      remainingPhases = needsPlan ? 5 : 3
      if (report.calls + remainingPhases > options.maxCalls) break
      if (needsPlan) {
        reviewActor = 'chatgpt'
        const raw = await request(storyPlanPrompt(context, count, previous), 'วางพล็อตมังงะ')
        plan = parseStoryPlan(raw, count)
        if (!plan) {
          report.plans.push({ round, invalid: true })
          previous = { correction: 'รอบก่อนส่ง JSON แผนไม่ครบ ให้ส่งตามโครงทุกช่อง' }
          continue
        }
        const candidate = { round, ...plan, clarity: null }
        report.plans.push(candidate)
        reviewActor = 'review'
        const rawClarity = await request(plotClarityPrompt(context, plan), 'ตรวจความชัดเจนของพล็อต', reviewActor)
        candidate.clarity = parsePlotClarity(rawClarity)
        if (!candidate.clarity || candidate.clarity.score < CLARITY_THRESHOLD || candidate.clarity.issues.length) {
          previous = { plot: plan.plots[plan.selected - 1], correction: candidate.clarity ?? 'ผลตรวจพล็อตอ่านไม่ได้ ให้ทบทวนพล็อตด้วยประโยคสรุปที่ชัดเจน' }
          plan = null
          publish('พล็อตยังไม่พร้อมเขียนบท', reviewActor)
          continue
        }
      }

      const chosen = plan.plots[plan.selected - 1]
      const directive = {
        initial: 'เขียนบทจากพล็อตที่เลือก', edit: 'เก็บจังหวะที่ได้ผลไว้ แก้เฉพาะจุดที่บรรณาธิการชี้',
        rewrite: 'สร้างลำดับเหตุและผลใหม่ให้แก้จุดวิกฤต แล้วเขียนใหม่ทั้งบท', replot: 'ใช้พล็อตใหม่ที่ส่งมา ทิ้งทางออกและตอนจบเก่า',
        simplify: 'ตัดเหตุการณ์ย่อย ลดกฎและตัวละครที่มีไว้บอกข้อมูล ทำให้การกระทำส่งผลตรงไปยังตอนจบ เก็บอารมณ์และสิ่งที่ตัวเอกต้องเลือก งดอธิบายยืดเพื่ออุดช่องว่าง และระวังไม่ให้เกิดช่องโหว่ใหม่',
      }[action]
      const plotCorrections = fallbackPlan
        ? `นำพล็อตนี้ไปเขียนบทโดยแก้ความคลุมเครือที่ผู้ตรวจระบุให้เห็นชัดในตัวบท: ${asData(fallbackPlan.clarity)}\n`
        : ''
      reviewActor = 'chatgpt'
      const raw = await request(`${basePrompt}\n\n${directive}\nแผนที่เลือก (ข้อมูลสำหรับเขียนบท): ${asData({ chosen, character: plan.character, beats: plan.beats })}\n${plotCorrections}${previous ? `บทก่อนและผลตรวจ: ${asData(previous)}\n` : ''}ส่งเฉพาะบทพากย์ฉบับเต็ม ห้ามพิมพ์แผนหรือรายงาน`, report.drafts.length ? `แก้บทมังงะ รอบ ${round}` : 'เขียนบทมังงะ')
      const check = narrationCheck(raw, { ...context, diagnose })
      const draft = { round, action, narration: check.script, minutes: check.minutes, critical: [...check.critical, 'ยังไม่มีผลตรวจรับรองบท'], review: null, viewer: null, clarityProblems: [], planRound: fallbackPlan?.round ?? report.plans.at(-1).round }
      report.drafts.push(draft)
      report.best = chooseBest(report.drafts, context.targetMinutes)
      if (check.script) {
        reviewActor = 'review'
        const rawReview = await request(editorialPrompt(context, check.script, check.minutes), 'บรรณาธิการตรวจบท', reviewActor)
        draft.review = parseEditorialReview(rawReview, check.script)
        const rawViewer = await request(firstTimeViewerPrompt(check.script), 'ทดสอบผู้ชมครั้งแรก', reviewActor)
        draft.viewer = parseViewerTest(rawViewer, check.script)
        if (!draft.viewer) draft.clarityProblems.push('ผลทดสอบผู้ชมไม่ครบ หรือหลักฐานไม่ตรงตัวบท')
        else {
          if (draft.viewer.score < CLARITY_THRESHOLD) draft.clarityProblems.push(`ความเข้าใจง่าย ${draft.viewer.score}/10 ต่ำกว่า ${CLARITY_THRESHOLD}`)
          if (draft.viewer.needsContext || Object.values(draft.viewer.answers).some((item) => item.evidence === 'ไม่พบ')) draft.clarityProblems.push('ผู้ชมต้องเดาข้อมูลสำคัญจากนอกบท')
        }
        draft.critical = [...check.critical, ...draft.clarityProblems, ...(draft.review?.critical ?? ['ผลตรวจไม่ครบ หรือหลักฐานไม่ตรงตัวบท'])]
      }
      const score = draft.review?.score ?? -1
      report.best = chooseBest(report.drafts, context.targetMinutes)

      if (score >= options.threshold && !draft.critical.length) {
        report.status = 'approved'
        publish('อนุมัติบท', 'review')
        return { script: draft.narration, report }
      }
      action = revisionFor(draft, options.threshold)
      previous = { narration: draft.narration, minutes: draft.minutes, critical: draft.critical, review: draft.review, viewer: draft.viewer }
      if (draft.minutes > context.targetMinutes * 1.25) {
        previous.durationFix = `ย่อความยาวให้เหลือประมาณ ${Math.round(context.targetMinutes / draft.minutes * 100)}% ของฉบับนี้ ตัดฉากหรือขั้นตอนที่ทำหน้าที่ซ้ำ คงการปู การเลือก และผลลัพธ์`
      } else if (draft.minutes > 0 && draft.minutes < context.targetMinutes * 0.75) {
        previous.durationFix = 'เพิ่มฉากที่แสดงการลองแก้และผลของการตัดสินใจ งดเติมคำอธิบายหรือเหตุการณ์ที่ไม่ส่งผลต่อปม'
      }
      publish('บทต้องปรับ', reviewActor)
      if (fallbackPlan) break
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
