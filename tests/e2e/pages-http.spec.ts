import { createServer, type Server } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { test, expect } from 'playwright/test'

const BASE = '/GalapavetClinicaVeterinaria/'
const DIST = join(process.cwd(), 'dist')
const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
}
let servidor: Server
let origen: string

// Sin fallback SPA: una ruta ausente responde 404 aunque Vite preview la sirviera como index.html.
test.beforeAll(async () => {
  servidor = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    try {
      if (!url.pathname.startsWith(BASE)) throw new Error('Fuera de la base')
      let fichero = join(DIST, decodeURIComponent(url.pathname.slice(BASE.length)))
      if (fichero !== DIST && !fichero.startsWith(DIST + '/')) throw new Error('Fuera del artefacto')
      if ((await stat(fichero)).isDirectory()) {
        if (!url.pathname.endsWith('/')) {
          res.writeHead(301, { location: url.pathname + '/' + url.search })
          res.end()
          return
        }
        fichero = join(fichero, 'index.html')
      }
      const cuerpo = await readFile(fichero)
      res.writeHead(200, { 'content-type': TIPOS[extname(fichero)] ?? 'application/octet-stream' })
      res.end(cuerpo)
    } catch {
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' })
      res.end(await readFile(join(DIST, '404.html')))
    }
  })
  await new Promise<void>((resolve) => servidor.listen(0, '127.0.0.1', resolve))
  const direccion = servidor.address()
  if (!direccion || typeof direccion === 'string') throw new Error('Servidor estático sin puerto')
  origen = `http://127.0.0.1:${direccion.port}`
})

test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => servidor.close((error) => error ? reject(error) : resolve()))
})

for (const [ruta, nombre] of [['campanas', 'Campañas'], ['blog', 'Blog'], ['tienda', 'Tienda']] as const) {
  test(`INFRA-32 ${ruta}: HTTP 200 directo, recarga, recursos y navegación de portada`, async ({ page }) => {
    const errores: string[] = []
    const recursos: number[] = []
    page.on('pageerror', (error) => errores.push(error.message))
    page.on('console', (mensaje) => {
      if (mensaje.type() === 'error' || mensaje.type() === 'warning') errores.push(mensaje.text())
    })
    page.on('response', (respuesta) => {
      if (respuesta.url().includes(`${BASE}assets/`)) recursos.push(respuesta.status())
      if (respuesta.url().startsWith(origen) && respuesta.status() >= 400) errores.push(`HTTP ${respuesta.status()} ${respuesta.url()}`)
    })
    const respuesta = await page.goto(`${origen}${BASE}${ruta}?origen=infra32#contenido-principal`)
    expect(respuesta?.status()).toBe(200)
    await expect(page.locator('main h1')).toBeVisible()
    const titulo = await page.locator('main h1').innerText()
    await expect(page.locator('header').getByRole('link', { name: nombre, exact: true })).toHaveAttribute('aria-current', 'page')
    const url = new URL(page.url())
    expect(url.pathname).toBe(`${BASE}${ruta}/`)
    expect(url.search).toBe('?origen=infra32')
    expect(url.hash).toBe('#contenido-principal')
    expect((await page.reload())?.status()).toBe(200)
    await expect(page.locator('main h1')).toHaveText(titulo)
    expect((await page.goto(origen + BASE))?.status()).toBe(200)
    await page.locator('header').getByRole('link', { name: nombre, exact: true }).click()
    await expect(page.locator('main h1')).toHaveText(titulo)
    await page.waitForLoadState('networkidle')
    expect(recursos.length).toBeGreaterThan(0)
    expect(recursos.every((estado) => estado === 200)).toBe(true)
    expect(errores).toEqual([])
  })
}

test('INFRA-32 una URL inexistente conserva HTTP 404', async ({ request }) => {
  const respuesta = await request.get(`${origen}${BASE}ruta-inexistente-infra32`)
  expect(respuesta.status()).toBe(404)
})
