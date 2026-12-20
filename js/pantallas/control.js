/* Pantalla CONTROL: anotar medidas (las mismas que pide tu nutricionista) y ver el análisis */

import { estado, guardar, guardarMedida } from "../estado.js";
import { hoyISO, esc, decimal, numero, avisar, diaMes, fechaCorta } from "../util.js";
import { CAMPOS_MEDIDA, controles, pesoCercano, lecturaRecomposicion, avancePlan } from "../calculos.js";
import { cabecera, ventana, byte } from "../ui.js";
import { analizar, byteConectado } from "../api.js";

let fecha = null;
let analizando = false;

export function render(app, refrescar, params) {
  const hoy = hoyISO();
  if (params.get("fecha")) { fecha = params.get("fecha"); history.replaceState(null, "", "#control"); }
  if (!fecha) fecha = hoy;
  const existente = estado.medidas.find((m) => m.fecha === fecha) || {};
  const pesoSugerido = existente.peso_kg ?? pesoCercano(fecha) ?? "";
  const cs = controles();
  const ultimo = cs[cs.length - 1];
  const lectura = lecturaRecomposicion();
  const texto = estado.analisis[ultimo?.fecha];

  app.innerHTML = `
  <header class="cabecera">
    <div class="cabecera__fila" style="justify-content: flex-start; gap: 12px; align-items: center">
      <a class="icono-btn" href="#progreso" aria-label="Volver a Progreso" style="width: 44px; height: 44px">&lt;</a>
      <div>
        <span class="sys" style="color: var(--holo-rosa)">&gt;&gt; CONTROL DE MEDIDAS<span class="cursor">_</span></span>
        <h1 class="chrome">Medidas</h1>
      </div>
    </div>
  </header>

  <section class="glass pila">
    <div class="seccion-titulo">
      <label class="sys" for="c-fecha" style="color: var(--holo-cian)">FECHA DEL CONTROL</label>
      <input id="c-fecha" class="campo" type="date" value="${fecha}" style="width: 160px">
    </div>
    <span class="nota">Mídete en ayunas, con la cinta firme pero sin apretar. Los campos con * son los que pide tu nutricionista. Talla: ${estado.perfil?.talla_cm ? `${estado.perfil.talla_cm} cm` : `<a href="#ajustes">configúrala en Ajustes</a>`}.</span>
    <div class="grilla-2">
      ${CAMPOS_MEDIDA.map(([k, nombre, unidad, obligatorio]) => `<div>
        <label class="etiqueta" for="m-${k}">${nombre}${obligatorio ? " *" : ""} <span style="color: var(--text-faint)">(${unidad})</span></label>
        <input id="m-${k}" class="campo" inputmode="decimal" data-campo="${k}" value="${esc(k === "peso_kg" ? pesoSugerido : existente[k] ?? "")}" placeholder="${ultimo?.[k] != null ? `antes: ${decimal(ultimo[k])}` : ""}">
      </div>`).join("")}
    </div>
    <label class="etiqueta" for="m-notas">Notas (opcional)</label>
    <input id="m-notas" class="campo" value="${esc(existente.notas || "")}" placeholder="Retención, semana de mucho entrenamiento…">
    <button class="btn btn--solid" id="guardar-control">GUARDAR CONTROL</button>
  </section>

  ${lectura ? tarjetaComparacion(lectura) : ""}

  ${ultimo ? ventana("ANÁLISIS DE BYTE", diaMes(ultimo.fecha), `<div class="window__body pila">
    ${texto ? `<div class="texto-byte">${esc(texto).replace(/\n/g, "<br>")}</div>` : `<div class="fila-byte">${byte(40)}<span style="color: var(--text-muted)">Byte puede comparar este control con los anteriores y explicarte qué significa para tu recomposición.</span></div>`}
    ${analizando ? `<div class="carga"><div class="carga__barra load"></div></div>` : ""}
    <button class="btn" id="analizar" ${analizando ? "disabled" : ""}>${analizando ? "ANALIZANDO…" : texto ? "VOLVER A ANALIZAR" : "ANALIZAR CON BYTE"}</button>
  </div>`) : ""}

  ${cs.length ? `<section class="glass pila">
    <span class="sys" style="color: var(--holo-lila)">HISTORIAL</span>
    ${[...cs].reverse().map((c) => `<a class="fila-evento" href="#control?fecha=${c.fecha}" style="text-decoration: none; color: inherit">
      <span class="sys" style="color: var(--holo-rosa)">${fechaCorta(c.fecha)}</span>
      <span class="nota" style="color: var(--text-muted)">${[c.peso ? `${decimal(c.peso)} kg` : "", c.pct_grasa ? `${decimal(c.pct_grasa)}% grasa` : "", c.cintura_cm ? `cintura ${decimal(c.cintura_cm)}` : "", c.abdominal ? `abd. ${decimal(c.abdominal)}` : ""].filter(Boolean).join(" · ")}</span>
    </a>`).join("")}
  </section>` : ""}
  `;

  app.querySelector("#c-fecha").addEventListener("change", (e) => { fecha = e.target.value || hoy; refrescar(); });

  app.querySelector("#guardar-control").addEventListener("click", () => {
    const m = { fecha };
    let alguno = false;
    app.querySelectorAll("[data-campo]").forEach((inp) => {
      const v = numero(inp.value);
      if (v > 0) { m[inp.dataset.campo] = v; alguno = true; }
    });
    const notas = app.querySelector("#m-notas").value.trim();
    if (notas) m.notas = notas;
    if (!alguno) return avisar("Anota al menos una medida.");
    if (m.peso_kg && (m.peso_kg < 25 || m.peso_kg > 300)) return avisar("Ese peso no parece correcto.");
    guardarMedida(m);
    if (m.peso_kg) {
      // el peso del control también cuenta como pesaje del día
      estado.habitos[fecha] = { ...(estado.habitos[fecha] || {}), peso_kg: m.peso_kg };
      guardar();
    }
    avisar("Control guardado");
    refrescar();
  });

  app.querySelector("#analizar")?.addEventListener("click", async () => {
    if (!byteConectado()) return avisar("Conecta a Byte en Ajustes.");
    analizando = true; refrescar();
    try {
      const datos = {
        objetivo: "recomposición corporal (bajar grasa y ganar músculo), sin importar tanto el peso",
        perfil: { talla_cm: estado.perfil?.talla_cm, peso_usual: estado.perfil?.peso_usual },
        controles: controles().slice(-5),
        plan: avancePlan(),
      };
      const r = await analizar({ tipo: "control", datos });
      estado.analisis[controles().slice(-1)[0].fecha] = r.texto;
      guardar();
    } catch (e) { avisar(e.message); }
    analizando = false; refrescar();
  });
}

function tarjetaComparacion(l) {
  const { actual: a, anterior: b, delta } = l;
  const fila = (nombre, va, vb, d, unidad, menosEsMejor = true) => {
    if (va == null && vb == null) return "";
    const color = d == null || Math.abs(d) < 0.05 ? "var(--text-muted)" : (d < 0) === menosEsMejor ? "var(--holo-cian)" : "var(--pink)";
    return `<div class="fila-comparacion"><span>${nombre}</span><span class="sys">${vb != null ? decimal(vb) : "—"}</span><span class="sys">${va != null ? decimal(va) : "—"}</span><span class="sys" style="color: ${color}">${d != null ? `${d > 0 ? "+" : ""}${decimal(d)} ${unidad}` : ""}</span></div>`;
  };
  const colorSem = { ok: "var(--holo-cian)", alerta: "var(--pink)", neutro: "var(--holo-lila)" }[l.color];
  return `<section class="glass pila">
    <span class="sys" style="color: var(--holo-cian)">RECOMPOSICIÓN · ${diaMes(b.fecha)} → ${diaMes(a.fecha)}</span>
    <div class="semaforo" style="border-color: ${colorSem}"><span class="semaforo__luz" style="background: ${colorSem}"></span><span>${esc(l.texto)}</span></div>
    <div class="fila-comparacion fila-comparacion--titulo"><span></span><span>ANTES</span><span>AHORA</span><span>CAMBIO</span></div>
    ${fila("Peso", a.peso, b.peso, delta.peso, "kg")}
    ${fila("Masa grasa", a.masa_grasa, b.masa_grasa, delta.masa_grasa, "kg")}
    ${fila("Masa magra", a.masa_magra, b.masa_magra, delta.masa_magra, "kg", false)}
    ${fila("Cintura", a.cintura_cm, b.cintura_cm, delta.cintura, "cm")}
    ${fila("Abdominal", a.abdominal, b.abdominal, delta.abdominal, "cm")}
    ${fila("Cadera", a.cadera, b.cadera, delta.cadera, "cm")}
    ${fila("Brazo", a.brazo_relajado ?? a.brazo_contraido, b.brazo_relajado ?? b.brazo_contraido, delta.brazo, "cm", false)}
    <span class="nota">Masa grasa y magra = peso × % grasa del control (o el peso más cercano a esa fecha). Sin % grasa no se pueden calcular.</span>
  </section>`;
}
