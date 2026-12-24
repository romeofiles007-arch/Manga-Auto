import test from 'node:test'
import assert from 'node:assert/strict'
import { CATEGORIES, scriptPrompt } from '../extension/prompts.js'
import { developStory, narrationCheck } from '../extension/story-engine.js'
import { segmentScript } from '../pipeline/lib/segment.mjs'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadConfig } from '../pipeline/lib/config.mjs'
import { produceStory } from '../pipeline/lib/story-quality.mjs'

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

function outlineReply() {
  return JSON.stringify({ plots: [
    { setup: 'ช่างซ่อมต้องคืนกุญแจ', choice: 'เขายอมเสียโอกาสของตนเพื่อช่วยเจ้าของ', ending: 'เจ้าของได้กลับบ้าน' },
    { setup: 'คนเฝ้าสะพานต้องส่งจดหมาย', choice: 'เขายอมเสี่ยงเปิดประตูให้คนรอ', ending: 'จดหมายถึงลูกสาวทันเวลา' },
    { setup: 'เด็กส่งนมต้องหาของที่หาย', choice: 'เธอบอกความจริงแทนที่จะโทษเพื่อน', ending: 'เพื่อนช่วยพาเธอไปพบเจ้าของ' },
  ] })
}
const scoresReply = (entries = [[2, 96], [3, 70], [1, 86]]) =>
  JSON.stringify({ scores: entries.map(([plot, score]) => ({ plot, score, reason: 'การเลือกส่งผลถึงตอนจบ' })) })

function fixture(title, opening, category = 'saiyasat') {
  const narration = [opening, 'เขาวางหลักฐานไว้ให้คนข้างหลังเห็นก่อนก้าวต่อ', 'ตอนนั้นเองที่อีกฝ่ายเข้าใจว่าเขายอมเสียอะไรเพื่อกลับมา'].join('\n')
  const context = { title, category, language: 'th', targetMinutes: 1, wordsPerMinute: 28 }
  const basePrompt = scriptPrompt('', title, { ...context, profile: { category } })
  return { context, narration, basePrompt }
}

for (const [i, category] of CATEGORIES.entries()) {
  test(`เลือกพล็อตสูงสุดแล้วใช้บทพากย์ · ${category.name}`, async () => {
    const [title, opening] = scenes[i]
    const { context, narration, basePrompt } = fixture(title, opening, category.id)
    const calls = []
    const replies = [outlineReply(), scoresReply(), narration]
    const r = await developStory({ context, basePrompt, ask: async (prompt, label, actor) => {
      calls.push({ prompt, label, actor })
      return replies.shift()
    } })
    assert.equal(r.report.status, 'approved')
    assert.equal(r.report.calls, 3)
    assert.equal(r.report.plans[0].selected, 2)
    assert.equal(r.script, narration)
    assert.ok(calls[0].prompt.includes(category.name))
    assert.equal(calls[1].actor, 'review')
    assert.ok(calls[2].prompt.includes('คนเฝ้าสะพานต้องส่งจดหมาย'))
    assert.ok(!calls[2].prompt.includes('เด็กส่งนมต้องหาของที่หาย'))
    assert.equal(segmentScript(r.script).map((part) => part.text).join(''), narration.replace(/\n/g, ''))
  })
}

test('คะแนนเท่ากันใช้ลำดับของโครงเรื่องเป็นตัวตัดสิน', async () => {
  const f = fixture(...scenes[1])
  const replies = [outlineReply(), scoresReply([[3, 90], [2, 90], [1, 70]]), f.narration]
  const r = await developStory({ ...f, ask: async () => replies.shift() })
  assert.equal(r.report.plans[0].selected, 2)
})

test('คะแนนซ้ำหรือไม่ครบจะถูกขอใหม่และไม่เขียนจากผลที่กำกวม', async () => {
  const f = fixture(...scenes[1])
  const bad = scoresReply([[1, 100], [1, 99], [3, 85]])
  const replies = [outlineReply(), bad, scoresReply(), f.narration]
  const r = await developStory({ ...f, ask: async () => replies.shift() })
  assert.equal(r.report.calls, 4)
  assert.equal(r.report.plans[0].selected, 2)
  assert.equal(r.report.status, 'approved')
  const badReplies = [outlineReply(), bad, bad]
  const noWinner = await developStory({ ...f, ask: async () => badReplies.shift() })
  assert.equal(noWinner.report.plans[0].selected, null)
  assert.equal(noWinner.script, null)
})

test('บทผิดรูปแบบถูกแก้จากพล็อตเดิม ไม่เปิดรอบให้คะแนนบทใหม่', async () => {
  const f = fixture(...scenes[1])
  const prompts = []
  const replies = [outlineReply(), scoresReply(), `# บทพากย์\n${f.narration}`, f.narration]
  const r = await developStory({ ...f, ask: async (prompt) => {
    prompts.push(prompt)
    return replies.shift()
  } })
  assert.equal(r.report.plans.length, 1)
  assert.equal(r.report.drafts.length, 2)
  assert.ok(r.report.drafts[0].critical.length)
  assert.ok(prompts[3].includes('คนเฝ้าสะพานต้องส่งจดหมาย'))
  assert.equal(r.script, f.narration)
})

test('บทสั้นหรือจบค้างไม่ถูกส่งไปพากย์', () => {
  const valid = fixture(...scenes[1])
  assert.ok(narrationCheck('สั้นไป', valid.context).critical.some((issue) => issue.includes('ความยาว')))
  assert.ok(narrationCheck(valid.narration + '\nโปรดติดตามตอนต่อไป', valid.context).critical.some((issue) => issue.includes('จบค้าง')))
})

test('ส่งซ้ำเมื่อหน้าเว็บตอบไม่สำเร็จชั่วคราวภายในงบ', async () => {
  const f = fixture(...scenes[1])
  const replies = [outlineReply(), scoresReply(), f.narration]
  const waits = []
  let first = true
  const r = await developStory({ ...f, sleep: async (ms) => waits.push(ms), ask: async () => {
    if (first) {
      first = false
      throw new Error('ChatGPT ตอบไม่สำเร็จ')
    }
    return replies.shift()
  } })
  assert.deepEqual(waits, [10_000])
  assert.equal(r.report.calls, 4)
  assert.equal(r.script, f.narration)
})


test('the project keeps its ChatGPT thread across ranking, narration and a restarted run', async () => {
  const root = mkdtempSync(join(tmpdir(), 'manga-story-thread-'))
  try {
    const [, opening] = scenes[1]
    const title = 'ลองเก็บแชตของพล็อตที่เลือก'
    const f = fixture(title, opening, 'folk')
    const config = loadConfig()
    Object.assign(config.script, { targetMinutes: f.context.targetMinutes, wordsPerMinute: f.context.wordsPerMinute })
    const chatUrl = 'https://chatgpt.com/c/517bd834-47ee-45ad-8094-4e4339962760'
    const askOnce = async () => {
      const observed = []
      const replies = [outlineReply(), scoresReply(), f.narration]
      const result = await produceStory(config, title, { category: 'folk' }, {
        reportDir: root,
        ask: async (_prompt, _phase, _actor, chat) => {
          observed.push(chat.url)
          return { text: replies.shift(), meta: { storyChatUrl: chatUrl } }
        },
      })
      assert.equal(result.report.status, 'approved')
      assert.equal(JSON.parse(readFileSync(result.reportFile, 'utf8')).chatUrl, chatUrl)
      return observed
    }
    assert.deepEqual(await askOnce(), [null, chatUrl, chatUrl])
    assert.deepEqual(await askOnce(), [chatUrl, chatUrl, chatUrl])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
