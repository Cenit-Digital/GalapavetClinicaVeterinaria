import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { run, selectScope } from '../.harness/ci-scope.mjs'

const full = (reason) => ({ mode: 'full', reason, tests: [], families: [] })

export function hasTests(filter) {
  try {
    if (typeof filter !== 'string' || !/^src\/[A-Za-z0-9_./-]+$/.test(filter)
        || filter.split('/').includes('..') || fs.realpathSync(filter) !== path.resolve(filter)) return false
    const stat = fs.statSync(filter)
    if (stat.isFile()) return /\.test\.[cm]?[jt]sx?$/.test(filter)
    return stat.isDirectory() && fs.readdirSync(filter).some((name) => hasTests(path.join(filter, name)))
  } catch { return false }
}

function gitOutput(...args) {
  return execFileSync('git', args, { encoding: 'utf8' })
}

function productFiles(file) {
  return ['.ts', '.tsx'].map((ext) => file.replace(/\.test\.tsx?$/, ext))
}

function webTestScope(base, head) {
  const diff = gitOutput('diff', '--no-renames', '--name-status', '-z', base + '...' + head, '--').split('\0')
  diff.pop()
  const files = []
  for (let i = 0; i < diff.length; i += 2) {
    const file = diff[i + 1]
    if (!['A', 'M'].includes(diff[i]) || !/^src\/[\w./-]+\.test\.tsx?$/.test(file)) return full('unknown-path')
    files.push(file)
  }
  if (!files.length) return full('unknown-path')
  const config = JSON.parse(fs.readFileSync('scripts/ci-map.json', 'utf8'))
  const paths = [...new Set(files.flatMap((file) => [file, ...productFiles(file)]))]
  const regular = new Set(gitOutput('ls-tree', '-z', head, '--', ...paths).split('\0')
    .filter((entry) => /^100(?:644|755) blob /.test(entry)).map((entry) => entry.split('\t')[1]))
  const tests = new Set(config.smoke)
  for (const file of files) {
    const product = productFiles(file).filter((name) => regular.has(name))
    if (!regular.has(file) || !product.length) return full('unknown-path')
    if (selectScope(config, product, { event: 'pull_request', configPath: 'scripts/ci-map.json' }).reason === 'sensitive') return full('sensitive')
    const known = selectScope(config, [file], { event: 'pull_request', configPath: 'scripts/ci-map.json' })
    for (const test of known.tests) tests.add(test)
    tests.add(file)
  }
  return { mode: 'affected', reason: 'web-tests', tests: [...tests], families: [] }
}

export function plan(env = process.env) {
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_EVENT_NAME !== 'pull_request') return full('outside-pr')
  try {
    const { pull_request: pr } = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8'))
    if (!env.GITHUB_REPOSITORY || pr.base.ref !== 'main'
        || pr.base.repo.full_name !== env.GITHUB_REPOSITORY || pr.head.repo.full_name !== env.GITHUB_REPOSITORY) return full('invalid-context')
    let selected = run(['--event', 'pull_request', '--base', pr.base.sha, '--head', pr.head.sha, '--config', 'scripts/ci-map.json'])
    if (selected.reason === 'unknown-path') selected = webTestScope(pr.base.sha, pr.head.sha)
    if (selected.mode === 'affected' && (!selected.tests.length || !selected.tests.every(hasTests))) return full('missing-tests')
    return selected
  } catch { return full('invalid-context') }
}

export function gate(results) {
  if (!['full', 'affected'].includes(results?.scope?.outputs?.mode)) return false
  if (Object.values(results).some((job) => !['success', 'skipped'].includes(job.result))) return false
  const examples = results.scope.outputs.mode === 'full' ? 'success' : 'skipped'
  if (['python-example', 'node-example'].some((name) => results[name]?.result !== examples)) return false
  return ['scope', 'root-harness', 'e2e']
    .every((name) => results[name]?.result === 'success')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv[2] === '--gate') {
      if (!gate(JSON.parse(process.env.GALAPAVET_CI_RESULTS))) throw new Error('CI incompleta o con un control requerido sin éxito')
    } else {
      const selected = plan()
      if (process.argv[2] === '--github-output') fs.appendFileSync(process.env.GITHUB_OUTPUT, `mode=${selected.mode}\n`)
      else if (process.argv.length === 2) process.stdout.write(`${JSON.stringify(selected)}\n`)
      else throw new Error('Opción de CI desconocida')
    }
  } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1 }
}
