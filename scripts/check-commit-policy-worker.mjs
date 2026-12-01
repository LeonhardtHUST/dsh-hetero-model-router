// Official @commitlint/lint engine in one process, avoiding 8 cold CLI boots.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const cliRequire = createRequire(require.resolve('@commitlint/cli/package.json'))
const load = (await import(pathToFileURL(cliRequire.resolve('@commitlint/load')).href)).default
const lint = (await import(pathToFileURL(cliRequire.resolve('@commitlint/lint')).href)).default
const config = await load({ cwd: process.cwd() }, { file: 'commitlint.config.mjs' })

const cases = [
  { name: 'chinese-subject', message: 'feat(router): 新增三档路由', valid: true },
  { name: 'chinese-body', message: 'fix(agency): preserve member model\n\n保留已有成员的模型配置', valid: true },
  { name: 'chinese-docs', message: 'docs: 补充开发指令', valid: true },
  { name: 'english-only', message: 'feat(router): add routing', valid: false, rule: 'message-has-han' },
  { name: 'punctuation-only', message: 'feat(router): 123，。！', valid: false, rule: 'message-has-han' },
  { name: 'missing-angular-header', message: '新增三档路由', valid: false, rule: 'type-empty' },
  { name: 'unknown-type', message: 'unknown(router): 新增路由', valid: false, rule: 'type-enum' },
  { name: 'default-merge-ignore-disabled', message: "Merge branch 'main'", valid: false, rule: 'message-has-han' },
]

let failed = 0
for (const test of cases) {
  const result = await lint(test.message, config.rules, {
    defaultIgnores: config.defaultIgnores,
    ignores: config.ignores,
    plugins: config.plugins,
    parserOpts: config.parserPreset?.parserOpts,
  })
  const actualRuleNames = result.errors.map(error => error.name)
  const passed = result.valid === test.valid && (test.rule === undefined || actualRuleNames.includes(test.rule))
  console.log(JSON.stringify({
    name: test.name,
    expectedAccepted: test.valid,
    actualValid: result.valid,
    expectedRule: test.rule ?? null,
    actualRules: actualRuleNames,
    passed,
  }))
  if (!passed) failed += 1
}
console.log(JSON.stringify({ total: cases.length, passed: cases.length - failed, failed, engine: '@commitlint/lint@21.3.0' }))
process.exitCode = failed === 0 ? 0 : 1
