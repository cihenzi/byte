/* Pantalla REGISTRAR: describir o fotografiar una comida, Byte calcula */

import { estado, guardar, pautaActiva, registrosDe, agregarRegistro, borrarRegistro, sumarItems } from "../estado.js";
import { hoyISO, esc, entero, decimal, numero, nuevoId, avisar, fotoABase64 } from "../util.js";
import {
  porcionesRestantes, porcionesTexto, nombreComida, comidaSugerida,
  kcalEstimadasComida, registrosDeComida, sumar, normalizarPorciones,
  comidasFrecuentes, alimentosFrecuentes,
} from "../calculos.js";
import { cuadros, byte, cabecera, ventana, navegadorFecha, conectarNavegadorFecha, nombreDia } from "../ui.js";
import { fechaActiva, esHoy } from "../fecha.js";
import { analizarComida, byteConectado } from "../api.js";

/* Estado propio de esta pantalla (no se guarda) */
let comida = null;        // tiempo de comida elegido
let resultado = null;     // lo que devolvió Byte, antes de guardarlo
let foto = null;          // base64 de la foto elegida
let texto = "";
let pensando = false;
let manual = false;
let editandoId = null;     // registro de hoy que se está corrigiendo
let abiertoId = null;      // registro de hoy desplegado
let recetaPendiente = null; // receta de la pauta a la que Byte le está calculando macros

const COLORES = { frutas: "#FF9AE0", vegetales: "#9FE1CB", almidones: "#7FD8FF", proteinas: "#B8A9FF", lacteos: "#EDEFF5", grasa_t1: "#F4C6E4", grasa_t2: "#FFB3DD" };

export function render(app, refrescar, params) {
  const pauta = pautaActiva();
  const hoy = fechaActiva(); // el día que estás viendo (hoy o uno anterior)
  if (params.get("comida")) { comida = params.get("comida"); history.replaceState(null, "", "#registrar"); }
  if (!comida || !pauta?.comidas?.[comida]) comida = comidaSugerida(hoy, pauta);

  const claves = Object.keys(pauta?.comidas || {});
  const resto = porcionesRestantes(hoy, comida, pauta);
  const kcalResto = Math.max(0, kcalEstimadasComida(comida, pauta) - sumar(registrosDeComida(hoy, comida)).kcal);
  const recetas = estado.recetas
    .filter((r) => !r.comida_sugerida || r.comida_sugerida === comida)
    .sort((a, b) => (b.favorita ? 1 : 0) - (a.favorita ? 1 : 0))
    .slice(0, 4);

  app.innerHTML = `
  <header class="cabecera">
    <div class="cabecera__fila" style="justify-content: flex-start; gap: 12px; align-items: center">
      <a class="icono-btn" href="#hoy" aria-label="Volver a Hoy" style="width: 44px; height: 44px">${ICONO_VOLVER}</a>
      <div>
        <span class="sys" style="color: var(--holo-rosa)">&gt;&gt; NUEVO REGISTRO · ${esc(nombreDia(hoy).toUpperCase())}<span class="cursor">_</span></span>
        <h1 class="chrome">Registrar</h1>
      </div>
    </div>
  </header>

  ${navegadorFecha()}

  <nav class="chips" aria-label="Tiempo de comida">
    ${claves.map((c) => `<button class="chip ${c === comida ? "chip--activo" : ""}" data-comida="${c}" aria-pressed="${c === comida}">${nombreComida(c).toUpperCase()}</button>`).join("")}
  </nav>

  <section class="glass pila">
    <div class="seccion-titulo">
      <span class="sys" style="color: var(--pink-soft)">TE QUEDA EN ${nombreComida(comida).toUpperCase()}</span>
      <span class="sys" style="font-size: 20px">~${entero(kcalResto)} KCAL</span>
    </div>
    ${resto.map((p) => `<div class="fila-porcion">
      <span class="fila-porcion__nombre">${p.nombre}</span>
      ${cuadros(p.total, p.usadas, COLORES[p.clave])}
      <span class="sys" style="color: ${COLORES[p.clave]}">${decimal(p.total - p.usadas)} de ${decimal(p.total)}</span>
    </div>`).join("")}
    <span class="nota">Los cuadros llenos son lo que ya anotaste.</span>
  </section>

  ${seccionAnotado(hoy, claves)}

  ${manual ? formularioManual() : formularioByte()}

  ${resultado ? tarjetaResultado(resultado) : ""}

  ${seccionAtajos()}

  ${recetas.length ? `<section class="pila">
    <div class="seccion-titulo"><h2 class="chrome">Tus recetas</h2><a class="sys" href="#recetas" style="text-decoration: none">VER TODAS &gt;</a></div>
    ${recetas.map((r) => `<div class="glass fila-receta">
      <div class="pila-apretada" style="flex: 1; min-width: 0">
        <span class="fuerte">${esc(r.nombre)}</span>
        <span class="nota">${porcionesTexto(r.porciones)}</span>
        ${r.totales?.kcal ? `<span class="sys" style="font-size: 15px; color: var(--text-faint)">${entero(r.totales.kcal)} KCAL · ${entero(r.totales.pro)}P · ${entero(r.totales.cho)}C · ${entero(r.totales.gra)}G</span>` : `<span class="sys" style="font-size: 15px; color: var(--text-faint)">SIN MACROS: BYTE LOS CALCULA AL AGREGARLA</span>`}
      </div>
      <button class="cuadro-btn" data-receta="${esc(r.id)}" aria-label="Agregar ${esc(r.nombre)}">+</button>
    </div>`).join("")}
  </section>` : ""}
  `;

  /* ---------- Interacciones ---------- */
  conectarNavegadorFecha(app, () => { comida = null; resultado = null; refrescar(); });
  app.querySelectorAll("[data-comida]").forEach((b) => b.addEventListener("click", () => { comida = b.dataset.comida; refrescar(); }));
  app.querySelector("#modo")?.addEventListener("click", () => { manual = !manual; refrescar(); });

  const area = app.querySelector("#descripcion");
  area?.addEventListener("input", () => (texto = area.value));

  app.querySelector("#foto")?.addEventListener("change", async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    foto = await fotoABase64(archivo);
    avisar("Foto lista. Agrega detalles si quieres y toca Calcular.");
    refrescar();
  });
  app.querySelector("#quitar-foto")?.addEventListener("click", () => { foto = null; refrescar(); });

  app.querySelector("#voz")?.addEventListener("click", () => dictar((t) => { texto = (texto ? texto + " " : "") + t; refrescar(); }));
  app.querySelector("#codigo")?.addEventListener("change", (e) => leerCodigo(e.target.files[0], refrescar));

  app.querySelector("#calcular")?.addEventListener("click", async () => {
    if (!texto.trim() && !foto) return avisar("Describe la comida o agrega una foto.");
    if (!byteConectado()) return avisar("Conecta a Byte en Ajustes, o usa “Anotar a mano”.");
    pensando = true; refrescar();
    try {
      const r = await analizarComida({
        texto, imagenBase64: foto, comida,
        restante: { kcal: kcalResto, porciones: Object.fromEntries(resto.map((p) => [p.clave, p.total - p.usadas])) },
      });
      resultado = { ...r, fuente: foto ? "foto" : "texto", descripcion: texto };
    } catch (err) {
      avisar(err.message);
    }
    pensando = false; refrescar();
  });

  app.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => {
    const it = resultado.items[Number(b.dataset.editar)];
    it.editando = !it.editando; refrescar();
  }));
  app.querySelectorAll("[data-campo]").forEach((inp) => inp.addEventListener("change", () => {
    const [i, campo] = inp.dataset.campo.split(":");
    const it = resultado.items[Number(i)];
    it[campo] = campo === "nombre" || campo === "cantidad" ? inp.value : numero(inp.value);
    recalcular(resultado); refrescar();
  }));
  app.querySelectorAll("[data-quitar]").forEach((b) => b.addEventListener("click", () => {
    resultado.items.splice(Number(b.dataset.quitar), 1); recalcular(resultado); refrescar();
  }));

  app.querySelector("#guardar")?.addEventListener("click", () => {
    guardarRegistro(resultado, hoy);
    if (recetaPendiente) {
      const rec = estado.recetas.find((x) => x.id === recetaPendiente);
      if (rec) Object.assign(rec, { items: resultado.items.map(limpiarItem), totales: resultado.totales, porciones: resultado.porciones || rec.porciones });
      recetaPendiente = null; guardar();
    }
    avisar(`Guardado en ${nombreComida(comida)}${esHoy() ? "" : ` (${nombreDia(hoy).toLowerCase()})`}`);
    resultado = null; foto = null; texto = "";
    location.hash = "#hoy";
  });
  app.querySelector("#guardar-receta")?.addEventListener("click", () => {
    const nombre = prompt("¿Cómo se llama esta receta?", resultado.nombre_sugerido || "");
    if (!nombre) return;
    estado.recetas.push({
      id: nuevoId("receta"), nombre, comida_sugerida: comida, favorita: false, origen: "byte",
      ingredientes: resultado.items.map((i) => `${i.nombre} · ${i.cantidad}`),
      items: resultado.items.map(limpiarItem), totales: resultado.totales, porciones: resultado.porciones,
    });
    guardar(); avisar("Receta guardada"); refrescar();
  });
  app.querySelector("#descartar")?.addEventListener("click", () => { resultado = null; recetaPendiente = null; refrescar(); });

  /* --- Lo ya anotado: ver, corregir, mover, borrar --- */
  app.querySelectorAll("[data-abrir]").forEach((b) => b.addEventListener("click", () => {
    abiertoId = abiertoId === b.dataset.abrir ? null : b.dataset.abrir; editandoId = null; refrescar();
  }));
  app.querySelectorAll("[data-corregir]").forEach((b) => b.addEventListener("click", () => {
    editandoId = editandoId === b.dataset.corregir ? null : b.dataset.corregir; abiertoId = b.dataset.corregir; refrescar();
  }));
  app.querySelectorAll("[data-reg-campo]").forEach((inp) => inp.addEventListener("change", () => {
    const reg = registrosDe(hoy).find((r) => r.id === editandoId);
    const [i, campo] = inp.dataset.regCampo.split(":");
    reg.items[Number(i)][campo] = campo === "nombre" || campo === "cantidad" ? inp.value : numero(inp.value);
    reg.totales = sumarItems(reg.items);
    reg.descripcion = reg.items.map((x) => x.nombre).join(", ");
    guardar(); refrescar();
  }));
  app.querySelectorAll("[data-reg-quitar]").forEach((b) => b.addEventListener("click", () => {
    const reg = registrosDe(hoy).find((r) => r.id === editandoId);
    reg.items.splice(Number(b.dataset.regQuitar), 1);
    if (!reg.items.length) { borrarRegistro(hoy, reg.id); editandoId = null; avisar("Registro borrado"); return refrescar(); }
    reg.totales = sumarItems(reg.items); guardar(); refrescar();
  }));
  app.querySelectorAll("[data-mover]").forEach((sel) => sel.addEventListener("change", () => {
    const reg = registrosDe(hoy).find((r) => r.id === sel.dataset.mover);
    reg.comida = sel.value; guardar(); avisar(`Movido a ${nombreComida(sel.value)}`);
    comida = sel.value; refrescar();
  }));
  app.querySelectorAll("[data-borrar-reg]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("¿Borrar este registro?")) return;
    borrarRegistro(hoy, b.dataset.borrarReg); editandoId = null; abiertoId = null;
    avisar("Registro borrado"); refrescar();
  }));

  /* --- Atajos: comidas frecuentes y tus alimentos (sin llamar a Byte) --- */
  app.querySelectorAll("[data-frecuente]").forEach((b) => b.addEventListener("click", () => {
    const r = comidasFrecuentes(comida)[Number(b.dataset.frecuente)].registro;
    agregarRegistro(hoy, comida, { descripcion: r.descripcion, fuente: "frecuente", items: r.items.map((x) => ({ ...x })), totales: { ...r.totales }, porciones: { ...r.porciones }, estimado: r.estimado });
    avisar(`Agregado a ${nombreComida(comida)}`); refrescar();
  }));
  app.querySelectorAll("[data-alimento]").forEach((b) => b.addEventListener("click", () => {
    const a = estado.alimentos.find((x) => x.clave === b.dataset.alimento);
    const item = { nombre: a.nombre, cantidad: a.cantidad, kcal: a.kcal, pro: a.pro, cho: a.cho, gra: a.gra, etiquetas: a.etiquetas || {} };
    if (!resultado) resultado = { items: [], totales: {}, porciones: {}, fuente: "biblioteca", descripcion: "", estimado: true, comentario: "De tu biblioteca: no gastó consultas a Byte. Corrige la cantidad con el lápiz si comiste otra porción." };
    resultado.items.push(item); recalcular(resultado); refrescar();
  }));

  app.querySelectorAll("[data-receta]").forEach((b) => b.addEventListener("click", async () => {
    const r = estado.recetas.find((x) => x.id === b.dataset.receta);
    if (r.totales?.kcal) {
      guardarRegistro({ descripcion: r.nombre, fuente: "receta", items: r.items || [], totales: r.totales, porciones: r.porciones }, hoy);
      avisar(`${r.nombre} agregada a ${nombreComida(comida)}`);
      return refrescar();
    }
    // Receta sin macros (viene de la pauta): Byte la calcula una vez y queda guardada
    texto = `${r.nombre}: ${(r.ingredientes || []).join(", ")}`;
    recetaPendiente = r.id;
    app.querySelector("#calcular")?.click();
  }));

  app.querySelector("#guardar-manual")?.addEventListener("click", () => {
    const v = (id) => numero(app.querySelector(id).value);
    const nombre = app.querySelector("#m-nombre").value.trim();
    if (!nombre) return avisar("Ponle un nombre al alimento.");
    const item = { nombre, cantidad: app.querySelector("#m-cantidad").value, kcal: v("#m-kcal"), pro: v("#m-pro"), cho: v("#m-cho"), gra: v("#m-gra") };
    guardarRegistro({ descripcion: nombre, fuente: "manual", items: [item], totales: { kcal: item.kcal, pro: item.pro, cho: item.cho, gra: item.gra }, porciones: {} }, hoy);
    avisar(esHoy() ? "Guardado" : `Guardado en ${nombreDia(hoy).toLowerCase()}`); location.hash = "#hoy";
  });
}

/* ---------- Piezas de la pantalla ---------- */

function seccionAnotado(hoy, claves) {
  const regs = registrosDeComida(hoy, comida);
  if (!regs.length) return "";
  return `<section class="glass pila">
    <div class="seccion-titulo"><span class="sys" style="color: var(--holo-cian)">YA ANOTASTE EN ${esc(nombreComida(comida).toUpperCase())}</span><span class="sys">${entero(sumar(regs).kcal)} KCAL</span></div>
    ${regs.map((r) => {
      const abierto = abiertoId === r.id, editando = editandoId === r.id;
      return `<div class="registro">
        <button class="registro__cabeza" data-abrir="${esc(r.id)}" aria-expanded="${abierto}">
          <span class="pila-apretada" style="flex: 1; min-width: 0; text-align: left">
            <span class="fuerte">${esc(r.descripcion || r.items.map((i) => i.nombre).join(", "))}</span>
            <span class="sys" style="font-size: 15px; color: var(--text-faint)">${esc(r.hora || "")} · ${entero(r.totales.pro)}P · ${entero(r.totales.cho)}C · ${entero(r.totales.gra)}G</span>
          </span>
          <span class="sys">${entero(r.totales.kcal)}</span>
          <span class="sys" aria-hidden="true">${abierto ? "▾" : "▸"}</span>
        </button>
        ${abierto ? `<div class="registro__detalle pila">
          ${r.items.map((it, i) => editando ? `<div class="fila-item fila-item--edit">
              <input class="campo" data-reg-campo="${i}:nombre" value="${esc(it.nombre)}" aria-label="Nombre">
              <div class="grilla-5">
                <input class="campo" data-reg-campo="${i}:cantidad" value="${esc(it.cantidad)}" aria-label="Cantidad">
                <input class="campo" data-reg-campo="${i}:kcal" value="${it.kcal}" aria-label="Kcal" inputmode="decimal">
                <input class="campo" data-reg-campo="${i}:pro" value="${it.pro}" aria-label="Proteína" inputmode="decimal">
                <input class="campo" data-reg-campo="${i}:cho" value="${it.cho}" aria-label="Carbos" inputmode="decimal">
                <input class="campo" data-reg-campo="${i}:gra" value="${it.gra}" aria-label="Grasas" inputmode="decimal">
              </div>
              <button class="mini" data-reg-quitar="${i}" style="align-self: flex-start">QUITAR ALIMENTO</button>
            </div>` : `<div class="fila-item">
              <span class="pila-apretada" style="flex: 1; min-width: 0"><span>${esc(it.nombre)} · ${esc(it.cantidad)}</span>
              <span class="sys" style="font-size: 15px; color: var(--text-faint)">${decimal(it.pro)}P · ${decimal(it.cho)}C · ${decimal(it.gra)}G</span></span>
              <span class="sys">${entero(it.kcal)}</span>
            </div>`).join("")}
          ${editando ? `<span class="nota">Los cambios se guardan al salir de cada casilla. Columnas: cantidad · kcal · P · C · G.</span>` : ""}
          <div class="fila-acciones" style="flex-wrap: wrap">
            <button class="mini" data-corregir="${esc(r.id)}">${editando ? "LISTO" : "CORREGIR"}</button>
            <label class="oculto" for="mover-${esc(r.id)}">Mover a otra comida</label>
            <select class="mini" id="mover-${esc(r.id)}" data-mover="${esc(r.id)}">
              ${claves.map((c) => `<option value="${c}" ${c === r.comida ? "selected" : ""}>${c === r.comida ? "MOVER A…" : nombreComida(c).toUpperCase()}</option>`).join("")}
            </select>
            <button class="mini" data-borrar-reg="${esc(r.id)}">BORRAR</button>
          </div>
        </div>` : ""}
      </div>`;
    }).join("")}
  </section>`;
}

function seccionAtajos() {
  const frecuentes = comidasFrecuentes(comida);
  const alimentos = alimentosFrecuentes(8);
  if (!frecuentes.length && !alimentos.length) return "";
  return `<section class="pila">
    ${frecuentes.length ? `<div class="seccion-titulo"><h2 class="chrome">Lo de siempre</h2><span class="sys" style="font-size: 15px; color: var(--text-faint)">SIN GASTAR CONSULTAS</span></div>
    ${frecuentes.map((g, i) => `<div class="glass fila-receta">
      <div class="pila-apretada" style="flex: 1; min-width: 0">
        <span class="fuerte">${esc(g.registro.descripcion || g.registro.items.map((x) => x.nombre).join(", "))}</span>
        <span class="sys" style="font-size: 15px; color: var(--text-faint)">${g.veces} VECES · ${entero(g.registro.totales.kcal)} KCAL · ${entero(g.registro.totales.pro)}P</span>
      </div>
      <button class="cuadro-btn" data-frecuente="${i}" aria-label="Repetir esta comida">+</button>
    </div>`).join("")}` : ""}
    ${alimentos.length ? `<span class="sys" style="color: var(--holo-lila); margin-top: 4px">TUS ALIMENTOS · TOCA PARA SUMAR</span>
    <div class="chips chips--envolver">
      ${alimentos.map((a) => `<button class="chip chip--redondo" data-alimento="${esc(a.clave)}">${esc(a.nombre)} · ${esc(a.cantidad)}</button>`).join("")}
    </div>` : ""}
  </section>`;
}

function formularioByte() {
  return `<section class="glass pila" style="border-color: var(--pink)">
    <label class="sys" for="descripcion" style="color: var(--pink-soft)">CUÉNTALE A BYTE QUÉ COMISTE</label>
    <textarea id="descripcion" rows="4" placeholder="Por ejemplo: batido con frutilla, un plátano, 2 cucharadas de avena y 1 scoop de whey">${esc(texto)}</textarea>
    ${foto ? `<div class="fila-foto"><img src="data:image/jpeg;base64,${foto}" alt="Foto de tu comida"><button class="mini" id="quitar-foto">QUITAR FOTO</button></div>` : ""}
    <div class="fila-acciones">
      <label class="cuadro-btn" aria-label="Sacar o elegir foto del plato">${ICONO_CAMARA}<input id="foto" type="file" accept="image/*" capture="environment" hidden></label>
      ${"webkitSpeechRecognition" in window || "SpeechRecognition" in window ? `<button class="cuadro-btn" id="voz" aria-label="Dictar por voz">${ICONO_MIC}</button>` : ""}
      <label class="cuadro-btn" aria-label="Foto de un código de barras">${ICONO_BARRAS}<input id="codigo" type="file" accept="image/*" capture="environment" hidden></label>
      <button class="btn" id="calcular" style="flex: 1" ${pensando ? "disabled" : ""}>${pensando ? "PENSANDO…" : "CALCULAR &gt;"}</button>
    </div>
    ${pensando ? `<div class="carga"><div class="carga__barra load"></div></div>` : ""}
    <button class="link-sys" id="modo">ANOTAR A MANO</button>
  </section>`;
}

function formularioManual() {
  return `<section class="glass pila">
    <span class="sys" style="color: var(--holo-cian)">ANOTAR A MANO</span>
    <label class="etiqueta" for="m-nombre">Alimento</label><input id="m-nombre" class="campo">
    <div class="grilla-2">
      <div><label class="etiqueta" for="m-cantidad">Cantidad</label><input id="m-cantidad" class="campo" placeholder="100 g"></div>
      <div><label class="etiqueta" for="m-kcal">Kcal</label><input id="m-kcal" class="campo" inputmode="decimal"></div>
    </div>
    <div class="grilla-3">
      <div><label class="etiqueta" for="m-pro" style="color: var(--macro-proteina)">Proteína g</label><input id="m-pro" class="campo" inputmode="decimal"></div>
      <div><label class="etiqueta" for="m-cho" style="color: var(--macro-carbos)">Carbos g</label><input id="m-cho" class="campo" inputmode="decimal"></div>
      <div><label class="etiqueta" for="m-gra" style="color: var(--macro-grasas)">Grasas g</label><input id="m-gra" class="campo" inputmode="decimal"></div>
    </div>
    <button class="btn btn--solid" id="guardar-manual">GUARDAR</button>
    <button class="link-sys" id="modo">VOLVER A BYTE</button>
  </section>`;
}

function tarjetaResultado(r) {
  const filas = r.items.map((it, i) => it.editando ? `
    <div class="fila-item fila-item--edit">
      <input class="campo" data-campo="${i}:nombre" value="${esc(it.nombre)}" aria-label="Nombre">
      <div class="grilla-5">
        <input class="campo" data-campo="${i}:cantidad" value="${esc(it.cantidad)}" aria-label="Cantidad">
        <input class="campo" data-campo="${i}:kcal" value="${it.kcal}" aria-label="Kcal" inputmode="decimal">
        <input class="campo" data-campo="${i}:pro" value="${it.pro}" aria-label="Proteína" inputmode="decimal">
        <input class="campo" data-campo="${i}:cho" value="${it.cho}" aria-label="Carbos" inputmode="decimal">
        <input class="campo" data-campo="${i}:gra" value="${it.gra}" aria-label="Grasas" inputmode="decimal">
      </div>
      <div class="fila-acciones"><button class="mini" data-editar="${i}">LISTO</button><button class="mini" data-quitar="${i}">QUITAR</button></div>
    </div>` : `
    <div class="fila-item">
      <div class="pila-apretada" style="flex: 1; min-width: 0">
        <span class="fuerte">${esc(it.nombre)} · ${esc(it.cantidad)}</span>
        <span class="sys" style="font-size: 15px; color: var(--text-faint)">${decimal(it.pro)}P · ${decimal(it.cho)}C · ${decimal(it.gra)}G</span>
      </div>
      <span class="sys">${entero(it.kcal)}</span>
      <button class="cuadro-btn cuadro-btn--chico" data-editar="${i}" aria-label="Corregir ${esc(it.nombre)}">${ICONO_LAPIZ}</button>
    </div>`).join("");

  return ventana("BYTE ENTENDIÓ", r.estimado === false ? "EXACTO" : "ESTIMADO", `<div class="window__body pila">
    ${filas}
    <div class="grilla-4">
      <div><span class="etiqueta">Kcal</span><span class="sys grande">${entero(r.totales.kcal)}</span></div>
      <div><span class="etiqueta" style="color: var(--macro-proteina)">Proteína</span><span class="sys grande">${entero(r.totales.pro)} g</span></div>
      <div><span class="etiqueta" style="color: var(--macro-carbos)">Carbos</span><span class="sys grande">${entero(r.totales.cho)} g</span></div>
      <div><span class="etiqueta" style="color: var(--macro-grasas)">Grasas</span><span class="sys grande">${entero(r.totales.gra)} g</span></div>
    </div>
    ${r.comentario ? `<div class="nota-byte">${byte(28, false)}<span>${esc(r.comentario)}</span></div>` : ""}
    <button class="btn btn--solid" id="guardar">GUARDAR EN ${esc(nombreComida(comida).toUpperCase())}</button>
    <div class="fila-acciones">
      <button class="btn" id="guardar-receta" style="flex: 1; font-size: 17px">GUARDAR COMO RECETA</button>
      <button class="link-sys" id="descartar">DESCARTAR</button>
    </div>
  </div>`);
}

/* ---------- Lógica ---------- */

function recalcular(r) {
  r.totales = r.items.reduce((t, i) => ({ kcal: t.kcal + (i.kcal || 0), pro: t.pro + (i.pro || 0), cho: t.cho + (i.cho || 0), gra: t.gra + (i.gra || 0) }), { kcal: 0, pro: 0, cho: 0, gra: 0 });
}

function limpiarItem(i) {
  const { editando, ...resto } = i;
  return resto;
}

function guardarRegistro(r, fecha) {
  agregarRegistro(fecha, comida, {
    descripcion: r.descripcion || "", fuente: r.fuente || "texto",
    items: (r.items || []).map(limpiarItem), totales: r.totales,
    porciones: normalizarPorciones(r.porciones || {}), estimado: r.estimado !== false,
  });
}

/** Dictado por voz con la API del navegador (Chrome, Safari). */
function dictar(alTerminar) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new SR();
  rec.lang = "es-CL";
  rec.onresult = (e) => alTerminar(e.results[0][0].transcript);
  rec.onerror = () => avisar("No te escuché bien. Intenta de nuevo.");
  rec.start();
  avisar("Te escucho…");
}

/** Lee un código de barras de una foto y busca el producto en Open Food Facts. */
async function leerCodigo(archivo, refrescar) {
  if (!archivo) return;
  let codigo = null;
  try {
    if ("BarcodeDetector" in window) {
      const det = new BarcodeDetector();
      const [r] = await det.detect(await createImageBitmap(archivo));
      codigo = r?.rawValue;
    }
  } catch { /* el navegador no soporta leer códigos */ }
  if (!codigo) codigo = prompt("No pude leer el código. Escribe los números que aparecen bajo las barras:");
  if (!codigo) return;
  try {
    const resp = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(codigo)}.json`);
    const d = await resp.json();
    if (d.status !== 1) return avisar("No encontré ese producto. Descríbelo y Byte lo calcula.");
    const n = d.product.nutriments || {};
    const nombre = d.product.product_name || "Producto";
    const porcion = d.product.serving_size || "100 g";
    const usaPorcion = n["energy-kcal_serving"] != null;
    const val = (k) => Math.round((usaPorcion ? n[`${k}_serving`] : n[`${k}_100g`]) * 10) / 10 || 0;
    const item = { nombre, cantidad: usaPorcion ? porcion : "100 g", kcal: val("energy-kcal"), pro: val("proteins"), cho: val("carbohydrates"), gra: val("fat") };
    resultado = { items: [item], totales: { kcal: item.kcal, pro: item.pro, cho: item.cho, gra: item.gra }, porciones: {}, fuente: "codigo", descripcion: nombre, estimado: false,
      comentario: "Datos de Open Food Facts. Corrige la cantidad si comiste otra porción." };
    refrescar();
  } catch {
    avisar("No pude buscar el producto. ¿Tienes internet?");
  }
}

const ICONO_VOLVER = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>`;
const ICONO_CAMARA = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg>`;
const ICONO_MIC = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
const ICONO_BARRAS = `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 6v12M7 6v12M10 6v12M14 6v12M16 6v12M20 6v12"/></svg>`;
const ICONO_LAPIZ = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg>`;
