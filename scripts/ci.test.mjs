import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync, execFileSync } from 'node:child_process'
import { report } from '../.harness/ci-report.mjs'
import { selectScope } from '../.harness/ci-scope.mjs'
import { plan, gate, hasTests } from './ci-plan.mjs'
import { commandFor } from './ci-tests.mjs'

const read = (file) => fs.readFileSync(file, 'utf8')
const map = () => JSON.parse(read('scripts/ci-map.json'))

test('FAQ y galería solo seleccionan presentación conocida y sus contratos compartidos', () => {
  for (const [changed, family, tests] of [
    ['src/components/Faq.module.scss', 'faq', ['src/components/Faq.test.tsx', 'src/components/Faq-logica.test.ts']],
    ['src/components/Galeria.module.scss', 'galeria', ['src/components/Galeria.test.tsx', 'src/components/Galeria-logica.test.ts']],
  ]) {
    const selected = selectScope(map(), [changed], { event: 'pull_request', configPath: 'scripts/ci-map.json' })
    assert.equal(selected.mode, 'affected'); assert.deepEqual(selected.families, [family])
    for (const file of [...map().smoke, ...tests]) assert.ok(selected.tests.includes(file), file)
    for (const file of ['src/artefacto-pages.test.ts', 'src/documento-github-pages.test.ts', 'src/lib/']) assert.ok(selected.tests.includes(file), file)
  }
})

test('rutas, contenido clínico, datos, CI y archivos nuevos siempre exigen full', () => {
  for (const file of ['tools/preparar-pages.ts', 'src/App.tsx', 'src/lib/site.ts', 'src/data/faq.ts', 'src/components/Faq-logica.ts', 'src/components/Faq.tsx', 'src/components/Nuevo.tsx', 'src/components/Nuevo.module.scss', 'public/404.html', '.github/workflows/deploy-pages.yml', 'scripts/ci-map.json']) {
    assert.equal(selectScope(map(), [file], { event: 'pull_request', configPath: 'scripts/ci-map.json' }).mode, 'full', file)
  }
})

test('el diff histórico completo de Pages #9 conserva la suite completa', () => {
  const cases = JSON.parse(read('scripts/ci-casos.json'))
  assert.ok(cases.some((row) => row.pr === 9))
  for (const row of cases) assert.equal(selectScope(map(), row.files, { event: 'pull_request', configPath: 'scripts/ci-map.json' }).mode, 'full', `PR #${row.pr}`)
})

test('main, nocturno, dispatch y contexto local ejecutan pnpm run test completo', () => {
  for (const event of ['push', 'schedule', 'workflow_dispatch', 'pull_request_target', undefined]) assert.equal(plan({ GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: event }).mode, 'full')
  assert.equal(plan({}).mode, 'full')
  assert.deepEqual(commandFor({ mode: 'full' }), ['pnpm', 'run', 'test'])
})

function fixture(action) {
  const root = process.cwd(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'galapavet-ci-'))
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim()
  try {
    const config = map()
    for (const name of ['scripts/ci-plan.mjs', 'scripts/ci-tests.mjs', 'scripts/ci-map.json', '.harness/ci-scope.mjs']) {
      const dest = path.join(dir, name); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(path.join(root, name), dest)
    }
    for (const filter of [...config.smoke, ...config.families.flatMap((f) => f.tests)]) {
      const file = path.join(dir, filter.endsWith('/') ? filter + 'fixture.test.ts' : filter)
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, 'export {}')
    }
    const css = path.join(dir, 'src/components/Faq.module.scss'); fs.mkdirSync(path.dirname(css), { recursive: true }); fs.writeFileSync(css, 'a')
    git('init', '-q'); git('config', 'user.name', 'Test'); git('config', 'user.email', 'test@example.org'); git('add', '.'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD')
    fs.writeFileSync(css, 'b'); git('add', '.'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD')
    const event = path.join(dir, 'event.json'); fs.writeFileSync(event, JSON.stringify({ pull_request: { base: { ref: 'main', sha: base, repo: { full_name: 'org/repo' } }, head: { sha: head, repo: { full_name: 'org/repo' } } } }))
    process.chdir(dir)
    action({ dir, env: { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'pull_request', GITHUB_REPOSITORY: 'org/repo', GITHUB_EVENT_PATH: event }, smoke: config.smoke[0] })
  } finally { process.chdir(root); fs.rmSync(dir, { recursive: true, force: true }) }
}

test('plan y salida de jobs usan el diff git real y los mismos filtros existentes', () => fixture(({ env, dir }) => {
  assert.equal(plan(env).mode, 'affected')
  const out = path.join(dir, 'output')
  const r = spawnSync(process.execPath, ['scripts/ci-plan.mjs', '--github-output'], { encoding: 'utf8', env: { ...process.env, ...env, GITHUB_OUTPUT: out } })
  assert.equal(r.status, 0, r.stderr); assert.equal(read(out), 'mode=affected\n')
  const json = spawnSync(process.execPath, ['scripts/ci-plan.mjs'], { encoding: 'utf8', env: { ...process.env, ...env } })
  assert.equal(json.status, 0, json.stderr); assert.equal(JSON.parse(json.stdout).mode, 'affected')
  const invalid = spawnSync(process.execPath, ['scripts/ci-plan.mjs', '--unknown'], { encoding: 'utf8', env: { ...process.env, ...env } })
  assert.equal(invalid.status, 1); assert.match(invalid.stderr, /Opción de CI desconocida/); assert.equal(invalid.stdout, '')
}))

test('un filtro desaparecido entre otros válidos cambia el plan global a full', () => fixture(({ env, smoke, dir }) => {
  fs.unlinkSync(smoke); assert.equal(plan(env).mode, 'full')
  const out = path.join(dir, 'output')
  const r = spawnSync(process.execPath, ['scripts/ci-plan.mjs', '--github-output'], { encoding: 'utf8', env: { ...process.env, ...env, GITHUB_OUTPUT: out } })
  assert.equal(r.status, 0, r.stderr); assert.equal(read(out), 'mode=full\n')
}))

test('contexto extranjero, payload ausente y diff inválido fallan hacia full', () => fixture(({ env }) => {
  for (const extra of [{ GITHUB_REPOSITORY: 'otro/repo' }, { GITHUB_ACTIONS: 'false' }, { GITHUB_EVENT_NAME: 'push' }, { GITHUB_EVENT_PATH: '/inexistente' }]) assert.equal(plan({ ...env, ...extra }).mode, 'full')
  const event = JSON.parse(read(env.GITHUB_EVENT_PATH)); event.pull_request.base.sha = '0'.repeat(40); fs.writeFileSync(env.GITHUB_EVENT_PATH, JSON.stringify(event)); assert.equal(plan(env).mode, 'full')
}))

test('argumentos vacíos, flags o filtros sin tests nunca reducen Vitest', () => {
  assert.deepEqual(commandFor({ mode: 'affected', tests: ['src/components/Faq.test.tsx'] }), ['pnpm', 'exec', 'vitest', 'run', 'src/components/Faq.test.tsx'])
  for (const tests of [[], ['--passWithNoTests'], ['src/no-existe.test.ts', 'src/components/Faq.test.tsx'], ['src/../src/components/Faq.test.tsx']]) assert.deepEqual(commandFor({ mode: 'affected', tests }), ['pnpm', 'run', 'test'])
  assert.equal(hasTests('src/no-existe/'), false)
})

test('el arnés local invoca realmente la suite unitaria separada de E2E y propaga su salida', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'galapavet-pnpm-'))
  const capture = path.join(dir, 'arguments')
  try {
    fs.writeFileSync(path.join(dir, 'pnpm'), '#!/bin/sh\nprintf "%s\\n" "$@" > "$CI_TEST_CAPTURE"\nexit "$CI_TEST_STATUS"\n', { mode: 0o755 })
    for (const status of [0, 7]) {
      const r = spawnSync(process.execPath, ['.harness/harness.mjs', 'test'], { encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'false', GITHUB_EVENT_NAME: '', CI_TEST_CAPTURE: capture, CI_TEST_STATUS: String(status), PATH: `${dir}:${process.env.PATH}` } })
      assert.equal(r.status, status, r.stderr)
      assert.deepEqual(read(capture).trim().split('\n'), ['run', 'test'])
      assert.ok(!r.stdout.includes('test:e2e'))
      assert.ok(r.stdout.includes('[CI] tests full (outside-pr): run test\n'))
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

function results(mode = 'affected') { return Object.fromEntries(['scope', 'root-harness', 'python-example', 'node-example', 'e2e'].map((name) => [name, { result: 'success', outputs: { mode } }])) }
test('los ejemplos solo se omiten en una batería afectada y el producto sigue siendo obligatorio', () => {
  for (const mode of ['full', 'affected']) {
    const data = results(mode)
    for (const name of ['python-example', 'node-example']) data[name].result = mode === 'full' ? 'success' : 'skipped'
    assert.equal(gate(data), true, mode)
    for (const name of Object.keys(data)) {
      for (const state of ['failure', 'cancelled', 'unknown']) {
        assert.equal(gate({ ...data, [name]: { ...data[name], result: state } }), false, name)
      }
      const wrong = data[name].result === 'success' ? 'skipped' : 'success'
      assert.equal(gate({ ...data, [name]: { ...data[name], result: wrong } }), false, name)
    }
  }
  assert.equal(gate({}), false)
  assert.equal(gate({ ...results(), scope: { result: 'success', outputs: { mode: 'unknown' } } }), false)
})

test('un PR de pruebas web ejecuta exactamente los ficheros cambiados y el humo', () => fixture(({ env, dir }) => {
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim()
  const file = 'src/pages/PaginaCampanas.test.tsx'
  fs.mkdirSync('src/pages', { recursive: true })
  fs.writeFileSync('src/pages/PaginaCampanas.tsx', 'export {}')
  fs.writeFileSync(file, 'export {}')
  git('add', '.'); git('commit', '-qm', 'producto')
  const base = git('rev-parse', 'HEAD')
  const event = JSON.parse(read(env.GITHUB_EVENT_PATH))
  event.pull_request.base.sha = base
  function evaluate() {
    git('add', '-A', '--', 'src'); git('commit', '-qm', 'cambio')
    event.pull_request.head.sha = git('rev-parse', 'HEAD')
    fs.writeFileSync(env.GITHUB_EVENT_PATH, JSON.stringify(event))
    return plan(env)
  }
  fs.appendFileSync(file, '// modificación')
  const selected = evaluate()
  assert.equal(selected.mode, 'affected')
  assert.deepEqual(new Set(selected.tests), new Set([...map().smoke, file]))
  fs.writeFileSync('src/pages/PaginaCampanas.test.ts', 'export {}')
  const added = evaluate()
  assert.equal(added.mode, 'affected')
  assert.ok(added.tests.includes('src/pages/PaginaCampanas.test.ts'))
  fs.writeFileSync('src/App.tsx', 'export {}')
  assert.equal(evaluate().mode, 'full')
  fs.unlinkSync('src/App.tsx')
  fs.writeFileSync('src/pages/PaginaCampanas.tsx', 'export const page = true')
  assert.equal(evaluate().mode, 'full')
  fs.writeFileSync('src/pages/PaginaCampanas.tsx', 'export {}')
  fs.writeFileSync('src/pages/Huerfano.test.tsx', 'export {}')
  assert.equal(evaluate().mode, 'full')
  fs.unlinkSync('src/pages/Huerfano.test.tsx')
  fs.unlinkSync(file)
  assert.equal(evaluate().mode, 'full')
}))

test('gate CLI devuelve el resultado exigido por los jobs', () => {
  for (const [data, code] of [[results('full'), 0], [{}, 1]]) {
    const r = spawnSync(process.execPath, ['scripts/ci-plan.mjs', '--gate'], { encoding: 'utf8', env: { ...process.env, GALAPAVET_CI_RESULTS: JSON.stringify(data) } }); assert.equal(r.status, code, r.stderr)
  }
})

test('solo se importan seis componentes CI oficiales con sus bytes publicados', () => {
  const metadata = JSON.parse(read('scripts/ci-template.json'))
  assert.equal(metadata.repository, 'https://github.com/Cenit-Digital/TemplateSSDUncleBob.git')
  assert.equal(metadata.commit, '281473726c51607b7179428a22739b179e4753d8')
  assert.deepEqual(metadata.fileCommits, { '.harness/ci-report.mjs': '2d984d8e512bd57f8c7ec8579613d5b03710f8ab' })
  assert.equal(metadata.ref, 'v0.7.0'); assert.equal(Object.keys(metadata.files).length, 6)
  assert.deepEqual(Object.keys(metadata.files).toSorted(), ['.harness/ci-map.schema.json', '.harness/ci-report.mjs', '.harness/ci-scope.mjs', '.harness/examples/ci-map.json', '.harness/examples/ci-selective.yml', 'docs/ci-selectiva.md'])
  for (const [file, digest] of Object.entries(metadata.files)) assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'), digest, file)
})

test('CI conserva los runners públicos, ejemplos, E2E completo y cron de main', () => {
  assert.equal(JSON.parse(read('harness.config.json')).commands.test, 'node scripts/ci-tests.mjs')
  const ci = read('.github/workflows/harness-ci.yml')
  for (const fragment of ['needs: scope', 'fetch-depth: 0', 'cron: "43 3 * * *"', 'if: always()', 'node scripts/ci-plan.mjs --gate', 'pnpm run test:e2e', 'node .harness/ci-report.mjs', 'issues: write', 'mutate src/notes.py', 'mutate src/notes.mjs']) assert.ok(ci.includes(fragment), fragment)
  assert.ok(!ci.includes('cenit-runners')); for (const job of ['python-example', 'node-example']) {
    const block = ci.split('  ' + job + ':')[1].split(/\n  [a-z][\w-]*:/)[0]
    assert.ok(block.includes('needs: scope'))
    assert.ok(block.includes("if: needs.scope.outputs.mode == 'full'"))
  }
  assert.ok(read('playwright.config.ts').includes("testDir: './tests/e2e'")); assert.ok(fs.existsSync('tests/e2e/pages-http.spec.ts'))
})

test('Pages mantiene publicación en main, sus permisos, build y verificación antes de subir dist', () => {
  const deploy = read('.github/workflows/deploy-pages.yml')
  for (const text of ['branches: [main]', 'workflow_dispatch:', 'pages: write', 'id-token: write', 'cancel-in-progress: false', 'needs: build', 'path: dist', 'node .harness/harness.mjs init', 'actions/deploy-pages@']) assert.ok(deploy.includes(text), text)
  assert.ok(!deploy.includes('pull_request:'))
  assert.ok(deploy.indexOf('node .harness/harness.mjs init') < deploy.indexOf('actions/upload-pages-artifact@'))
})

test('cada push y cada noche conserva su ejecución, los commits del mismo PR se sustituyen', () => {
  const workflow = fs.readFileSync('.github/workflows/harness-ci.yml', 'utf8')
  const concurrencia = workflow.match(/^concurrency:\n((?:  [^\n]+\n)+)/m)?.[1]
  assert.ok(concurrencia)
  assert.match(concurrencia, /^  cancel-in-progress: \$\{\{ github.event_name == 'pull_request' \}\}$/m)
  const expresion = concurrencia.match(/^  group: (.+)$/m)[1]
  function grupo(evento, ejecucion, pr) {
    const identidad = expresion
      .replace('${{ github.event_name }}', evento)
      .replace('${{ github.event.pull_request.number || github.run_id }}', String(pr ?? ejecucion))
      .replace('${{ github.event.pull_request.number || github.ref }}', String(pr ?? 'refs/heads/main'))
    assert.ok(!identidad.includes('${{'), 'Expresión de concurrencia sin verificar: ' + expresion)
    return identidad
  }
  const integraciones = [101, 102, 103].map((id) => grupo('push', id))
  const noches = [104, 105].map((id) => grupo('schedule', id))
  assert.equal(new Set([...integraciones, ...noches]).size, 5)
  assert.equal(grupo('pull_request', 200, 101), grupo('pull_request', 201, 101))
  assert.notEqual(grupo('pull_request', 200, 101), grupo('pull_request', 201, 102))
  assert.ok(!integraciones.includes(grupo('pull_request', 200, 101)))
  const reportero = workflow.split(/^  report-main:$/m)[1]
  assert.match(reportero, /    concurrency:\n      group: ci-report-\$\{\{ github.workflow \}\}\n      cancel-in-progress: false/)
})

test('el arnés usa una revisión inmutable de setup-node y conserva Node 22 sin caché automática', () => {
  const workflow = read('.github/workflows/harness-ci.yml')
  const steps = [...workflow.matchAll(/^      - uses: actions\/setup-node@(.*)\n((?:        [^\n]*\n)*)/gm)]
  assert.ok(steps.length > 0)
  for (const [, ref, inputs] of steps) {
    assert.match(ref, /^[a-f0-9]{40} # v\d+\.\d+\.\d+$/)
    assert.match(inputs, /^          node-version: "22"$/m)
    assert.match(inputs, /^          package-manager-cache: false$/m)
  }
})

test('Pages comunica el resultado de main desde un runner público con permisos limitados', () => {
  const producer = read('.github/workflows/deploy-pages.yml').match(/^name: (.+)$/m)[1]
  const workflow = read('.github/workflows/incidencias-ci.yml')
  assert.ok(workflow.includes(`    workflows: ['${producer}']`))
  for (const fragment of ['types: [completed]', 'branches: [main]', "workflow_run.event == 'push'", 'workflow_run.head_repository.full_name == github.repository', 'permissions: {}', 'contents: read', 'actions: read', 'issues: write', 'persist-credentials: false', 'node .harness/ci-report.mjs']) {
    assert.ok(workflow.includes(fragment), fragment)
  }
  assert.deepEqual([...workflow.matchAll(/^    runs-on: (.+)$/gm)].map((match) => match[1]), ['ubuntu-latest'])
  assert.doesNotMatch(workflow, /pull_request_target|workflow_run\.head_sha|pages: write|id-token: write/)
})

test('un fallo de Pages conserva una incidencia y un intento vencido no revierte la recuperación', async () => {
  const repo = 'org/web'
  const repository = { full_name: repo }
  const run = { workflow_id: 7, name: 'Deploy a GitHub Pages', event: 'push', head_branch: 'main', repository, head_repository: repository, run_number: 10, run_attempt: 1 }
  const issues = []
  const writes = []
  const api = async (method, route, body) => {
    if (method === 'GET') {
      if (route.endsWith('/actions/runs/99')) return run
      if (route.includes('/actions/workflows/7/runs?')) return { workflow_runs: [] }
      if (route.includes('/issues?')) return issues
      if (route.endsWith('/labels/harness-ci')) return {}
    }
    writes.push(method)
    if (method === 'POST' && route.endsWith('/issues')) {
      issues.push({ ...body, number: 1, state: 'open' })
      return issues[0]
    }
    if (method === 'PATCH' && route.endsWith('/issues/1')) return Object.assign(issues[0], body)
    throw Error(`Petición inesperada: ${method} ${route}`)
  }
  const send = async (status, attempt) => (await report({
    repo, token: 'test', event: run.event, branch: run.head_branch, workflow: run.name, status,
    attempt, runUrl: 'https://github.com/org/web/actions/runs/99',
  }, api)).action
  assert.equal(await send('failure', 1), 'created')
  assert.equal(await send('failure', 1), 'unchanged')
  run.run_attempt = 2
  assert.equal(await send('success', 2), 'closed')
  assert.equal(await send('failure', 1), 'stale')
  assert.equal(issues.length, 1)
  assert.equal(issues[0].state, 'closed')
  assert.deepEqual(writes, ['POST', 'PATCH'])
})
