# Estructura del proyecto

Qué hace cada archivo. (Actualizado al terminar el paso 5.)

```
Seguidor nutricional/
├── index.html              ← cascarón: fondo, <main id="app">, barra inferior, avisos
├── manifest.json           ← datos para instalarla como app
├── sw.js                   ← service worker (funciona sin internet)
├── .gitignore / .nojekyll
├── css/
│   ├── tokens.css          ← paleta, fuentes, medidas
│   ├── base.css            ← estilos generales, .chrome, .glass, .window, .btn
│   ├── components.css      ← fondo, cabecera, anillo, hábitos, comidas, barra inferior
│   └── pantallas.css       ← piezas del resto de pantallas + utilidades
├── js/
│   ├── app.js              ← arranque y enrutador (#hoy, #registrar…)
│   ├── estado.js           ← dónde viven los datos (localStorage) + importar/exportar
│   ├── calculos.js         ← cuentas: totales, porciones restantes, metas, estados del día
│   ├── api.js              ← conversación con el intermediario de Byte
│   ├── ui.js               ← piezas visuales repetidas (anillo, barras, Byte…)
│   ├── util.js             ← fechas, números, escapar texto, fotos, descargas
│   └── pantallas/          ← una pantalla por archivo
│       ├── hoy.js  registrar.js  progreso.js  calendario.js
│       └── recetas.js  chat.js  ajustes.js
├── data/pauta-ejemplo.json ← pauta genérica (pública)
├── privado/mis-datos.json  ← TU pauta y medidas (no se publica)
├── assets/
│   ├── byte.svg  espinas-esquina.svg  humo-marco.svg
│   └── icons/ icon-192.png  icon-512.png  icon-maskable-512.png  apple-touch-icon.png
├── worker/                 ← intermediario de Byte (Cloudflare)
│   ├── src/index.js  wrangler.toml  package.json  .dev.vars.ejemplo  README.md
├── pruebas/paso1-estilos.html
└── docs/
```

---

## Cómo fluye todo

1. El navegador abre `index.html`, que carga los CSS y `js/app.js`.
2. `app.js` carga tus datos (`estado.js`). Si no hay pauta, trae la de ejemplo.
3. Según el `#` de la dirección, llama a `render()` de la pantalla que toca.
4. Cada pantalla arma su HTML con tus datos (usando `calculos.js` y `ui.js`), lo pone en
   `<main id="app">` y conecta los botones.
5. Cuando tocas algo, la pantalla cambia el estado, llama a `guardar()` y se vuelve a
   dibujar (`refrescar()`).
6. Si hace falta Byte, `api.js` le manda el pedido al worker; el worker le pregunta a
   Claude y devuelve JSON ordenado.

## `js/app.js`
- `PANTALLAS`: el mapa nombre → archivo.
- `rutaActual()`: lee `#registrar?comida=cena` y devuelve el nombre y los parámetros.
- `mostrar()`: dibuja la pantalla y marca la pestaña activa (`aria-current="page"`).
- Registra `sw.js` solo si no estás en `file://`.

## `js/estado.js`
- `vacio()`: la forma de los datos de una app nueva.
- `cargar()` / `guardar()`: leen y escriben `localStorage["byte:v1"]`.
- `pautaActiva()`, `registrosDe(fecha)`, `habitosDe(fecha)`: atajos de lectura.
- `importarDatos()`: acepta un respaldo, `mis-datos.json` o una sola pauta. Al importar
  pautas reales borra la de ejemplo. Los `menus_ejemplo` se vuelven recetas.
- `exportarTodo()`: respaldo completo, sin la clave del worker.

## `js/calculos.js`
- `GRUPOS` y `normalizarPorciones()`: unifica "proteinas_baja_grasa" y
  "proteinas_media_grasa" en "proteinas" para contar.
- `porcionesRestantes(fecha, comida)`: lo que muestran los cuadritos de Registrar.
- `kcalEstimadasComida()`: reparte las kcal del día entre comidas según cuántas porciones
  tiene cada una. Es una aproximación ("~").
- `estadoDia()`: ok / alto (>105%) / bajo (<80%) / sin.
- `adherencia()`, `avancePlan()`, `proximoControl()`, `proximoPesaje()`, `metasSemana()`.
- `desfaseAnillo()`: cuánto arco falta en el anillo.

## `js/api.js`
- `llamar()`: POST al worker con `Authorization: Bearer <clave>`.
- `anotarGasto()`: estima USD con los tokens que devuelve el worker y lo suma al mes.
- `analizarComida`, `leerPauta`, `conversar`, `resumenSemanal`, `probarConexion`.

## `js/pantallas/*.js`
Todas exportan `render(app, refrescar, params)`. Cada una tiene arriba sus variables de
estado propio (por ejemplo, en Registrar: la comida elegida y el resultado de Byte antes
de guardarlo), que no se guardan en el teléfono.

Seguridad: todo texto que viene de ti o de Claude pasa por `esc()` antes de entrar al HTML.

## `sw.js`
- `VERSION`: súbelo cada vez que publiques cambios.
- `install`: guarda los archivos de la lista `ARCHIVOS`.
- `activate`: borra versiones viejas.
- `fetch`: archivos propios desde lo guardado (y se actualizan por detrás); lo externo
  (worker, fuentes, Open Food Facts) va directo a internet.

## `worker/src/index.js`
- Revisa la clave de la app y responde CORS solo a tu dirección de GitHub Pages
  (y a `localhost:8000` para pruebas).
- `/comida`: Haiku si es texto, Sonnet si hay foto. Herramienta forzada `registrar_comida`.
- `/pauta`: Sonnet lee el PDF o la foto. Herramienta forzada `guardar_pautas`.
- `/chat`: Haiku con búsqueda web (máx. 3 por mensaje) y la herramienta `proponer_receta`.
- `/resumen`: Sonnet, texto de máximo 160 palabras.
- Cada respuesta incluye `uso` (tokens) para estimar el gasto.

## CSS (desde el paso 2a)
`components.css` y `pantallas.css` siguen la convención BEM (`.bloque__parte--variante`).
Las animaciones se apagan con "reducir movimiento".
