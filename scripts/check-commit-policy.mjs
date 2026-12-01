// Commit-message gate: official lint engine matrix plus real CLI --edit proof.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const worker = spawnSync(process.execPath, ['scripts/check-commit-policy-worker.mjs'], {
  encoding: 'utf8',
  cwd: process.cwd(),
  timeout: 120_000,
})
process.stdout.write(worker.stdout ?? '')
process.stderr.write(worker.stderr ?? '')
if (worker.status !== 0) {
  console.error(JSON.stringify({ stage: 'api-matrix', exit: worker.status, error: worker.error?.message ?? null }))
  process.exit(1)
}

const dir = await mkdtemp(join(tmpdir(), 'hetero-commitlint-'))
const validPath = join(dir, 'valid.txt')
const invalidPath = join(dir, 'invalid.txt')
await writeFile(validPath, 'feat(router): 新增三档路由\n', 'utf8')
await writeFile(invalidPath, 'feat(router): add routing\n', 'utf8')

function runCli(path) {
  return new Promise((resolve) => {
    const child = spawn('pnpm', ['exec', 'commitlint', '--edit', path], {
      cwd: process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    child.stdout.on('data', chunk => { output += chunk })
    child.stderr.on('data', chunk => { output += chunk })
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      resolve({ ok: false, output, error: 'timeout' })
    }, 120_000)
    child.on('exit', (code) => {
      clearTimeout(timer)
      resolve({ ok: code === 0, output, exit: code })
    })
    child.on('error', (error) => {
      clearTimeout(timer)
      resolve({ ok: false, output, error: error.message })
    })
  })
}

const [valid, invalid] = await Promise.all([runCli(validPath), runCli(invalidPath)])
const cliPassed = valid.ok && !invalid.ok && invalid.output.includes('message-has-han')
console.log(JSON.stringify({
  stage: 'real-cli-edit',
  validAccepted: valid.ok,
  invalidRejected: !invalid.ok,
  invalidRuleObserved: invalid.output.includes('message-has-han'),
  passed: cliPassed,
}))
if (!cliPassed) {
  console.error(valid.output)
  console.error(invalid.output)
  process.exit(1)
}
