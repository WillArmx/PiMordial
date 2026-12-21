# PiMordial

Una base ligera de mejoras para [Pi coding agent](https://github.com/badlogic/pi-mono): un paquete nativo, independiente del proveedor y sin dependencias de ejecución adicionales. Esta versión es un punto de partida, no una demostración de superioridad frente a otros harnesses.

## Requisitos e instalación en Windows

1. Instala Pi y Node.js 22.19 o posterior; comprueba que `pi --version` funcione en una terminal. Consulta la documentación de la versión de Pi instalada para sus requisitos.
2. Descarga **el repositorio completo** y descomprímelo en una carpeta permanente (no directamente desde el ZIP).
3. Haz doble clic en `Instalar.bat`. Reinicia Pi o usa `/reload`.
4. Para quitarlo, ejecuta `Desinstalar.bat` desde la misma carpeta y reinicia Pi o usa `/reload`. El desinstalador no borra tus archivos ni el paquete.

La instalación utiliza la ruta local mediante `pi install`; Pi carga el paquete desde esa carpeta, por lo que no debes moverla ni borrarla mientras esté instalado. Si la mueves, elimina primero la ruta antigua con `pi remove <ruta-antigua>` e instala la nueva. El instalador modifica la configuración global de paquetes de Pi, no instala Pi ni configura proveedores o credenciales.

En macOS/Linux o desde una terminal, estando en esta carpeta:

```sh
pi install "$(pwd)"
# Para desinstalar, desde la misma carpeta:
pi remove "$(pwd)"
```

`pi list` permite comprobar los paquetes configurados. Las extensiones de Pi tienen los permisos del usuario: revisa el código antes de instalar cualquier paquete.

## Uso

- `/pimordial [subdirectorio]`: muestra una vista rápida del directorio actual o un subproyecto, estado de Git, tecnologías detectadas y posibles verificaciones. Ejemplo: `/pimordial packages/api`.
- `/pimordial-review`: muestra el estado de Git y revisa por separado los cambios preparados y no preparados con `git diff --check`. Señala errores de espacios y marcadores de conflicto detectados por Git, sin ejecutar tests ni modificar archivos. Los archivos sin seguimiento o ignorados no se comprueban; Git puede agrupar directorios sin seguimiento. La salida es una instantánea, no sustituye una revisión del código, las pruebas o un análisis de seguridad.
- `pimordial_diff_check`: herramienta para que el modelo compruebe el estado de Git y los errores que detecta `git diff --check` en cambios preparados y no preparados. No ejecuta tests ni revisa archivos sin seguimiento; sus resultados pueden incluir nombres de archivos sensibles.
- `pimordial_inspect`: herramienta equivalente disponible para el modelo. No ejecuta los scripts detectados. Detecta scripts comunes de Node y ofrece candidatos para Rust, Go, Maven, Gradle, .NET y Python; acepta un parámetro opcional `path` relativo al directorio de trabajo y examina hasta 10 000 entradas del directorio seleccionado, omite `package.json` si es un enlace simbólico y limita su tamaño; no recorre subdirectorios automáticamente y no sustituye leer las instrucciones del proyecto. En subproyectos sin lockfile o gestor declarado, pide comprobar el gestor del workspace en vez de asumir npm.
- `/pimordial-build [objetivo]`: activa una guía optativa para concretar criterios de aceptación, implementar y contrastar el resultado con escenarios normales, límites y fallos. Ejemplo: `/pimordial-build pantalla de registro accesible`. Adapta el esfuerzo y la tecnología al proyecto; no garantiza resultados.
- `/pimordial-audit [alcance]`: pide al modelo una revisión de código sin cambios, con hallazgos, evidencia y riesgos. Por defecto considera los cambios preparados, no preparados y archivos sin seguimiento. Ejemplo: `/pimordial-audit compatibilidad de API`.
- `/pimordial-verify [objetivo]`: pide al modelo que seleccione y ejecute verificaciones apropiadas para el objetivo, y separe resultados reales de comprobaciones no ejecutadas. Ejemplo: `/pimordial-verify registro de usuarios`.
- `/skill:interface-craft`: guía específica para diseñar, implementar y verificar interfaces responsivas y accesibles. No garantiza conformidad ni reemplaza pruebas visuales o manuales.
- `/skill:engineering`: activa una guía concisa para investigar, implementar, verificar y entregar trabajos de ingeniería. Pi también puede seleccionar la habilidad cuando corresponda.

Las plantillas `/pimordial-build`, `/pimordial-audit` y `/pimordial-verify` se envían al modelo solo al invocarlas. Son instrucciones, no restricciones técnicas: el modelo dispone de las herramientas y permisos de Pi, puede equivocarse y la verificación puede ejecutar comandos del proyecto. Revisa sus acciones y usa aislamiento o permisos apropiados.

Los comandos sugeridos son orientativos: revísalos antes de ejecutarlos, ya que los scripts de proyectos pueden realizar cualquier acción. El estado de Git y los nombres de archivos pueden contener información sensible y se incluyen en el contexto cuando el modelo llama la herramienta. No se leen archivos `.env` ni el código fuente como parte del diagnóstico, aunque `package.json` sí se analiza para detectar scripts. No es una sandbox, un filtro de secretos ni una barrera de seguridad para Pi. La revisión de Git muestra nombres de archivos y diagnósticos, que también pueden contener información sensible. Omite las líneas de código de los diagnósticos, pero no garantiza la eliminación de secretos de nombres o mensajes. Git puede mostrar el estado del repositorio completo, incluso al inspeccionar un subdirectorio. Los controles de ruta y de enlaces reducen errores accidentales, pero no ofrecen aislamiento frente a cambios concurrentes del sistema de archivos. Estas operaciones usan Git y su configuración local: no son seguras para repositorios o configuraciones de Git no confiables.

## Pruebas

```sh
npm test
# Opcional: prueba instalación, carga por RPC y desinstalación con una instalación real de Pi
PI_BIN=/ruta/al/ejecutable/pi npm test
```

En Windows, proporciona la ruta al archivo JavaScript de Pi, no al lanzador `.cmd`. Ejemplo en PowerShell (ajusta la ruta según tu instalación): `$env:PI_BIN = "$env:APPDATA\npm\node_modules\@earendil-works\pi-coding-agent\dist\bundle\cli.js"; npm test`. También se admite el ejecutable de Pi en Unix. Los scripts de prueba ejecutan el archivo JS mediante Node, sin intermediación de un shell. Las pruebas usan directorios temporales; no requieren credenciales ni hacen llamadas a modelos. Las pruebas de integración necesitan que Pi ya esté instalado y se omiten si no se proporciona `PI_BIN`. Incluyen el registro y eliminación de las plantillas; no evalúan respuestas de modelos.

El flujo de CI está configurado para ejecutar las pruebas en Linux, Windows y macOS con Pi 1.10.0; consulta los resultados de GitHub Actions para saber si han pasado en cada plataforma. Una ejecución anterior de CI pasó en Linux y macOS, pero falló en Windows por dos casos de finales de línea; se añadieron correcciones y pruebas de regresión. Comprueba la ejecución más reciente para conocer el estado actual. El flujo no prueba el doble clic en los instaladores de Windows.

## Ablación de carga

Para comparar carga de Pi base, extensión, habilidad y paquete completo sin usar modelos:

```sh
PI_BIN=/ruta/al/ejecutable/pi REPETITIONS=10 node eval/ablation.js > resultados.json
```

Consulta [resultados y limitaciones](docs/resultados/README.md). Se mide arranque y registro, no calidad de código, tokens ni resolución de tareas.

## Evaluación exploratoria de tareas

`eval/task-suite` compara Pi base, solo extensión, solo habilidades y ambas usando tres tareas públicas pequeñas de JavaScript/Python. Registra cada intento como aprobado, fallido o error, duración y uso de tokens cuando Pi lo informa. Incluye un caso donde no se debe modificar un archivo ya correcto. Los verificadores y tareas están en este repositorio: no son secretos ni representan proyectos reales, interfaces, todos los lenguajes o una evaluación resistente a trampas.

**Seguridad y coste:** el agente puede ejecutar comandos y el verificador ejecuta código generado con los permisos del proceso. Los directorios temporales no son una sandbox y el límite de tiempo no garantiza detener procesos descendientes. Ejecuta únicamente en una máquina o contenedor desechable adecuadamente aislado, con acceso de red y credenciales mínimas. Las solicitudes al modelo pueden generar cargos; no se aplica límite de gasto ni de tokens.

Con Pi y Python 3.8+ instalados, y un proveedor configurado en Pi dentro de ese entorno:

```sh
PI_BIN=/ruta/al/ejecutable/pi node eval/task-suite/run.js \
  --allow-agent-execution --model proveedor/modelo --repeats 1 > resultados.json
```

En Windows, `PI_BIN` debe apuntar al archivo JavaScript de Pi, como en la sección Pruebas. Se hacen 12 intentos por repetición y se pueden ajustar `--repeats` (1–10) y `--timeout-seconds` (10–1800, por intento). Se usa el mismo modelo en cada variante, pero la configuración global de Pi y el proveedor pueden influir. `--offline` desactiva operaciones de arranque de Pi, no la llamada al modelo. El informe no contiene transcripciones, y no calcula coste. Configura la autenticación directamente en Pi; no compartas credenciales ni subas resultados sensibles.

Se han validado los verificadores y el circuito con un agente simulado, no con un modelo real. Para conclusiones sobre calidad se necesitan tareas privadas, aislamiento verificable, suficientes repeticiones, presupuestos equivalentes y revisión independiente.

## Alcance y evolución

Consulta [investigación y plan de evaluación](docs/investigacion.md). Falta evaluar este paquete frente a Pi sin modificar y otros harnesses con los mismos modelos, tareas, presupuestos y repeticiones. No hay pruebas que garanticen mejores resultados para cualquier modelo o lenguaje. Las ejecuciones reales de modelos, la interfaz Windows y los scripts de doble clic requieren verificación en sus respectivos entornos.
