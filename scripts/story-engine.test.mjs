import test from 'node:test'
import assert from 'node:assert/strict'
import { CATEGORIES, scriptPrompt } from '../extension/prompts.js'
import { developStory, firstTimeViewerPrompt, narrationCheck, parseEditorialReview, REVIEW_AXES } from '../extension/story-engine.js'
import { segmentScript } from '../pipeline/lib/segment.mjs'

const scenes = [
  ['บัตรขบวนที่ไม่มีในตาราง', 'เร็นวางตั๋วสองใบซ้อนกันจนรูจากที่เจาะกลายเป็นชื่อสถานี'],
  ['ช่างไฟคนสุดท้ายก่อนตึกดับ', 'เร็นเห็นคนรับกุญแจใช้นิ้วกดชั้นสิบสองทั้งที่ลิฟต์ขึ้นได้แค่ชั้นสิบเอ็ด'],
  ['ร้านร่มที่รับคืนเวลา', 'ยุยกางร่มแล้วฝนหยุดกลางอากาศ แต่นาฬิกาของแม่เดินถอยหลัง'],
  ['ข้าวกล่องของพี่', 'รินคีบไข่ม้วนออกจากข้าวกล่องพี่ แล้วใส่กลับลงในกล่องตัวเอง'],
  ['ชมรมเก้าอี้ว่าง', 'เมย์เปิดห้องที่เพิ่งถูไปเจอกลุ่มคนสวมหน้ากากนั่งประชุมเงียบกริบ'],
  ['ป้ายชื่อเปียกด้านเดียว', 'อาโอพลิกป้ายชื่อที่แห้งด้านหลัง ทั้งที่พนักงานยืนยันว่าตกลงในอ่าง'],
  ['ใบส่งของบนสะพานยก', 'ฮารุดึงใบส่งของออกจากซี่ล้อทันทีที่สะพานเริ่มยก'],
  ['เช้าวันที่หุ่นยนต์เลือก', 'ยุยเห็นหุ่นยนต์ตัดไฟของตัวเองเพื่อเก็บเสียงหัวเราะหนึ่งเสียงไว้'],
  ['ร่มที่รอคนมาคืน', 'เมย์สังเกตว่าคนที่ยืมร่มแขวนมันไว้ฝั่งตรงข้ามร้านทุกเย็น'],
  ['แต้มสุดท้ายของริน', 'รินเรียกบอลที่ไม่เคยขอในแต้มที่ทีมรับพลาดอีกไม่ได้'],
  ['ราเมนชามที่ไม่ปรุง', 'เจ้าของร้านวางชามน้ำซุปเปล่าไว้ที่ที่นั่งเดิมของแม่'],
  ['กระดาษคำสั่งสองฉบับ', 'เคนยื่นกระดาษให้คนเฝ้าสะพานแล้วเห็นคำสั่งอีกชุดซ่อนอยู่ใต้ตราประทับ'],
]

const fields = (keys, value) => Object.fromEntries(keys.split(' ').map((key) => [key, value]))
function planReply(opening) {
  return JSON.stringify({
    plots: ['รักษาความไว้ใจ', 'เสียโอกาสของตน', 'คืนสิทธิให้คนที่ถูกมองข้าม'].map((premise) => ({
      ...fields('protagonist goal motivation conflict stakes emotion unique ending', opening), premise,
    })),
    selected: 2, reason: 'ตัวเอกต้องเป็นคนเลือกว่าจะเสียอะไร',
    character: fields('want need flaw relationship fear change', opening),
    beats: fields('hook setup incident escalation turn choice climax resolution payoff finalImage', opening),
  })
}

function reviewReply(evidence, score = 9, critical = []) {
  return JSON.stringify({
    dimensions: Object.fromEntries(REVIEW_AXES.map((key) => [key, { score, evidence, weakness: 'จุดอ่อนของฉากนี้', fix: 'ให้ตัวละครลงมือก่อนบอกเหตุผล' }])),
    critical,
  })
}

const plotReply = (score = 9, issues = []) => JSON.stringify({ score, issues, summary: 'เธออยากพากลับบ้านแต่ประตูปิดจึงยอมคืนกุญแจและทั้งคู่ได้พบกัน' })
const viewerReply = (evidence, score = 9, needsContext = false) => JSON.stringify({
  score, needsContext,
  answers: fields('protagonist goal problem choice ending', { evidence, answer: 'เหตุการณ์ที่ผู้ชมเข้าใจ' }),
  confusing: [], rewind: [], removable: [],
})
const draftReplies = (opening, script, score = 9, critical = [], clarity = 9) =>
  [script, reviewReply(opening, score, critical), viewerReply(opening, clarity)]

function fixture(title, opening, category = 'saiyasat') {
  const narration = [opening, 'เขาวางหลักฐานไว้ให้คนข้างหลังเห็นก่อนก้าวต่อ', 'ตอนนั้นเองที่อีกฝ่ายเข้าใจว่าเขายอมเสียอะไรเพื่อกลับมา'].join('\n')
  const context = { title, category, language: 'th', targetMinutes: 1, wordsPerMinute: 28 }
  const basePrompt = scriptPrompt('', title, { ...context, profile: { category } })
  return { context, narration, basePrompt }
}

for (const [i, category] of CATEGORIES.entries()) {
  test(`รอบอนุมัติและ TTS contract — ${category.name}`, async () => {
    const [title, opening] = scenes[i]
    const { context, narration, basePrompt } = fixture(title, opening, category.id)
    assert.ok(basePrompt.includes(category.topics))
    assert.doesNotMatch(basePrompt, /ฉากเผชิญหน้าผี|ผลกรรมตามสนอง/)
    const replies = [planReply(opening), plotReply(), ...draftReplies(opening, narration)]
    const prompts = []
    const result = await developStory({ context, basePrompt, ask: async (prompt) => (prompts.push(prompt), replies.shift()) })
    assert.match(prompts[0], new RegExp(category.name))
    assert.ok(prompts[1].includes('สรุปเป็นประโยคเดียว'))
    assert.ok(prompts[2].includes('แผนที่เลือก'))
    assert.ok(!prompts[3].includes('แผนที่เลือก'))
    assert.ok(!prompts[4].includes(title))
    assert.equal(result.report.status, 'approved')
    assert.equal(result.report.calls, 5)
    assert.equal(result.script, narration)
    assert.equal(segmentScript(result.script).map((part) => part.text).join(''), narration.replace(/\n/g, ''))
  })
}

test('ช่างไฟ · คะแนนดีแต่มีจุดวิกฤต ต้องเขียนใหม่ก่อนอนุมัติ', async () => {
  const [title, opening] = scenes[1]
  const f = fixture(title, opening)
  const replies = [planReply(opening), plotReply(), ...draftReplies(opening, f.narration, 10, ['จุดพลิกไม่มีการปู']), ...draftReplies(opening, f.narration)]
  const r = await developStory({ ...f, ask: async () => replies.shift() })
  assert.equal(r.report.status, 'approved')
  assert.equal(r.report.calls, 8)
  assert.equal(r.report.drafts[1].action, 'rewrite')
  assert.equal(r.report.best, 1)
})

test('คะแนน 80–89 แก้เฉพาะจุด คะแนน 70–79 เขียนใหม่ คะแนนต่ำกว่า 70 วางพล็อตใหม่', async () => {
  const [title, opening] = scenes[1]
  const f = fixture(title, opening)
  const replies = [planReply(opening), plotReply(), ...draftReplies(opening, f.narration, 8), ...draftReplies(opening, f.narration, 7),
    ...draftReplies(opening, f.narration, 6), planReply(opening), plotReply(), ...draftReplies(opening, f.narration)]
  const r = await developStory({ ...f, settings: { maxCalls: 20 }, ask: async () => replies.shift() })
  assert.deepEqual(r.report.drafts.map((d) => d.action), ['initial', 'edit', 'rewrite', 'replot'])
  assert.equal(r.report.status, 'approved')
  assert.equal(r.report.calls, 16)
})

test('ครบงบแล้วเก็บร่างเท่านั้น แม้บรรณาธิการให้คะแนนเต็ม', async () => {
  const [title, opening] = scenes[1]
  const f = fixture(title, opening)
  const replies = [planReply(opening), plotReply(), ...draftReplies(opening, `# Scores\n${f.narration}`, 10)]
  const r = await developStory({ ...f, settings: { maxCalls: 5 }, ask: async () => replies.shift() })
  assert.equal(r.report.status, 'needs_review')
  assert.equal(r.report.best, 0)
  assert.equal(r.report.calls, 5)
  assert.equal(r.script, null)
  assert.ok(r.report.drafts[0].critical.length)
})

test('ผลตรวจอ้างคำที่ไม่มีในบทหรือคะแนนที่ไม่ใช่ตัวเลขจำนวนเต็มตกเกณฑ์', () => {
  const opening = scenes[1][1]
  assert.equal(parseEditorialReview(reviewReply('ประโยคแต่งใหม่'), opening), null)
  assert.equal(parseEditorialReview(reviewReply(opening, 8.5), opening), null)
  assert.equal(parseEditorialReview(reviewReply('ไม่พบ', 9), opening), null)
  assert.equal(parseEditorialReview(reviewReply(opening, 9), opening).score, 90)
  assert.deepEqual(parseEditorialReview(reviewReply(opening, 9, [{ issue: 'ไร้การปู', reason: opening }]), opening).critical, [`ไร้การปู · ${opening}`])
  assert.deepEqual(parseEditorialReview(reviewReply(opening, 9, [{ type: 'ไร้การปู', reason: opening }]), opening).critical, [`ไร้การปู · ${opening}`])
})

test('บทหลุดเวลาและจบค้างไม่ผ่าน แม้ไม่มีข้อความกำกับปน', () => {
  const check = narrationCheck('ตรงประตูมีจดหมาย ก่อนจะเปิดให้ติดตามตอนต่อไป', { targetMinutes: 2.5 })
  assert.equal(check.critical.length, 2)
})

test('เครือข่ายหยุดระหว่างตรวจยังคงร่างไว้ให้ตรวจเอง', async () => {
  const [title, opening] = scenes[1]
  const f = fixture(title, opening)
  const replies = [planReply(opening), plotReply(), f.narration]
  const r = await developStory({ ...f, ask: async () => {
    if (replies.length === 0) throw new Error('offline')
    return replies.shift()
  } })
  assert.equal(r.report.error, 'offline')
  assert.equal(r.report.best, 0)
  assert.equal(r.report.status, 'request_failed')
  assert.equal(r.report.failedPhase, 'บรรณาธิการตรวจบท')
  assert.equal(r.script, null)
})

test('ChatGPT โหลดคำตอบไม่สำเร็จ ส่งพล็อตเดิมซ้ำแล้วตรวจบทต่อภายในงบ', async () => {
  const [title, opening] = scenes[1]
  const f = fixture(title, opening)
  const replies = [planReply(opening), plotReply(), ...draftReplies(opening, f.narration, 10)]
  const requests = []
  const waits = []
  const r = await developStory({ ...f, settings: { maxCalls: 6 }, sleep: async (ms) => waits.push(ms), ask: async (prompt) => {
    requests.push(prompt)
    if (requests.length === 1) throw new Error('ChatGPT ตอบไม่สำเร็จ ("This response couldn’t load")')
    return replies.shift()
  } })
  assert.deepEqual(waits, [10_000])
  assert.equal(requests[0], requests[1])
  assert.equal(r.report.calls, 6)
  assert.equal(r.report.status, 'approved')
})

test('งบพอดีกับการตรวจบท จึงรายงานปัญหาการส่งเมื่อไม่มีคำขอสำรอง', async () => {
  const [title, opening] = scenes[1]
  const r = await developStory({ ...fixture(title, opening), settings: { maxCalls: 5 }, sleep: () => assert.fail('งบไม่พอลองใหม่'), ask: async () => {
    throw new Error('ChatGPT ตอบไม่สำเร็จ ("This response couldn’t load")')
  } })
  assert.equal(r.report.calls, 1)
  assert.equal(r.report.status, 'request_failed')
  assert.equal(r.report.failedPhase, 'วางพล็อตมังงะ')
  assert.equal(r.script, null)
})

test('แผนที่ไร้ทางกลับ · พล็อตซับซ้อนต้องแก้ก่อนเขียน และบทต่ำกว่า 8.5 ต้องลดปม', async () => {
  const opening = 'อาโอกางแผนที่เห็นทางไปหาแม่ที่คิดว่าจะไม่ได้พบอีกแล้ว'
  const f = fixture('ร้านซ่อมของเก่ากับแผนที่ไร้ทางกลับ', opening, 'folk')
  const replies = [planReply(opening), plotReply(7, ['เส้นหมึกเปลี่ยนทิศและถนนหดโดยไม่ส่งผลต่อการเลือก']), planReply(opening), plotReply(),
    ...draftReplies(opening, f.narration, 10, [], 8), ...draftReplies(opening, f.narration, 9, [], 8.5)]
  const phases = []
  const r = await developStory({ ...f, ask: async (prompt, phase, actor) => (phases.push({ prompt, actor }), replies.shift()) })
  assert.deepEqual(phases.slice(0, 5).map(({ actor }) => actor), [undefined, 'review', undefined, 'review', undefined])
  assert.ok(phases[0].prompt.includes('ตัวละครสำคัญ 1–3 คน'))
  assert.deepEqual(r.report.drafts.map(({ action }) => action), ['initial', 'simplify'])
  assert.equal(r.report.drafts[0].viewer.score, 8)
  assert.equal(r.report.drafts[1].viewer.score, 8.5)
  assert.equal(r.report.status, 'approved')
  assert.ok(phases[7].prompt.includes('ตัดเหตุการณ์ย่อย'))
})

test('ผู้ชมที่ต้องเดาจากนอกบทบล็อกการผลิต แม้ความเข้าใจ 9 และคะแนนรวม 100', async () => {
  const [title, opening] = scenes[1]
  const f = fixture(title, opening)
  const replies = [planReply(opening), plotReply(), f.narration, reviewReply(opening, 10), viewerReply(opening, 9, true)]
  const r = await developStory({ ...f, settings: { revisions: 0 }, ask: async () => replies.shift() })
  assert.equal(r.script, null)
  assert.match(r.report.drafts[0].critical[0], /ข้อมูลสำคัญจากนอกบท/)
  assert.doesNotMatch(firstTimeViewerPrompt(f.narration), /โจทย์|พล็อตที่เลือก/)
})

test('ตรวจพล็อตครบแปดคำขอแล้วนำพล็อตคะแนนสูงสุดไปเขียนบท', async () => {
  const [title, opening] = scenes[1]
  const f = fixture(title, opening)
  const selectedOpening = 'พล็อตที่ได้คะแนนสูงสุดและมีข้อแก้น้อยที่สุด'
  const selectedIssue = 'ระบุปลายทางของแผนที่ให้ชัดเจน'
  const plans = [
    planReply('พล็อตแรก'), plotReply(8, ['ปรับตอนจบ']),
    planReply('พล็อตคะแนนสูงแต่มีข้อแก้หลายจุด'), plotReply(8.5, ['ปรับตอนจบ', 'แก้กฎของแผนที่']),
    planReply(selectedOpening), plotReply(8.5, [selectedIssue]),
    planReply('พล็อตสุดท้าย'), plotReply(7.5, ['ปูแรงจูงใจ']),
  ]
  for (const approved of [true, false]) {
    const prompts = []
    const replies = [...plans, ...draftReplies(opening, f.narration, approved ? 9 : 8)]
    const r = await developStory({ ...f, ask: async (prompt) => {
      prompts.push(prompt)
      return replies.shift()
    } })
    assert.equal(r.report.calls, 11)
    assert.equal(r.report.plans.length, 4)
    assert.equal(r.report.fallbackPlanRound, 2)
    assert.equal(r.report.drafts[0].planRound, 2)
    assert.ok(prompts[8].includes(selectedOpening))
    assert.ok(prompts[8].includes(selectedIssue))
    assert.equal(r.report.status, approved ? 'approved' : 'needs_review')
    assert.equal(r.script, approved ? f.narration : null)
  }
})
