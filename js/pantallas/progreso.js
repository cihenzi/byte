/* Pantalla PROGRESO: avance del plan, medidas, peso, metas de la semana y resumen */

import { estado, guardar, pautaActiva, registrosDe } from "../estado.js";
import { hoyISO, esc, entero, decimal, diaMes, lunesDe, sumarDias, avisar, nuevoId, numero, deISO } from "../util.js";
import { avancePlan, proximoControl, adherencia, metasSemanaConGym, totalesDia, estadoDia, controles, lecturaRecomposicion, tendenciaPeso } from "../calculos.js";
import { cabecera, ventana, byte, vacioByte } from "../ui.js";
import { resumenSemanal, byteConectado } from "../api.js";

let generando = false;
let editandoBio = false;

const PREGUNTAS_BIO = [
  ["energia_entreno", "Energía en los entrenamientos"],
  ["recuperacion", "Recuperación muscular"],
  ["hambre", "Hambre entre comidas"],
  ["sueno_calidad", "Calidad del descanso"],
  ["energia_dia", "Energía durante el día"],
];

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
  const tendencia = tendenciaPeso();
  const pesos = tendencia.map((p) => ({ fecha: p.fecha, valor: p.peso }));
  const ultimoPeso = pesos[pesos.length - 1];
  const cs = controles();
  const lectura = lecturaRecomposicion();
  const ultimoControl = cs[cs.length - 1];
  const bio = estado.biofeedback[lunes];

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
      <span class="sys" style="color: var(--holo-cian)">RECOMPOSICIÓN</span>
      <a class="sys" href="#control" style="text-decoration: none">+ CONTROL &gt;</a>
    </div>
    ${lectura ? `<div class="semaforo" style="border-color: ${COLOR_SEM[lectura.color]}"><span class="semaforo__luz" style="background: ${COLOR_SEM[lectura.color]}"></span><span>${esc(lectura.texto)}</span></div>
    <div class="grilla-3">
      ${dato("Peso", lectura.actual.peso, lectura.delta.peso, "kg")}
      ${dato("Masa grasa", lectura.actual.masa_grasa, lectura.delta.masa_grasa, "kg")}
      ${dato("Masa magra", lectura.actual.masa_magra, lectura.delta.masa_magra, "kg", false)}
      ${dato("Cintura", lectura.actual.cintura_cm, lectura.delta.cintura, "cm")}
      ${dato("Abdominal", lectura.actual.abdominal, lectura.delta.abdominal, "cm")}
      ${dato("Cadera", lectura.actual.cadera, lectura.delta.cadera, "cm")}
    </div>` : `<span class="nota">Con dos controles de medidas, aquí verás si estás bajando grasa y ganando músculo.</span>`}
    ${ultimoControl ? `<div class="seccion-titulo nota"><span>Cintura/talla: <b style="color: var(--text); font-weight: 500">${ultimoControl.cintura_talla ? (Math.round(ultimoControl.cintura_talla * 100) / 100).toString().replace(".", ",") : "—"}</b></span><span>Cintura/cadera: <b style="color: var(--text); font-weight: 500">${ultimoControl.cintura_cadera ? (Math.round(ultimoControl.cintura_cadera * 100) / 100).toString().replace(".", ",") : "—"}</b></span></div>` : ""}
    ${(() => { const c = cs.filter((x) => x.pct_grasa); return c.length >= 2 ? `<span class="sys" style="font-size: 15px; color: var(--text-faint)">% GRASA EN TUS CONTROLES</span>${grafico(c, "pct_grasa")}` : ""; })()}
    <a class="btn btn-link" href="#control">VER Y ANOTAR MEDIDAS</a>
  </section>

  <section class="glass pila">
    <div class="seccion-titulo">
      <span class="sys" style="color: var(--pink-soft)">PESO · TENDENCIA</span>
      <span class="sys" style="color: var(--text-muted)">${ultimoPeso ? `${decimal(ultimoPeso.valor)} KG` : ""}</span>
    </div>
    ${tendencia.length >= 2 ? graficoPeso(tendencia) : `<span class="nota">Anota tu peso los viernes en Hoy. Con varios pesajes verás la tendencia.</span>`}
    ${tendencia.length >= 2 ? `<span class="nota">La línea rosada es el promedio de tus últimos 4 pesajes: muestra la tendencia real, sin los cambios del día a día por agua o sal. Los puntos huecos no fueron en ayunas o después del baño, y no cuentan en el promedio.</span>` : ""}
  </section>

  <section class="grilla-2">
    <div class="glass habito">
      <span class="sys" style="color: var(--holo-cian)">ADHERENCIA</span>
      <span class="habito__valor">${adh == null ? "—" : `${adh}%`}</span>
      <span class="nota">Días dentro de tu pauta (7 días)</span>
    </div>
    <a class="glass habito" href="#reporte" style="text-decoration: none; color: inherit">
      <span class="sys" style="color: var(--holo-lila)">REPORTE.DOC</span>
      <span class="habito__valor" style="font-size: 15px">Para tu nutricionista</span>
      <span class="nota">Metas, medidas, menú y balance &gt;</span>
    </a>
  </section>

  <section class="glass pila">
    <div class="seccion-titulo">
      <span class="sys" style="color: var(--holo-lila)">CÓMO TE SIENTES · SEM ${diaMes(lunes)}</span>
      ${bio && !editandoBio ? `<button class="link-sys" id="editar-bio" style="padding: 0">EDITAR</button>` : ""}
    </div>
    ${bio && !editandoBio ? `<div class="grilla-3">
      ${PREGUNTAS_BIO.map(([k, n]) => `<div><span class="etiqueta">${n}</span><span class="sys grande">${bio[k] ?? "—"}/10</span></div>`).join("")}
      <div><span class="etiqueta">Horas de sueño</span><span class="sys grande">${bio.sueno_horas ?? "—"} h</span></div>
    </div>
    ${historialBio()}` : formularioBio(bio)}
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

  app.querySelector("#editar-bio")?.addEventListener("click", () => { editandoBio = true; refrescar(); });
  app.querySelectorAll("[data-bio]").forEach((r) => r.addEventListener("input", () => {
    app.querySelector(`#v-${r.dataset.bio}`).textContent = r.value;
  }));
  app.querySelector("#guardar-bio")?.addEventListener("click", () => {
    const v = { fecha: hoy };
    app.querySelectorAll("[data-bio]").forEach((r) => (v[r.dataset.bio] = Number(r.value)));
    v.sueno_horas = numero(app.querySelector("#bio-sueno").value) || null;
    for (const k of ["fatiga", "ansiedad", "cansancio"]) v[k] = app.querySelector(`#bio-${k}`).checked;
    estado.biofeedback[lunes] = v;
    editandoBio = false; guardar(); avisar("Guardado"); refrescar();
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

const COLOR_SEM = { ok: "var(--holo-cian)", alerta: "var(--pink)", neutro: "var(--holo-lila)" };

function dato(nombre, valor, delta, unidad, menosEsMejor = true) {
  const color = delta == null || Math.abs(delta) < 0.05 ? "var(--text-faint)" : (delta < 0) === menosEsMejor ? "var(--holo-cian)" : "var(--pink)";
  return `<div><span class="etiqueta">${nombre}</span><span class="sys grande">${valor != null ? decimal(valor) : "—"}</span><span class="sys" style="font-size: 14px; color: ${color}">${delta != null ? `${delta > 0 ? "+" : ""}${decimal(delta)} ${unidad}` : ""}</span></div>`;
}

function formularioBio(bio = {}) {
  return `<span class="nota">Las mismas preguntas del control de tu nutricionista. Un minuto, una vez por semana.</span>
    ${PREGUNTAS_BIO.map(([k, n]) => `<div class="fila-slider">
      <label for="bio-${k}" class="fila-slider__nombre">${n}</label>
      <input id="bio-${k}" type="range" min="1" max="10" step="1" value="${bio?.[k] ?? 7}" data-bio="${k}">
      <span class="sys" id="v-${k}">${bio?.[k] ?? 7}</span>
    </div>`).join("")}
    <div class="fila-slider"><label for="bio-sueno" class="fila-slider__nombre">Horas de sueño promedio</label><input id="bio-sueno" class="campo" inputmode="decimal" style="width: 80px" value="${bio?.sueno_horas ?? ""}"></div>
    <label class="fila-check"><input type="checkbox" id="bio-fatiga" ${bio?.fatiga ? "checked" : ""}> Me sentí sin fuerzas o con fatiga excesiva entrenando</label>
    <label class="fila-check"><input type="checkbox" id="bio-ansiedad" ${bio?.ansiedad ? "checked" : ""}> Tuve momentos de ansiedad por comer</label>
    <label class="fila-check"><input type="checkbox" id="bio-cansancio" ${bio?.cansancio ? "checked" : ""}> Tuve momentos de mucho cansancio o falta de concentración</label>
    <button class="btn" id="guardar-bio">GUARDAR SEMANA</button>`;
}

function historialBio() {
  const semanas = Object.entries(estado.biofeedback).sort(([a], [b]) => a.localeCompare(b)).slice(-8);
  if (semanas.length < 2) return "";
  const barras = (k, color) => semanas.map(([, v]) => `<span title="${v[k] ?? ""}" style="height: ${((v[k] || 0) / 10) * 100}%; background: ${color}"></span>`).join("");
  return `<div class="mini-barras-grupo">
    <div><span class="etiqueta">Energía entrenando</span><div class="mini-barras">${barras("energia_entreno", "var(--holo-cian)")}</div></div>
    <div><span class="etiqueta">Calidad de sueño</span><div class="mini-barras">${barras("sueno_calidad", "var(--holo-lila)")}</div></div>
    <div><span class="etiqueta">Hambre</span><div class="mini-barras">${barras("hambre", "var(--pink)")}</div></div>
  </div>`;
}

/** Peso: puntos de cada pesaje y línea del promedio móvil. */
function graficoPeso(t) {
  const W = 318, H = 150, x0 = 34, x1 = 306, y0 = 16, y1 = 110;
  const vals = t.flatMap((p) => [p.peso, p.media]);
  const min = Math.floor(Math.min(...vals) - 0.5), max = Math.ceil(Math.max(...vals) + 0.5);
  const x = (i) => x0 + (t.length === 1 ? 0 : (i * (x1 - x0)) / (t.length - 1));
  const y = (v) => y0 + ((max - v) * (y1 - y0)) / (max - min || 1);
  const media = t.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.media).toFixed(1)}`).join(" ");
  const fmt = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" });
  const etiquetas = [0, Math.floor((t.length - 1) / 2), t.length - 1].filter((v, i, a) => a.indexOf(v) === i);
  return `<svg class="grafico" role="img" aria-label="Tendencia de peso" viewBox="0 0 ${W} ${H}">
    <g stroke="rgba(255,255,255,0.08)"><path d="M${x0} ${y0} H${x1} M${x0} ${y1} H${x1}"/></g>
    <g font-family="VT323, monospace" font-size="15" fill="#C9A8BE"><text x="0" y="${y0 + 4}">${max}</text><text x="0" y="${y1 + 4}">${min}</text></g>
    <path d="${media}" fill="none" stroke="#FF3FA4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    ${t.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.peso).toFixed(1)}" r="3.5" fill="${p.ok ? "#7FD8FF" : "#050307"}" stroke="#7FD8FF" stroke-width="1.5"/>`).join("")}
    <g font-family="VT323, monospace" font-size="14" fill="#E3C9D9" text-anchor="middle">${etiquetas.map((i) => `<text x="${x(i).toFixed(1)}" y="136">${fmt.format(deISO(t[i].fecha)).replace(/\./g, "").toUpperCase()}</text>`).join("")}</g>
  </svg>`;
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
