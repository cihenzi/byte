# Decisiones del proyecto

Cada decisión con su contexto, lo que se eligió, las alternativas y el motivo.
Si algo cambia, no se borra: se agrega una entrada nueva que diga qué reemplaza.

---

## D1 · Hacer una PWA en vez de una app nativa
**Fecha:** 16 dic 2026
**Elegido:** PWA (Progressive Web App): HTML + CSS + JavaScript que se instala
desde el navegador y queda como ícono en la pantalla de inicio.
**Alternativas:** app nativa con React Native o Flutter (App Store / Google Play);
página hecha por Claude dentro de claude.ai.
**Por qué:** es de uso personal, no necesita tienda. Una app nativa exige pagar
cuenta de desarrollador y pasar revisión. La PWA la puedo programar yo, paso a
paso, con tecnologías estándar, y se publica gratis en GitHub Pages.

## D2 · Byte usa la API de Claude con un tope de gasto
**Fecha:** 16 dic 2026
**Elegido:** API de Claude, con tope mensual de 5 USD configurado en la Console.
**Alternativas:** hacer la parte "inteligente" en claude.ai (gratis con el plan Pro,
copiando y pegando datos).
**Por qué:** la gracia de la app es describir la comida o mandar una foto y que
Byte calcule los macros solo. La suscripción Pro de claude.ai **no incluye** uso
de la API; se paga aparte. Estimación con uso intenso: 1–2 USD/mes mezclando
modelos (ver D3).

## D3 · Dos modelos según la tarea
**Elegido:**
- **Haiku** para chat y búsquedas de tablas nutricionales (barato y rápido).
- **Sonnet** para fotos de platos, lectura de pautas PDF y resumen semanal
  (donde la precisión importa más).
**Por qué:** baja el costo sin perder calidad donde se nota.
**Ahorro extra:** si una comida ya está en mis recetas guardadas, no se llama a la API.

## D4 · La API key nunca va en el código de la app
**Elegido:** un intermediario (Cloudflare Worker o función de Vercel, gratis)
guarda la key. La app le habla al intermediario y él a Claude.
**Por qué:** todo lo que corre en el navegador es visible. Si la key estuviera en
`app.js`, cualquiera podría copiarla y gastar en mi cuenta.

## D5 · Pasos del celular
**Problema:** una web app no puede leer el contador de pasos del teléfono.
**Elegido:** Atajo automático (iPhone: Atajos → Salud; Android: equivalente) que
manda los pasos al intermediario una vez al día. Alternativa: anotarlos a mano.

## D6 · Registrar comidas: describir o foto, no formulario
**Fecha:** 16 dic 2026
**Elegido:** la entrada principal es una caja de texto ("batido con frutilla, un
plátano…"), una foto, voz o código de barras. Byte separa los alimentos, estima
cantidades y macros, y los cruza con la pauta. Se puede corregir cada alimento.
Anotar a mano queda como opción secundaria.
**Por qué:** muchas veces no sé los macros. Rellenarlos a mano le quita la gracia.

## D7 · Porciones de la pauta + macros, las dos capas
**Contexto:** mi nutricionista arma la pauta por **porciones de intercambio**
(3 almidones, 4 proteínas, 1 grasa tipo 1…), y las metas de macros aparecen solo
en la línea de distribución.
**Elegido:** la app guarda macros y también los traduce a porciones, para mostrar
"en la once te queda 1 almidón y 2 proteínas".

## D8 · Estética: Frutiger Aero oscuro + cybersigilismo
**Elegido:** fondo negro con neblina rosa y bordes de humo, títulos cromados,
tarjetas de vidrio, degradados holográficos (lila, cian, rosa), espinas cromadas
de cybersigilismo, ventanas tipo Windows 2000 para los avisos, detalles pixel.
**Referencias:** tableros de Pinterest (Y2K chrome, "Cyber Kiss", corazón cromado
con espinas).

## D9 · Tipografías
**Elegido:** Pirata One (títulos, gótica cromada), Chakra Petch (texto), VT323
(textos de sistema). Todas gratis en Google Fonts.
**Reemplaza a:** Michroma + Space Grotesk, que se veían "genéricas".
**Alternativas guardadas para el título:** Jacquard 24 (gótica pixel), Bruno Ace.

## D10 · Byte es una burbuja cromada
**Elegido:** burbuja iridiscente con brillo de jabón, borde holográfico, espinas
cromadas (cuernos, púas, gotita) y cara simple. Flota.
**Reemplaza a:** gato en pixel art (se sentía "muy en bytes").

## D11 · Movimiento con respeto
**Elegido:** animaciones sutiles (Byte flota, el anillo pulsa, espinas brillan,
cursor parpadea). Todas se apagan si el teléfono tiene "reducir movimiento".

## D12 · Datos en localStorage (no IndexedDB)
**Fecha:** 16 dic 2026
**Elegido:** todo el estado en una sola entrada de `localStorage` (`byte:v1`), como JSON.
**Alternativa:** IndexedDB (lo que decía el borrador del modelo de datos).
**Por qué:** es mucho más simple de leer y depurar (F12 → Application → Local Storage).
Los datos son texto chico: años de registros caben de sobra en los ~5 MB disponibles.
Las fotos no se guardan. Si algún día crece, se migra a IndexedDB cambiando solo `js/estado.js`.

## D13 · Tus datos reales fuera del repositorio
**Elegido:** la pauta real y las medidas viven en `privado/mis-datos.json`, que está en
`.gitignore`. El repositorio solo trae `data/pauta-ejemplo.json`, con números genéricos.
**Por qué:** GitHub Pages gratis exige repositorio público. Así nada personal se publica.

## D14 · Una sola página con "enrutador" por #
**Elegido:** `index.html` es un cascarón y `js/app.js` dibuja la pantalla según lo que va
después del `#` en la dirección (`#hoy`, `#registrar?comida=cena`, …).
**Por qué:** funciona en GitHub Pages sin configurar nada, el botón "atrás" del teléfono
funciona, y cada pantalla es un archivo propio en `js/pantallas/`.

## D15 · Salida estructurada con "herramientas forzadas"
**Elegido:** en `/comida` y `/pauta`, el worker le da a Claude una herramienta con un
esquema JSON y lo obliga a usarla (`tool_choice`).
**Por qué:** garantiza que la respuesta venga siempre con la misma forma (items, kcal,
porciones…), en vez de pedir "responde solo JSON" y cruzar los dedos.

## D16 · Etiquetas para las metas semanales
**Elegido:** cada meta semanal de la pauta tiene una `etiqueta` (pescado, huevo_entero,
fruta…). Al registrar una comida, Claude marca cada alimento con sus etiquetas, y
Progreso las cuenta de lunes a domingo.
**Por qué:** así las metas se llenan solas al registrar, sin tener que marcarlas a mano.
Bebidas y alcohol también se pueden sumar a mano desde Hoy.

## D17 · Código de barras con Open Food Facts
**Elegido:** foto del código → el navegador lo lee (`BarcodeDetector`, en Chrome/Android) →
se busca en Open Food Facts (base abierta y gratis, tiene productos chilenos). Si el
navegador no lee códigos (iPhone), se escriben los números.
**Por qué:** datos exactos de la etiqueta y sin gastar API.

## D18 · Estado "muy bajo"
**Elegido:** el calendario marca en lila los días con menos del 80% de la meta.
**Por qué:** la nutricionista advierte que comer muy por debajo también es un problema;
no debería verse como un "logro".

## D19 · Workspace propio para Byte en la Console
**Fecha:** 18 dic 2026
**Contexto:** la organización de la Console tiene un límite mensual alto (1.000 USD).
**Elegido:** un workspace `byte` con límite mensual propio de 5 USD; la API key de Byte se
creó dentro de ese workspace.
**Alternativa:** una organización aparte con otro correo (más separación de facturación).
**Por qué:** las keys quedan amarradas a su workspace, así que el gasto de Byte nunca puede
pasar de 5 USD aunque la organización permita más.

## D20 · Salidas estructuradas en vez de herramientas forzadas
**Fecha:** 18 dic 2026
**Reemplaza a:** D15.
**Contexto:** Claude Sonnet 5.5 responde error 400 a `tool_choice` de tipo `tool` o `any`.
**Elegido:** `output_config.format` (JSON schema) en `/comida` y `/pauta`. El chat sigue con
herramientas en modo automático (`anotar_comida`, `proponer_receta`, búsqueda web).
**Consecuencia:** los esquemas usan claves fijas y listas en vez de mapas libres, y el worker
traduce al formato de la app.

## D21 · Recomposición: leer peso junto con medidas y % grasa
**Fecha:** 19 dic 2026
**Contexto:** el objetivo pasó a ser recomposición corporal.
**Elegido:** la app destaca masa grasa / masa magra (peso × % grasa) y circunferencias,
con un semáforo entre controles, y suaviza el peso con un promedio móvil de 4 pesajes
válidos (en ayunas y post baño).
**No se hizo:** estimar % grasa con fórmulas (ej. método de la Marina de EE.UU.), porque
daría valores distintos a los de la nutricionista y confundiría. Se usa solo el % que ella mide.

## D22 · Reporte imprimible en vez de .docx
**Elegido:** pantalla `#reporte` con estilos de impresión: el teléfono la guarda como PDF.
**Por qué:** generar un Word desde el navegador exigiría una librería grande; el PDF se
manda igual por WhatsApp o correo, y "Copiar texto" sirve para pegarlo donde sea.
