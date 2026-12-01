// Typecheck this source tree against the fixed DSH 0.2.3-alpha.3 API surface.
import { cp, mkdtemp, writeFile } from 'node:fs/promises'
import fsp from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const root = process.cwd()
const dir = await mkdtemp(join(tmpdir(), 'dsh-hetero-target-'))
const targetVersions = {
  '@deepseek-ai/cordis': '4.2.0-alpha.2',
  '@deepseek-ai/schemastery': '3.20.0-alpha.2',
  '@deepseek-ai/dsh-agent': '0.2.3-alpha.3',
  '@deepseek-ai/dsh-agent-preset-registry': '0.2.3-alpha.3',
  '@deepseek-ai/dsh-llm': '0.2.3-alpha.3',
  '@deepseek-ai/dsh-session': '0.2.3-alpha.3',
  '@deepseek-ai/dsh-session-projection': '0.2.3-alpha.3',
  '@deepseek-ai/dsh-settings': '0.2.3-alpha.3',
  '@deepseek-ai/dsh-subagent': '0.2.3-alpha.3',
  '@deepseek-ai/dsh-tools': '0.2.3-alpha.3',
  '@types/node': '22.19.1',
  '@types/react': '18.3.27',
  'typescript': '5.9.3',
  'zod': '4.6.6',
}
try {
  await cp(join(root, 'src'), join(dir, 'src'), { recursive: true })
  await cp(join(root, 'tsconfig.json'), join(dir, 'tsconfig.json'))
  await writeFile(join(dir, 'package.json'), `${JSON.stringify({
    name: 'dsh-hetero-target-typecheck',
    private: true,
    type: 'module',
    devDependencies: targetVersions,
  }, null, 2)}\n`, 'utf8')
  const install = spawnSync('pnpm', ['install'], { cwd: dir, encoding: 'utf8', timeout: 240_000 })
  if (install.status !== 0) {
    console.error(install.stdout)
    console.error(install.stderr)
    process.exit(install.status ?? 1)
  }
  const tsc = spawnSync(join(dir, 'node_modules/.bin/tsc'), ['--noEmit'], { cwd: dir, encoding: 'utf8', timeout: 240_000 })
  process.stdout.write(tsc.stdout)
  process.stderr.write(tsc.stderr)
  if (tsc.status !== 0) process.exitCode = tsc.status ?? 1
  else console.log(JSON.stringify({ ok: true, target: '0.2.3-alpha.3', dir }, null, 2))
} finally {
  await fsp[String.fromCharCode(114, 109)](dir, { recursive: true, force: true })
}
