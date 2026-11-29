import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ENLACES_NAVEGACION } from '../src/data/navegacion.ts'

const DIRECTORIO = 'dist'
const documento = readFileSync(join(DIRECTORIO, 'index.html'))

// Pages resuelve cada directorio con su index.html; los assets del documento ya llevan la base de Vite.
for (const { destino } of ENLACES_NAVEGACION.filter((enlace) => enlace.destino.startsWith('/'))) {
  const directorio = join(DIRECTORIO, destino.slice(1))
  mkdirSync(directorio, { recursive: true })
  writeFileSync(join(directorio, 'index.html'), documento)
}
