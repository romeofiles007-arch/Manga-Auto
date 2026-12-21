/**
 * ภาพปกคลิป — Blueprint OUTPUT 4 "Thumbnail (ภาพปกแบบปกมังงะญี่ปุ่น)" · ภาพแรกของคลิปและภาพตัวอย่างบน TikTok
 *
 *   ChatGPT: เขียน prompt ปกมาพร้อม Shot List รอบแรก (บรรทัด cover.png | COVER | ...)
 *   Flow:    สร้างเป็นภาพสุดท้ายหลังครบทุกช็อต ตั้งชื่อ "cover.png COVER" แนวเดียวกับคลิป
 *   ไฟล์:    05_images/cover.png (ขั้นตัดต่อไม่ใช้ — ไม่ใช่ชื่อ timecode) · 04_shotlist/cover.txt เก็บ prompt
 *
 * แบบปก (spec 5.4 จากปกเล่มจริง): เส้นหมึกดำลงสีไม้/สีน้ำสีสด · ตัวละครครึ่งตัวใหญ่ด้านหน้า ฉากเล็กด้านหลัง
 *   · ชื่อเรื่องตัวหนาแดง (ม่วง/เขียว) · แถบลายเฉียงแดง–น้ำเงินขอบบน · โลโก้ "Manga Auto" ซ้ายบน · ป้าย "1 บาท" ขวาล่าง
 *   โลโก้เป็นของเราเอง ห้ามเลียนโลโก้สำนักพิมพ์จริง (ตัว "N" ของนครไทย) · ปกเป็นภาพเดียวที่มีตัวหนังสือได้
 *
 * project เก่าที่ไม่มี prompt ปก → ให้ agent ออกแบบปกเองจากชื่อเรื่อง + Style/Character Bible
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { projectDir, loadConfig } from './config.mjs'
import { stripSafeArea, clipLanguage } from './prompts.mjs'
import { readProfile } from './clip_profile.mjs'
import { VIVID_COLOR_RULE } from '../../extension/prompts.js'

export const COVER_LOGO = 'Manga Auto'

/** ชุดสีของปกตามหมวด — ปกผี/ไสยโทนมืดกว่าเล่มอื่น · ไม่รู้หมวด = บอกทั้งสองแบบให้เลือกตามเรื่อง */
function coverRules(language, category, issue = null) {
  return [
    'ปกมังงะญี่ปุ่นต้นฉบับ เส้นหมึกดำ ตัวละครหลักเด่น ฉากหลังบอกปมเรื่อง',
    'ใช้สีหรือขาวดำตาม Style Bible ชื่อเรื่องตัวใหญ่และชัดบนมือถือ',
    'ใส่ชื่อเรื่องตรงตามต้นฉบับ และระบุ Manga Auto อย่างเล็ก',
    ...(issue ? ['เลขตอน ' + issue] : []),
  ]
}

export const COVER_NAME = 'cover.png'
export const coverPath = (slug) => join(projectDir(slug, 'images'), COVER_NAME)
const promptFile = (slug) => join(projectDir(slug, 'shotlist'), 'cover.txt')

/** กฎสำหรับ ChatGPT รอบแรก — ขอ prompt ปกต่อท้าย Shot List */
export function coverRequest(portrait, language = 'th', category = null, issue = null) {
  return `- ท้ายคำตอบ เพิ่มบรรทัดว่าง แล้วบรรทัด "=== COVER ===" ตามด้วย prompt ภาพปกคลิป 1 บรรทัด ขึ้นต้นด้วย "cover.png | COVER |" (Thumbnail ตาม OUTPUT 4 — เลือกคอนเซปต์ที่ดีที่สุดแบบเดียว)
- ภาพปก = ปกมังงะญี่ปุ่น ${portrait ? 'แนวตั้ง 9:16' : 'แนวนอน 16:9'} ใช้เป็นภาพแรกของคลิปและภาพตัวอย่างบน TikTok — ภาพปกเป็นภาพเดียวที่มีตัวหนังสือได้:
${coverRules(language, category, issue).map((r) => `  · ${r}`).join('\n')}
- รูปแบบ field ของปก: Chars: @TAG | Env: ... | Action: ... | Frame: ... (คำอธิบายเป็น${language === 'en' ? 'ภาษาอังกฤษ' : 'ภาษาไทย'} คงชื่อ field และ @TAG ตามเดิม)`
}

/** ดึง prompt ปกจากคำตอบของ ChatGPT */
export function parseCover(text) {
  const m = /^(?:[ \t>*•-]+)?\**cover\.png\**[ \t:|]*(.+)$/im.exec(text)
  return m?.[1]?.trim() || null
}

export function saveCoverPrompt(slug, prompt) {
  if (prompt) writeFileSync(promptFile(slug), prompt, 'utf8')
}

export function readCoverPrompt(slug) {
  return existsSync(promptFile(slug)) ? readFileSync(promptFile(slug), 'utf8').trim() || null : null
}

export const hasCover = (slug) => existsSync(coverPath(slug))

/** "ช็อต" ปกสำหรับส่งให้ Flow — ไม่มี prompt จาก ChatGPT ก็ให้ agent ออกแบบเอง */
export function coverShot(slug, title) {
  const saved = readCoverPrompt(slug)
  const prompt =
    (saved && stripSafeArea(saved).trim()) ||
    `COVER | ภาพปกคลิปแบบปกมังงะญี่ปุ่น ของเรื่อง "${title}" — ออกแบบเองจากเนื้อเรื่องและ Character Bible`
  // prompt ปกรุ่นก่อนห้ามตัวอักษร — ตัดออก ปกแบบเล่มละบาทมีชื่อเรื่อง โลโก้ และป้ายราคา
  const cleaned = prompt.replace(/[,;·]?\s*(?:ไม่มีตัวอักษรในภาพ|ไม่มีตัวหนังสือ(?:ในภาพ)?|no (?:text|letters|words)(?: in (?:the )?image)?)/gi, '').trim()
  return { filename: COVER_NAME, shot: 'COVER', prompt: cleaned, language: clipLanguage(loadConfig(), slug), title, category: readProfile(slug)?.category ?? null, issue: readProfile(slug)?.issue ?? null }
}

/** ส่วนท้ายของ brief ที่ส่งให้ Flow */
export function coverBriefLines(shot, portrait) {
  return [
    `=== COVER (สร้างเป็นภาพสุดท้าย หลังครบทุกช็อต) ===`,
    `${shot.filename} ${shot.prompt} | ภาพปกคลิปแบบปกมังงะญี่ปุ่น ${portrait ? 'แนวตั้ง 9:16' : 'แนวนอน 16:9'} ของเรื่อง "${shot.title ?? ''}" — ภาพนี้ภาพเดียวที่มีตัวหนังสือได้ · ${coverRules(shot.language, shot.category, shot.issue).join(' · ')} · ตั้งชื่อภาพ "cover.png COVER" (ชื่อไฟล์ไม่ต้องเขียนลงในภาพ)`,
  ]
}
