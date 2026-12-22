/* =========================================================
   fecha.js — El día que estás viendo
   ---------------------------------------------------------
   Por defecto es hoy. Con las flechas de Hoy y Registrar
   puedes ir a días anteriores (por ejemplo, para anotar algo
   que se te olvidó ayer). Nunca se puede ir al futuro.
   No se guarda: al cerrar y abrir la app vuelve a hoy.
   ========================================================= */

import { hoyISO, sumarDias, diasEntre, fechaCorta } from "./util.js";

let elegida = null; // null = hoy

export function fechaActiva() {
  const hoy = hoyISO();
  return elegida && elegida < hoy ? elegida : hoy;
}

export function esHoy() {
  return fechaActiva() === hoyISO();
}

export function moverFecha(dias) {
  const nueva = sumarDias(fechaActiva(), dias);
  elegida = nueva >= hoyISO() ? null : nueva;
}

export function irA(iso) {
  elegida = iso && iso < hoyISO() ? iso : null;
}

/** "Hoy", "Ayer" o "MIÉ 17 DIC". */
export function nombreDia(iso = fechaActiva()) {
  const d = diasEntre(iso, hoyISO());
  if (d === 0) return "Hoy";
  if (d === 1) return "Ayer";
  return fechaCorta(iso);
}
