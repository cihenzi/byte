/* =========================================================
   calculos.js — Las cuentas de la app
   ---------------------------------------------------------
   Funciones "puras": reciben datos y devuelven resultados,
   sin tocar la pantalla. Así son fáciles de probar y de
   entender por separado.
   ========================================================= */

import { estado, registrosDe, pautaActiva } from "./estado.js";
import { diasEntre, sumarDias, lunesDe, hoyISO, deISO } from "./util.js";

/* ---------- Porciones ----------
   La pauta distingue tipos de proteína, pero para contar lo que
   te queda basta con estos grupos. */
export const GRUPOS = [
  ["frutas", "fruta", "frutas"],
  ["vegetales", "vegetal", "vegetales"],
  ["almidones", "almidón", "almidones"],
  ["proteinas", "proteína", "proteínas"],
  ["lacteos", "lácteo", "lácteos"],
  ["grasa_t1", "grasa tipo 1", "grasas tipo 1"],
  ["grasa_t2", "grasa tipo 2", "grasas tipo 2"],
];

/** Pasa las claves de la pauta a los grupos simples. */
export function normalizarPorciones(obj = {}) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const clave = k.startsWith("proteina") ? "proteinas" : k;
    out[clave] = (out[clave] || 0) + (Number(v) || 0);
  }
  return out;
}

/** {almidones: 2, proteinas: 3} → "2 almidones · 3 proteínas" */
export function porcionesTexto(obj = {}) {
  const n = normalizarPorciones(obj);
  return GRUPOS.filter(([k]) => n[k])
    .map(([k, uno, varios]) => `${fmtPorcion(n[k])} ${n[k] === 1 ? uno : varios}`)
    .join(" · ");
}
const fmtPorcion = (x) => (Number.isInteger(x) ? x : x.toFixed(1).replace(".", ","));

export function nombreComida(clave) {
  return { desayuno: "Desayuno", merienda: "Merienda", almuerzo: "Almuerzo", once: "Once", cena: "Cena", colacion: "Colación" }[clave]
    || clave.charAt(0).toUpperCase() + clave.slice(1);
}

/* ---------- Totales del día ---------- */

export function sumar(registros) {
  const t = { kcal: 0, pro: 0, cho: 0, gra: 0 };
  for (const r of registros) {
    t.kcal += r.totales?.kcal || 0;
    t.pro += r.totales?.pro || 0;
    t.cho += r.totales?.cho || 0;
    t.gra += r.totales?.gra || 0;
  }
  return t;
}

export function totalesDia(fecha) {
  return sumar(registrosDe(fecha));
}

export function registrosDeComida(fecha, comida) {
  return registrosDe(fecha).filter((r) => r.comida === comida);
}

/** Porciones que te quedan en una comida según la pauta. */
export function porcionesRestantes(fecha, comida, pauta = pautaActiva()) {
  const meta = normalizarPorciones(pauta?.comidas?.[comida] || {});
  const usadas = {};
  for (const r of registrosDeComida(fecha, comida)) {
    for (const [k, v] of Object.entries(normalizarPorciones(r.porciones))) usadas[k] = (usadas[k] || 0) + v;
  }
  return GRUPOS.filter(([k]) => meta[k]).map(([k, uno, varios]) => ({
    clave: k, nombre: varios.charAt(0).toUpperCase() + varios.slice(1),
    total: meta[k], usadas: Math.min(meta[k], usadas[k] || 0),
  }));
}

/** Calorías que la pauta "le asigna" a una comida, en proporción a sus porciones.
 *  Es una aproximación para decir "te quedan ~X kcal en la cena". */
export function kcalEstimadasComida(comida, pauta = pautaActiva()) {
  if (!pauta) return 0;
  const peso = (obj) => Object.values(normalizarPorciones(obj)).reduce((a, b) => a + b, 0);
  const total = Object.values(pauta.comidas).reduce((a, c) => a + peso(c), 0) || 1;
  return Math.round((pauta.metas.kcal * peso(pauta.comidas[comida] || {})) / total);
}

/** La primera comida del día que todavía no tiene registros. */
export function comidaSugerida(fecha = hoyISO(), pauta = pautaActiva()) {
  const claves = Object.keys(pauta?.comidas || {});
  return claves.find((c) => !registrosDeComida(fecha, c).length) || claves[claves.length - 1] || "desayuno";
}

/* ---------- Estado de un día ----------
   ok    = registraste y quedaste dentro de tu meta (±5%)
   alto  = te pasaste más de 5%
   bajo  = comiste mucho menos que tu meta (<80%). Ojo: tu
           nutricionista advierte que comer muy por debajo
           también es un problema.
   sin   = no hay registros */
export function estadoDia(fecha, pauta = pautaActiva()) {
  const regs = registrosDe(fecha);
  if (!regs.length || !pauta) return "sin";
  const k = sumar(regs).kcal, meta = pauta.metas.kcal;
  if (k > meta * 1.05) return "alto";
  if (k < meta * 0.8) return "bajo";
  return "ok";
}

/** % de días "ok" entre los últimos 7 días con registros. */
export function adherencia(hasta = hoyISO()) {
  let conDatos = 0, ok = 0;
  for (let i = 0; i < 7; i++) {
    const e = estadoDia(sumarDias(hasta, -i));
    if (e === "sin") continue;
    conDatos++;
    if (e === "ok") ok++;
  }
  return conDatos ? Math.round((ok / conDatos) * 100) : null;
}

/* ---------- La pauta en el tiempo ---------- */

export function avancePlan(pauta = pautaActiva(), fecha = hoyISO()) {
  if (!pauta?.inicio) return null;
  const dias = diasEntre(pauta.inicio, fecha);
  const semanas = pauta.semanas || null;
  return {
    semana: Math.max(1, Math.floor(dias / 7) + 1),
    semanas,
    fin: semanas ? sumarDias(pauta.inicio, semanas * 7) : null,
    terminado: semanas ? dias >= semanas * 7 : false,
  };
}

export function proximoControl(pauta = pautaActiva(), fecha = hoyISO()) {
  return (pauta?.controles || []).find((c) => c >= fecha) || null;
}

/** Próximo viernes (día de pesaje) desde una fecha, incluyéndola. */
export function proximoPesaje(fecha = hoyISO(), diaSemana = 5) {
  const f = deISO(fecha);
  const faltan = (diaSemana - f.getDay() + 7) % 7;
  return sumarDias(fecha, faltan);
}

/* ---------- Metas semanales ----------
   Cada meta de la pauta tiene una "etiqueta" (pescado, huevo_entero,
   fruta...). Claude marca cada alimento con sus etiquetas al
   registrarlo, y aquí se cuentan en la semana (lunes a domingo).
   cuenta: "veces"    = registros que la tienen
           "dias"     = días distintos
           "unidades" = suma de cantidades (huevos)          */
export function metasSemana(fecha = hoyISO(), pauta = pautaActiva()) {
  const lunes = lunesDe(fecha);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  return (pauta?.metas_habitos || [])
    .filter((m) => m.frecuencia === "semanal")
    .map((m) => {
      let n = 0;
      const diasCon = new Set();
      for (const d of dias) {
        for (const r of registrosDe(d)) {
          for (const it of r.items || []) {
            const v = it.etiquetas?.[m.etiqueta];
            if (!v) continue;
            diasCon.add(d);
            n += m.cuenta === "unidades" ? Number(v) || 1 : 1;
          }
        }
        // bebidas y alcohol también se pueden sumar a mano en Hoy
        const h = estado.habitos[d];
        if (h && m.etiqueta === "bebida" && h.bebidas) { n += h.bebidas; diasCon.add(d); }
        if (h && m.etiqueta === "alcohol" && h.alcohol) { n += h.alcohol; diasCon.add(d); }
      }
      const valor = m.cuenta === "dias" ? diasCon.size : n;
      return { ...m, valor };
    });
}

/** Metas de la semana + gimnasio (para Progreso). */
export function metasSemanaConGym(fecha = hoyISO(), pauta = pautaActiva()) {
  const g = gymSemana(fecha);
  return [{ nombre: "Gimnasio", etiqueta: "gym", meta: g.meta, valor: g.valor, tipo: "min", frecuencia: "semanal" }, ...metasSemana(fecha, pauta)];
}

/* ---------- Anillo ---------- */
export const LARGO_ANILLO = 2 * Math.PI * 70; // ≈ 440

export function desfaseAnillo(consumido, meta) {
  const p = meta ? Math.min(1, consumido / meta) : 0;
  return LARGO_ANILLO * (1 - p);
}

/* ---------- Comidas frecuentes ----------
   Agrupa tus registros de los últimos 60 días por sus alimentos
   (sin importar el orden) y devuelve los que se repiten. */
export function comidasFrecuentes(comida = null, hasta = hoyISO(), dias = 60) {
  const grupos = new Map();
  for (let i = 0; i < dias; i++) {
    const f = sumarDias(hasta, -i);
    for (const r of registrosDe(f)) {
      if (comida && r.comida !== comida) continue;
      if (!r.items?.length) continue;
      const firma = r.items.map((x) => `${x.nombre}|${x.cantidad}`.toLowerCase()).sort().join(" + ");
      const g = grupos.get(firma) || { firma, veces: 0, ultimo: f, registro: r };
      g.veces++;
      if (f >= g.ultimo) { g.ultimo = f; g.registro = r; }
      grupos.set(firma, g);
    }
  }
  return [...grupos.values()].filter((g) => g.veces >= 2).sort((a, b) => b.veces - a.veces || b.ultimo.localeCompare(a.ultimo)).slice(0, 5);
}

/** Alimentos de tu biblioteca, los más usados primero. */
export function alimentosFrecuentes(n = 8) {
  return [...estado.alimentos].sort((a, b) => (b.usos || 0) - (a.usos || 0) || (b.ultimo || "").localeCompare(a.ultimo || "")).slice(0, n);
}

/* ---------- Gimnasio ---------- */
export function gymSemana(fecha = hoyISO()) {
  const lunes = lunesDe(fecha);
  let n = 0;
  for (let i = 0; i < 7; i++) n += estado.habitos[sumarDias(lunes, i)]?.gym || 0;
  return { valor: n, meta: estado.config.ejercicio?.sesiones_semana || 3 };
}
