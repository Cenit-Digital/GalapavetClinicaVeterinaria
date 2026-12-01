Feature: CI selectiva de presentación con Pages protegido
  Como responsable de Galapavet quiero verificar correcciones pequeñas sin omitir el contrato público.

  Scenario: Estilos o tests conocidos de FAQ y galería
    Given un PR interno limitado a los archivos enumerados de una familia
    When el arnés calcula el diff real contra main
    Then ejecuta humo de contratos compartidos y los tests de la familia
    And se omiten los ejemplos y la suite E2E completa sigue siendo obligatoria

  Scenario: Datos, rutas o cobertura desconocida
    Given el diff de Pages #9, datos clínicos o una ruta sin clasificar
    When se calcula el alcance
    Then se ejecuta la suite completa
    And un filtro desaparecido o inválido también fuerza full global

  Scenario: Main y ejecución nocturna
    When se ejecuta main, cron o dispatch
    Then se ejecutan todas las pruebas del arnés
    And el reporte de main conserva una incidencia hasta recuperarse

  Scenario: Falla una puerta obligatoria
    Given los resultados de scope, raíz, ejemplos y E2E
    When uno falla, se cancela o se omite una puerta obligatoria para ese alcance
    Then el gate final impide la fusión

  Scenario: Publicación del cliente
    When se integra la selección de CI
    Then Pages conserva su publicación y comprobaciones
    And la regresión de entradas HTTP directas sigue ejecutándose

  Scenario: Un PR ordinario modifica una prueba web con producto asociado
    Given el PR cambia la prueba de navegación de campañas
    When se selecciona la batería afectada
    Then se ejecutan la prueba cambiada y el humo del sitio
    And la puerta exige que se omitan las dos mutaciones de ejemplo
    And ambas mutaciones deben pasar en la batería completa

  Scenario: Se conservan las verificaciones de cada integración
    Given tres pushes a main, dos ejecuciones nocturnas y dos actualizaciones de un mismo PR
    When GitHub agrupa las ejecuciones de Harness CI
    Then cada push y cada noche conserva su propio grupo
    And las dos actualizaciones del PR comparten grupo y la última cancela la anterior
    And las escrituras de incidencias del workflow permanecen serializadas

  Scenario: Se recupera la publicación de Pages en main
    Given un fallo del workflow de publicación en main
    When un intento posterior de Pages se completa correctamente
    Then se cierra su incidencia y un resultado retrasado del intento anterior se descarta
