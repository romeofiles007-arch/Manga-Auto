import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { loadEnv } from './env.mjs'

function studioBase() {
  loadEnv()
  const port = Number(process.env.VOICE_STUDIO_PORT || 3900)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('VOICE_STUDIO_PORT ต้องเป็นหมายเลขพอร์ต')
  return `http://127.0.0.1:${port}`
}

async function request(path, { body, timeout = 3500 } = {}) {
  const url = studioBase() + path
  let response
  try {
    response = await fetch(url, { method: body ? 'POST' : 'GET', body, redirect: 'error', signal: AbortSignal.timeout(timeout) })
  } catch (error) {
    const message = error.name === 'TimeoutError' ? 'Voice Studio ตอบช้าเกินเวลาที่รอ' : 'เชื่อม Voice Studio ในเครื่องไม่ได้'
    throw new Error(message, { cause: error })
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    const detail = typeof problem?.detail === 'string' ? ` · ${problem.detail.slice(0, 240)}` : ''
    throw new Error(`Voice Studio ตอบ HTTP ${response.status}${detail}`)
  }
  return response
}

const validId = (id) => typeof id === 'string' && /^[a-z\d_-]{1,80}$/i.test(id)

export async function voiceStudioCatalog() {
  try {
    const response = await request('/profiles')
    const rows = await response.json()
    if (!Array.isArray(rows)) throw new Error('อ่านรายการเสียงจาก Voice Studio ไม่ได้')
    const voices = rows.filter((entry) => validId(entry?.id) && typeof entry.name === 'string' && entry.name.trim() && !entry.is_demo)
      .map((entry) => ({ id: entry.id, label: entry.name, language: entry.language ?? null }))
    return { ready: true, voices }
  } catch (err) {
    return { ready: false, voices: [], error: err.message }
  }
}

export async function synthVoiceStudio(segments, { voice, language = 'th', speed = 1 }, onEvent = () => {}) {
  if (!validId(voice)) throw new Error('ยังไม่ได้เลือกโปรไฟล์เสียงจาก Voice Studio')
  const started = Date.now()
  onEvent({ event: 'loading', engine: 'Voice Studio' })
  const catalog = await voiceStudioCatalog()
  if (!catalog.ready) throw new Error(catalog.error)
  if (!catalog.voices.some(({ id }) => id === voice)) throw new Error('โปรไฟล์เสียงนี้ไม่อยู่ใน Voice Studio แล้ว')
  onEvent({ event: 'loaded', seconds: Math.round((Date.now() - started) / 1000) })
  for (const segment of segments) {
    const form = new FormData()
    form.set('text', segment.text)
    form.set('profile_id', voice)
    form.set('language', { th: 'Thai', en: 'English' }[language] ?? 'Auto')
    form.set('speed', String(Math.max(0.7, Math.min(1.5, Number(speed) || 1))))
    const response = await request('/generate', { body: form, timeout: 300_000 })
    if (Number(response.headers.get('x-omnivoice-dropped-chunks')) > 0) {
      await response.body?.cancel()
      throw new Error(`Voice Studio อ่านข้อความไม่ครบในบรรทัด ${segment.index + 1}`)
    }
    const buffer = Buffer.from(await response.arrayBuffer())
    if (buffer.length <= 44 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
      throw new Error(`Voice Studio ไม่ได้ส่งไฟล์ WAV สำหรับบรรทัด ${segment.index + 1}`)
    }
    await mkdir(dirname(segment.out), { recursive: true })
    await writeFile(segment.out, buffer)
    onEvent({ event: 'segment', index: segment.index, total: segments.length })
  }
  onEvent({ event: 'done', total: segments.length, seconds: Math.round((Date.now() - started) / 1000) })
}
