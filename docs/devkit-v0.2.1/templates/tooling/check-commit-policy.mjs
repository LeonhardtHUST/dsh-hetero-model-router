// Copy to scripts/check-commit-policy.mjs; run from the target project root.
// Uses the installed commitlint CLI and the project's real configuration.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const config = resolve('commitlint.config.mjs');
const cases = [
  { name: 'chinese-subject', message: 'feat(router): 新增三档路由', valid: true },
  { name: 'chinese-body', message: 'fix(agency): preserve member model\n\n保留已有成员的模型配置', valid: true },
  { name: 'chinese-docs', message: 'docs: 补充开发指令', valid: true },
  { name: 'english-only', message: 'feat(router): add routing', valid: false, rule: 'message-has-han' },
  { name: 'punctuation-only', message: 'feat(router): 123，。！', valid: false, rule: 'message-has-han' },
  { name: 'missing-angular-header', message: '新增三档路由', valid: false, rule: 'type-empty' },
  { name: 'unknown-type', message: 'unknown(router): 新增路由', valid: false, rule: 'type-enum' },
  { name: 'default-merge-ignore-disabled', message: "Merge branch 'main'", valid: false, rule: 'message-has-han' },
];

let failed = 0;
for (const test of cases) {
  const result = spawnSync('pnpm', ['exec', 'commitlint', '--config', config], {
    input: `${test.message}\n`, encoding: 'utf8', cwd: process.cwd(),
  });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  const accepted = result.status === 0;
  const passed = !result.error && result.status !== null
    && accepted === test.valid && (!test.rule || output.includes(test.rule));
  console.log(JSON.stringify({
    name: test.name, expectedAccepted: test.valid, actualExitCode: result.status,
    expectedRule: test.rule ?? null, passed, output: output.trim(),
    error: result.error?.message ?? null,
  }));
  if (!passed) failed++;
}
console.log(JSON.stringify({ total: cases.length, passed: cases.length - failed, failed }));
process.exitCode = failed ? 1 : 0;
