# Despliegue: publicar la app e instalarla en el celular

Son tres partes. Todo es gratis salvo el uso de la API de Claude (tope de 5 USD/mes).
Tiempo aproximado: 40–60 minutos la primera vez.

Lo que necesitas:
- Cuenta de GitHub (github.com)
- Cuenta de Cloudflare (dash.cloudflare.com, gratis)
- Cuenta en la Console de Claude con saldo (console.anthropic.com)
- Node.js instalado (nodejs.org, versión LTS) para publicar el intermediario
- Git instalado (git-scm.com) o GitHub Desktop

---

## Parte 1 · Probar en tu computador

1. Terminal en la carpeta del proyecto → `python -m http.server 8000`
2. Abre http://localhost:8000
3. Ajustes → Importar respaldo o pauta → `privado/mis-datos.json`
4. Revisa Hoy, Calendario, Progreso y Recetas. Anota algo a mano para probar.

Todo funciona sin Byte salvo: calcular con texto o foto, leer PDF, chat y resumen.

---

## Parte 2 · Publicar la app en GitHub Pages

GitHub Pages sirve la app con https, que es obligatorio para instalarla.

1. En github.com → **New repository**
   - Nombre: `byte` (o el que quieras)
   - **Público** (GitHub Pages gratis exige público en cuentas personales).
     Tus datos reales no se suben: `privado/` está en `.gitignore`, y los registros
     viven solo en tu teléfono.
   - Sin README (ya tienes uno).
2. En la terminal, dentro de la carpeta del proyecto:
   ```bash
   git init
   git add .
   git status            # REVISA que NO aparezca "privado/"
   git commit -m "Byte: primera versión"
   git branch -M main
   git remote add origin https://github.com/cihenzi/byte.git
   git push -u origin main
   ```
3. En el repositorio → **Settings → Pages** → Source: *Deploy from a branch* →
   Branch: `main`, carpeta `/ (root)` → Save.
4. En 1–2 minutos queda en: `https://cihenzi.github.io/byte/`

**Actualizar después:** cambia `VERSION` en `sw.js` (por ejemplo `byte-v2`), luego
`git add .` → `git commit -m "qué cambió"` → `git push`.

---

## Parte 3 · Publicar el intermediario de Byte (Cloudflare Worker)

1. **API key de Claude:** console.anthropic.com → API Keys → Create Key. Cópiala
   (empieza con `sk-ant-`). No la pegues en ningún archivo.
2. **Tope de gasto:** Console → Settings → Limits → límite mensual de 5 USD.
3. **Clave de la app:** inventa una frase larga y rara (por ejemplo, 30 caracteres
   mezclados). Es lo que impide que otros usen tu intermediario.
4. Abre `worker/wrangler.toml` y cambia
   `ORIGEN_PERMITIDO = "https://cihenzi.github.io"` por tu usuario real
   (sin `/byte` y sin `/` al final).
5. En la terminal, dentro de la carpeta `worker`:
   ```bash
   npm install
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY     # pega la API key
   npx wrangler secret put APP_TOKEN             # pega tu clave de la app
   npx wrangler deploy
   ```
6. Al final aparece la dirección, algo como `https://byte.TU-CUENTA.workers.dev`.

**Conectar la app:** en la app → Ajustes → Cerebro de Byte → pega la dirección y la
clave de la app → Guardar → Probar. Debe decir "Byte responde ✓".

> Si pruebas desde `http://localhost:8000`, el worker ya lo permite.

---

## Parte 4 · Instalar en el celular

1. Abre `https://cihenzi.github.io/byte/` en el celular.
   - **iPhone:** en Safari → botón Compartir → **Agregar a pantalla de inicio**.
   - **Android:** en Chrome → menú ⋮ → **Instalar app**.
2. Abre Byte desde el ícono.
3. **Importante:** los datos del computador NO pasan solos al celular (cada navegador
   guarda los suyos). En el celular: Ajustes → Importar → elige `mis-datos.json`
   (mándatelo por correo o Drive) y conecta a Byte de nuevo.
4. Haz respaldos de vez en cuando: Ajustes → Descargar respaldo.

---

## Problemas comunes

| Síntoma | Causa probable |
|---|---|
| Pantalla "CARGANDO BYTE" que no avanza | Abriste con doble clic. Usa el servidor local o la dirección de GitHub Pages |
| "No conecta: Failed to fetch" | Dirección del worker mal escrita, o `ORIGEN_PERMITIDO` no coincide con tu dirección de GitHub Pages |
| "Clave de la app incorrecta" | La clave en Ajustes no es igual al `APP_TOKEN` del worker |
| Error de Claude sobre créditos | Sin saldo en la Console o llegaste al tope |
| Cambié algo y el celular no lo muestra | Sube `VERSION` en `sw.js`, publica y cierra/abre la app dos veces |
