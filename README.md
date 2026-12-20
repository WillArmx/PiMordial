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

- `/pimordial`: muestra una vista rápida del directorio actual, estado de Git, tecnologías detectadas y posibles verificaciones.
- `/pimordial-review`: muestra el estado de Git y revisa por separado los cambios preparados y no preparados con `git diff --check`. Señala errores de espacios y marcadores de conflicto detectados por Git, sin ejecutar tests ni modificar archivos. Los archivos sin seguimiento o ignorados no se comprueban; Git puede agrupar directorios sin seguimiento. La salida es una instantánea, no sustituye una revisión del código, las pruebas o un análisis de seguridad.
- `pimordial_inspect`: herramienta equivalente disponible para el modelo. No ejecuta los scripts detectados. La detección examina hasta 10 000 entradas de la raíz, omite `package.json` si es un enlace simbólico y limita su tamaño; examina solo la raíz y no sustituye leer las instrucciones del proyecto.
- `/pimordial-audit [alcance]`: pide al modelo una revisión de código sin cambios, con hallazgos, evidencia y riesgos. Por defecto considera los cambios preparados, no preparados y archivos sin seguimiento. Ejemplo: `/pimordial-audit compatibilidad de API`.
- `/pimordial-verify [objetivo]`: pide al modelo que seleccione y ejecute verificaciones apropiadas para el objetivo, y separe resultados reales de comprobaciones no ejecutadas. Ejemplo: `/pimordial-verify registro de usuarios`.
- `/skill:engineering`: activa una guía concisa para investigar, implementar, verificar y entregar trabajos de ingeniería. Pi también puede seleccionar la habilidad cuando corresponda.

Las dos plantillas `/pimordial-audit` y `/pimordial-verify` se envían al modelo solo al invocarlas. Son instrucciones, no restricciones técnicas: el modelo dispone de las herramientas y permisos de Pi, puede equivocarse y la verificación puede ejecutar comandos del proyecto. Revisa sus acciones y usa aislamiento o permisos apropiados.

Los comandos sugeridos son orientativos: revísalos antes de ejecutarlos, ya que los scripts de proyectos pueden realizar cualquier acción. El estado de Git y los nombres de archivos pueden contener información sensible y se incluyen en el contexto cuando el modelo llama la herramienta. No se leen archivos `.env` ni el código fuente como parte del diagnóstico, aunque `package.json` sí se analiza para detectar scripts. No es una sandbox, un filtro de secretos ni una barrera de seguridad para Pi. La revisión de Git muestra nombres de archivos y diagnósticos, que también pueden contener información sensible. Omite las líneas de código de los diagnósticos, pero no garantiza la eliminación de secretos de nombres o mensajes. Estas operaciones usan Git y su configuración local: no son seguras para repositorios o configuraciones de Git no confiables.

## Pruebas

```sh
npm test
# Opcional: prueba instalación, carga por RPC y desinstalación con una instalación real de Pi
PI_BIN=/ruta/al/ejecutable/pi npm test
```

En Windows, proporciona la ruta al archivo JavaScript de Pi, no al lanzador `.cmd`. Ejemplo en PowerShell (ajusta la ruta según tu instalación): `$env:PI_BIN = "$env:APPDATA\npm\node_modules\@earendil-works\pi-coding-agent\dist\bundle\cli.js"; npm test`. También se admite el ejecutable de Pi en Unix. Los scripts de prueba ejecutan el archivo JS mediante Node, sin intermediación de un shell. Las pruebas usan directorios temporales; no requieren credenciales ni hacen llamadas a modelos. Las pruebas de integración necesitan que Pi ya esté instalado y se omiten si no se proporciona `PI_BIN`. Incluyen el registro y eliminación de las plantillas; no evalúan respuestas de modelos.

El flujo de CI está configurado para ejecutar las pruebas en Linux, Windows y macOS con Pi 1.10.0; consulta los resultados de GitHub Actions para saber si han pasado en cada plataforma. El flujo no prueba el doble clic en los instaladores de Windows.

## Ablación de carga

Para comparar carga de Pi base, extensión, habilidad y paquete completo sin usar modelos:

```sh
PI_BIN=/ruta/al/ejecutable/pi REPETITIONS=10 node eval/ablation.js > resultados.json
```

Consulta [resultados y limitaciones](docs/resultados/README.md). Se mide arranque y registro, no calidad de código, tokens ni resolución de tareas.

## Alcance y evolución

Consulta [investigación y plan de evaluación](docs/investigacion.md). Falta evaluar este paquete frente a Pi sin modificar y otros harnesses con los mismos modelos, tareas, presupuestos y repeticiones. No hay pruebas que garanticen mejores resultados para cualquier modelo o lenguaje. Las ejecuciones reales de modelos, la interfaz Windows y los scripts de doble clic requieren verificación en sus respectivos entornos.
