/* Pantalla REPORTE: el control de seguimiento para tu nutricionista, armado con tus datos */

import { estado, guardar, pautaActiva } from "../estado.js";
import { hoyISO, esc, decimal, entero, avisar, diaMes, fechaLarga, deISO } from "../util.js";
import { periodoReporte, resumenPeriodo, biofeedbackPeriodo, menuPromedio, controles, CAMPOS_MEDIDA, nombreComida } from "../calculos.js";
import { analizar, byteConectado } from "../api.js";

let desde = null;
let escribiendo = false;

const fmtLargo = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric" });
const fecha = (iso) => fmtLargo.format(deISO(iso)).replace(/\./g, "");

export function render(app, refrescar) {
  const hoy = hoyISO();
  const pauta = pautaActiva();
  if (!desde) desde = periodoReporte(hoy).desde;
  const r = resumenPeriodo(desde, hoy, pauta);
  const bio = biofeedbackPeriodo(desde, hoy);
  const menu = menuPromedio(hoy, 30, pauta);
  const cs = controles();
  const actual = cs[cs.length - 1];
  const anterior = cs[cs.length - 2];
  const balance = estado.balances[hoy] ?? "";
  const nombre = estado.perfil?.nombre || "Tu nombre (configúralo en Ajustes)";
  const nutri = estado.perfil?.nutricionista || "";

  const si = (v) => (v == null ? "—" : v ? "Sí" : "No");

  app.innerHTML = `
  <header class="cabecera no-imprimir">
    <div class="cabecera__fila" style="justify-content: flex-start; gap: 12px; align-items: center">
      <a class="icono-btn" href="#progreso" aria-label="Volver a Progreso" style="width: 44px; height: 44px">&lt;</a>
      <div>
        <span class="sys" style="color: var(--holo-rosa)">&gt;&gt; REPORTE.DOC<span class="cursor">_</span></span>
        <h1 class="chrome">Reporte</h1>
      </div>
    </div>
  </header>

  <section class="glass pila no-imprimir">
    <div class="seccion-titulo">
      <label class="sys" for="r-desde" style="color: var(--holo-cian)">PERÍODO DESDE</label>
      <input id="r-desde" class="campo" type="date" value="${desde}" style="width: 160px">
    </div>
    <span class="nota">Parte desde tu último control de medidas. Revisa el reporte, completa tu balance y descárgalo como PDF para mandárselo a tu nutricionista.</span>
    <div class="fila-acciones">
      <button class="btn btn--solid" id="imprimir" style="flex: 1">GUARDAR PDF</button>
      <button class="btn" id="copiar" style="flex: 1">COPIAR TEXTO</button>
    </div>
  </section>

  <article class="reporte" id="reporte">
    <h2>Control de seguimiento</h2>
    <p class="reporte__sub">${esc(nombre)}${nutri ? ` · Nutricionista: ${esc(nutri)}` : ""}</p>
    <p class="reporte__sub">Período: ${fecha(desde)} – ${fecha(hoy)} · Fecha del reporte: ${fecha(hoy)}</p>

    <h3>1. Metas personalizadas</h3>
    <table><thead><tr><th>Meta</th><th>¿Cumplida?</th><th>Detalle</th></tr></thead><tbody>
      ${r.metas.map((m) => `<tr><td>${esc(m.nombre)}${m.meta && m.frecuencia ? ` (${m.tipo === "max" ? "máx." : "mín."} ${decimal(m.meta)} ${m.frecuencia === "diaria" ? (m.unidad || "") + "/día" : "/semana"})` : ""}</td><td>${si(m.cumplida)}</td><td>${esc(m.detalle || "")}</td></tr>`).join("")}
    </tbody></table>
    <p class="reporte__nota">Días con registro de comidas: ${r.diasRegistrados} de ${r.dias}${r.adherencia != null ? ` · Días dentro de la pauta: ${r.adherencia}%` : ""}${r.kcalProm ? ` · Promedio: ${entero(r.kcalProm)} kcal/día` : ""}</p>

    <h3>2. Suplementación</h3>
    ${estado.suplementos.length ? `<table><thead><tr><th>Suplemento</th><th>Comida</th><th>Cantidad</th></tr></thead><tbody>
      ${estado.suplementos.map((x) => `<tr><td>${esc(x.nombre)}</td><td>${esc(x.comida)}</td><td>${esc(x.cantidad)}</td></tr>`).join("")}
    </tbody></table>` : `<p class="reporte__nota">Sin suplementos registrados (agrégalos en Ajustes).</p>`}

    <h3>3. Balance del último mes</h3>
    <textarea id="balance" class="no-imprimir" rows="6" placeholder="Qué te costó, qué te resultó más fácil, cómo te sentiste. Byte puede proponerte un borrador.">${esc(balance)}</textarea>
    <p class="reporte__texto solo-imprimir">${esc(balance).replace(/\n/g, "<br>") || "—"}</p>
    <div class="fila-acciones no-imprimir">
      <button class="btn" id="borrador" ${escribiendo ? "disabled" : ""} style="flex: 1">${escribiendo ? "BYTE ESTÁ ESCRIBIENDO…" : "BORRADOR CON BYTE"}</button>
    </div>

    <h3>4. Biofeedback: recuperación, rendimiento y bienestar</h3>
    ${bio ? `<table><tbody>
      <tr><td>Energía durante los entrenamientos (1–10)</td><td>${decimal(bio.energia_entreno)}</td></tr>
      <tr><td>¿Fatiga excesiva entrenando?</td><td>${si(bio.fatiga)}</td></tr>
      <tr><td>Recuperación muscular (1–10)</td><td>${decimal(bio.recuperacion)}</td></tr>
      <tr><td>Hambre entre comidas (1–10)</td><td>${decimal(bio.hambre)}</td></tr>
      <tr><td>¿Momentos de ansiedad por comer?</td><td>${si(bio.ansiedad)}</td></tr>
      <tr><td>Horas de sueño promedio</td><td>${bio.sueno_horas ? `${decimal(bio.sueno_horas)} h` : "—"}</td></tr>
      <tr><td>Calidad del descanso (1–10)</td><td>${decimal(bio.sueno_calidad)}</td></tr>
      <tr><td>Energía a lo largo del día (1–10)</td><td>${decimal(bio.energia_dia)}</td></tr>
      <tr><td>¿Mucho cansancio o falta de concentración?</td><td>${si(bio.cansancio)}</td></tr>
    </tbody></table><p class="reporte__nota">Promedio de ${bio.semanas} semana${bio.semanas > 1 ? "s" : ""} registrada${bio.semanas > 1 ? "s" : ""} en Progreso.</p>` : `<p class="reporte__nota">Sin datos: completa "Cómo te sientes" en Progreso cada semana.</p>`}

    <h3>5. Actividad física</h3>
    <table><tbody>
      <tr><td>Sesiones de gimnasio por semana</td><td>${decimal(r.gymPorSemana)}</td></tr>
      <tr><td>Pasos promedio por día</td><td>${r.pasosProm ? entero(r.pasosProm) : "—"}</td></tr>
      <tr><td>Agua promedio por día</td><td>${r.aguaProm ? `${decimal(r.aguaProm)} L` : "—"}</td></tr>
    </tbody></table>

    <h3>6. Medidas y circunferencias</h3>
    ${actual ? `<table><thead><tr><th>Medida</th>${anterior ? `<th>${diaMes(anterior.fecha)}</th>` : ""}<th>${diaMes(actual.fecha)}</th></tr></thead><tbody>
      ${CAMPOS_MEDIDA.map(([k, n, u]) => {
        const va = k === "peso_kg" ? actual.peso : actual[k];
        const vb = anterior ? (k === "peso_kg" ? anterior.peso : anterior[k]) : null;
        if (va == null && vb == null) return "";
        return `<tr><td>${n} (${u})</td>${anterior ? `<td>${vb != null ? decimal(vb) : "—"}</td>` : ""}<td>${va != null ? decimal(va) : "—"}</td></tr>`;
      }).join("")}
      ${estado.perfil?.talla_cm ? `<tr><td>Talla (cm)</td>${anterior ? "<td></td>" : ""}<td>${estado.perfil.talla_cm}</td></tr>` : ""}
      ${estado.perfil?.peso_usual ? `<tr><td>Peso usual (kg)</td>${anterior ? "<td></td>" : ""}<td>${decimal(estado.perfil.peso_usual)}</td></tr>` : ""}
    </tbody></table>` : `<p class="reporte__nota">Sin controles de medidas. Anótalos en Progreso → Medidas.</p>`}
    <p class="reporte__nota">Fotos (frente, espalda y 2 de perfil): se envían aparte.</p>

    <h3>7. Menú: un día promedio de la semana</h3>
    <table><thead><tr><th>Comida</th><th>Alimentos y cantidades</th></tr></thead><tbody>
      ${menu.map((m) => `<tr><td>${nombreComida(m.comida)}</td><td>${m.items.length ? m.items.map(esc).join("<br>") : "—"}</td></tr>`).join("")}
    </tbody></table>
    <p class="reporte__nota">Armado con tus comidas más repetidas de los últimos 30 días.</p>
  </article>
  `;

  app.querySelector("#r-desde").addEventListener("change", (e) => { desde = e.target.value || desde; refrescar(); });
  const area = app.querySelector("#balance");
  area.addEventListener("input", () => {
    estado.balances[hoy] = area.value; guardar();
    app.querySelector(".reporte__texto").innerHTML = esc(area.value).replace(/\n/g, "<br>") || "—";
  });
  app.querySelector("#imprimir").addEventListener("click", () => window.print());
  app.querySelector("#copiar").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(textoPlano(app.querySelector("#reporte"))); avisar("Reporte copiado"); }
    catch { avisar("No pude copiar. Usa Guardar PDF."); }
  });
  app.querySelector("#borrador").addEventListener("click", async () => {
    if (!byteConectado()) return avisar("Conecta a Byte en Ajustes.");
    escribiendo = true; refrescar();
    try {
      const res = await analizar({ tipo: "balance", datos: { periodo: { desde, hasta: hoy }, resumen: r, biofeedback: bio, ultimos_controles: cs.slice(-2) } });
      const previo = estado.balances[hoy];
      estado.balances[hoy] = previo ? `${previo}\n\n${res.texto}` : res.texto;
      guardar();
    } catch (e) { avisar(e.message); }
    escribiendo = false; refrescar();
  });
}

/** Texto plano del reporte, para pegarlo en un correo o WhatsApp. */
function textoPlano(el) {
  const lineas = [];
  el.querySelectorAll("h2, h3, p.reporte__sub, p.reporte__nota, p.reporte__texto, tr").forEach((n) => {
    if (n.tagName === "TR") lineas.push([...n.children].map((c) => c.innerText.trim()).join(" | "));
    else if (n.tagName === "H2" || n.tagName === "H3") lineas.push("", n.innerText.toUpperCase());
    else lineas.push(n.innerText.trim());
  });
  return lineas.join("\n").trim();
}
