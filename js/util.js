/* =========================================================
   util.js — Funciones pequeñas que usan todas las pantallas
   ========================================================= */

/** Escapa texto antes de meterlo en HTML.
 *  Importante: todo lo que escribe la usuaria o responde Claude
 *  pasa por aquí, para que nunca se interprete como código. */
export function esc(texto) {
  return String(texto ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/* ---------- Fechas ----------
   Las fechas se guardan como texto "AAAA-MM-DD" (ISO), en hora local. */

export function aISO(fecha) {
  const a = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  return `${a}-${m}-${d}`;
}

export function hoyISO() {
  return aISO(new Date());
}

export function deISO(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d);
}

export function sumarDias(iso, dias) {
  const f = deISO(iso);
  f.setDate(f.getDate() + dias);
  return aISO(f);
}

export function diasEntre(desdeISO, hastaISO) {
  return Math.round((deISO(hastaISO) - deISO(desdeISO)) / 86400000);
}

/** Lunes de la semana de una fecha (las semanas parten el lunes). */
export function lunesDe(iso) {
  const f = deISO(iso);
  const dia = (f.getDay() + 6) % 7; // lunes = 0
  f.setDate(f.getDate() - dia);
  return aISO(f);
}

const fmtCorta = new Intl.DateTimeFormat("es-CL", { weekday: "short", day: "numeric", month: "short" });
const fmtLarga = new Intl.DateTimeFormat("es-CL", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const fmtMes = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric" });
const fmtDiaMes = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" });

const limpiar = (t) => t.replace(/\./g, "").toUpperCase();
export const fechaCorta = (iso) => limpiar(fmtCorta.format(deISO(iso)));
export const fechaLarga = (iso) => limpiar(fmtLarga.format(deISO(iso)));
export const mesAnio = (iso) => limpiar(fmtMes.format(deISO(iso)));
export const diaMes = (iso) => limpiar(fmtDiaMes.format(deISO(iso)));

/* ---------- Números ---------- */
const fmtEntero = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });
const fmtDecimal = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 });
export const entero = (n) => fmtEntero.format(Math.round(n || 0));
export const decimal = (n) => fmtDecimal.format(n || 0);

/** Número desde un input (acepta coma o punto decimal). */
export function numero(valor) {
  const n = parseFloat(String(valor ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/* ---------- Identificadores ---------- */
export function nuevoId(prefijo = "id") {
  return `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/* ---------- Avisos breves (toast) ---------- */
export function avisar(texto) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(avisar._t);
  avisar._t = setTimeout(() => (el.hidden = true), 3200);
}

/* ---------- Imágenes ----------
   Achica una foto antes de mandarla a Claude: menos datos,
   menos tokens, más barato. Devuelve base64 JPEG sin el prefijo. */
export async function fotoABase64(archivo, ladoMax = 1024) {
  const bmp = await createImageBitmap(archivo);
  const escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
}

/** Lee un archivo (PDF) como base64 sin prefijo. */
export function archivoABase64(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).split(",")[1]);
    lector.onerror = rechazar;
    lector.readAsDataURL(archivo);
  });
}

/** Descarga un texto como archivo. */
export function descargar(nombre, contenido, tipo = "application/json") {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
