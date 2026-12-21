import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { synthVoiceStudio, voiceStudioCatalog } from '../pipeline/lib/voice-studio.mjs'

const wav = Buffer.alloc(84)
wav.write('RIFF')
wav.write('WAVE', 8)
let dropped = false
const server = createServer(async (req, res) => {
  if (req.url === '/profiles') {
    res.setHeader('content-type', 'application/json')
    return res.end(JSON.stringify([
      { id: 'custom', name: 'เสียงทดสอบ', language: 'Thai', ref_text: 'ข้อมูลส่วนตัว' },
      { id: 'demo', name: 'Demo', is_demo: 1 },
    ]))
  }
  if (req.url !== '/generate' || req.method !== 'POST') return res.writeHead(404).end()
  const form = await new Request('http://127.0.0.1/generate', { headers: req.headers, body: req, method: 'POST', duplex: 'half' }).formData()
  assert.deepEqual(Object.fromEntries(form), { profile_id: 'custom', text: 'ลองพากย์', language: 'Thai', speed: '1.2' })
  if (dropped) res.setHeader('x-omnivoice-dropped-chunks', '1')
  res.end(wav)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const oldPort = process.env.VOICE_STUDIO_PORT
process.env.VOICE_STUDIO_PORT = String(server.address().port)
const folder = await mkdtemp(join(tmpdir(), 'manga-voice-studio-'))
const out = join(folder, 'voice.wav')
const lines = [{ index: 0, text: 'ลองพากย์', out }]
const options = { voice: 'custom', language: 'th', speed: 1.2 }
try {
  assert.deepEqual(await voiceStudioCatalog(), { ready: true, voices: [{ id: 'custom', label: 'เสียงทดสอบ', language: 'Thai' }] })
  const events = []
  await synthVoiceStudio(lines, options, (event) => events.push(event.event))
  assert.deepEqual(await readFile(out), wav)
  assert.deepEqual(events, ['loading', 'loaded', 'segment', 'done'])
  dropped = true
  await assert.rejects(synthVoiceStudio(lines, options), /อ่านข้อความไม่ครบ/)
  await assert.rejects(synthVoiceStudio(lines, { ...options, voice: 'missing' }), /ไม่อยู่ใน Voice Studio/)
  console.log('Voice Studio catalog, request, WAV output and error handling verified')
} finally {
  await new Promise((resolve) => server.close(resolve))
  if (oldPort === undefined) delete process.env.VOICE_STUDIO_PORT
  else process.env.VOICE_STUDIO_PORT = oldPort
  await rm(out, { force: true })
  await rmdir(folder)
}
