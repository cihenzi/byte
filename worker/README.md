# Intermediario de Byte (Cloudflare Worker)

Este pequeño programa vive en internet (gratis, en Cloudflare) y es el único
que conoce tu API key de Claude. La app le habla a él; él le habla a Claude.
Ver `docs/DECISIONES.md` (D4) y `docs/DESPLIEGUE.md` (paso a paso completo).

## Archivos

| Archivo | Qué es |
|---|---|
| `src/index.js` | El código: rutas `/salud`, `/comida`, `/pauta`, `/chat`, `/resumen` |
| `wrangler.toml` | Configuración: nombre, origen permitido, modelos |
| `package.json` | Para instalar `wrangler`, la herramienta de Cloudflare |
| `.dev.vars.ejemplo` | Plantilla de secretos para probar en tu computador |

## Comandos (los corres tú, dentro de la carpeta `worker`)

```bash
npm install                                 # instala wrangler (una vez)
npx wrangler login                          # abre el navegador para entrar a Cloudflare
npx wrangler secret put ANTHROPIC_API_KEY   # pega tu API key de Claude
npx wrangler secret put APP_TOKEN           # inventa una clave larga para tu app
npx wrangler deploy                         # publica el intermediario
```

Para probarlo en tu computador antes de publicar: copia `.dev.vars.ejemplo` como
`.dev.vars`, complétalo y corre `npm run dev`.
