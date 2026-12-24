import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ensureUpdateSource } from '../native/update-source.mjs'
import { createPackageUpdater } from '../bridge/update-package.js'

const remote = 'https://github.com/romeofiles007-arch/Manga-Auto'
const head = 'a'.repeat(40)

function withInstall(fn) {
  return async () => {
    const root = mkdtempSync(join(tmpdir(), 'manga-setup-updates-'))
    try {
      writeFileSync(join(root, 'package.json'), JSON.stringify({ repository: { url: remote + '.git' } }))
      await fn(root)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
}

const readMarker = (root) => JSON.parse(readFileSync(join(root, 'VERSION.json'), 'utf8'))
const writeMarker = (root, body) => writeFileSync(join(root, 'VERSION.json'), JSON.stringify(body))

test('fresh ZIP setup creates metadata that the updater can immediately use', withInstall(async (root) => {
  assert.deepEqual(ensureUpdateSource(root), { enabled: true, changed: true })
  assert.equal(readMarker(root).repo, remote)
  assert.equal(readMarker(root).commit, 'unknown')
  const updater = createPackageUpdater({
    cwd: root, schedule: false,
    fetchFn: async (url) => url.includes('/info/refs')
      ? new Response(`0000${head} refs/heads/main\0\n`)
      : new Response(`<entry><id>tag:github.com,2008:Grit::Commit/${head}</id><title>Update on GitHub</title><author><name>github.com/example/team</name></author></entry>`),
  })
  const state = await updater.check()
  assert.equal(state.available, true)
  assert.equal(state.latest, head)
  assert.doesNotMatch(JSON.stringify({ commits: state.commits, notes: state.notes }), /github|กิจฮับ/i)
}))

test('rerunning setup repairs old metadata without losing the installed revision or file list', withInstall((root) => {
  writeMarker(root, { commit: 'aaabbcc', sha: null, files: ['bridge/server.js'] })
  assert.deepEqual(ensureUpdateSource(root), { enabled: true, changed: true })
  const installed = readMarker(root)
  assert.equal(installed.repo, remote)
  assert.equal(installed.commit, 'aaabbcc')
  assert.deepEqual(installed.files, ['bridge/server.js'])
  assert.deepEqual(ensureUpdateSource(root), { enabled: true, changed: false })
  assert.deepEqual(readMarker(root), installed)
}))

test('setup leaves a checkout and an existing release channel alone', withInstall((root) => {
  mkdirSync(join(root, '.git'))
  assert.deepEqual(ensureUpdateSource(root), { enabled: true, changed: false })
  assert.equal(existsSync(join(root, 'VERSION.json')), false)
}))

test('an unavailable update endpoint reports the problem without naming its provider', withInstall(async (root) => {
  ensureUpdateSource(root)
  const updater = createPackageUpdater({ cwd: root, schedule: false, fetchFn: async () => new Response('', { status: 404 }) })
  const state = await updater.check()
  assert.match(state.error, /เข้าถึงแหล่งอัปเดตไม่ได้/)
  assert.doesNotMatch(state.error, /github|กิจฮับ/i)
}))
