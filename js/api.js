/* =========================================================
   api.js — Cómo la app le habla a Byte (Claude)
   ---------------------------------------------------------
   La app NUNCA llama a Claude directo: le habla al
   intermediario (Cloudflare Worker, carpeta worker/), que
   guarda la API key. Ver docs/DECISIONES.md, D4.
   ========================================================= */

import { estado, guardar, pautaActiva } from "./estado.js";

/* Precios en USD por millón de tokens (diciembre 2026).
   Solo sirven para estimar el gasto en Ajustes; el gasto real
   está en console.anthropic.com. */
const PRECIOS = {
  haiku: { entrada: 0.10, salida: 0.50 },
  sonnet: { entrada: 2, salida: 10 },
  busqueda: 0.01, // por búsqueda web
};

export function byteConectado() {
  return Boolean(estado.config.workerUrl && estado.config.token);
}

async function llamar(ruta, cuerpo) {
  if (!byteConectado()) {
    throw new Error("Byte no está conectado. Ve a Ajustes → Cerebro de Byte.");
  }
  const url = estado.config.workerUrl.replace(/\/$/, "") + ruta;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${estado.config.token}`,
    },
    body: JSON.stringify(cuerpo),
  });
  const datos = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(datos.error || `Error ${resp.status}`);
  if (datos.uso) anotarGasto(datos.uso);
  return datos;
}

function anotarGasto(uso) {
  const p = PRECIOS[uso.modelo] || PRECIOS.sonnet;
  const usd = (uso.entrada * p.entrada + uso.salida * p.salida) / 1e6 + (uso.busquedas || 0) * PRECIOS.busqueda;
  const mes = new Date().toISOString().slice(0, 7);
  estado.gasto[mes] = (estado.gasto[mes] || 0) + usd;
  guardar();
}

export function gastoDelMes() {
  return estado.gasto[new Date().toISOString().slice(0, 7)] || 0;
}

/** Un resumen corto de la pauta para darle contexto a Claude. */
function contextoPauta() {
  const p = pautaActiva();
  if (!p) return null;
  return {
    tipo: p.tipo, metas: p.metas, comidas: p.comidas,
    equivalencias: p.equivalencias || [], recomendaciones: p.recomendaciones || [],
    // La tabla de intercambios de la nutricionista: Byte calcula las porciones con ella
    tabla_porciones: estado.tablaPorciones ? { medidas: estado.tablaPorciones.medidas, reglas: estado.tablaPorciones.reglas, grupos: estado.tablaPorciones.grupos } : null,
  };
}

/* ---------- Las llamadas ---------- */

/** Describe o foto de una comida → alimentos con macros y porciones. */
export function analizarComida({ texto, imagenBase64, comida, restante }) {
  // Tus alimentos más usados: Byte reutiliza esos valores en vez de recalcular
  const conocidos = estado.alimentos.slice().sort((a, b) => (b.usos || 0) - (a.usos || 0)).slice(0, 40)
    .map(({ nombre, cantidad, kcal, pro, cho, gra }) => ({ nombre, cantidad, kcal, pro, cho, gra }));
  return llamar("/comida", { texto, imagenBase64, comida, restante, conocidos, pauta: contextoPauta() });
}

/** PDF de la nutricionista → pauta(s) en el formato de la app. */
export function leerPauta({ pdfBase64, imagenBase64 }) {
  return llamar("/pauta", { pdfBase64, imagenBase64 });
}

/** Conversación con Byte (puede buscar en la web). */
export function conversar({ mensajes, imagenBase64, contextoDia }) {
  return llamar("/chat", { mensajes, imagenBase64, contextoDia, pauta: contextoPauta() });
}

/** Resumen semanal escrito por Claude. */
export function resumenSemanal(datosSemana) {
  return llamar("/resumen", { semana: datosSemana, pauta: contextoPauta() });
}

/** Análisis en texto: "control" (medidas) o "balance" (borrador del balance del mes). */
export function analizar({ tipo, datos }) {
  return llamar("/analisis", { tipo, datos, pauta: contextoPauta() });
}

/** Prueba la conexión con el intermediario. */
export async function probarConexion() {
  const url = estado.config.workerUrl.replace(/\/$/, "") + "/salud";
  const resp = await fetch(url, { headers: { Authorization: `Bearer ${estado.config.token}` } });
  const datos = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(datos.error || `Error ${resp.status}`);
  return datos;
}
