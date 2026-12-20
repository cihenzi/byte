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

/* =========================================================
   Medidas, composición corporal y reporte
   ========================================================= */

/** Todos los pesajes conocidos: de Hoy (habitos) y de los controles. */
export function pesajes() {
  const lista = [];
  for (const [fecha, h] of Object.entries(estado.habitos)) {
    if (h.peso_kg) lista.push({ fecha, peso: h.peso_kg, ok: !h.pesaje_cond || (h.pesaje_cond.ayunas && h.pesaje_cond.bano) });
  }
  for (const m of estado.medidas) {
    if (m.peso_kg && !lista.some((x) => x.fecha === m.fecha)) lista.push({ fecha: m.fecha, peso: m.peso_kg, ok: true });
  }
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Pesajes con promedio móvil de los últimos 4 (suaviza agua y sal). */
export function tendenciaPeso() {
  const lista = pesajes();
  return lista.map((p, i) => {
    const ventana = lista.slice(Math.max(0, i - 3), i + 1).filter((x) => x.ok);
    const media = ventana.length ? ventana.reduce((a, x) => a + x.peso, 0) / ventana.length : p.peso;
    return { ...p, media };
  });
}

/** El peso más cercano a una fecha (hasta 14 días de diferencia). */
export function pesoCercano(fecha) {
  let mejor = null, dist = 15;
  for (const p of pesajes()) {
    const d = Math.abs(diasEntre(p.fecha, fecha));
    if (d < dist) { dist = d; mejor = p.peso; }
  }
  return mejor;
}

/** Une los controles cercanos (≤14 días): por ejemplo, tus circunferencias del 21/9
 *  con el % grasa que midió la nutricionista el 28/9. */
export function controles() {
  const ms = [...estado.medidas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const out = [];
  for (const m of ms) {
    const ult = out[out.length - 1];
    if (ult && diasEntre(ult.fecha, m.fecha) <= 14) {
      for (const [k, v] of Object.entries(m)) if (v != null && v !== "" && k !== "fecha") ult[k] = v;
      ult.fecha = m.fecha;
    } else out.push({ ...m });
  }
  return out.map(completarControl);
}

function completarControl(c) {
  const peso = c.peso_kg || pesoCercano(c.fecha);
  const talla = estado.perfil?.talla_cm;
  const r = { ...c, peso };
  if (peso && c.pct_grasa) {
    r.masa_grasa = (peso * c.pct_grasa) / 100;
    r.masa_magra = peso - r.masa_grasa;
  }
  if (talla && c.cintura_cm) r.cintura_talla = c.cintura_cm / talla;
  if (c.cintura_cm && c.cadera) r.cintura_cadera = c.cintura_cm / c.cadera;
  if (c.brazo_contraido && c.brazo_relajado) r.brazo_dif = c.brazo_contraido - c.brazo_relajado;
  return r;
}

export const CAMPOS_MEDIDA = [
  ["peso_kg", "Peso", "kg", true],
  ["pct_grasa", "% grasa", "%", false],
  ["cuello", "Cuello", "cm", true],
  ["antebrazo", "Antebrazo", "cm", false],
  ["brazo_relajado", "Brazo relajado", "cm", true],
  ["brazo_contraido", "Brazo contraído", "cm", false],
  ["muneca", "Muñeca", "cm", true],
  ["cintura_cm", "Cintura", "cm", true],
  ["abdominal", "Abdominal", "cm", true],
  ["cadera", "Cadera", "cm", true],
  ["muslo", "Muslo", "cm", false],
  ["pantorrilla", "Pantorrilla", "cm", false],
];

/** Compara los dos últimos controles y da una lectura de recomposición. */
export function lecturaRecomposicion() {
  const cs = controles();
  if (cs.length < 2) return null;
  const a = cs[cs.length - 1], b = cs[cs.length - 2];
  const d = (k) => (a[k] != null && b[k] != null ? a[k] - b[k] : null);
  const delta = {
    peso: d("peso"), masa_grasa: d("masa_grasa"), masa_magra: d("masa_magra"),
    cintura: d("cintura_cm"), abdominal: d("abdominal"), cadera: d("cadera"),
    brazo: d("brazo_relajado") ?? d("brazo_contraido"),
  };
  const medidasBajan = [delta.cintura, delta.abdominal, delta.cadera].filter((x) => x != null);
  const bajaron = medidasBajan.filter((x) => x <= -0.5).length;
  const subieron = medidasBajan.filter((x) => x >= 0.5).length;
  let estadoTxt, color;
  if (delta.masa_grasa != null && delta.masa_magra != null && delta.masa_grasa < 0 && delta.masa_magra > 0) {
    estadoTxt = "Recomposición: bajó la masa grasa y subió la masa magra."; color = "ok";
  } else if (bajaron >= 2 && (delta.peso == null || Math.abs(delta.peso) < 1)) {
    estadoTxt = "Recomposición probable: el peso casi no cambió, pero bajaron tus medidas."; color = "ok";
  } else if (bajaron >= 2) {
    estadoTxt = "Vas bajando medidas."; color = "ok";
  } else if (subieron >= 2) {
    estadoTxt = "Las medidas subieron respecto al control anterior. Revísalo con tu nutricionista."; color = "alerta";
  } else {
    estadoTxt = "Cambios pequeños entre controles: sigue midiendo para ver la tendencia."; color = "neutro";
  }
  return { actual: a, anterior: b, delta, texto: estadoTxt, color };
}

/** Período del reporte: desde el último control (o 30 días) hasta hoy. */
export function periodoReporte(hoy = hoyISO()) {
  // Desde el control anterior que tenga al menos 7 días (si acabas de medirte, se usa el previo)
  const cs = controles().filter((c) => diasEntre(c.fecha, hoy) >= 7);
  const ultimo = cs[cs.length - 1]?.fecha;
  const desde = ultimo && diasEntre(ultimo, hoy) <= 60 ? ultimo : sumarDias(hoy, -30);
  return { desde, hasta: hoy };
}

/** Resumen de hábitos y metas en un período (para el reporte). */
export function resumenPeriodo(desde, hasta, pauta = pautaActiva()) {
  const dias = [];
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) dias.push(d);
  const conHab = dias.map((d) => estado.habitos[d]).filter(Boolean);
  const prom = (k) => { const v = conHab.map((h) => h[k]).filter((x) => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const semanas = Math.max(1, dias.length / 7);
  const gymTotal = conHab.reduce((a, h) => a + (h.gym || 0), 0);
  const diasConRegistro = dias.filter((d) => registrosDe(d).length).length;

  const metas = (pauta?.metas_habitos || []).map((m) => {
    if (m.frecuencia === "diaria") {
      const clave = m.etiqueta === "agua" ? "agua_l" : m.etiqueta === "pasos" ? "pasos" : null;
      const valor = clave ? prom(clave) : null;
      return { ...m, valor, cumplida: valor == null ? null : valor >= m.meta * 0.95, detalle: valor == null ? "Sin datos" : `Promedio: ${Math.round(valor * 10) / 10} ${m.unidad || ""}` };
    }
    let n = 0; const diasCon = new Set();
    for (const d of dias) {
      for (const r of registrosDe(d)) for (const it of r.items || []) {
        const v = it.etiquetas?.[m.etiqueta];
        if (v) { diasCon.add(d); n += m.cuenta === "unidades" ? Number(v) || 1 : 1; }
      }
      const h = estado.habitos[d];
      if (h && m.etiqueta === "bebida") n += h.bebidas || 0;
      if (h && m.etiqueta === "alcohol") n += h.alcohol || 0;
    }
    const total = m.cuenta === "dias" ? diasCon.size : n;
    const porSemana = total / semanas;
    if (!diasConRegistro) return { ...m, valor: null, cumplida: null, detalle: "Sin comidas registradas" };
    const cumplida = m.tipo === "max" ? porSemana <= m.meta : porSemana >= m.meta * 0.9;
    return { ...m, valor: porSemana, cumplida, detalle: `${Math.round(porSemana * 10) / 10} por semana${diasConRegistro < dias.length * 0.7 ? ` (registraste ${diasConRegistro} de ${dias.length} días)` : ""}` };
  });
  const gymMeta = estado.config.ejercicio?.sesiones_semana || 3;
  metas.unshift({ nombre: `Gimnasio: ${gymMeta} sesiones por semana`, valor: gymTotal / semanas, cumplida: gymTotal / semanas >= gymMeta * 0.9, detalle: `${Math.round((gymTotal / semanas) * 10) / 10} por semana` });

  const regs = dias.flatMap((d) => registrosDe(d));
  const diasRegistrados = new Set(regs.map((r) => r.fecha)).size;
  const kcalProm = diasRegistrados ? regs.reduce((a, r) => a + (r.totales?.kcal || 0), 0) / diasRegistrados : null;

  return {
    dias: dias.length, diasRegistrados, kcalProm,
    pasosProm: prom("pasos"), aguaProm: prom("agua_l"),
    gymPorSemana: gymTotal / semanas, metas,
    adherencia: (() => { let ok = 0, con = 0; for (const d of dias) { const e = estadoDia(d, pauta); if (e !== "sin") { con++; if (e === "ok") ok++; } } return con ? Math.round((ok / con) * 100) : null; })(),
  };
}

/** Biofeedback promedio de las semanas del período. */
export function biofeedbackPeriodo(desde, hasta) {
  const semanas = Object.entries(estado.biofeedback).filter(([l]) => l >= lunesDe(desde) && l <= hasta).map(([, v]) => v);
  if (!semanas.length) return null;
  const claves = ["energia_entreno", "recuperacion", "hambre", "sueno_horas", "sueno_calidad", "energia_dia"];
  const out = { semanas: semanas.length };
  for (const k of claves) { const v = semanas.map((s) => s[k]).filter((x) => x != null); out[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
  for (const k of ["fatiga", "ansiedad", "cansancio"]) out[k] = semanas.some((s) => s[k]);
  return out;
}

/** Menú de un día promedio: la comida más repetida de cada tiempo en el período. */
export function menuPromedio(hasta = hoyISO(), dias = 30, pauta = pautaActiva()) {
  return Object.keys(pauta?.comidas || {}).map((c) => {
    const frec = comidasFrecuentes(c, hasta, dias)[0];
    let r = frec?.registro;
    if (!r) for (let i = 0; i < dias && !r; i++) r = registrosDe(sumarDias(hasta, -i)).filter((x) => x.comida === c).pop();
    return { comida: c, items: r ? r.items.map((it) => `${it.nombre} (${it.cantidad})`) : [] };
  });
}
