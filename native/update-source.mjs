import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { githubRepoUrl } from '../bridge/package-rules.js'

function readJson(file) {
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) } catch { return null }
}

/** Set up the release channel for first-time and older ZIP installations. */
export function ensureUpdateSource(root) {
  if (existsSync(join(root, '.git'))) return { enabled: true, changed: false }

  const target = join(root, 'VERSION.json')
  const previous = readJson(target)
  const existingRepo = githubRepoUrl(previous?.repo)
  const branch = typeof previous?.branch === 'string' ? previous.branch.trim() : 'main'
  if (existingRepo && previous.repo === existingRepo && branch) return { enabled: true, changed: false }

  const repo = existingRepo ?? githubRepoUrl(readJson(join(root, 'package.json'))?.repository?.url)
  if (!repo) return { enabled: false, changed: false }

  const version = {
    ...previous,
    commit: previous?.commit || 'unknown',
    sha: previous?.sha ?? null,
    source: previous?.source || 'zip',
    repo,
    branch: branch || 'main',
    files: Array.isArray(previous?.files) ? previous.files : [],
    createdAt: previous?.createdAt || new Date().toISOString(),
  }
  const temporary = join(root, `.version-${randomUUID()}.tmp`)
  try {
    writeFileSync(temporary, JSON.stringify(version, null, 2) + '\n', { flag: 'wx' })
    renameSync(temporary, target)
  } finally {
    rmSync(temporary, { force: true })
  }
  return { enabled: true, changed: true }
}
