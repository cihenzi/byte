/* Pantalla HOY: anillo, macros, hábitos, comidas y aviso de Byte */

import { estado, guardar, pautaActiva, habitosDe } from "../estado.js";
import { hoyISO, fechaLarga, entero, decimal, numero, diasEntre, avisar, esc } from "../util.js";
import {
  totalesDia, porcionesTexto, nombreComida, registrosDeComida, sumar,
  kcalEstimadasComida, avancePlan, proximoPesaje, metasSemana, gymSemana,
} from "../calculos.js";
import { anillo, barraMacro, pixeles, byte, vacioByte, navegadorFecha, conectarNavegadorFecha, nombreDia } from "../ui.js";
import { fechaActiva, esHoy, irA } from "../fecha.js";

export function render(app, refrescar, params) {
  if (params?.get("fecha")) { irA(params.get("fecha")); history.replaceState(null, "", "#hoy"); }
  const hoy = fechaActiva();
  const pauta = pautaActiva();
  if (!pauta) {
    app.innerHTML = vacioByte("Todavía no tienes una pauta cargada.", `<a class="sys" href="#ajustes">IR A AJUSTES &gt;</a>`);
    return;
  }

  const t = totalesDia(hoy);
  const h = habitosDe(hoy);
  const plan = avancePlan(pauta);
  const metaAgua = metaHabito(pauta, "agua", 2.5);
  const metaPasos = metaHabito(pauta, "pasos", 6500);
  const bebidas = metasSemana(hoy, pauta).find((m) => m.etiqueta === "bebida");
  const gym = gymSemana(hoy);
  const pesaje = proximoPesaje(hoy);
  const diasPesaje = diasEntre(hoy, pesaje);

  const etiquetaPlan = pauta.tipo === "deficit" ? `DÉFICIT −${pauta.deficit_pct || ""}%` : "NORMOCALÓRICA";
  const detallePlan = plan?.semanas ? `Semana ${Math.min(plan.semana, plan.semanas)} de ${plan.semanas}` : `${entero(pauta.metas.kcal)} kcal`;

  const comidas = Object.keys(pauta.comidas).map((c) => {
    const regs = registrosDeComida(hoy, c);
    const kc = sumar(regs).kcal;
    const lista = regs.length > 0;
    const resto = Math.max(0, kcalEstimadasComida(c, pauta) - kc);
    return `<li class="glass comida ${lista ? "comida--lista" : "comida--pendiente"}">
      <a class="comida__link" href="#registrar?comida=${c}">
        <span class="comida__estado" aria-hidden="true">${lista ? "✓" : "+"}</span>
        <div class="comida__texto">
          <span class="comida__nombre">${nombreComida(c)}</span>
          <span class="comida__porciones">${lista ? "" : "Pauta: "}${porcionesTexto(pauta.comidas[c])}</span>
        </div>
        <span class="sys comida__kcal">${lista ? entero(kc) : `~${entero(resto)}`}</span>
      </a>
    </li>`;
  }).join("");

  app.innerHTML = `
  <header class="cabecera">
    <div class="cabecera__fila">
      <div>
        <span class="sys" style="color: var(--holo-rosa)">&gt;&gt; ${esHoy() ? fechaLarga(hoy) : "VIENDO UN DÍA ANTERIOR"}<span class="cursor">_</span></span>
        <h1 class="chrome" style="font-size: 52px">${esc(nombreDia(hoy))}</h1>
      </div>
      <div class="cabecera__derecha">
        <a class="icono-btn" href="#ajustes" aria-label="Ajustes">${ICONO_ENGRANAJE}</a>
        <div class="insignia">
          <span class="sys insignia__titulo">${etiquetaPlan}</span>
          <span class="insignia__detalle">${detallePlan}</span>
        </div>
      </div>
    </div>
    <p class="sys cabecera__lema">SIGUE TU PLAN · MIRA LO QUE DICE</p>
  </header>

  ${navegadorFecha()}

  ${plan?.terminado ? `<section class="window"><div class="window__bar"><span>AVISO</span><span>PLAN</span></div>
    <div class="window__body">Tu pauta ${etiquetaPlan.toLowerCase()} ya cumplió sus ${plan.semanas} semanas. Pídele a tu nutricionista la siguiente y súbela en Ajustes.</div></section>` : ""}

  <section class="glass anillo">
    ${anillo(t.kcal, pauta.metas.kcal)}
    <div class="macros">
      ${barraMacro("Proteína", t.pro, pauta.metas.pro_g, "var(--macro-proteina)")}
      ${barraMacro("Carbos", t.cho, pauta.metas.cho_g, "var(--macro-carbos)")}
      ${barraMacro("Grasas", t.gra, pauta.metas.gra_g, "var(--macro-grasas)")}
    </div>
  </section>

  <section class="habitos">
    <div class="glass habito">
      <span class="sys" style="color: var(--holo-cian)">AGUA.SYS</span>
      <span class="habito__valor">${decimal(h.agua_l)} <span class="habito__meta">/ ${decimal(metaAgua)} L</span></span>
      ${pixeles(10, (h.agua_l / metaAgua) * 10, "var(--holo-cian)")}
      <div class="mini-botones">
        <button class="mini" data-agua="-0.25" aria-label="Quitar un cuarto de litro">−</button>
        <button class="mini" data-agua="0.25" aria-label="Sumar un cuarto de litro">+ 250 ML</button>
      </div>
    </div>
    <div class="glass habito">
      <span class="sys" style="color: var(--pink-soft)">PASOS.EXE</span>
      <span class="habito__valor">${entero(h.pasos)} <span class="habito__meta">/ ${entero(metaPasos)}</span></span>
      ${pixeles(10, (h.pasos / metaPasos) * 10, "var(--pink)")}
      <label class="oculto" for="pasos">Pasos de hoy</label>
      <input class="mini-input" id="pasos" inputmode="numeric" placeholder="Anotar pasos" value="">
    </div>
    <div class="glass habito">
      <span class="sys" style="color: var(--holo-lila)">BEBIDAS / SEM</span>
      <span class="habito__valor">${bebidas ? bebidas.valor : h.bebidas} <span class="habito__meta">de ${bebidas ? bebidas.meta : "—"}${bebidas?.tipo === "max" ? " máx" : ""}</span></span>
      <div class="mini-botones">
        <button class="mini" data-bebida="-1" aria-label="Quitar una bebida">−</button>
        <button class="mini" data-bebida="1" aria-label="Sumar una bebida">+1</button>
      </div>
    </div>
    <div class="glass habito">
      <span class="sys" style="color: var(--chrome-pink)">PESAJE</span>
      ${h.peso_kg
        ? `<span class="habito__valor">${decimal(h.peso_kg)} <span class="habito__meta">kg hoy</span></span>`
        : `<span class="habito__valor">${diasPesaje === 0 ? "Hoy" : "Viernes"} <span class="habito__meta">${diasPesaje === 0 ? "toca pesarte" : `en ${diasPesaje} día${diasPesaje > 1 ? "s" : ""}`}</span></span>`}
      <label class="oculto" for="peso">Peso de hoy en kg</label>
      <input class="mini-input" id="peso" inputmode="decimal" placeholder="Anotar kg" value="">
      <div class="checks-pesaje">
        <label><input type="checkbox" id="p-ayunas" ${h.pesaje_cond?.ayunas !== false ? "checked" : ""}> Ayunas</label>
        <label><input type="checkbox" id="p-bano" ${h.pesaje_cond?.bano !== false ? "checked" : ""}> Post baño</label>
      </div>
    </div>
    <div class="glass habito habito--ancho">
      <div class="seccion-titulo">
        <span class="sys" style="color: var(--holo-cian)">GYM.EXE</span>
        <span class="habito__valor">${gym.valor} <span class="habito__meta">de ${gym.meta} esta semana${h.gym ? ` · ${esHoy() ? "hoy" : "ese día"} ${h.gym}` : ""}</span></span>
      </div>
      ${pixeles(gym.meta, gym.valor, "var(--holo-cian)")}
      <div class="mini-botones">
        <button class="mini" data-gym="-1" aria-label="Quitar una sesión de hoy">−</button>
        <button class="mini" data-gym="1">+ SESIÓN ${esHoy() ? "HOY" : "ESE DÍA"}</button>
      </div>
    </div>
  </section>

  <section class="pila">
    <div class="seccion-titulo">
      <h2 class="chrome">Comidas</h2>
      <span class="sys" style="font-size: 16px; color: var(--text-faint)">PORCIONES DE TU PAUTA</span>
    </div>
    <ul class="comidas lista-limpia">${comidas}</ul>
    <a class="btn btn-link" href="#registrar">+ REGISTRAR COMIDA</a>
  </section>

  ${esHoy() ? avisoByte(t, h, pauta, metaPasos, metaAgua) : ""}
  `;

  /* ---------- Interacciones ---------- */
  conectarNavegadorFecha(app, refrescar);
  app.querySelectorAll("[data-agua]").forEach((b) => b.addEventListener("click", () => {
    h.agua_l = Math.max(0, Math.round((h.agua_l + Number(b.dataset.agua)) * 100) / 100);
    guardar(); refrescar();
  }));
  app.querySelectorAll("[data-bebida]").forEach((b) => b.addEventListener("click", () => {
    h.bebidas = Math.max(0, h.bebidas + Number(b.dataset.bebida));
    guardar(); refrescar();
  }));
  app.querySelectorAll("[data-gym]").forEach((b) => b.addEventListener("click", () => {
    h.gym = Math.max(0, (h.gym || 0) + Number(b.dataset.gym));
    guardar(); if (Number(b.dataset.gym) > 0) avisar("Sesión anotada 💪"); refrescar();
  }));
  app.querySelector("#pasos").addEventListener("change", (e) => {
    h.pasos = Math.round(numero(e.target.value)); guardar(); refrescar();
  });
  app.querySelector("#peso").addEventListener("change", (e) => {
    const kg = numero(e.target.value);
    if (kg < 25 || kg > 300) return avisar("Ese peso no parece correcto.");
    h.peso_kg = kg;
    h.pesaje_cond = { ayunas: app.querySelector("#p-ayunas").checked, bano: app.querySelector("#p-bano").checked, hora: new Date().toTimeString().slice(0, 5) };
    guardar();
    avisar(h.pesaje_cond.ayunas && h.pesaje_cond.bano ? "Pesaje guardado" : "Guardado, pero no cuenta en la tendencia (no fue en ayunas o post baño)");
    refrescar();
  });
  ["#p-ayunas", "#p-bano"].forEach((id) => app.querySelector(id).addEventListener("change", () => {
    if (!h.peso_kg) return;
    h.pesaje_cond = { ...(h.pesaje_cond || {}), ayunas: app.querySelector("#p-ayunas").checked, bano: app.querySelector("#p-bano").checked };
    guardar();
  }));
  app.querySelector("[data-cerrar-aviso]")?.addEventListener("click", (e) => e.target.closest(".window").remove());
}

function metaHabito(pauta, etiqueta, porDefecto) {
  return pauta.metas_habitos?.find((m) => m.etiqueta === etiqueta && m.frecuencia === "diaria")?.meta || porDefecto;
}

/** Byte elige un solo aviso útil según cómo va el día. */
function avisoByte(t, h, pauta, metaPasos, metaAgua) {
  const hora = new Date().getHours();
  let msg;
  if (t.kcal === 0 && hora >= 11) msg = "Todavía no anotas nada hoy. Cuéntame qué comiste y yo calculo.";
  else if (h.agua_l < metaAgua * (hora / 22)) msg = `Vas en ${decimal(h.agua_l)} L de agua. Un vaso ahora te deja al día.`;
  else if (h.pasos && h.pasos < metaPasos && hora >= 16) msg = `Faltan ${entero(metaPasos - h.pasos)} pasos. ¿Una vuelta corta?`;
  else if (t.kcal > pauta.metas.kcal * 1.05) msg = "Hoy te pasaste un poco. Nada grave: mañana sigue tu pauta normal.";
  else msg = "Vas bien. Sigue tu pauta y mira lo que dice.";
  return `<section class="window" aria-live="polite">
    <div class="window__bar"><span>NEW MESSAGE</span><button class="cerrar-ventana" data-cerrar-aviso aria-label="Cerrar aviso">✕</button></div>
    <div class="window__body aviso__cuerpo">${byte(60)}<div><span class="sys" style="color: var(--pink-soft)">BYTE DICE:</span><p style="margin: 4px 0 0">${esc(msg)}</p></div></div>
  </section>`;
}

const ICONO_ENGRANAJE = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;
