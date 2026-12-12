# Changelog

## v0.2.0 (2026-12-12)

La web.

- Sitio estático que corre el mismo motor de Python en el navegador con Pyodide, sin servidor.
- Pantallas en TypeScript: inicio (rival y duración), lucha (marcador, mapa de posiciones,
  opciones con su chance, tirada animada y "Qué aprender acá") y resumen (camino sobre el mapa,
  turno a turno, sugerencias y link para compartir la lucha).
- Figuras SVG esquemáticas para las 14 posiciones.
- `bjjsim/web_api.py`: el puente JSON entre el motor y la web, con repetición de luchas por semilla.
- Los links a Notion salen del repo (quedan en `data/notion_links.json`, fuera de git).
- Tests de punta a punta que juegan luchas completas contra el sitio armado, y CI en GitHub Actions.
- Publicación en GitHub Pages lista, para correr a mano.

## v0.1.0 (2026-12-12)

Primera versión formal, basada en el simulador por texto del 2 de diciembre.

- Grafo de 14 posiciones y 29 técnicas exportadas de Notion, más 6 movimientos genéricos
  que todavía no están en el registro.
- Lucha de 8 turnos con puntaje IBJJF Gi, ventajas y sumisión.
- Chance de éxito según el nivel de dominio, ajustada por el estilo del rival.
- "Qué aprender acá" en cada turno y resumen final con sugerencias para Notion.
- Modo automático y semilla para repetir luchas.
