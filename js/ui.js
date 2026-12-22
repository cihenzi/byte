/* =========================================================
   ui.js — Piezas visuales que se repiten entre pantallas
   ---------------------------------------------------------
   Cada función devuelve un pedazo de HTML como texto.
   Las pantallas las combinan.
   ========================================================= */

import { esc, entero, fechaLarga } from "./util.js";
import { desfaseAnillo, LARGO_ANILLO } from "./calculos.js";
import { fechaActiva, esHoy, moverFecha, irA, nombreDia } from "./fecha.js";

export function byte(tam = 56, flota = true) {
  return `<img class="byte${flota ? " float" : ""}" src="assets/byte.svg" alt="" width="${tam}" height="${Math.round(tam * 1.03)}">`;
}

export function cabecera(kicker, titulo, derecha = "") {
  return `<header class="cabecera">
    <div class="cabecera__fila">
      <div>
        <span class="sys" style="color: var(--holo-rosa)">&gt;&gt; ${esc(kicker)}<span class="cursor">_</span></span>
        <h1 class="chrome">${esc(titulo)}</h1>
      </div>
      ${derecha}
    </div>
  </header>`;
}

export function ventana(titulo, derecha, cuerpo) {
  return `<section class="window">
    <div class="window__bar"><span>${esc(titulo)}</span><span>${esc(derecha)}</span></div>
    ${cuerpo}
  </section>`;
}

/** Barra de N bloques; los "llenos" con color. */
export function pixeles(total, llenos, color) {
  const n = Math.max(0, Math.min(total, Math.round(llenos)));
  let html = "";
  for (let i = 0; i < total; i++) {
    const cls = i < n ? (i === n - 1 ? "lleno ultimo" : "lleno") : "";
    html += `<span class="${cls}"></span>`;
  }
  return `<div class="pixeles" style="--color: ${color}">${html}</div>`;
}

/** Cuadritos de porciones (Registrar, Progreso). */
export function cuadros(total, usados, color) {
  let html = "";
  for (let i = 0; i < Math.ceil(total); i++) {
    html += `<span class="cuadro" style="border-color: ${color}; background: ${i < usados ? color : "transparent"}"></span>`;
  }
  return `<span class="cuadros">${html}</span>`;
}

export function barraMacro(nombre, valor, meta, color) {
  const pct = meta ? Math.min(100, (valor / meta) * 100) : 0;
  return `<div class="macro">
    <span class="macro__nombre">${esc(nombre)}</span>
    <span class="sys">${entero(valor)}/${entero(meta)} G</span>
    <div class="macro__barra"><div class="macro__relleno" style="width: ${pct}%; background: ${color}"></div></div>
  </div>`;
}

/** El anillo de calorías con alas y corona de espinas. */
export function anillo(consumido, meta) {
  const desfase = desfaseAnillo(consumido, meta).toFixed(1);
  return `<svg class="anillo__svg" role="img" aria-label="${entero(consumido)} de ${entero(meta)} kcal" viewBox="0 0 318 240">
  <defs>
    <radialGradient id="nucleo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#9EE6FF" stop-opacity="0.55"/><stop offset="0.35" stop-color="#FF3FA4" stop-opacity="0.45"/><stop offset="1" stop-color="#FF3FA4" stop-opacity="0"/></radialGradient>
    <linearGradient id="aro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.35" stop-color="#FF9AE0"/><stop offset="0.7" stop-color="#7FD8FF"/><stop offset="1" stop-color="#B8A9FF"/></linearGradient>
    <linearGradient id="espinaAla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.42" stop-color="#E7D3EA"/><stop offset="0.52" stop-color="#6E4F66"/><stop offset="0.62" stop-color="#F4DDF0"/><stop offset="1" stop-color="#FFB3DD"/></linearGradient>
    <filter id="brilloAla"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <circle class="anillo__nucleo" cx="159" cy="120" r="116" fill="url(#nucleo)"/>
  <ellipse cx="159" cy="120" rx="150" ry="62" fill="none" stroke="#FF3FA4" stroke-opacity="0.55"/>
  <g transform="translate(159 120) scale(1 0.413)"><g class="anillo__orbita">
    <ellipse cx="150" cy="0" rx="3.5" ry="8.5" fill="#FF7EC4"/><ellipse cx="-150" cy="0" rx="3" ry="7.3" fill="#7FD8FF"/>
  </g></g>
  <g class="anillo__alas">
    <g id="ala" fill="url(#espinaAla)" filter="url(#brilloAla)">
      <path d="M226 108 C250 88 272 58 312 26 C282 60 262 90 232 116 Z"/><path d="M312 26 C324 20 332 28 326 40 C324 32 318 30 312 26 Z"/>
      <path d="M232 118 C262 110 290 100 318 106 C292 108 262 118 234 126 Z"/><path d="M226 132 C252 150 274 180 306 214 C276 184 254 158 232 124 Z"/>
      <path d="M306 214 C316 222 312 232 302 232 C308 226 308 220 306 214 Z"/><path d="M262 80 C266 66 274 52 290 42 C278 56 272 68 266 84 Z"/>
      <path d="M282 60 C294 60 304 56 316 46 C306 58 296 64 284 66 Z"/><path d="M274 108 C282 96 292 88 304 76 C298 90 288 98 278 112 Z"/>
      <path d="M250 96 C246 82 252 70 248 54 C256 68 256 82 254 98 Z"/><path d="M270 164 C284 162 296 168 312 166 C298 172 286 172 272 170 Z"/>
      <path d="M288 186 C290 200 286 212 292 226 C282 214 282 200 284 188 Z"/><path d="M252 144 C248 158 254 172 248 186 C258 172 258 158 256 144 Z"/>
    </g>
    <use href="#ala" transform="translate(318 0) scale(-1 1)"/>
    <g fill="url(#espinaAla)" filter="url(#brilloAla)">
      <path d="M159 44 C156 30 158 16 159 2 C160 16 162 30 159 44 Z"/><path d="M142 50 C132 40 128 26 120 14 C132 24 140 36 148 48 Z"/>
      <path d="M176 50 C186 40 190 26 198 14 C186 24 178 36 170 48 Z"/><path d="M159 196 C156 208 158 222 159 238 C160 222 162 208 159 196 Z"/>
    </g>
  </g>
  <circle cx="159" cy="120" r="70" fill="rgba(5,3,7,0.7)" stroke="rgba(255,255,255,0.08)" stroke-width="12"/>
  <circle cx="159" cy="120" r="70" fill="none" stroke="url(#aro)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${LARGO_ANILLO.toFixed(1)}" stroke-dashoffset="${desfase}" transform="rotate(-90 159 120)"/>
  <text x="159" y="122" text-anchor="middle" font-family="Pirata One, serif" font-size="40" fill="#FFFFFF">${entero(consumido)}</text>
  <text x="159" y="144" text-anchor="middle" font-family="VT323, monospace" font-size="18" fill="#F4C6E4">/ ${entero(meta)} KCAL</text>
</svg>`;
}

/** Mensaje vacío con Byte (cuando no hay datos). */
export function vacioByte(texto, accionHTML = "") {
  return `<section class="glass fila-byte">${byte(52)}<div class="pila"><span>${texto}</span>${accionHTML}</div></section>`;
}

/** Barra para cambiar de día: ‹ día anterior · fecha · día siguiente › */
export function navegadorFecha() {
  const f = fechaActiva();
  return `<nav class="nav-fecha" aria-label="Cambiar de día">
    <button class="cuadro-btn" data-dia-mover="-1" aria-label="Día anterior">&lt;</button>
    <div class="nav-fecha__centro">
      <span class="sys">${esc(fechaLarga(f))}</span>
      ${esHoy() ? `<span class="nota">Usa las flechas para ir a días anteriores</span>` : `<button class="link-sys" data-dia-hoy style="padding: 0">VOLVER A HOY</button>`}
    </div>
    <button class="cuadro-btn" data-dia-mover="1" aria-label="Día siguiente" ${esHoy() ? "disabled" : ""}>&gt;</button>
  </nav>`;
}

export function conectarNavegadorFecha(app, refrescar) {
  app.querySelectorAll("[data-dia-mover]").forEach((b) => b.addEventListener("click", () => { moverFecha(Number(b.dataset.diaMover)); refrescar(); }));
  app.querySelector("[data-dia-hoy]")?.addEventListener("click", () => { irA(null); refrescar(); });
}

export { nombreDia };
