// Static package gates that run without installing this package into a live DSH profile.
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const root = process.cwd()
const failures = []
const notes = []

async function text(path) {
  try {
    return await readFile(join(root, path), 'utf8')
  } catch (error) {
    failures.push(`missing ${path}: ${error instanceof Error ? error.message : String(error)}`)
    return ''
  }
}

const pkg = JSON.parse(await text('package.json') || '{}')
if (pkg.name !== 'dsh-hetero-model-router') failures.push('package.name must be dsh-hetero-model-router')
if (pkg.type !== 'module') failures.push('package.type must be module')
if (pkg.dsh?.bundle?.patch !== './cordis.patch.yml') failures.push('dsh.bundle.patch must point to cordis.patch.yml')
if (pkg.dsh?.client?.platform !== 'web') failures.push('dsh.client.platform must be web')
if (pkg.exports?.['./client']?.default !== './lib/client.js') failures.push('client export is missing')
if (pkg.exports?.['.']?.default !== './lib/index.js') failures.push('host export is missing')

for (const file of [
  'cordis.patch.yml',
  'lib/index.js',
  'lib/client.js',
  'lib/policy.js',
  'lib/ledger.js',
  'lib/config.js',
  'lib/service.js',
  'integrations/team-presets/0001-shared-router.patch',
  'lib/types/host/index.d.ts',
  'lib/types/client/index.d.ts',
  'README.md',
  'LICENSE',
]) {
  try {
    const info = await stat(join(root, file))
    if (!info.isFile() || info.size === 0) failures.push(`${file} is not a non-empty file`)
  } catch (error) {
    failures.push(`missing ${file}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

const host = await text('lib/index.js')
const client = await text('lib/client.js')
const patch = await text('cordis.patch.yml')
if (!host.includes('hetero-model-router')) failures.push('host bundle does not name the plugin')
if (!host.includes('team_delegate') || !host.includes('team_routes') || !host.includes('team_agency')) failures.push('host bundle lacks one of the required/adapted tools')
if (!client.startsWith('window.__ModuleLoader__.load(')) failures.push('client bundle is not a DSH module-loader payload')
if (!client.includes('settings.section')) failures.push('client bundle does not register settings.section')
if (!patch.includes('id: hetero-model-router')) failures.push('cordis patch lacks the host row')

const forbidden = [/\/mnt\/d\/Projects\/GitHub/u, /D:\\Users\\Leon/u, /\bsk-[A-Za-z0-9_-]{20,}/u, /OPENCODE_API_KEY/u, /\.credentials\.yaml/u]
for (const [file, body] of [['lib/index.js', host], ['lib/client.js', client]]) {
  for (const marker of forbidden) {
    if (marker.test(body)) failures.push(`${file} contains forbidden marker ${String(marker)}`)
  }
}

for (const file of ['lib/index.js', 'lib/client.js', 'lib/policy.js', 'lib/ledger.js', 'lib/config.js', 'lib/service.js']) {
  const result = spawnSync(process.execPath, ['--check', join(root, file)], { encoding: 'utf8' })
  if (result.status !== 0) failures.push(`${file} fails node --check: ${result.stderr.trim()}`)
}

const clientBundle = await stat(join(root, 'lib/client.js')).catch(() => ({ size: 0 }))
const hostBundle = await stat(join(root, 'lib/index.js')).catch(() => ({ size: 0 }))
notes.push(`host bundle ${(hostBundle.size / 1024).toFixed(1)} KiB`)
notes.push(`client bundle ${(clientBundle.size / 1024).toFixed(1)} KiB`)

if (failures.length > 0) {
  console.error(JSON.stringify({ ok: false, failures, notes }, null, 2))
  process.exitCode = 1
} else {
  console.log(JSON.stringify({ ok: true, package: pkg.name, version: pkg.version, notes }, null, 2))
}
