# Ablación de carga, 20 de diciembre de 2026

Esta medición corresponde a la versión del paquete anterior a la incorporación de `/pimordial-review`; no cuantifica el impacto de ese comando. Se ejecutó `eval/ablation.js` en Linux x64, Node 22.22.3 y Pi 1.10.0, sin proveedor ni modelo, con 10 repeticiones por configuración y orden rotativo. Cada muestra incluye iniciar y cerrar Pi RPC, descubrir comandos y consultar herramientas activas mediante la misma extensión de prueba. Se comprobó que los recursos de PiMordial aparecieran exactamente en las variantes esperadas. Los datos individuales están en [JSON](ablacion-carga-linux-pi-1.10.0.json).

| Configuración | Mediana (ms) | Intervalo observado (ms) |
|---|---:|---:|
| Pi base | 275,0 | 257,5–310,4 |
| Solo extensión | 279,9 | 268,1–291,0 |
| Solo habilidad | 283,4 | 270,1–361,5 |
| Ambas | 291,4 | 283,4–309,7 |

Son tiempos de proceso completo, incluyendo la sonda y el cierre; no son medidas aisladas de latencia de inferencia ni resultados generalizables a otras máquinas. La muestra es pequeña y no permite atribuir las diferencias a efectos causales con precisión. No se evaluaron tokens, coste, calidad de código, tasa de resolución ni harnesses competidores. Las pruebas unitarias y de integración adicionales sí ejecutan el inspector en Pi, pero con datos sintéticos y sin modelo.

Repetir con una instalación local de Pi:

```sh
PI_BIN=/ruta/a/pi REPETITIONS=10 node eval/ablation.js > resultados.json
```

Para una comparación real de agentes es necesario configurar un proveedor y realizar la evaluación de tareas del [protocolo](../investigacion.md), preferiblemente en entornos aislados. No se ejecutaron inferencias porque en este entorno no había un proveedor de modelos configurado; no se recogieron credenciales.
