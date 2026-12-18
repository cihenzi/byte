/* Pantalla CHAT: conversar con Byte (puede buscar en la web y proponer recetas) */

import { estado, guardar, pautaActiva, registrosDe, habitosDe, agregarRegistro } from "../estado.js";
import { esc, hoyISO, avisar, nuevoId, fotoABase64, entero } from "../util.js";
import { totalesDia, comidaSugerida, porcionesRestantes, nombreComida, porcionesTexto, normalizarPorciones } from "../calculos.js";
import { byte } from "../ui.js";
import { conversar, byteConectado } from "../api.js";

let pensando = false;
let foto = null;
let borrador = "";

const RAPIDAS = ["¿Qué como ahora?", "Resumen de hoy", "Busca una tabla nutricional"];

export function render(app, refrescar, params) {
  if (params.get("texto")) { borrador = params.get("texto"); history.replaceState(null, "", "#chat"); }
  const mensajes = estado.chat.slice(-40);

  app.innerHTML = `
  <header class="fila-byte" style="gap: 14px">
    ${byte(84)}
    <div class="pila-apretada">
      <span class="sys" style="color: ${byteConectado() ? "var(--holo-cian)" : "var(--text-faint)"}">${byteConectado() ? "● EN LÍNEA" : "○ SIN CONECTAR"}</span>
      <h1 class="chrome">Byte</h1>
      <span class="nota">Conoce tu pauta, tus recetas y tu día</span>
    </div>
  </header>

  <section class="conversacion" aria-live="polite">
    ${mensajes.length ? "" : `<div class="burbuja burbuja--byte glass">Hola. Pregúntame lo que quieras sobre tu pauta, pídeme ideas para la próxima comida o que busque la tabla nutricional de algo.</div>`}
    ${mensajes.map((m, i) => m.rol === "yo"
      ? `<div class="burbuja burbuja--yo">${m.foto ? "📷 " : ""}${esc(m.texto)}</div>`
      : `<div class="fila-mensaje">${byte(34, false)}<div class="burbuja burbuja--byte glass">${formato(m.texto)}${m.comida ? tarjetaComida(m, i) : ""}${m.receta ? `<button class="btn" data-receta="${i}" style="margin-top: 10px; width: 100%; font-size: 17px">${m.recetaGuardada ? "RECETA GUARDADA ✓" : `GUARDAR “${esc(m.receta.nombre)}”`}</button>` : ""}</div></div>`).join("")}
    ${pensando ? `<div class="fila-mensaje">${byte(34, false)}<div class="burbuja burbuja--byte glass"><span class="sys" style="color: var(--holo-cian)">PENSANDO…</span><div class="carga"><div class="carga__barra load"></div></div></div></div>` : ""}
  </section>

  <div class="chips chips--envolver">
    ${RAPIDAS.map((r) => `<button class="chip chip--redondo" data-rapida="${esc(r)}">${esc(r.toUpperCase())}</button>`).join("")}
  </div>

  ${foto ? `<div class="fila-foto"><img src="data:image/jpeg;base64,${foto}" alt="Foto adjunta"><button class="mini" id="quitar-foto">QUITAR</button></div>` : ""}

  <form class="glass caja-mensaje" id="form">
    <label class="cuadro-btn cuadro-btn--plano" aria-label="Adjuntar foto">${ICONO_CAMARA}<input id="foto" type="file" accept="image/*" hidden></label>
    <label class="oculto" for="mensaje">Mensaje para Byte</label>
    <input id="mensaje" class="campo campo--plano" placeholder="Pregúntale a Byte" autocomplete="off" value="${esc(borrador)}">
    <button class="cuadro-btn cuadro-btn--solido" aria-label="Enviar" ${pensando ? "disabled" : ""}>${ICONO_ENVIAR}</button>
  </form>
  ${mensajes.length ? `<button class="link-sys" id="limpiar" style="align-self: center">BORRAR CONVERSACIÓN</button>` : ""}
  `;

  // baja al último mensaje
  app.querySelector(".conversacion").lastElementChild?.scrollIntoView({ block: "end" });

  const input = app.querySelector("#mensaje");
  input.addEventListener("input", () => (borrador = input.value));
  app.querySelector("#form").addEventListener("submit", (e) => { e.preventDefault(); enviar(input.value, refrescar); });
  app.querySelectorAll("[data-rapida]").forEach((b) => b.addEventListener("click", () => enviar(b.dataset.rapida, refrescar)));
  app.querySelector("#foto").addEventListener("change", async (e) => { if (e.target.files[0]) { foto = await fotoABase64(e.target.files[0]); refrescar(); } });
  app.querySelector("#quitar-foto")?.addEventListener("click", () => { foto = null; refrescar(); });
  app.querySelector("#limpiar")?.addEventListener("click", () => {
    if (!confirm("¿Borrar toda la conversación con Byte?")) return;
    estado.chat = []; guardar(); refrescar();
  });
  app.querySelectorAll("[data-guardar-comida]").forEach((b) => b.addEventListener("click", () => {
    const m = estado.chat.slice(-40)[Number(b.dataset.guardarComida)];
    if (m.comidaGuardada) return;
    const c = m.comida;
    agregarRegistro(hoyISO(), c.comida, { fuente: "chat", items: c.items, totales: c.totales, porciones: normalizarPorciones(c.porciones) });
    m.comidaGuardada = true; guardar(); avisar(`Guardado en ${nombreComida(c.comida)}`); refrescar();
  }));
  app.querySelectorAll("[data-receta]").forEach((b) => b.addEventListener("click", () => {
    const m = estado.chat.slice(-40)[Number(b.dataset.receta)];
    if (m.recetaGuardada) return;
    estado.recetas.push({ id: nuevoId("receta"), favorita: false, origen: "chat", ...m.receta });
    m.recetaGuardada = true; guardar(); avisar("Receta guardada en Recetas"); refrescar();
  }));
}

async function enviar(texto, refrescar) {
  texto = texto.trim();
  if (!texto && !foto) return;
  if (!byteConectado()) return avisar("Conecta a Byte en Ajustes → Cerebro de Byte.");
  estado.chat.push({ rol: "yo", texto, foto: !!foto, fecha: new Date().toISOString() });
  borrador = "";
  const imagen = foto; foto = null;
  pensando = true; guardar(); refrescar();
  try {
    // Solo se mandan los últimos 12 mensajes: más historial = más caro
    const mensajes = estado.chat.slice(-12).map((m) => ({ rol: m.rol, texto: m.texto }));
    const r = await conversar({ mensajes, imagenBase64: imagen, contextoDia: contextoDia() });
    estado.chat.push({ rol: "byte", texto: r.texto || "", receta: r.receta || null, comida: r.comida || null, fecha: new Date().toISOString() });
  } catch (e) {
    estado.chat.push({ rol: "byte", texto: `No pude responder: ${e.message}`, fecha: new Date().toISOString() });
  }
  pensando = false; guardar(); refrescar();
}

/** Comida que Byte anotó desde el chat, con botón para guardarla. */
function tarjetaComida(m, i) {
  const c = m.comida;
  const pauta = pautaActiva();
  const destino = pauta?.comidas?.[c.comida] ? c.comida : comidaSugerida(hoyISO(), pauta);
  c.comida = destino;
  return `<div class="pila-apretada" style="margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--border-faint)">
    ${c.items.map((x) => `<span class="nota" style="color: var(--text-muted)">${esc(x.nombre)} · ${esc(x.cantidad)} · ${entero(x.kcal)} kcal</span>`).join("")}
    <span class="sys" style="font-size: 16px; color: var(--holo-cian)">${entero(c.totales.kcal)} KCAL · ${entero(c.totales.pro)}P · ${entero(c.totales.cho)}C · ${entero(c.totales.gra)}G</span>
    ${porcionesTexto(c.porciones) ? `<span class="nota">${porcionesTexto(c.porciones)}</span>` : ""}
    <button class="btn ${m.comidaGuardada ? "" : "btn--solid"}" data-guardar-comida="${i}" style="margin-top: 8px; font-size: 17px">${m.comidaGuardada ? "GUARDADO ✓" : `GUARDAR EN ${nombreComida(destino).toUpperCase()}`}</button>
  </div>`;
}

/** Lo que Byte necesita saber de hoy para responder bien. */
function contextoDia() {
  const hoy = hoyISO();
  const pauta = pautaActiva();
  const siguiente = comidaSugerida(hoy, pauta);
  return {
    fecha: hoy,
    hora: new Date().toTimeString().slice(0, 5),
    totales: totalesDia(hoy),
    habitos: habitosDe(hoy),
    comidas_registradas: registrosDe(hoy).map((r) => ({ comida: r.comida, descripcion: r.descripcion, kcal: Math.round(r.totales.kcal) })),
    proxima_comida: siguiente,
    porciones_restantes_proxima: porcionesRestantes(hoy, siguiente, pauta).map((p) => `${p.total - p.usadas} ${p.nombre.toLowerCase()}`),
    recetas_guardadas: estado.recetas.slice(0, 30).map((r) => r.nombre),
    gimnasio_semana: `${(estado.habitos[hoy]?.gym || 0)} hoy`,
    tus_alimentos: estado.alimentos.slice().sort((a, b) => (b.usos || 0) - (a.usos || 0)).slice(0, 25).map((a) => `${a.nombre} (${a.cantidad}): ${Math.round(a.kcal)} kcal, ${a.pro}P ${a.cho}C ${a.gra}G`),
  };
}

/** Texto de Byte → HTML simple: escapa todo y respeta saltos de línea y **negritas**. */
function formato(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
}

const ICONO_CAMARA = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg>`;
const ICONO_ENVIAR = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
