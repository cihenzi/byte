# Bitácora

Registro de todo lo que vamos haciendo, en orden. Cada entrada dice qué se hizo,
por qué, qué archivos cambiaron y cómo probarlo.

---

## Paso 0 · Diseño (16 dic 2026)

**Qué se hizo:** se definió la app completa y se diseñaron las 7 pantallas en un
canvas de Claude Design: https://claude.ai/artifact/5YtM94XX9MEZgBeUJy96yp

**Cómo se llegó ahí:**
1. Idea inicial: subir la pauta de la nutricionista, chequear hábitos, recordatorios,
   estadísticas, registro de comidas, recetas, calendario.
2. Se eligió hacer una PWA (ver DECISIONES D1).
3. Estética: se partió con un "retrofuturismo 2000" plateado y acuático; con las
   referencias de Pinterest se fue a Y2K oscuro + cybersigilismo (D8).
4. Primer mockup de "Hoy" → más humo, espinas y corazón/anillo central → movimiento
   → cybersigilismo más puro → tipografías nuevas (D9).
5. Se agregaron "Registrar comida" y "Progreso".
6. Registrar se rediseñó: describir o foto en vez de formulario (D6).
7. Se agregaron Calendario, Recetas, Chat y Ajustes; Byte pasó de gato pixel a
   burbuja cromada (D10).
8. Se decidió usar la API de Claude con tope de 5 USD/mes (D2, D3).

**Pantallas diseñadas:** Hoy, Registrar comida, Progreso, Calendario, Recetas,
Chat con Byte, Ajustes.

---

## Paso 1 · Estructura y estilos base (16 dic 2026)

**Objetivo:** tener la carpeta ordenada y ver en el navegador la paleta, las fuentes
y a Byte, antes de armar pantallas.

**Archivos creados:**
- `index.html`: página de prueba de estilos
- `css/tokens.css`: todas las variables de diseño
- `css/base.css`: estilos generales y clases reutilizables
- `js/app.js`: escribe la fecha de hoy
- `.gitignore`: protege claves
- `README.md` y todo `docs/`
- Carpetas vacías `data/` y `assets/icons/` para los pasos 3 y 4

Detalle de cada archivo en `docs/ESTRUCTURA.md`.

**Cómo probarlo:**
1. Doble clic en `index.html`.
2. Revisa que se vea:
   - Arriba, la fecha de hoy en letras tipo terminal con un cursor que parpadea
     (si dice "CARGANDO", el JavaScript no cargó).
   - "Hoy" en letra gótica cromada.
   - Cuatro cuadros de color y una barra holográfica.
   - Dos líneas de texto con fuentes distintas.
   - Una ventana rosa "NEW MESSAGE" con Byte flotando.
3. Achica la ventana del navegador o abre las herramientas de desarrollo (F12) y
   activa la vista de celular: la columna debe ocupar todo el ancho.

**Si algo falla:**
- Fuentes "normales": no hay internet o Google Fonts está bloqueado; la app usa
  fuentes de reemplazo.
- Todo sin estilo: revisa que `css/` esté al lado de `index.html` y que los nombres
  no hayan cambiado.

**Siguiente:** paso 2, maqueta estática de la pantalla Hoy.

---

## Paso 2a · Pantalla "Hoy" estática (16 dic 2026)

**Objetivo:** pasar el diseño de "Hoy" a HTML y CSS reales, con datos de ejemplo
escritos a mano. Todavía no hay lógica: eso es el paso 3.

**Archivos nuevos:**
- `css/components.css`: las piezas de la pantalla (fondo, cabecera, anillo, macros,
  hábitos, barras pixeladas, comidas, aviso de Byte, navegación)
- `assets/byte.svg`: Byte como archivo aparte, para usarlo en cualquier pantalla con
  `<img src="assets/byte.svg">` sin repetir su código
- `assets/espinas-esquina.svg`: las espinas cromadas de la esquina
- `assets/humo-marco.svg`: el borde de humo
- `pruebas/paso1-estilos.html`: la página de prueba del paso 1, guardada aparte

**Archivos modificados:**
- `index.html`: ahora es la pantalla Hoy completa
- `README.md`, `docs/HOJA-DE-RUTA.md`, `docs/ESTRUCTURA.md`

**Detalles que vale la pena entender:**
- **El fondo es una capa fija** (`.fondo`, `position: fixed`) detrás de todo. Tiene
  `pointer-events: none` para que no bloquee los toques. El humo es un SVG que se
  estira a toda la pantalla; como es ruido, deformarlo no se nota.
- **El anillo de calorías** es un círculo con borde grueso. El truco:
  `stroke-dasharray` es el largo total del círculo (2 × π × 70 ≈ 440) y
  `stroke-dashoffset` es cuánto falta. Con 1.240 de 1.613 kcal falta el 23%, o sea
  440 × 0,23 ≈ 102. En el paso 3 JavaScript calculará ese número.
- **Las alas**: se dibujó solo el ala derecha (`<g id="ala">`) y la izquierda es la
  misma reflejada con `<use href="#ala" transform="... scale(-1 1)">`.
- **Las barras pixeladas** usan una variable CSS local: `style="--color: ..."` en el
  contenedor, y los bloques `.lleno` toman ese color. Así la misma clase sirve para
  agua (cian) y pasos (rosa).
- **La navegación** usa `position: sticky; bottom: 12px`: queda pegada abajo mientras
  bajas por la pantalla.
- Los links (`#registrar`, `#calendario`…) todavía no llevan a ningún lado; se
  conectan cuando existan esas pantallas.

**Cómo probarlo:**
1. Doble clic en `index.html`.
2. Mira que aparezcan: fecha, "Hoy" cromado, engranaje y la insignia "DÉFICIT −18%",
   el anillo con alas que respiran y dos puntos girando, la fila de macros, las cuatro
   tarjetas de hábitos, las cuatro comidas, el botón, el aviso de Byte flotando y la
   barra de navegación abajo.
3. F12 → ícono de celular (o Ctrl+Shift+M) → elige un teléfono. Así se ve como en el
   celular.

**Nota:** si no hay internet, las fuentes no cargan y se ven otras más anchas; algunos
textos pueden ocupar dos líneas. Con internet se ve como en el diseño.

**Siguiente:** paso 2b, pantalla Registrar comida.

---

## Pasos 2b a 5 · App completa y lista para publicar (16 dic 2026)

**Qué se hizo:** se construyeron las 7 pantallas con funcionalidad real, la app quedó
instalable y se escribió el intermediario de Byte. Falta solo publicarla (lo haces tú
siguiendo `docs/DESPLIEGUE.md`).

### Cambio de arquitectura
`index.html` dejó de tener la pantalla escrita a mano. Ahora es un cascarón y JavaScript
dibuja cada pantalla con tus datos (ver DECISIONES D14). La versión estática del paso 2a
sirvió de molde: las clases CSS son las mismas.

### Archivos nuevos
- `js/util.js`, `js/estado.js`, `js/calculos.js`, `js/api.js`, `js/ui.js`
- `js/pantallas/` con `hoy.js`, `registrar.js`, `progreso.js`, `calendario.js`,
  `recetas.js`, `chat.js`, `ajustes.js`
- `css/pantallas.css`
- `manifest.json`, `sw.js`, `.nojekyll`, `assets/icons/` (4 íconos de Byte)
- `data/pauta-ejemplo.json` (pública) y `privado/mis-datos.json` (tu pauta normo y
  déficit, con equivalencias, menús, metas personales y 6 controles de medidas)
- `worker/` completo
- `docs/DESPLIEGUE.md`

### Qué hace cada pantalla
- **Hoy:** anillo con tus kcal reales, macros, agua (+250 ml), pasos, bebidas de la
  semana, pesaje (anotas el peso el viernes), comidas según la pauta (tocarlas abre
  Registrar en esa comida) y un aviso de Byte que cambia según cómo va el día.
- **Registrar:** eliges la comida, ves en cuadritos lo que te queda, describes o sacas
  foto → Byte separa alimentos con kcal, macros y porciones → corriges con el lápiz →
  guardas. También: voz, código de barras, anotar a mano, recetas con un toque.
- **Progreso:** semanas del plan, curva de % grasa (calculada con tus controles), agregar
  controles, último peso, adherencia de 7 días, metas semanales y resumen escrito por Byte.
- **Calendario:** un punto por día (cian dentro, rosa te pasaste, lila muy bajo), pesajes,
  controles, detalle del día y "lo que viene".
- **Recetas:** buscar, filtrar, favoritas, borrar; las de la pauta vienen precargadas y
  Byte les calcula los macros la primera vez que las usas.
- **Chat:** conversación con Byte, que conoce tu pauta y tu día, busca en la web y puede
  proponerte guardar recetas.
- **Ajustes:** cambiar pauta activa, subir pauta nueva (PDF o foto), conectar a Byte,
  gasto estimado, recordatorios, respaldos JSON, exportar CSV e importar.

### Cómo se verificó
En un entorno de prueba (no en tu computador): se revisó la sintaxis de todos los archivos,
se abrieron las 7 pantallas en un navegador de tamaño celular sin errores en consola, y se
probaron los flujos "calcular comida → guardar" y "chat → guardar receta" contra un
intermediario simulado (sin llamar a Claude de verdad).

### Lo que pruebas tú
1. `python -m http.server 8000` en la carpeta → http://localhost:8000
2. Importa `privado/mis-datos.json` en Ajustes.
3. Recorre las pantallas; anota agua, pasos y una comida "a mano".
4. Sigue `docs/DESPLIEGUE.md` para GitHub Pages y Cloudflare.
5. Con Byte conectado: prueba describir una comida, una foto y subir el PDF de la pauta.

**Siguiente:** paso 6, notificaciones push de los recordatorios.

---

## Paso 6 (despliegue) · App e intermediario en internet (18 dic 2026)

**Qué se hizo:** la app quedó publicada en GitHub Pages y el intermediario de Byte en
Cloudflare. Byte ya responde desde la app.

| Pieza | Dirección |
|---|---|
| Repositorio | https://github.com/cihenzi/byte |
| App | https://cihenzi.github.io/byte/ |
| Intermediario | https://byte.cihenzi.workers.dev |

### Lo que pasó, en orden
1. **Herramientas:** Git ya estaba (2.39.1). Node se instaló desde Anaconda Prompt con
   `conda install -c conda-forge nodejs`.
2. **GitHub:** `git init` → `git add .` → se revisó con `git status` que `privado/` no
   aparezca → `git commit` → `git push`.
   - **Error 1:** *"Invalid username or token. Password authentication is not supported"*.
     Windows tenía guardada una clave vieja. Solución: crear un token clásico con permiso
     `repo` y borrar la credencial vieja con `cmdkey /delete:git:https://github.com`.
   - **Error 2:** *"Repository not found"*. El repositorio `byte` todavía no estaba creado
     en GitHub. Solución: crearlo vacío en github.com/new y volver a hacer push.
3. **GitHub Pages:** Settings → Pages → rama `main`, carpeta raíz.
4. **API de Claude:** se creó un **workspace `byte`** dentro de la organización de la
   Console, con **límite mensual propio de 5 USD**, y la API key se creó dentro de ese
   workspace (así el tope le aplica). Ver DECISIONES D19.
5. **Cloudflare:** en `worker/`: `npm install` → `npx wrangler login` →
   `npx wrangler secret put ANTHROPIC_API_KEY` (creó el Worker `byte`) →
   `npx wrangler secret put APP_TOKEN` → `npx wrangler deploy`. Se registró el
   subdominio `cihenzi.workers.dev`.
   - **Error 3:** el navegador mostraba `ERR_SSL_VERSION_OR_CIPHER_MISMATCH`. Es normal con
     un subdominio recién creado: Cloudflare tarda unos minutos en emitir el certificado.
     Solución: esperar.
   - Se agregaron `workers_dev = true` y `preview_urls = false` a `wrangler.toml` para
     quitar los avisos (se aplican en el próximo deploy).
6. **Prueba:** `/salud` respondió `{"error":"Clave de la app incorrecta"}` (correcto: está
   vivo y protegido). En la app, Ajustes → Cerebro de Byte → dirección + clave → Probar →
   "Byte responde ✓".
   - **Tropiezo:** el botón Probar no se activaba porque una casilla había quedado vacía al
     guardar. Se volvieron a llenar las dos y funcionó.

### Pendiente
- Probar Registrar (texto y foto), Chat, Subir pauta PDF y Resumen semanal con Claude real.
- Instalar en el celular, importar `mis-datos.json` y conectar a Byte allá.
- Subir a GitHub los cambios de `wrangler.toml` y `docs/`.

---

## Arreglo · Chat respondía "No tengo una respuesta para eso" (18 dic 2026)

**Síntoma:** al contarle a Byte en el chat "hoy de desayuno comí 2 rebanadas de pan
integral, 2 huevos, media palta y una cucharadita de aceite", respondió con el mensaje de
respaldo "No tengo una respuesta para eso".

**Causa probable:** Claude devolvió una respuesta sin texto. Lo más posible es que
intentara buscar en la web los valores de alimentos comunes y la búsqueda quedara a medias
(`pause_turn`), o que no supiera qué hacer con una comida contada en el chat.

**Cambios:**
- `worker/src/index.js` (`/chat`):
  - Instrucción nueva: alimentos comunes se estiman sin buscar en la web; la búsqueda queda
    para productos de marca o cuando ella lo pida.
  - Herramienta nueva `anotar_comida`: si en el chat cuenta lo que comió, Byte devuelve los
    alimentos con macros y porciones.
  - Hasta 4 reintentos cuando la búsqueda web pide continuar (antes 2).
  - Si igual queda vacío: mensaje con el motivo y un registro visible con
    `npx wrangler tail` para diagnosticar.
- `js/pantallas/chat.js`: si Byte anotó una comida, aparece debajo de su respuesta con los
  alimentos, totales, porciones y el botón **"Guardar en [comida]"**.
- `sw.js`: `VERSION` pasa a `byte-v2` para que el teléfono descargue los archivos nuevos.

**Publicar:** `npx wrangler deploy` en `worker/` (intermediario) y `git push` (app).

### Tropiezo · "Updates were rejected" y el archivo CNAME (18 dic 2026)
- `git push` fue rechazado porque GitHub tenía un cambio que el computador no:
  **"Create CNAME"**.
- Causa: en Settings → Pages → *Custom domain* se escribió la dirección del intermediario
  (`byte.cihenzi.workers.dev`). Esa dirección va **solo** en la app (Ajustes → Cerebro de
  Byte), nunca en GitHub Pages. Con eso GitHub intentaba mover la app a esa dirección.
- Solución: borrar el *Custom domain* en Settings → Pages (GitHub elimina el CNAME solo),
  luego `git pull --rebase origin main` y `git push`.
- Para ver qué cambios tiene GitHub que tú no: `git fetch` y
  `git log --oneline main..origin/main`.

### Arreglo · Aparecía la pauta de ejemplo (1.800 kcal) en vez del déficit (18 dic 2026)
- **Síntoma:** en un dispositivo la app mostraba "Normocalórica · 1.800" (la pauta de
  ejemplo) en vez del déficit de 1.613.
- **Causa:** ese dispositivo nunca recibió `mis-datos.json`, o recibió un respaldo
  descargado desde una app que todavía tenía la pauta de ejemplo. Además, al importar un
  respaldo que traía la de ejemplo junto a las reales, la de ejemplo volvía a aparecer.
- **Cambio en `js/estado.js`:** si el archivo trae pautas reales, la de ejemplo y sus
  recetas (`ej-...`) se descartan siempre. Si la pauta activa del archivo era la de ejemplo,
  queda activa la pauta real más reciente por fecha de inicio.
- `sw.js` → `byte-v3`.
- **Solución inmediata:** Ajustes → Pauta activa → tocar "DÉFICIT · 1.613", o importar
  `privado/mis-datos.json`.

### Arreglo · "Archivo demasiado grande" al subir la pauta PDF (18 dic 2026)
- **Síntoma:** al subir el PDF de la nutricionista, el intermediario respondía "Archivo
  demasiado grande (máx. 10 MB)".
- **Causa:** el PDF (hecho en Canva, con imágenes) pesa ~8 MB; al mandarlo como texto
  base64 crece ~33% → ~10,8 MB, apenas sobre el límite de 10 MB del worker.
- **Cambios:**
  - `worker/src/index.js`: límite subido a 30 MB (Claude acepta pedidos de hasta 32 MB).
  - `js/pantallas/ajustes.js`: si el PDF pesa más de 20 MB, la app avisa antes de mandarlo
    y sugiere subir fotos de las páginas.
  - `sw.js` → `byte-v4`.
- **Publicar:** `npx wrangler deploy` (worker) y `git push` (app).

### Arreglo · Error "tool_choice" al calcular con foto o leer la pauta (18 dic 2026)
- **Síntoma:** la app mostraba un error que mencionaba `tool_choice`.
- **Causa:** Claude Sonnet 5.5 (el modelo de fotos, pautas y resumen) no acepta
  "herramientas forzadas" (`tool_choice: {type: "tool"}`): responde error 400. Haiku sí lo
  acepta, por eso el texto en Registrar no fallaba.
- **Cambio en `worker/src/index.js`:** `/comida` y `/pauta` ahora usan **salidas
  estructuradas** (`output_config.format` con `json_schema`): Claude responde un JSON que
  cumple el esquema.
  - Reglas de esos esquemas: todos los objetos con `additionalProperties: false`, todas las
    propiedades obligatorias y sin "mapas libres". Por eso:
    - las porciones tienen claves fijas (frutas, vegetales, almidones, proteinas, lacteos,
      grasa_t1, grasa_t2) y los grupos que no aplican vienen en 0;
    - las etiquetas vienen como lista `[{etiqueta, cantidad}]`;
    - las comidas de una pauta vienen como lista `[{comida, porciones}]`;
    - si un dato no aparece en el PDF, Claude pone 0 o "".
  - El worker convierte todo eso de vuelta al formato de siempre (quita ceros, arma objetos),
    así que la app no cambió.
- **Publicar:** solo `npx wrangler deploy` en `worker/` (la app no cambió).

### Arreglo · Chat: "No alcancé a armar la respuesta (motivo: max_tokens)" (18 dic 2026)
- **Síntoma:** a la pregunta "¿Cuáles son las grasas tipo 1?" Byte respondió con ese mensaje.
- **Causa:** los modelos nuevos "piensan" antes de responder, y ese pensamiento cuenta dentro
  de `max_tokens`. El chat tenía un tope de 1.200 y se gastaba entero pensando, sin dejar
  espacio para el texto. (Probablemente también era la causa del primer "No tengo una
  respuesta para eso".)
- **Cambio en `worker/src/index.js`:**
  - Topes más altos: chat 4.000, comida 6.000, pauta 20.000, resumen 4.000. Solo se paga lo
    que se usa, no el tope.
  - `output_config.effort`: `"low"` en chat, comida y resumen (piensa menos, responde
    más rápido y más barato); `"medium"` al leer pautas, donde importa la precisión.
- **Publicar:** `npx wrangler deploy` en `worker/`.

---

## Mejoras · Corregir registros, "lo de siempre", biblioteca de alimentos y gimnasio (18 dic 2026)

**Pedido:** (1) en Registrar poder ver y corregir lo ya anotado, más que solo macros, y ver
las comidas más comunes; (2) registrar la meta del gimnasio; (3) guardar alimentos y marcas
recurrentes para no recalcularlos.

### 1. Registrar
- Sección **"Ya anotaste en [comida]"**: cada registro se despliega y muestra sus alimentos
  con cantidad, kcal y macros. Botones: **Corregir** (editar nombre, cantidad, kcal, P, C, G
  de cada alimento; los totales se recalculan), **Mover a…** otra comida y **Borrar**.
- Sección **"Lo de siempre"**: comidas que se repitieron al menos 2 veces en los últimos 60
  días (se reconocen por sus alimentos, sin importar el orden). Un toque las vuelve a
  registrar, sin llamar a Byte.
- **"Tus alimentos"**: los alimentos más usados como botones; cada toque suma ese alimento
  a la comida que estás armando, sin llamar a Byte. Después se ajusta con el lápiz.

### 2. Gimnasio
- Hoy: tarjeta **GYM.EXE** con sesiones de la semana y botón **"+ Sesión hoy"**.
- Meta por defecto: 3 por semana (la pauta dice 3 veces o 150 min). Se cambia en
  Ajustes → Metas propias.
- Progreso: "Gimnasio" aparece primero en las metas de la semana.
- Se guarda en `habitos[fecha].gym` y `config.ejercicio.sesiones_semana`.

### 3. Biblioteca de alimentos (`estado.alimentos`)
- Cada vez que se guarda un registro (desde Registrar, Chat, receta o "lo de siempre"),
  sus alimentos se guardan o suman un uso en la biblioteca.
- Al pedirle a Byte que calcule (`/comida`), la app manda los 40 alimentos más usados y el
  worker le indica a Claude que use esos valores exactos si coinciden. En el chat también
  van los 25 más usados. Así tus marcas y porciones quedan siempre iguales.
- Ajustes → Metas propias muestra cuántos hay y permite vaciar la biblioteca.

### Archivos
`js/estado.js` (agregarRegistro, borrarRegistro, aprenderAlimentos, biblioteca y meta gym),
`js/calculos.js` (comidasFrecuentes, alimentosFrecuentes, gymSemana, metasSemanaConGym),
`js/api.js`, `js/pantallas/registrar.js`, `hoy.js`, `progreso.js`, `ajustes.js`, `chat.js`,
`css/pantallas.css`, `worker/src/index.js`, `sw.js` → `byte-v5`.

**Verificado** en el entorno de prueba: editar un alimento recalcula totales, "lo de siempre"
aparece con 3 desayunos iguales y se repite con un toque, los alimentos se suman a la
comida, la sesión de gym cuenta en Hoy y en Progreso, sin errores.

**Publicar:** `npx wrangler deploy` en `worker/` y `git push` (app).

### Ajuste · "No veo los cambios" y biblioteca desde registros antiguos (18 dic 2026)
- GitHub Pages ya tenía `byte-v5`: el celular seguía mostrando la versión guardada. Para
  forzar: abrir la app, esperar ~10 s, cerrarla del todo (apps recientes → deslizar) y
  abrirla otra vez. Señal de que actualizó: aparece la tarjeta GYM.EXE en Hoy.
  **Nunca** usar "Borrar datos del sitio" en Chrome: borra los registros.
- Varias secciones nuevas aparecen solo con datos ("Ya anotaste…", "Lo de siempre",
  "Tus alimentos").
- Cambio: `completarBiblioteca()` en `js/estado.js`, llamada al abrir la app (`js/app.js`):
  si la biblioteca está vacía, la arma con todos los registros anteriores.
- `sw.js` → `byte-v6`. Publicar con `git push`.

### Arreglo · La app instalada en el celular no se actualizaba (18 dic 2026)
- **Síntoma:** en el navegador (GitHub Pages) se veían los cambios, pero la app instalada en
  el celular seguía igual aunque se cerrara y abriera.
- **Causa:** el service worker mostraba primero lo guardado y actualizaba por detrás; además,
  al instalar una versión nueva podía guardar copias viejas que el navegador tenía en caché
  (GitHub Pages las deja ~10 minutos).
- **Cambios:**
  - `sw.js`: ahora pide primero a internet (`cache: "no-cache"`) y usa lo guardado solo sin
    conexión. Al instalar, descarga con `cache: "reload"`. `VERSION` → `byte-v7`.
  - `js/app.js`: registra el service worker con `updateViaCache: "none"` y recarga sola una
    vez cuando se activa una versión nueva (`controllerchange`).
  - `js/pantallas/ajustes.js`: botón **"Buscar actualización de la app"**.
- **Verificado:** con internet carga lo último; sin internet abre igual desde lo guardado.
- **Para que el celular pase a esta versión** (la última vez con el sistema antiguo): abrir
  la app con internet, esperar, cerrarla del todo y abrirla; repetir si hace falta. Desde
  esta versión, cada cambio publicado se ve al abrir la app.

---

## Mejora · Byte cuenta porciones con la tabla de la nutricionista (19 dic 2026)

**Problema:** las porciones que calculaba Byte no calzaban, porque usaba criterios generales
y no la tabla de intercambios de la nutricionista ("Anexo de porciones").

**Qué se hizo:**
- Se transcribió el anexo (páginas 7–10) a `privado/tabla-porciones.json`: 114 alimentos en
  10 grupos (lácteos, vegetales, frutas, almidones, proteínas baja/media/alta en grasa,
  proteínas vegetales, grasas tipo 1 y tipo 2), con la cantidad de 1 porción y los extras,
  más 13 reglas (crudo vs. cocido, extras de grasa, legumbres = almidón + 1 proteína, los
  grupos no se intercambian, etc.).
- La tabla también quedó dentro de `privado/mis-datos.json` (`tabla_porciones`).
- **Privacidad:** es material de la nutricionista, así que vive en `privado/` (no se publica).
  La app la guarda en el teléfono al importarla (`estado.tablaPorciones`) y la manda a Byte
  en cada consulta, dentro del contexto de la pauta.
- `worker/src/index.js`: en `/comida` y `/chat`, Claude usa la tabla para las porciones:
  divide lo comido por la porción de la tabla, suma los extras (ej.: 1 huevo = 1 proteína +
  ½ grasa tipo 1) y suma todas las proteínas en "proteinas". Las equivalencias de la pauta
  (productos específicos) mandan cuando el producto aparece ahí.
- `js/estado.js`: importar acepta la tabla sola o dentro de mis-datos.
- `js/pantallas/ajustes.js`: en "Metas propias" se ve si la tabla está cargada (✓ / ✕).
- `sw.js` → `byte-v8`.

**Costo:** la tabla suma ~3.000 tokens de entrada por consulta (≈0,03 centavos de USD con
Haiku).

**Publicar:** `npx wrangler deploy` (worker) + `git push` (app). Luego, en el celular,
importar `privado/tabla-porciones.json` (o de nuevo `mis-datos.json`).

**Nota:** el anexo trae metas generales de hábitos (agua 2 L, 13.000 pasos, café 1–2 tazas,
sueño 8 h, fritos ≤1/sem, vacuno 1/sem, legumbres 3/sem, etc.). No se cambiaron las metas de
la app, que siguen las de la pauta personal (2,5 L, 6.500 pasos). Pendiente decidir cuáles
agregar.

---

## Mejora · Medidas, recomposición, pesaje, biofeedback y reporte para la nutricionista (19 dic 2026)

**Contexto:** el objetivo cambió de "bajar de peso" a **recomposición corporal** (perder
grasa y ganar músculo). La balanza sola no basta: hay que leer peso + medidas + % grasa.
Se tomó como base el documento "Control de seguimiento" que pide la nutricionista.

### Qué se agregó
1. **Pantalla Medidas** (`#control`, `js/pantallas/control.js`): las mismas medidas que pide
   la nutricionista (peso*, cuello*, brazo relajado*, muñeca*, cintura*, abdominal*,
   cadera*, y opcionales: % grasa, antebrazo, brazo contraído, muslo, pantorrilla, notas).
   Cada casilla muestra el valor anterior. Historial de controles.
2. **Indicadores automáticos** (sin gastar consultas, `js/calculos.js`):
   - Masa grasa y masa magra en kg = peso × % grasa (si el control no trae peso, se usa el
     pesaje más cercano, hasta 14 días).
   - Cintura/talla y cintura/cadera.
   - Los controles a ≤14 días se unen (ej.: circunferencias del 21/9 + % grasa del 28/9).
   - **Semáforo de recomposición** comparando los dos últimos controles.
3. **Análisis de Byte** del control (ruta nueva `/analisis`, tipo "control").
4. **Pesaje más confiable**: en Hoy, al anotar el peso se marca "Ayunas" y "Post baño". En
   Progreso, gráfico de tendencia con promedio móvil de 4 pesajes; los que no cumplen las
   condiciones se ven huecos y no cuentan en el promedio.
5. **"Cómo te sientes"** semanal en Progreso: energía entrenando, recuperación, hambre,
   calidad de descanso, energía del día (1–10), horas de sueño y tres preguntas sí/no.
   Mini gráficos de las últimas 8 semanas.
6. **Reporte para la nutricionista** (`#reporte`, `js/pantallas/reporte.js`): mismo orden
   que su documento: metas (calculadas con tus registros), suplementos, balance del mes
   (lo escribes tú; Byte puede proponer un borrador: `/analisis` tipo "balance"),
   biofeedback, actividad física, medidas (control anterior vs. actual) y menú de un día
   promedio (comidas más repetidas de 30 días). Botones **Guardar PDF** (imprimir) y
   **Copiar texto**. El período parte en el control anterior con al menos 7 días.
   Si no hay comidas registradas, las metas de alimentos quedan "—" en vez de "Sí/No".
7. **Perfil** en Ajustes: nombre, nutricionista, talla, peso usual y suplementos.

### Datos
- `privado/mis-datos.json`: se agregaron `perfil` (165 cm, peso usual 71 kg), `suplementos`
  y el control del 21/9/2026 (73,9 kg, cuello 34, brazo 32, muñeca 15, cintura 80,
  abdominal 98, cadera 106).
- Nuevos campos en el estado: `perfil`, `suplementos`, `biofeedback`, `analisis`,
  `balances`, `habitos[fecha].pesaje_cond`. Las medidas de la misma fecha ahora se fusionan.

### Verificado
En el entorno de prueba con datos de ejemplo: Progreso muestra recomposición, tendencia y
biofeedback; Medidas guarda y compara; análisis y borrador funcionan contra un Byte simulado;
el reporte se arma sin errores.

**Publicar:** `npx wrangler deploy` + `git push`. En el celular, importar de nuevo
`mis-datos.json` (trae perfil, suplementos y el control de septiembre).

## 2026-12-22 · Ir a días anteriores (byte-v10)

**Pedido:** poder anotar un día anterior (por ejemplo, si te dormiste sin registrar).

**Qué se hizo:**
- Nuevo `js/fecha.js`: guarda el día que estás viendo (por defecto hoy). Nunca deja ir al futuro y no se guarda: al reabrir la app vuelve a hoy.
- `ui.js`: `navegadorFecha()` con flechas ‹ › y "VOLVER A HOY".
- **Hoy**: el título dice "Hoy", "Ayer" o la fecha; agua, pasos, bebidas, peso, gym y comidas quedan en el día elegido. El aviso de Byte solo aparece en hoy.
- **Registrar**: guarda la comida en el día elegido (el aviso dice "Guardado en ayer").
- **Calendario**: el botón del día abre Hoy en esa fecha ("VER / EDITAR" o "ANOTAR").
- `sw.js`: agrega `fecha.js`, VERSION `byte-v10`.

**Pruebas:** ir a ayer, sumar agua y gym, anotar una comida → todo quedó en 2026-12-21 y hoy sin cambios; abrir un día desde el calendario; sin errores en consola.
