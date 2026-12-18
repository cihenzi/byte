/* Pantalla PROGRESO: avance del plan, medidas, peso, metas de la semana y resumen */

import { estado, guardar, pautaActiva, registrosDe } from "../estado.js";
import { hoyISO, esc, entero, decimal, diaMes, lunesDe, sumarDias, avisar, nuevoId, numero, deISO } from "../util.js";
import { avancePlan, proximoControl, adherencia, metasSemanaConGym, totalesDia, estadoDia } from "../calculos.js";
import { cabecera, ventana, byte, vacioByte } from "../ui.js";
import { resumenSemanal, byteConectado } from "../api.js";

let generando = false;

export function render(app, refrescar) {
  const pauta = pautaActiva();
  const hoy = hoyISO();
  if (!pauta) { app.innerHTML = vacioByte("Carga una pauta en Ajustes para ver tu progreso."); return; }

  const plan = avancePlan(pauta);
  const control = proximoControl(pauta);
  const adh = adherencia();
  const metas = metasSemanaConGym(hoy, pauta);
  const lunes = lunesDe(hoy);
  const resumen = estado.resumenes[lunes];
  const pesos = Object.entries(estado.habitos).filter(([, h]) => h.peso_kg).map(([f, h]) => ({ fecha: f, valor: h.peso_kg })).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const ultimoPeso = pesos[pesos.length - 1];

  app.innerHTML = `
  ${cabecera("SYSTEM.STATS", "Progreso")}

  ${plan?.semanas ? `<section class="glass pila">
    <div class="seccion-titulo">
      <span class="sys" style="color: var(--pink-soft)">${pauta.tipo === "deficit" ? `DÉFICIT −${pauta.deficit_pct || ""}%` : "NORMOCALÓRICA"} · ${entero(pauta.metas.kcal)} KCAL</span>
      <span class="sys" style="color: var(--text-muted)">SEM ${Math.min(plan.semana, plan.semanas)}/${plan.semanas}</span>
    </div>
    <div class="bloques">${Array.from({ length: plan.semanas }, (_, i) => `<span class="${i < plan.semana ? "lleno" : ""} ${i === plan.semana - 1 ? "pulse" : ""}"></span>`).join("")}</div>
    <div class="seccion-titulo nota"><span>${diaMes(pauta.inicio)}</span><span>Termina aprox. ${diaMes(plan.fin)}</span></div>
    ${control ? `<div class="nota-byte">${ICONO_CAL}<span>Próximo control de medidas: <b style="color: var(--holo-rosa); font-weight: 500">${diaMes(control)}</b>.${plan.semanas && sumarDias(pauta.inicio, plan.semanas * 7) <= sumarDias(control, 10) ? " Ese día pide la pauta que sigue." : ""}</span></div>` : ""}
  </section>` : ""}

  <section class="glass pila">
    <div class="seccion-titulo">
      <span class="sys" style="color: var(--holo-cian)">% GRASA · CONTROLES</span>
      <span class="sys" style="color: var(--text-muted)">${estado.medidas.length ? `CINTURA ${decimal(estado.medidas[estado.medidas.length - 1].cintura_cm)} CM` : ""}</span>
    </div>
    ${grafico(estado.medidas.filter((m) => m.pct_grasa), "pct_grasa")}
    ${estado.medidas.length >= 2 ? `<span class="nota">${comparacion(estado.medidas)}</span>` : `<span class="nota">Agrega tus controles abajo para ver la curva.</span>`}
    <details class="detalles">
      <summary class="link-sys">+ AGREGAR CONTROL</summary>
      <div class="grilla-3" style="margin-top: 10px">
        <div><label class="etiqueta" for="c-fecha">Fecha</label><input id="c-fecha" class="campo" type="date" value="${hoy}"></div>
        <div><label class="etiqueta" for="c-grasa">% grasa</label><input id="c-grasa" class="campo" inputmode="decimal"></div>
        <div><label class="etiqueta" for="c-cintura">Cintura cm</label><input id="c-cintura" class="campo" inputmode="decimal"></div>
      </div>
      <button class="btn" id="agregar-control" style="margin-top: 10px; width: 100%">GUARDAR CONTROL</button>
    </details>
  </section>

  <section class="grilla-2">
    <div class="glass habito">
      <span class="sys" style="color: var(--pink-soft)">PESO</span>
      <span class="habito__valor">${ultimoPeso ? `${decimal(ultimoPeso.valor)} kg` : "—"}</span>
      <span class="nota">${ultimoPeso ? `Último: ${diaMes(ultimoPeso.fecha)}${pesos.length > 1 ? ` · ${signo(ultimoPeso.valor - pesos[pesos.length - 2].valor)} kg` : ""}` : "Anótalo en Hoy el viernes"}</span>
    </div>
    <div class="glass habito">
      <span class="sys" style="color: var(--holo-cian)">ADHERENCIA</span>
      <span class="habito__valor">${adh == null ? "—" : `${adh}%`}</span>
      <span class="nota">Días dentro de tu pauta (7 días)</span>
    </div>
  </section>

  ${metas.length ? `<section class="glass pila">
    <span class="sys" style="color: var(--holo-lila)">METAS DE LA SEMANA</span>
    ${metas.map((m) => {
      const color = m.tipo === "max" ? (m.valor > m.meta ? "var(--pink)" : "var(--chrome-pink)") : "var(--holo-cian)";
      const celdas = Array.from({ length: m.meta }, (_, i) => `<span style="border-color: ${color}; background: ${i < m.valor ? color : "transparent"}"></span>`).join("");
      return `<div class="fila-meta"><span class="fila-meta__nombre">${esc(m.nombre)}</span><span class="celdas">${celdas}</span><span class="sys" style="color: ${color}">${m.valor}/${m.meta}${m.tipo === "max" ? " máx" : ""}</span></div>`;
    }).join("")}
  </section>` : ""}

  ${ventana("RESUMEN SEMANAL.LOG", `SEM ${diaMes(lunes)}`, `<div class="window__body pila">
    ${resumen
      ? `<div class="texto-byte">${esc(resumen).replace(/\n/g, "<br>")}</div>`
      : `<span style="color: var(--text-muted)">Byte puede escribirte un análisis de la semana: adherencia, peso y medidas, metas cumplidas y una o dos cosas concretas para la que viene.</span>`}
    <button class="btn" id="resumen" ${generando ? "disabled" : ""}>${generando ? "ESCRIBIENDO…" : resumen ? "ACTUALIZAR RESUMEN" : "PEDIR RESUMEN A BYTE"}</button>
  </div>`)}
  `;

  app.querySelector("#agregar-control")?.addEventListener("click", () => {
    const fecha = app.querySelector("#c-fecha").value;
    const pct = numero(app.querySelector("#c-grasa").value);
    const cin = numero(app.querySelector("#c-cintura").value);
    if (!fecha || (!pct && !cin)) return avisar("Completa la fecha y al menos un valor.");
    estado.medidas = estado.medidas.filter((m) => m.fecha !== fecha);
    estado.medidas.push({ fecha, pct_grasa: pct || null, cintura_cm: cin || null });
    estado.medidas.sort((a, b) => a.fecha.localeCompare(b.fecha));
    guardar(); avisar("Control guardado"); refrescar();
  });

  app.querySelector("#resumen").addEventListener("click", async () => {
    if (!byteConectado()) return avisar("Conecta a Byte en Ajustes.");
    generando = true; refrescar();
    try {
      const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).filter((d) => d <= hoy).map((d) => ({
        fecha: d, estado: estadoDia(d), totales: totalesDia(d), habitos: estado.habitos[d] || null,
        comidas: registrosDe(d).map((r) => `${r.comida}: ${r.descripcion || r.items.map((i) => i.nombre).join(", ")}`),
      }));
      const r = await resumenSemanal({ dias, metas, medidas: estado.medidas.slice(-3), pesos: pesos.slice(-4), plan });
      estado.resumenes[lunes] = r.texto;
      guardar();
    } catch (e) { avisar(e.message); }
    generando = false; refrescar();
  });
}

/** Gráfico de línea simple en SVG, calculado con los datos. */
function grafico(puntos, campo) {
  if (puntos.length < 2) return "";
  const W = 318, H = 150, x0 = 30, x1 = 306, y0 = 20, y1 = 100;
  const vals = puntos.map((p) => p[campo]);
  let min = Math.floor(Math.min(...vals) - 1), max = Math.ceil(Math.max(...vals) + 1);
  const x = (i) => x0 + (i * (x1 - x0)) / (puntos.length - 1);
  const y = (v) => y0 + ((max - v) * (y1 - y0)) / (max - min);
  const d = puntos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[campo]).toFixed(1)}`).join(" ");
  const mitad = (min + max) / 2;
  const fmt = new Intl.DateTimeFormat("es-CL", { month: "short", year: "2-digit" });
  return `<svg class="grafico" role="img" aria-label="Evolución del porcentaje de grasa" viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="linea" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B8A9FF"/><stop offset="0.5" stop-color="#7FD8FF"/><stop offset="1" stop-color="#FF9AE0"/></linearGradient></defs>
    <g stroke="rgba(255,255,255,0.08)"><path d="M${x0} ${y0} H${x1} M${x0} ${y(mitad)} H${x1} M${x0} ${y1} H${x1}"/></g>
    <g font-family="VT323, monospace" font-size="15" fill="#C9A8BE"><text x="0" y="${y0 + 4}">${max}</text><text x="0" y="${y(mitad) + 4}">${decimal(mitad)}</text><text x="0" y="${y1 + 4}">${min}</text></g>
    <path class="dibujar" d="${d}" fill="none" stroke="url(#linea)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="#050307" stroke="#FF9AE0" stroke-width="2">${puntos.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p[campo]).toFixed(1)}" r="4"/>`).join("")}</g>
    <g font-family="VT323, monospace" font-size="14" fill="#E3C9D9" text-anchor="middle">${puntos.map((p, i) => (puntos.length <= 7 || i % 2 === 0 || i === puntos.length - 1) ? `<text x="${x(i).toFixed(1)}" y="130">${fmt.format(deISO(p.fecha)).replace(/\./g, "").replace(" ", "").toUpperCase()}</text>` : "").join("")}</g>
  </svg>`;
}

function comparacion(medidas) {
  const con = medidas.filter((m) => m.pct_grasa);
  if (con.length < 2) return "";
  const dif = con[con.length - 1].pct_grasa - con[0].pct_grasa;
  return `Desde el primer control: ${signo(dif)} puntos de % grasa.`;
}

const signo = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${decimal(Math.abs(n))}`;

const ICONO_CAL = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF9AE0" stroke-width="1.6" stroke-linecap="round" style="flex-shrink: 0"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>`;
