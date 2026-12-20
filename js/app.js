/* =========================================================
   app.js — El arranque y el "enrutador"
   ---------------------------------------------------------
   La app es una sola página. La parte después del # en la
   dirección (#hoy, #registrar, #progreso...) dice qué
   pantalla mostrar. Cuando cambia, se dibuja la pantalla
   que corresponde dentro de <main id="app">.
   ========================================================= */

import { prepararPrimeraVez, completarBiblioteca } from "./estado.js";
import * as hoy from "./pantallas/hoy.js";
import * as registrar from "./pantallas/registrar.js";
import * as progreso from "./pantallas/progreso.js";
import * as calendario from "./pantallas/calendario.js";
import * as recetas from "./pantallas/recetas.js";
import * as chat from "./pantallas/chat.js";
import * as ajustes from "./pantallas/ajustes.js";
import * as control from "./pantallas/control.js";
import * as reporte from "./pantallas/reporte.js";

const PANTALLAS = { hoy, registrar, progreso, calendario, recetas, chat, ajustes, control, reporte };
const app = document.getElementById("app");

/** Lee la dirección: "#registrar?comida=cena" → { nombre: "registrar", params } */
function rutaActual() {
  const [nombre, consulta] = location.hash.replace(/^#/, "").split("?");
  return { nombre: PANTALLAS[nombre] ? nombre : "hoy", params: new URLSearchParams(consulta || "") };
}

/** Dibuja (o vuelve a dibujar) la pantalla actual. */
function mostrar() {
  const { nombre, params } = rutaActual();
  const refrescar = () => mostrar();
  try {
    PANTALLAS[nombre].render(app, refrescar, params);
  } catch (e) {
    console.error(e);
    app.innerHTML = `<section class="window"><div class="window__bar"><span>ERROR</span><span>${nombre.toUpperCase()}</span></div>
      <div class="window__body">Algo falló al dibujar esta pantalla. Abre la consola (F12) para ver el detalle.</div></section>`;
  }
  // Marca la sección activa en la barra de abajo
  document.querySelectorAll(".nav a").forEach((a) => {
    if (a.getAttribute("href") === `#${nombre}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

/** Al cambiar de pantalla, vuelve arriba. */
window.addEventListener("hashchange", () => { mostrar(); window.scrollTo(0, 0); });

/* ---------- Arranque ---------- */
await prepararPrimeraVez();
completarBiblioteca(); // arma "Tus alimentos" con registros antiguos
mostrar();

/* ---------- Service worker (paso 4) ----------
   Guarda la app en el teléfono para que abra sin internet.
   Solo funciona en https o en localhost (no con doble clic). */
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  // updateViaCache: "none" → el navegador revisa sw.js en internet cada vez
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch((e) => console.warn("Service worker no registrado", e));

  // Cuando se activa una versión nueva, recarga una vez para mostrarla
  let recargando = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (recargando) return;
    recargando = true;
    location.reload();
  });
}
