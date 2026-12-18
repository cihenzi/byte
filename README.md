# Byte · Seguidor nutricional

App personal (PWA) para seguir la pauta de alimentación de mi nutricionista:
registro de comidas describiéndolas o con una foto (Byte calcula macros y
porciones), hábitos diarios, metas semanales, calendario, progreso, recetas y
chat con Byte. Se instala en el celular como app.

Diseño completo: https://claude.ai/artifact/5YtM94XX9MEZgBeUJy96yp

## Abrirla en el computador

La app usa módulos de JavaScript, que el navegador no carga con doble clic.
Hay que abrirla con un servidor local (una sola línea):

1. Abre una terminal (Anaconda Prompt o PowerShell) en esta carpeta.
2. Escribe: `python -m http.server 8000`
3. Abre en el navegador: http://localhost:8000
4. Para cerrarlo: Ctrl+C en la terminal.

Primera vez: aparece una **pauta de ejemplo**. Para cargar la tuya:
Ajustes → "Importar respaldo o pauta (JSON)" → elige `privado/mis-datos.json`.

## Publicarla e instalarla en el celular

Paso a paso completo en **`docs/DESPLIEGUE.md`**:
1. Subir la app a GitHub y activar GitHub Pages (gratis).
2. Publicar el intermediario de Byte en Cloudflare (gratis) con tu API key.
3. Abrir la app en el celular → "Agregar a pantalla de inicio".

## Carpetas

| Carpeta / archivo | Qué es |
|---|---|
| `index.html` | El "cascarón" de la app: fondo, barra de navegación y el lugar donde se dibujan las pantallas |
| `manifest.json` | Nombre, colores e íconos para instalarla como app |
| `sw.js` | Service worker: guarda la app en el teléfono para que abra sin internet |
| `css/` | Estilos: `tokens.css` (paleta), `base.css`, `components.css`, `pantallas.css` |
| `js/` | Lógica: arranque, datos, cálculos, conexión con Byte y una carpeta `pantallas/` |
| `data/` | Pauta de ejemplo (pública) |
| `privado/` | Tus datos reales. **No se sube a GitHub** |
| `assets/` | Byte, adornos del fondo e íconos |
| `worker/` | El intermediario que guarda la API key de Claude |
| `docs/` | Documentación |
| `pruebas/` | Páginas de prueba de pasos anteriores |

## Documentación

- `docs/BITACORA.md`: qué hicimos en cada paso
- `docs/DECISIONES.md`: cada decisión y su porqué
- `docs/ESTRUCTURA.md`: qué hace cada archivo
- `docs/MODELO-DE-DATOS.md`: cómo se guardan los datos
- `docs/DESPLIEGUE.md`: cómo publicarla
- `docs/HOJA-DE-RUTA.md`: lo que falta
