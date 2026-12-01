# CI selectiva de Galapavet

`scripts/ci-plan.mjs` calcula el alcance con el selector oficial de TemplateSSDUncleBob v0.7.0 y el mapa
`scripts/ci-map.json`. Los estilos y tests enumerados de FAQ y galería conservan las pruebas de su familia. Los PR internos que solo añaden o modifican tests de `src/` con un módulo TypeScript asociado y sin rutas sensibles ejecutan el humo, esos tests y los contratos de las familias afectadas. Sus componentes
y lógica de contenido, datos del cliente, rutas, Pages, dependencias y cualquier archivo desconocido conservan la suite
completa. #9 (enlaces directos) y #7 (arnés) son casos históricos completos de `scripts/ci-casos.json`.

El humo incluye los tests raíz, con la regresión del artefacto Pages, el documento de GitHub Pages y los enlaces, además
de todos los contratos de `src/lib/`, `src/styles/` y `src/data/`. Los directorios incluyen automáticamente sus nuevos
tests. Cada familia añade los tests reales del componente y su lógica. Así se mantienen también los lectores de estilos,
colores, inventario y accesibilidad compartidos. Una ruta de test que desaparece o un filtro inválido fuerza full en el
plan global; el runner no admite flags ni una selección proporcionada desde el entorno.

Fuera de un PR interno contra main se ejecuta `pnpm run test` completo, incluidos main, dispatch y el cron de las
03:43 UTC. GitHub puede retrasar el cron. El build anterior a init se conserva porque los tests leen el artefacto real.
La configuración y el umbral de Stryker del producto no cambian.

Los jobs nuevos y existentes de Harness CI usan `ubuntu-latest`. Los ejemplos Python y Node ejecutan sus mutaciones en la batería completa. La puerta exige que ambos se omitan cuando el alcance es parcial. E2E ejecuta la suite Playwright existente completa en ambas vías, con el artefacto de producción y la
regresión HTTP de enlaces directos; los PR nunca consumen runners del servidor. El gate con `always()` exige todos estos
controles y rechaza fallos, cancelaciones o saltos de un control requerido. El reportero oficial tiene escritura de issues
solo en su job de main y conserva una incidencia por workflow hasta la recuperación.

El observador de Pages escucha el resultado de cada publicación por push a main y ejecuta el reportero en un runner público. Un fallo abre o actualiza su incidencia y la recuperación la cierra. El reportero usa el intento original de la publicación para descartar avisos retrasados.

## Importación parcial de la plantilla

El arnés anterior tiene derivas ajenas a esta tarea. Se ejecutó el actualizador oficial en una copia temporal y se
importaron únicamente seis componentes de CI, cotejando además sus bytes con el tag publicado. La procedencia y los
SHA256 están en `scripts/ci-template.json`; las pruebas comprueban esos seis archivos sin redefinir el resto del arnés ni
su manifiesto. El campo `fileCommits` recoge las revisiones posteriores de archivos individuales, incluido el reportero con el control del intento de origen. La actualización completa se sigue por separado en INFRA-35. No se afirma que todo el arnés esté actualizado.

`deploy-pages.yml` conserva sus triggers, permisos, pasos y dependencias. Este cambio no modifica la web, sus datos ni el
despliegue del cliente. La comprobación E2E de Harness añade una puerta al PR; la publicación existente continúa con sus
controles previos.
