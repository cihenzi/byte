/* Pantalla CALENDARIO: un punto por día, eventos que vienen */

import { estado, pautaActiva, registrosDe } from "../estado.js";
import { hoyISO, esc, entero, decimal, deISO, aISO, sumarDias, mesAnio, fechaCorta, diaMes } from "../util.js";
import { estadoDia, totalesDia, avancePlan, nombreComida } from "../calculos.js";
import { cabecera, byte } from "../ui.js";

let mes = null;        // primer día del mes que se muestra (ISO)
let elegido = null;    // día seleccionado

const COLOR = { ok: "#7FD8FF", alto: "#FF3FA4", bajo: "#B8A9FF" };

export function render(app, refrescar) {
  const hoy = hoyISO();
  const pauta = pautaActiva();
  if (!mes) mes = hoy.slice(0, 8) + "01";
  if (!elegido) elegido = hoy;

  const primero = deISO(mes);
  const ultimoDia = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate();
  const huecos = (primero.getDay() + 6) % 7; // lunes = 0
  const controles = new Set(pauta?.controles || []);

  let celdas = "<span></span>".repeat(huecos);
  for (let d = 1; d <= ultimoDia; d++) {
    const iso = aISO(new Date(primero.getFullYear(), primero.getMonth(), d));
    const e = iso <= hoy ? estadoDia(iso) : null;
    const clases = ["dia", iso === hoy ? "dia--hoy" : "", iso === elegido ? "dia--elegido" : "", iso > hoy ? "dia--futuro" : ""].join(" ");
    const marca = controles.has(iso) ? `<span class="dia__marca" style="color: var(--chrome-pink)">✦</span>`
      : deISO(iso).getDay() === 5 ? `<span class="dia__marca sys" style="color: var(--holo-lila)">P</span>` : "";
    const punto = e ? `<span class="dia__punto ${e === "sin" ? "dia__punto--vacio" : ""}" style="${e !== "sin" ? `background: ${COLOR[e]}` : ""}"></span>` : `<span class="dia__punto" style="visibility: hidden"></span>`;
    celdas += `<button class="${clases}" data-dia="${iso}" aria-label="${fechaCorta(iso)}${e && e !== "sin" ? `, ${e === "ok" ? "dentro de tu pauta" : e === "alto" ? "te pasaste" : "muy bajo"}` : ""}">${marca}<span class="sys">${d}</span>${punto}</button>`;
  }

  const eDia = estadoDia(elegido);
  const tDia = totalesDia(elegido);
  const hDia = estado.habitos[elegido];
  const regs = registrosDe(elegido);

  app.innerHTML = `
  ${cabecera("SYSTEM.CALENDAR", "Calendario")}

  <section class="glass pila">
    <div class="seccion-titulo" style="align-items: center">
      <button class="cuadro-btn" id="antes" aria-label="Mes anterior">&lt;</button>
      <span class="sys" style="font-size: 22px; letter-spacing: 2px">${mesAnio(mes)}</span>
      <button class="cuadro-btn" id="despues" aria-label="Mes siguiente">&gt;</button>
    </div>
    <div class="semana-letras">${["L", "M", "M", "J", "V", "S", "D"].map((l) => `<span class="sys">${l}</span>`).join("")}</div>
    <div class="mes">${celdas}</div>
    <div class="leyenda">
      <span><i style="background: #7FD8FF"></i>Dentro de tu pauta</span>
      <span><i style="background: #FF3FA4"></i>Te pasaste</span>
      <span><i style="background: #B8A9FF"></i>Muy bajo</span>
      <span><i class="vacio"></i>Sin registro</span>
      <span style="color: var(--holo-lila)">P = pesaje</span><span style="color: var(--chrome-pink)">✦ = control</span>
    </div>
  </section>

  <section class="glass pila">
    <div class="seccion-titulo">
      <span class="sys" style="color: ${COLOR[eDia] || "var(--text-muted)"}">${fechaCorta(elegido)} · ${{ ok: "DENTRO DE TU PAUTA", alto: "TE PASASTE", bajo: "MUY POR DEBAJO", sin: "SIN REGISTRO" }[eDia]}</span>
      ${elegido <= hoy ? `<a class="sys" href="#hoy?fecha=${elegido}" style="text-decoration: none">${regs.length ? "VER / EDITAR" : "ANOTAR"} &gt;</a>` : ""}
    </div>
    ${regs.length || hDia ? `<div class="grilla-4">
      <div><span class="etiqueta">Kcal</span><span class="sys grande">${entero(tDia.kcal)}</span></div>
      <div><span class="etiqueta" style="color: var(--macro-proteina)">Proteína</span><span class="sys grande">${entero(tDia.pro)} g</span></div>
      <div><span class="etiqueta" style="color: var(--holo-cian)">Agua</span><span class="sys grande">${decimal(hDia?.agua_l || 0)} L</span></div>
      <div><span class="etiqueta" style="color: var(--holo-lila)">Pasos</span><span class="sys grande">${entero(hDia?.pasos || 0)}</span></div>
    </div>
    ${regs.map((r) => `<div class="nota">${nombreComida(r.comida)}: ${esc(r.descripcion || r.items.map((i) => i.nombre).join(", "))} · ${entero(r.totales.kcal)} kcal</div>`).join("")}` : `<span class="nota">No hay nada anotado ese día.</span>`}
  </section>

  <section class="pila-apretada">
    <h2 class="chrome" style="margin-bottom: 4px">Lo que viene</h2>
    ${eventos(hoy, pauta).map((e) => `<div class="fila-evento"><span class="sys" style="color: ${e.color}">${e.cuando}</span><span>${esc(e.que)}</span></div>`).join("") || `<span class="nota">Nada agendado.</span>`}
  </section>

  ${mensajeMes(hoy)}
  `;

  app.querySelector("#antes").addEventListener("click", () => { mes = moverMes(mes, -1); refrescar(); });
  app.querySelector("#despues").addEventListener("click", () => { mes = moverMes(mes, 1); refrescar(); });
  app.querySelectorAll("[data-dia]").forEach((b) => b.addEventListener("click", () => { elegido = b.dataset.dia; refrescar(); }));
}

function moverMes(iso, n) {
  const f = deISO(iso);
  return aISO(new Date(f.getFullYear(), f.getMonth() + n, 1));
}

function eventos(hoy, pauta) {
  const lista = [];
  const viernes = sumarDias(hoy, (5 - deISO(hoy).getDay() + 7) % 7);
  lista.push({ fecha: viernes, cuando: viernes === hoy ? "HOY" : fechaCorta(viernes), que: "Pesaje semanal", color: "var(--holo-lila)" });
  for (const c of pauta?.controles || []) if (c >= hoy) lista.push({ fecha: c, cuando: diaMes(c), que: "Control de medidas con tu nutricionista", color: "var(--pink-soft)" });
  const plan = avancePlan(pauta);
  if (plan?.fin && plan.fin >= hoy) lista.push({ fecha: plan.fin, cuando: `~${diaMes(plan.fin)}`, que: "Termina la pauta: pide la siguiente", color: "var(--pink)" });
  for (const p of pauta?.pendientes || []) lista.push({ fecha: p.fecha || "9999", cuando: p.cuando || "", que: p.que, color: "var(--chrome-pink)" });
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 5);
}

function mensajeMes(hoy) {
  const inicio = hoy.slice(0, 8) + "01";
  let ok = 0, total = 0, sin = 0;
  for (let d = inicio; d <= hoy; d = sumarDias(d, 1)) {
    total++;
    const e = estadoDia(d);
    if (e === "ok") ok++;
    if (e === "sin") sin++;
  }
  if (total - sin === 0) return "";
  return `<section class="glass fila-byte">${byte(56)}<span>Este mes llevas <b style="color: var(--holo-cian); font-weight: 500">${ok} de ${total} días</b> dentro de tu pauta${sin ? `, y ${sin} sin registro` : ""}.</span></section>`;
}
