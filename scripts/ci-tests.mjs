import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { plan, hasTests } from './ci-plan.mjs'

export function commandFor(selected) {
  return selected.mode === 'affected' && Array.isArray(selected.tests)
    && selected.tests.length > 0 && selected.tests.every(hasTests)
    ? ['pnpm', 'exec', 'vitest', 'run', ...selected.tests] : ['pnpm', 'run', 'test']
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const selected = plan()
  const [command, ...args] = commandFor(selected)
  process.stdout.write(`[CI] tests ${selected.mode} (${selected.reason}): ${args.join(' ')}\n`)
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.error) process.stderr.write(`${result.error.message}\n`)
  process.exitCode = result.status ?? 1
}
