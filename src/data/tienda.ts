/**
 * Catálogo de la tienda. Dos partes con orígenes distintos, a propósito:
 *
 * 1. `CATEGORIAS_TIENDA` — dato FIJO del cliente (`docs/datos-galapavet.md`
 *    §6): las cuatro categorías que Galapavet publica. A diferencia de
 *    `pagina_blog` (cuyas categorías derivan de `SERVICIOS`), aquí NO hay
 *    ninguna fuente de la que derivarlas: son un dominio distinto (categorías
 *    de tienda, no bloques clínicos), así que se declaran literales.
 * 2. `PRODUCTOS_DEMO` — contenido de catálogo bajo la Decisión 1(b) de
 *    `project-spec.md`: Galapavet no publica ni un producto ni un precio
 *    (`docs/datos-galapavet.md` §6/§9), así que estas ocho entradas son
 *    demostración, con "de ejemplo" en el propio nombre. Copiadas carácter a
 *    carácter de la tabla del Background de `features/pagina_tienda.feature`.
 *
 * `importeCentimos` se declara YA en céntimos enteros (nunca en euros/coma
 * flotante): es la única forma de que ningún cálculo posterior tenga que
 * parsear ni redondear un importe en euros. El comentario junto a cada valor
 * es la cifra en euros del Background, para trazabilidad humana.
 *
 * PENDIENTE (cabecera del `.feature`): las fotografías de producto son
 * rutas locales provisionales — el contrato solo exige que su origen sea
 * local (@s5); qué se ve en ellas queda a decisión de diseño, mismo
 * PENDIENTE que `src/data/campanas.ts`/`src/data/blog.ts`/`src/data/galeria.ts`.
 */
export interface ProductoDemo {
  readonly nombre: string
  readonly categoria: string
  readonly importeCentimos: number
  readonly imagen: string
}

export const CATEGORIAS_TIENDA: readonly string[] = ['Alimentación', 'Dietas', 'Antiparasitarios', 'Higiene', 'Accesorios', 'Paseo', 'Descanso', 'Juegos'] as const

export const PRODUCTOS_DEMO: readonly ProductoDemo[] = [
  {
    nombre: 'Pienso de ejemplo para perro adulto · 3 kg',
    categoria: 'Alimentación',
    importeCentimos: 1250, // 12,50 €
    imagen: '/img/tienda/pienso-perro-adulto.webp',
  },
  {
    nombre: 'Pienso de ejemplo para gato esterilizado · 1,5 kg',
    categoria: 'Alimentación',
    importeCentimos: 995, // 9,95 €
    imagen: '/img/tienda/pienso-gato-esterilizado.webp',
  },
  {
    nombre: 'Arnés de ejemplo talla M',
    categoria: 'Paseo',
    importeCentimos: 1875, // 18,75 €
    imagen: '/img/tienda/arnes-talla-m.webp',
  },
  {
    nombre: 'Correa de ejemplo de 2 m',
    categoria: 'Paseo',
    importeCentimos: 705, // 7,05 €
    imagen: '/img/tienda/correa-2m.webp',
  },
  {
    nombre: 'Cama de ejemplo talla M',
    categoria: 'Descanso',
    importeCentimos: 2499, // 24,99 €
    imagen: '/img/tienda/cama-talla-m.webp',
  },
  {
    nombre: 'Manta de ejemplo de 60 × 40 cm',
    categoria: 'Descanso',
    importeCentimos: 630, // 6,30 €
    imagen: '/img/tienda/manta-60x40.webp',
  },
  {
    nombre: 'Mordedor de ejemplo de caucho',
    categoria: 'Juegos',
    importeCentimos: 445, // 4,45 €
    imagen: '/img/tienda/mordedor-caucho.webp',
  },
  {
    nombre: 'Pelota de ejemplo con sonido',
    categoria: 'Juegos',
    importeCentimos: 315, // 3,15 €
    imagen: '/img/tienda/pelota-con-sonido.webp',
  },
  {
    nombre: 'Pienso de dieta de ejemplo · 2 kg',
    categoria: 'Dietas',
    importeCentimos: 1690,
    imagen: '/img/tienda/pienso-perro-adulto.webp',
  },
  {
    nombre: 'Pipeta antiparasitaria de ejemplo',
    categoria: 'Antiparasitarios',
    importeCentimos: 1120,
    imagen: '/img/tienda/pienso-gato-esterilizado.webp',
  },
  {
    nombre: 'Champú de ejemplo para mascotas',
    categoria: 'Higiene',
    importeCentimos: 750,
    imagen: '/img/tienda/manta-60x40.webp',
  },
  {
    nombre: 'Comedero de ejemplo',
    categoria: 'Accesorios',
    importeCentimos: 890,
    imagen: '/img/tienda/mordedor-caucho.webp',
  },
] as const satisfies readonly ProductoDemo[]
