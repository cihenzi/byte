/* =========================================================
   estado.js — Dónde viven tus datos
   ---------------------------------------------------------
   Todo se guarda en el propio navegador del teléfono
   (localStorage), en una sola "caja" llamada byte:v1.
   Nada se sube a internet, salvo lo que se manda a Claude
   cuando le pides calcular algo.
   Ver docs/MODELO-DE-DATOS.md para la forma de cada cosa.
   ========================================================= */

import { hoyISO } from "./util.js";

const CLAVE = "byte:v1";

/** Forma de los datos cuando la app está vacía. */
function vacio() {
  return {
    version: 1,
    pautas: [],              // todas las pautas recibidas
    pautaActiva: null,       // id de la pauta en uso
    registros: {},           // { "2026-12-16": [registro, ...] }
    habitos: {},             // { "2026-12-16": { agua_l, pasos, bebidas, alcohol, peso_kg } }
    recetas: [],
    alimentos: [],           // tu biblioteca: alimentos que ya calculó Byte (se reutilizan)
    tablaPorciones: null,    // tabla de intercambios de tu nutricionista (privado/tabla-porciones.json)
    medidas: [],             // controles de medidas (circunferencias, peso, % grasa)
    perfil: { nombre: "", talla_cm: null, peso_usual: null, nutricionista: "" },
    suplementos: [],         // [{ nombre, comida, cantidad }]
    biofeedback: {},         // { "lunes ISO": { energia_entreno, recuperacion, hambre, sueno_horas, sueno_calidad, energia_dia } }
    analisis: {},            // { "fecha del control": "texto de Byte" }
    balances: {},            // { "fecha del reporte": "balance del mes escrito por ti" }
    chat: [],                // [{ rol: "yo" | "byte", texto, fecha }]
    resumenes: {},           // { "2026-12-14": "texto del resumen de esa semana" }
    gasto: {},               // { "2026-12": usd_estimados }
    config: {
      ejercicio: { sesiones_semana: 3 }, // meta del gimnasio (la pauta dice 3 veces o 150 min por semana)
      workerUrl: "",         // dirección del intermediario (paso 5)
      token: "",             // clave para que solo tú uses el intermediario
      recordatorios: {
        agua: true, pesaje: true, pasos: true, comidas: true,
        ayunas: true, omega: true, dormir: false, limites: true,
        control: true, examenes: false,
      },
    },
  };
}

function cargar() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE));
    if (guardado && guardado.version === 1) {
      // Mezcla con la forma vacía por si en una versión nueva se agregan campos
      const base = vacio();
      return { ...base, ...guardado, perfil: { ...base.perfil, ...(guardado.perfil || {}) }, config: { ...base.config, ...guardado.config,
        recordatorios: { ...base.config.recordatorios, ...(guardado.config?.recordatorios || {}) } } };
    }
  } catch (e) {
    console.warn("No se pudieron leer los datos guardados", e);
  }
  return vacio();
}

/** El estado completo de la app. Las pantallas lo leen y lo cambian,
 *  y después llaman a guardar(). */
export const estado = cargar();

export function guardar() {
  localStorage.setItem(CLAVE, JSON.stringify(estado));
}

/* ---------- Atajos para leer ---------- */

export function pautaActiva() {
  return estado.pautas.find((p) => p.id === estado.pautaActiva) || estado.pautas[0] || null;
}

export function registrosDe(fecha) {
  return estado.registros[fecha] || [];
}

export function habitosDe(fecha = hoyISO()) {
  if (!estado.habitos[fecha]) {
    estado.habitos[fecha] = { agua_l: 0, pasos: 0, bebidas: 0, alcohol: 0, peso_kg: null, gym: 0 };
  }
  if (estado.habitos[fecha].gym == null) estado.habitos[fecha].gym = 0;
  return estado.habitos[fecha];
}

/* ---------- Primera vez: cargar la pauta de ejemplo ---------- */

export async function prepararPrimeraVez() {
  if (estado.pautas.length) return;
  try {
    const resp = await fetch("data/pauta-ejemplo.json");
    const datos = await resp.json();
    importarDatos(datos);
  } catch (e) {
    console.warn("No se pudo cargar la pauta de ejemplo", e);
  }
}

/* ---------- Importar y exportar (respaldos) ----------
   importarDatos acepta:
   - un respaldo completo exportado desde Ajustes
   - un archivo con { pautas, pautaActiva, medidas, recetas }
   - una sola pauta (un objeto con "metas" y "comidas") */
export function importarDatos(datos) {
  if (!datos || typeof datos !== "object") throw new Error("Archivo vacío o inválido");

  // Tabla de porciones de la nutricionista: sola o dentro de mis-datos.json
  if (datos.tipo === "tabla_porciones") { estado.tablaPorciones = datos; guardar(); return; }
  if (datos.tabla_porciones) estado.tablaPorciones = datos.tabla_porciones;
  if (datos.tablaPorciones) estado.tablaPorciones = datos.tablaPorciones;

  if (datos.metas && datos.comidas) {
    quitarEjemplo();
    agregarPauta(datos);
  } else {
    // Si el archivo trae pautas reales, la de ejemplo se descarta (aunque venga en el archivo)
    const reales = (datos.pautas || []).filter((p) => p.id !== "pauta-ejemplo");
    if (reales.length) quitarEjemplo();
    for (const p of reales.length ? reales : datos.pautas || []) agregarPauta(p);
    // Pauta activa: la que diga el archivo; si no sirve, la más reciente por fecha de inicio
    if (datos.pautaActiva && estado.pautas.some((p) => p.id === datos.pautaActiva)) estado.pautaActiva = datos.pautaActiva;
    else if (reales.length) estado.pautaActiva = [...reales].sort((a, b) => (b.inicio || "").localeCompare(a.inicio || ""))[0].id;
    for (const m of datos.medidas || []) {
      const ya = estado.medidas.find((x) => x.fecha === m.fecha);
      if (ya) Object.assign(ya, m); else estado.medidas.push({ ...m });
    }
    if (datos.perfil) estado.perfil = { ...estado.perfil, ...datos.perfil };
    if (datos.suplementos?.length) estado.suplementos = datos.suplementos;
    if (datos.biofeedback) Object.assign(estado.biofeedback, datos.biofeedback);
    estado.medidas.sort((a, b) => a.fecha.localeCompare(b.fecha));
    for (const r of datos.recetas || []) {
      if (reales.length && String(r.id).startsWith("ej-")) continue;
      if (!estado.recetas.some((x) => x.id === r.id)) estado.recetas.push(r);
    }
    for (const a of datos.alimentos || []) {
      if (!estado.alimentos.some((x) => x.clave === a.clave)) estado.alimentos.push(a);
    }
    if (datos.registros) Object.assign(estado.registros, datos.registros);
    if (datos.habitos) Object.assign(estado.habitos, datos.habitos);
    if (datos.resumenes) Object.assign(estado.resumenes, datos.resumenes);
  }
  guardar();
}

/** Al importar pautas reales, se borra la pauta de ejemplo y sus recetas. */
function quitarEjemplo() {
  estado.pautas = estado.pautas.filter((p) => p.id !== "pauta-ejemplo");
  estado.recetas = estado.recetas.filter((r) => !String(r.id).startsWith("ej-"));
  if (estado.pautaActiva === "pauta-ejemplo") estado.pautaActiva = null;
}

export function agregarPauta(p) {
  const i = estado.pautas.findIndex((x) => x.id === p.id);
  if (i >= 0) estado.pautas[i] = p; else estado.pautas.push(p);
  if (!estado.pautaActiva) estado.pautaActiva = p.id;
  // Los menús de ejemplo de la pauta se vuelven recetas guardadas
  for (const r of p.menus_ejemplo || []) {
    if (r && r.id && !estado.recetas.some((x) => x.id === r.id)) {
      estado.recetas.push({ favorita: false, origen: "pauta", ...r });
    }
  }
}

export function exportarTodo() {
  // El token del intermediario no se exporta, por seguridad
  const copia = JSON.parse(JSON.stringify(estado));
  copia.config.token = "";
  return JSON.stringify(copia, null, 2);
}

/* ---------- Registros y biblioteca de alimentos ---------- */

/** Clave para reconocer un alimento aunque cambien mayúsculas o tildes. */
export function claveAlimento(nombre, cantidad = "") {
  return `${nombre} | ${cantidad}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
}

/** Guarda (o suma uso a) cada alimento en tu biblioteca. */
export function aprenderAlimentos(items = []) {
  for (const it of items) {
    if (!it?.nombre) continue;
    const clave = claveAlimento(it.nombre, it.cantidad);
    const ya = estado.alimentos.find((a) => a.clave === clave);
    const datos = { nombre: it.nombre, cantidad: it.cantidad || "", kcal: it.kcal || 0, pro: it.pro || 0, cho: it.cho || 0, gra: it.gra || 0, etiquetas: it.etiquetas || {} };
    if (ya) Object.assign(ya, datos, { usos: (ya.usos || 0) + 1, ultimo: new Date().toISOString().slice(0, 10) });
    else estado.alimentos.push({ clave, ...datos, usos: 1, ultimo: new Date().toISOString().slice(0, 10) });
  }
}

/** Agrega un registro de comida (desde Registrar, Chat o una receta). */
export function agregarRegistro(fecha, comida, r) {
  if (!estado.registros[fecha]) estado.registros[fecha] = [];
  const items = (r.items || []).map(({ editando, ...x }) => x);
  const registro = {
    id: `${fecha}-${comida}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    fecha, comida, hora: new Date().toTimeString().slice(0, 5),
    descripcion: r.descripcion || items.map((i) => i.nombre).join(", "),
    fuente: r.fuente || "texto", items,
    totales: r.totales || sumarItems(items),
    porciones: r.porciones || {},
    estimado: r.estimado !== false,
  };
  estado.registros[fecha].push(registro);
  aprenderAlimentos(items);
  guardar();
  return registro;
}

export function sumarItems(items = []) {
  return items.reduce((t, i) => ({ kcal: t.kcal + (+i.kcal || 0), pro: t.pro + (+i.pro || 0), cho: t.cho + (+i.cho || 0), gra: t.gra + (+i.gra || 0) }), { kcal: 0, pro: 0, cho: 0, gra: 0 });
}

export function borrarRegistro(fecha, id) {
  estado.registros[fecha] = (estado.registros[fecha] || []).filter((r) => r.id !== id);
  if (!estado.registros[fecha].length) delete estado.registros[fecha];
  guardar();
}

/** Si la biblioteca está vacía pero hay registros antiguos, la arma con ellos (una vez). */
export function completarBiblioteca() {
  if (estado.alimentos.length) return;
  const fechas = Object.keys(estado.registros).sort();
  for (const f of fechas) for (const r of estado.registros[f]) aprenderAlimentos(r.items || []);
  if (estado.alimentos.length) guardar();
}

/** Guarda (o reemplaza) un control de medidas. */
export function guardarMedida(m) {
  const ya = estado.medidas.find((x) => x.fecha === m.fecha);
  if (ya) Object.assign(ya, m); else estado.medidas.push(m);
  estado.medidas.sort((a, b) => a.fecha.localeCompare(b.fecha));
  guardar();
}
