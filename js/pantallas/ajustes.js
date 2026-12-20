/* Pantalla AJUSTES: pauta activa, subir pauta, respaldos, conexión con Byte, recordatorios */

import { estado, guardar, pautaActiva, agregarPauta, importarDatos, exportarTodo } from "../estado.js";
import { esc, entero, avisar, descargar, archivoABase64, fotoABase64, diaMes, hoyISO } from "../util.js";
import { porcionesTexto, nombreComida } from "../calculos.js";
import { cabecera, ventana, byte } from "../ui.js";
import { leerPauta, probarConexion, byteConectado, gastoDelMes } from "../api.js";

let leyendo = false;
let propuesta = null; // pautas que leyó Byte, antes de guardarlas

const RECORDATORIOS = [
  ["agua", "Agua", "CADA 2 H · 9:00 A 21:00"],
  ["pesaje", "Pesaje", "VIERNES 8:00"],
  ["pasos", "Pasos", "19:00 SI FALTAN"],
  ["comidas", "Registrar comidas", "SI NO ANOTAS NADA A LAS 15:00"],
  ["ayunas", "Suplementos en ayunas", "20 MIN ANTES DEL DESAYUNO"],
  ["omega", "Omega 3", "CON ALMUERZO Y CENA"],
  ["dormir", "Antes de dormir", "22:30"],
  ["limites", "Bebidas y alcohol", "AL LLEGAR AL LÍMITE SEMANAL"],
  ["control", "Control con tu nutricionista", "3 DÍAS ANTES"],
  ["examenes", "Exámenes pendientes", "UNA VEZ AL MES"],
];

export function render(app, refrescar) {
  const activa = pautaActiva();
  const gasto = gastoDelMes();

  app.innerHTML = `
  ${cabecera("SYSTEM.CONFIG", "Ajustes")}

  ${ventana("PAUTA ACTIVA", activa?.inicio ? `DESDE ${diaMes(activa.inicio)}` : "", `<div class="window__body pila">
    ${estado.pautas.length ? `<div class="selector" role="radiogroup" aria-label="Pauta activa">
      ${estado.pautas.map((p) => `<button role="radio" aria-checked="${p.id === activa?.id}" class="${p.id === activa?.id ? "activo" : ""}" data-pauta="${esc(p.id)}">${p.tipo === "deficit" ? "DÉFICIT" : "NORMO"} · ${entero(p.metas.kcal)}${p.inicio ? `<small>${diaMes(p.inicio)}</small>` : ""}</button>`).join("")}
    </div>` : `<span>No hay pautas todavía.</span>`}
    <span class="nota">Todas las pautas quedan guardadas. Cambia entre ellas cuando tu nutricionista te lo indique.</span>
    <label class="btn caja-punteada btn-link" style="font-size: 18px">${ICONO_SUBIR} ${leyendo ? "BYTE ESTÁ LEYENDO…" : "SUBIR PAUTA NUEVA (PDF O FOTO)"}
      <input id="subir-pauta" type="file" accept="application/pdf,image/*" hidden ${leyendo ? "disabled" : ""}>
    </label>
    ${leyendo ? `<div class="carga"><div class="carga__barra load"></div></div>` : ""}
  </div>`)}

  ${propuesta ? revisarPropuesta(propuesta) : ""}

  <section class="glass pila">
    <h2 class="chrome">Cerebro de Byte</h2>
    <span class="nota">Dirección del intermediario y tu clave (las configuras en el paso 5, ver docs/DESPLIEGUE.md).</span>
    <label class="etiqueta" for="worker">Dirección del intermediario</label>
    <input id="worker" class="campo" placeholder="https://byte.tu-usuario.workers.dev" value="${esc(estado.config.workerUrl)}">
    <label class="etiqueta" for="token">Clave de la app</label>
    <input id="token" class="campo" type="password" autocomplete="off" value="${esc(estado.config.token)}">
    <div class="fila-acciones">
      <button class="btn" id="guardar-conexion" style="flex: 1">GUARDAR</button>
      <button class="btn" id="probar" style="flex: 1" ${byteConectado() ? "" : "disabled"}>PROBAR</button>
    </div>
    <div class="seccion-titulo"><span>Gasto estimado este mes</span><span class="sys" style="color: var(--holo-rosa)">${gasto.toFixed(2).replace(".", ",")} DE 5 USD</span></div>
    <div class="barra-gasto"><div style="width: ${Math.min(100, (gasto / 5) * 100)}%"></div></div>
    <span class="nota">Es una estimación de la app. El gasto real y el tope están en <a href="https://console.anthropic.com" target="_blank" rel="noopener">console.anthropic.com</a>.</span>
  </section>

  <section class="glass pila">
    <h2 class="chrome">Tu perfil</h2>
    <span class="nota">Se usa en el reporte para tu nutricionista y para calcular índices.</span>
    <div class="grilla-2">
      <div><label class="etiqueta" for="p-nombre">Nombre</label><input id="p-nombre" class="campo" value="${esc(estado.perfil?.nombre || "")}"></div>
      <div><label class="etiqueta" for="p-nutri">Nutricionista</label><input id="p-nutri" class="campo" value="${esc(estado.perfil?.nutricionista || "")}"></div>
      <div><label class="etiqueta" for="p-talla">Talla (cm)</label><input id="p-talla" class="campo" inputmode="decimal" value="${estado.perfil?.talla_cm ?? ""}"></div>
      <div><label class="etiqueta" for="p-usual">Peso usual (kg)</label><input id="p-usual" class="campo" inputmode="decimal" value="${estado.perfil?.peso_usual ?? ""}"></div>
    </div>
    <label class="etiqueta" for="p-supl">Suplementos (uno por línea: nombre | comida | cantidad)</label>
    <textarea id="p-supl" rows="4" placeholder="Creatina | Cena | 1 scoop">${esc(estado.suplementos.map((x) => `${x.nombre} | ${x.comida} | ${x.cantidad}`).join("\n"))}</textarea>
    <button class="btn" id="guardar-perfil">GUARDAR PERFIL</button>
  </section>

  <section class="glass pila">
    <h2 class="chrome">Metas propias</h2>
    <div class="fila-interruptor" style="border: 0; padding: 0">
      <label class="pila-apretada" for="meta-gym" style="flex: 1"><span class="fuerte">Gimnasio</span><span class="nota">Sesiones por semana (tu pauta dice 3 veces o 150 min)</span></label>
      <input id="meta-gym" class="campo" style="width: 80px; text-align: center" inputmode="numeric" value="${estado.config.ejercicio?.sesiones_semana || 3}">
    </div>
    <div class="fila-interruptor" style="border: 0; padding: 0">
      <span class="pila-apretada" style="flex: 1"><span class="fuerte">Tabla de porciones</span><span class="nota">${estado.tablaPorciones ? "Cargada: Byte cuenta las porciones con la tabla de tu nutricionista" : "No cargada: importa privado/tabla-porciones.json o mis-datos.json"}</span></span>
      <span class="sys" style="font-size: 20px; color: ${estado.tablaPorciones ? "var(--holo-cian)" : "var(--pink)"}">${estado.tablaPorciones ? "✓" : "✕"}</span>
    </div>
    <div class="fila-interruptor" style="border: 0; padding: 0">
      <span class="pila-apretada" style="flex: 1"><span class="fuerte">Tus alimentos guardados</span><span class="nota">Byte los reutiliza para no recalcular</span></span>
      <span class="sys" style="font-size: 20px">${estado.alimentos.length}</span>
      ${estado.alimentos.length ? `<button class="mini" id="limpiar-alimentos">VACIAR</button>` : ""}
    </div>
  </section>

  <section class="glass" style="padding-top: 6px">
    <h2 class="chrome" style="margin-top: 8px">Recordatorios</h2>
    <span class="sys" style="font-size: 15px; color: var(--text-faint)">ELIGE CUÁLES QUIERES QUE TE LLEGUEN</span>
    ${RECORDATORIOS.map(([k, nombre, cuando]) => `<div class="fila-interruptor">
      <div class="pila-apretada" style="flex: 1"><span class="fuerte">${nombre}</span><span class="sys" style="font-size: 15px; color: var(--text-faint)">${cuando}</span></div>
      <button class="interruptor" role="switch" aria-checked="${!!estado.config.recordatorios[k]}" aria-label="${nombre}" data-rec="${k}"><span></span></button>
    </div>`).join("")}
    <span class="nota" style="display: block; margin: 10px 0 4px">Tus elecciones quedan guardadas. Las notificaciones empiezan a llegar cuando se active el paso 6 (ver docs/HOJA-DE-RUTA.md).</span>
  </section>

  <section class="glass pila">
    <h2 class="chrome">Tus datos</h2>
    <span class="nota">Todo vive en este teléfono. Haz un respaldo de vez en cuando.</span>
    <button class="btn" id="exportar">DESCARGAR RESPALDO (JSON)</button>
    <button class="btn" id="csv">EXPORTAR COMIDAS (CSV)</button>
    <label class="btn btn-link">IMPORTAR RESPALDO O PAUTA (JSON)<input id="importar" type="file" accept="application/json,.json" hidden></label>
  </section>

  <button class="btn" id="actualizar">BUSCAR ACTUALIZACIÓN DE LA APP</button>

  <a class="btn btn-link" href="#hoy" style="margin-bottom: 8px">&lt; VOLVER A HOY</a>
  `;

  /* ---------- Interacciones ---------- */
  app.querySelectorAll("[data-pauta]").forEach((b) => b.addEventListener("click", () => {
    estado.pautaActiva = b.dataset.pauta; guardar(); avisar("Pauta activa cambiada"); refrescar();
  }));

  app.querySelector("#subir-pauta").addEventListener("change", async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    if (!byteConectado()) return avisar("Primero conecta a Byte (más abajo).");
    if (archivo.size > 20_000_000) return avisar("El PDF pesa más de 20 MB. Sácale fotos a las páginas de la pauta y sube esas.");
    leyendo = true; refrescar();
    try {
      const esPdf = archivo.type === "application/pdf";
      const r = await leerPauta(esPdf ? { pdfBase64: await archivoABase64(archivo) } : { imagenBase64: await fotoABase64(archivo, 1600) });
      propuesta = r.pautas || [];
      if (!propuesta.length) avisar("Byte no encontró una pauta en ese archivo.");
    } catch (err) { avisar(err.message); }
    leyendo = false; refrescar();
  });
  app.querySelector("#aceptar-pauta")?.addEventListener("click", () => {
    for (const p of propuesta) agregarPauta(p);
    const elegida = app.querySelector("input[name=activar]:checked")?.value;
    if (elegida) estado.pautaActiva = elegida;
    propuesta = null; guardar(); avisar("Pauta guardada"); refrescar();
  });
  app.querySelector("#rechazar-pauta")?.addEventListener("click", () => { propuesta = null; refrescar(); });

  app.querySelector("#guardar-conexion").addEventListener("click", () => {
    estado.config.workerUrl = app.querySelector("#worker").value.trim();
    estado.config.token = app.querySelector("#token").value.trim();
    guardar(); avisar("Conexión guardada"); refrescar();
  });
  app.querySelector("#probar").addEventListener("click", async () => {
    try { const r = await probarConexion(); avisar(r.mensaje || "Byte responde ✓"); }
    catch (err) { avisar(`No conecta: ${err.message}`); }
  });

  app.querySelector("#guardar-perfil").addEventListener("click", () => {
    const n = (id) => { const v = parseFloat(app.querySelector(id).value.replace(",", ".")); return Number.isFinite(v) ? v : null; };
    estado.perfil = { ...estado.perfil, nombre: app.querySelector("#p-nombre").value.trim(), nutricionista: app.querySelector("#p-nutri").value.trim(), talla_cm: n("#p-talla"), peso_usual: n("#p-usual") };
    estado.suplementos = app.querySelector("#p-supl").value.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((p) => p[0]).map(([nombre, comida = "", cantidad = ""]) => ({ nombre, comida, cantidad }));
    guardar(); avisar("Perfil guardado"); refrescar();
  });
  app.querySelector("#meta-gym").addEventListener("change", (e) => {
    const n = Math.max(1, Math.min(14, Math.round(Number(e.target.value) || 3)));
    estado.config.ejercicio = { ...(estado.config.ejercicio || {}), sesiones_semana: n };
    guardar(); avisar(`Meta de gimnasio: ${n} por semana`); refrescar();
  });
  app.querySelector("#limpiar-alimentos")?.addEventListener("click", () => {
    if (!confirm("¿Vaciar tu biblioteca de alimentos? Tus registros no se borran.")) return;
    estado.alimentos = []; guardar(); refrescar();
  });
  app.querySelectorAll("[data-rec]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.rec;
    estado.config.recordatorios[k] = !estado.config.recordatorios[k];
    guardar(); refrescar();
  }));

  app.querySelector("#actualizar").addEventListener("click", async () => {
    avisar("Buscando versión nueva…");
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      await reg?.update();
    } catch { /* sin service worker: basta con recargar */ }
    setTimeout(() => location.reload(), 1200);
  });
  app.querySelector("#exportar").addEventListener("click", () => descargar(`byte-respaldo-${hoyISO()}.json`, exportarTodo()));
  app.querySelector("#csv").addEventListener("click", () => descargar(`byte-comidas-${hoyISO()}.csv`, csvComidas(), "text/csv"));
  app.querySelector("#importar").addEventListener("change", async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    try { importarDatos(JSON.parse(await archivo.text())); avisar("Datos importados"); refrescar(); }
    catch (err) { avisar(`No pude importar: ${err.message}`); }
  });
}

function revisarPropuesta(pautas) {
  return ventana("BYTE LEYÓ TU PAUTA", "REVISA", `<div class="window__body pila">
    ${pautas.map((p, i) => `<div class="glass pila-apretada">
      <label class="fila-acciones" style="align-items: center"><input type="radio" name="activar" value="${esc(p.id)}" ${i === pautas.length - 1 ? "checked" : ""}> <span class="fuerte">${p.tipo === "deficit" ? `Déficit −${p.deficit_pct || "?"}%` : "Normocalórica"} · ${entero(p.metas?.kcal)} kcal</span></label>
      <span class="sys" style="font-size: 15px; color: var(--text-faint)">${entero(p.metas?.pro_g)}P · ${entero(p.metas?.cho_g)}C · ${entero(p.metas?.gra_g)}G${p.inicio ? ` · DESDE ${diaMes(p.inicio)}` : ""}${p.semanas ? ` · ${p.semanas} SEM` : ""}</span>
      ${Object.entries(p.comidas || {}).map(([c, por]) => `<span class="nota">${nombreComida(c)}: ${porcionesTexto(por)}</span>`).join("")}
    </div>`).join("")}
    <span class="nota">Revisa que los números coincidan con el PDF. Marca cuál quieres usar ahora.</span>
    <div class="fila-acciones">
      <button class="btn btn--solid" id="aceptar-pauta" style="flex: 1">GUARDAR</button>
      <button class="btn" id="rechazar-pauta">DESCARTAR</button>
    </div>
  </div>`);
}

function csvComidas() {
  const filas = [["fecha", "hora", "comida", "descripcion", "kcal", "proteina_g", "carbos_g", "grasas_g", "fuente"]];
  for (const fecha of Object.keys(estado.registros).sort()) {
    for (const r of estado.registros[fecha]) {
      filas.push([fecha, r.hora || "", r.comida, r.descripcion || r.items.map((i) => i.nombre).join(" + "),
        Math.round(r.totales.kcal), Math.round(r.totales.pro), Math.round(r.totales.cho), Math.round(r.totales.gra), r.fuente]);
    }
  }
  return filas.map((f) => f.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
}

const ICONO_SUBIR = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M6 10l6-6 6 6M4 20h16"/></svg>`;
