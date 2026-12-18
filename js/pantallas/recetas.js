/* Pantalla RECETAS: buscar, filtrar, favoritas, agregar a hoy */

import { estado, guardar, pautaActiva } from "../estado.js";
import { esc, entero, avisar, hoyISO, nuevoId } from "../util.js";
import { porcionesTexto, nombreComida } from "../calculos.js";
import { cabecera, byte } from "../ui.js";

let filtro = "todas";
let busqueda = "";

const COLOR_COMIDA = { desayuno: "var(--holo-lila)", merienda: "var(--chrome-pink)", almuerzo: "var(--holo-cian)", cena: "var(--holo-rosa)" };

export function render(app, refrescar) {
  const pauta = pautaActiva();
  const comidas = Object.keys(pauta?.comidas || {});
  const q = busqueda.toLowerCase();
  const lista = estado.recetas
    .filter((r) => filtro === "todas" || (filtro === "favoritas" ? r.favorita : r.comida_sugerida === filtro))
    .filter((r) => !q || `${r.nombre} ${(r.ingredientes || []).join(" ")}`.toLowerCase().includes(q))
    .sort((a, b) => (b.favorita ? 1 : 0) - (a.favorita ? 1 : 0) || a.nombre.localeCompare(b.nombre));

  app.innerHTML = `
  ${cabecera("SYSTEM.RECIPES", "Recetas")}

  <div class="fila-acciones">
    <label class="oculto" for="buscar">Buscar receta</label>
    <input id="buscar" class="campo" style="flex: 1" placeholder="Batido, quinoa, huevo…" value="${esc(busqueda)}">
  </div>

  <nav class="chips chips--envolver" aria-label="Filtrar recetas">
    ${["todas", ...comidas, "favoritas"].map((f) => `<button class="chip ${f === filtro ? "chip--activo" : ""}" data-filtro="${f}" aria-pressed="${f === filtro}">${f === "todas" ? "TODAS" : f === "favoritas" ? "★ FAVORITAS" : nombreComida(f).toUpperCase()}</button>`).join("")}
  </nav>

  <section class="fila-byte caja-punteada">
    ${byte(52)}
    <div class="pila-apretada">
      <span>¿Viste una receta en internet? Pégame el link o descríbela y la ajusto a tus porciones.</span>
      <a class="sys" href="#chat?texto=${encodeURIComponent("Quiero guardar esta receta y ajustarla a mi pauta: ")}" style="text-decoration: none">AGREGAR CON BYTE &gt;</a>
    </div>
  </section>

  <section class="pila">
    <span class="sys" style="font-size: 16px; color: var(--text-faint)">${lista.length} RECETA${lista.length === 1 ? "" : "S"}</span>
    ${lista.map((r) => `<article class="glass pila-apretada">
      <div class="seccion-titulo" style="align-items: center">
        <span class="sys" style="font-size: 15px; color: ${COLOR_COMIDA[r.comida_sugerida] || "var(--text-faint)"}">${r.comida_sugerida ? nombreComida(r.comida_sugerida).toUpperCase() : "CUALQUIER COMIDA"}</span>
        <div class="fila-acciones" style="gap: 2px">
          <button class="icono-plano" data-fav="${esc(r.id)}" aria-pressed="${!!r.favorita}" aria-label="${r.favorita ? "Quitar de favoritas" : "Marcar como favorita"}">${r.favorita ? "★" : "☆"}</button>
          <button class="icono-plano" data-borrar="${esc(r.id)}" aria-label="Borrar ${esc(r.nombre)}">✕</button>
        </div>
      </div>
      <span class="fuerte" style="font-size: 16px">${esc(r.nombre)}</span>
      ${r.ingredientes?.length ? `<span class="nota">${esc(r.ingredientes.join(", "))}</span>` : ""}
      <div class="seccion-titulo" style="align-items: center; gap: 8px">
        <span class="sys" style="font-size: 15px; color: var(--text-faint)">${r.totales?.kcal ? `${entero(r.totales.kcal)} KCAL · ` : ""}${porcionesTexto(r.porciones) || "Sin porciones"}</span>
        <a class="cuadro-btn" href="#registrar?comida=${r.comida_sugerida || ""}" aria-label="Registrar ${esc(r.nombre)}">+</a>
      </div>
    </article>`).join("") || `<span class="nota">No hay recetas con ese filtro.</span>`}
  </section>
  `;

  const buscar = app.querySelector("#buscar");
  buscar.addEventListener("input", () => {
    busqueda = buscar.value;
    const pos = buscar.selectionStart;
    refrescar();
    const nuevo = app.querySelector("#buscar");
    nuevo.focus(); nuevo.setSelectionRange(pos, pos);
  });
  app.querySelectorAll("[data-filtro]").forEach((b) => b.addEventListener("click", () => { filtro = b.dataset.filtro; refrescar(); }));
  app.querySelectorAll("[data-fav]").forEach((b) => b.addEventListener("click", () => {
    const r = estado.recetas.find((x) => x.id === b.dataset.fav);
    r.favorita = !r.favorita; guardar(); refrescar();
  }));
  app.querySelectorAll("[data-borrar]").forEach((b) => b.addEventListener("click", () => {
    const r = estado.recetas.find((x) => x.id === b.dataset.borrar);
    if (!confirm(`¿Borrar "${r.nombre}"? No se puede deshacer.`)) return;
    estado.recetas = estado.recetas.filter((x) => x.id !== r.id);
    guardar(); avisar("Receta borrada"); refrescar();
  }));
}
