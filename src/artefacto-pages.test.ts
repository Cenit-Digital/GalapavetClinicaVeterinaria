import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { join } from 'node:path'

const DIST = join(process.cwd(), 'dist')

describe('INFRA-32 las rutas del menú tienen una entrada HTML estática', () => {
  it.each(['campanas', 'blog', 'tienda'])('%s sirve el mismo documento y recursos que la portada', (ruta) => {
    const portada = readFileSync(join(DIST, 'index.html'), 'utf8')
    const pagina = readFileSync(join(DIST, ruta, 'index.html'), 'utf8')
    expect(pagina).toBe(portada)
    expect(pagina).toMatch(/src="\/GalapavetClinicaVeterinaria\/assets\//)
  })

  it('conserva la página 404 y no genera una entrada para una ruta inexistente', () => {
    expect(readFileSync(join(DIST, '404.html'), 'utf8')).toBe(
      readFileSync(join(process.cwd(), 'public/404.html'), 'utf8'),
    )
    expect(existsSync(join(DIST, 'ruta-inexistente-infra32/index.html'))).toBe(false)
  })
})
