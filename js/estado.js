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
    medidas: [],             // controles con la nutricionista
    chat: [],                // [{ rol: "yo" | "byte", texto, fecha }]
    resumenes: {},           // { "2026-12-14": "texto del resumen de esa semana" }
    gasto: {},               // { "2026-12": usd_estimados }
    config: {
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
      return { ...base, ...guardado, config: { ...base.config, ...guardado.config,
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
    estado.habitos[fecha] = { agua_l: 0, pasos: 0, bebidas: 0, alcohol: 0, peso_kg: null };
  }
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
      if (!estado.medidas.some((x) => x.fecha === m.fecha)) estado.medidas.push(m);
    }
    estado.medidas.sort((a, b) => a.fecha.localeCompare(b.fecha));
    for (const r of datos.recetas || []) {
      if (reales.length && String(r.id).startsWith("ej-")) continue;
      if (!estado.recetas.some((x) => x.id === r.id)) estado.recetas.push(r);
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
