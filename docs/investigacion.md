# Investigación y evaluación

Consulta: 20 de diciembre de 2026. Se priorizaron fuentes primarias y características verificables. Los resultados de investigaciones sobre otros sistemas no demuestran que PiMordial mejore el rendimiento.

## Hallazgos y decisiones

- [Documentación de paquetes de Pi](https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/docs/packages.md) y [extensiones](https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/docs/extensions.md): Pi ya ofrece herramientas, habilidades y gestión de paquetes. Integrar por esa vía evita duplicar el agente y permite desinstalar. Las extensiones ejecutan código con permisos del usuario.
- [SWE-agent: interfaz agente-computadora](https://github.com/SWE-agent/SWE-agent/blob/main/docs/background/aci.md): interfaces y resultados legibles importan. Se eligió un diagnóstico acotado y explícito, sin leer recursivamente un repositorio completo ni ejecutar verificaciones por sorpresa.
- [HarnessTax, Pan et al.](https://arxiv.org/abs/2612.05657): en los modelos y benchmarks analizados, el costo del harness varió considerablemente y muchos contrastes de tasa de éxito no fueron estadísticamente detectables; esto no demuestra equivalencia universal. Por eso no se agregaron subagentes automáticos ni instrucciones extensas por defecto sin medir su beneficio.
- [SWE-bench](https://github.com/SWE-bench/SWE-bench): evalúa parches frente a problemas reales y ofrece verificación reproducible. Los benchmarks públicos no cubren toda la experiencia de producto ni garantizan generalización.

Se consideraron tres enfoques: reemplazar el agente completo, instalar una gran colección de extensiones de terceros, o construir un paquete nativo pequeño. Se eligió el tercero por compatibilidad, trazabilidad y reversibilidad; herramientas adicionales deben justificar su coste y mantenimiento con evidencia.

- [FixedBench: Coding Agents Don't Know When to Act](https://arxiv.org/abs/2605.07769): los agentes evaluados a veces modifican código que ya resuelve el problema. La habilidad pide comprobar tanto casos resueltos como correcciones parciales; esto es una intervención razonable, no una mejora medida.
- [RPC de Pi](https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/docs/rpc.md): el protocolo distingue aceptación del prompt de finalización; las pruebas esperan el resultado real de la herramienta.
- [Auditoría de SWE-bench Verified de OpenAI](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/): informa problemas de especificación y contaminación en la muestra auditada, no en necesariamente todos los casos. Complementar benchmarks con tareas privadas y revisión de tests y trayectorias.

- [Git diff](https://git-scm.com/docs/git-diff) documenta que el índice y el árbol de trabajo son comparaciones distintas, y que `--check` identifica determinados errores de espacios y marcadores de conflicto. `/pimordial-review` comprueba ambos por separado; no evalúa archivos sin seguimiento ni sustituye tests.
- [GitHub: ayudar a revisar cambios](https://docs.github.com/en/pull-requests/concepts/helping-others-review-your-changes) recomienda revisar el diff y las comprobaciones antes de solicitar revisión. El nuevo comando facilita una inspección preliminar sin alterar los cambios existentes.

- [Plantillas de prompts de Pi](https://github.com/badlogic/pi-mono/blob/main/packages/coding-agent/docs/prompt-templates.md): las plantillas se expanden solo al invocarlas y aceptan argumentos. Se añadieron flujos optativos de revisión y verificación en vez de ampliar permanentemente las instrucciones globales.
- [OWASP: prevención de inyección de prompts](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html): instrucciones en contenido externo pueden desviar al agente y la separación textual no constituye una barrera de seguridad. Las plantillas recuerdan tratar datos externos como no confiables, pero la protección efectiva requiere control de permisos y aislamiento fuera del modelo.

- [Node.js: procesos hijos](https://nodejs.org/api/child_process.html): los archivos `.cmd` requieren un shell en Windows, lo que complica las rutas y puede introducir riesgos al pasar argumentos. Las pruebas y la ablación aceptan el archivo JavaScript de Pi y lo ejecutan directamente con Node, conservando la separación de argumentos.
- [GitHub: pruebas Node.js](https://docs.github.com/en/actions/automating-builds-and-tests/building-and-testing-nodejs) y [seguridad en Actions](https://docs.github.com/en/actions/reference/security/secure-use): el CI define una matriz multiplataforma, permisos mínimos y acciones fijadas a commits. Sus resultados no implican automáticamente que la interfaz de doble clic o modelos reales estén probados.

## Ablación de carga ejecutada

Se probaron cuatro configuraciones sin proveedor ni modelo: Pi base, solo extensión, solo habilidad y paquete completo. Resultados detallados y reproducibilidad en [resultados](resultados/README.md). Esto comprueba integración y tiempo de arranque, no capacidad de programación.

## Protocolo de evaluación de tareas, aún no ejecutado

1. Preparar tareas privadas y públicas de corrección, creación de aplicaciones, accesibilidad, depuración y cambios multilenguaje; incluir tests ocultos y evaluadores independientes.
2. Comparar Pi base y Pi + PiMordial con la misma versión, modelo, parámetros, límites, herramientas, tareas y entorno aislado. Añadir otros harnesses especificando versiones y diferencias. Aleatorizar orden y repetir cada caso; registrar fallos y abandonos.
3. Medir proporción de tareas resueltas, pruebas ocultas, regresiones, revisión humana, tiempo, tokens y coste. Registrar versiones, artefactos, semillas cuando sea posible e intervalos de incertidumbre. No incluir secretos ni datos privados en los registros.
4. Realizar ablaciones: solo herramienta, solo habilidad y paquete completo. Verificar si cualquier ganancia compensa contexto, latencia y fallos. Incluir modelos pequeños, medianos y grandes.
5. Para interfaces, añadir capturas reales, navegación por teclado, lectores de pantalla y revisión humana. Para instalaciones, probar Windows con rutas con espacios, instalación repetida, desinstalación y coexistencia con otros paquetes.

No se ha realizado aún este protocolo; no debe interpretarse como un resultado de benchmark.
