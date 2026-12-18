/* =========================================================
   Intermediario de Byte (Cloudflare Worker)
   ---------------------------------------------------------
   Recibe pedidos de la app, les agrega la API key (que vive
   aquí como secreto, nunca en el teléfono) y le pregunta a
   Claude. Devuelve respuestas ya ordenadas en JSON.

   Rutas:
     GET  /salud    → prueba de conexión
     POST /comida   → descripción o foto → alimentos + macros
     POST /pauta    → PDF o foto de la pauta → pauta(s) en JSON
     POST /chat     → conversación (puede buscar en la web)
     POST /resumen  → resumen semanal en texto
   ========================================================= */

const API = "https://api.anthropic.com/v1/messages";

export default {
  async fetch(request, env) {
    const cors = encabezadosCors(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    // 1) Solo tu app puede usar el intermediario
    const auth = request.headers.get("Authorization") || "";
    if (!env.APP_TOKEN || auth !== `Bearer ${env.APP_TOKEN}`) {
      return json({ error: "Clave de la app incorrecta" }, 401, cors);
    }

    const ruta = new URL(request.url).pathname;
    try {
      if (ruta === "/salud") return json({ ok: true, mensaje: "Byte responde ✓" }, 200, cors);
      if (request.method !== "POST") return json({ error: "Método no permitido" }, 405, cors);

      const largo = Number(request.headers.get("Content-Length") || 0);
      // 30 MB: un PDF de ~20 MB crece a ~27 MB al mandarlo como texto (base64).
      // Claude acepta pedidos de hasta 32 MB.
      if (largo > 30_000_000) return json({ error: "Archivo demasiado grande (máx. ~20 MB de PDF)" }, 413, cors);
      const cuerpo = await request.json();

      if (ruta === "/comida") return json(await analizarComida(cuerpo, env), 200, cors);
      if (ruta === "/pauta") return json(await leerPauta(cuerpo, env), 200, cors);
      if (ruta === "/chat") return json(await conversar(cuerpo, env), 200, cors);
      if (ruta === "/resumen") return json(await resumen(cuerpo, env), 200, cors);
      return json({ error: "Ruta no encontrada" }, 404, cors);
    } catch (e) {
      return json({ error: e.message || "Error inesperado" }, 500, cors);
    }
  },
};

/* ---------- Utilidades ---------- */

function encabezadosCors(request, env) {
  const origen = request.headers.get("Origin") || "";
  const permitidos = [env.ORIGEN_PERMITIDO, "http://localhost:8000", "http://127.0.0.1:8000"];
  return {
    "Access-Control-Allow-Origin": permitidos.includes(origen) ? origen : env.ORIGEN_PERMITIDO,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(datos, estado, cors) {
  return new Response(JSON.stringify(datos), { status: estado, headers: { ...cors, "Content-Type": "application/json" } });
}

async function claude(env, pedido) {
  const resp = await fetch(API, {
    method: "POST",
    headers: {
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify(pedido),
  });
  const datos = await resp.json();
  if (!resp.ok) throw new Error(datos.error?.message || `Claude respondió ${resp.status}`);
  return datos;
}

function uso(respuesta, env, modelo) {
  const u = respuesta.usage || {};
  return {
    modelo: modelo === env.MODELO_PRECISO ? "sonnet" : "haiku",
    entrada: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0),
    salida: u.output_tokens || 0,
    busquedas: u.server_tool_use?.web_search_requests || 0,
  };
}

function sumarUso(a, b) {
  return { modelo: a.modelo, entrada: a.entrada + b.entrada, salida: a.salida + b.salida, busquedas: a.busquedas + b.busquedas };
}

/** Saca el resultado de una herramienta "forzada" (forma de JSON garantizada). */
function resultadoHerramienta(respuesta, nombre) {
  const bloque = respuesta.content.find((b) => b.type === "tool_use" && b.name === nombre);
  if (!bloque) throw new Error("Claude no devolvió el formato esperado");
  return bloque.input;
}

const BYTE = `Eres Byte, la mascota de una app personal de seguimiento nutricional. Hablas en español de Chile, cercano y breve (es una pantalla de celular). La usuaria sigue una pauta de su nutricionista organizada por porciones de intercambio; respétala siempre y no la contradigas. No haces diagnósticos médicos ni recomiendas déficits más agresivos que los de la pauta; si algo suena a un tema de salud, sugiere conversarlo con su nutricionista.`;

const PORCIONES = {
  type: "object",
  description: "Porciones de intercambio. Claves: frutas, vegetales, almidones, proteinas, lacteos, grasa_t1, grasa_t2. Solo las que apliquen; pueden ser decimales.",
  additionalProperties: { type: "number" },
};

/* ---------- /comida ---------- */

async function analizarComida({ texto, imagenBase64, comida, restante, pauta }, env) {
  if (!texto && !imagenBase64) throw new Error("Falta la descripción o la foto");
  const modelo = imagenBase64 ? env.MODELO_PRECISO : env.MODELO_RAPIDO;
  const etiquetas = (pauta?.metas_habitos || []).filter((m) => m.frecuencia === "semanal").map((m) => m.etiqueta);

  const contenido = [];
  if (imagenBase64) contenido.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: imagenBase64 } });
  contenido.push({
    type: "text",
    text: `Comida: ${comida || "sin especificar"}.
Descripción: ${texto || "(solo foto)"}
Le quedaba en esta comida según su pauta: ${JSON.stringify(restante || {})}.
Pauta (metas y equivalencias): ${JSON.stringify({ metas: pauta?.metas, comidas: pauta?.comidas, equivalencias: pauta?.equivalencias })}

Separa la comida en alimentos, estima cantidades si no las dice (usa porciones chilenas típicas), calcula kcal y macros de cada uno, y tradúcelo a porciones de intercambio usando las equivalencias de la pauta cuando existan. Marca cada alimento con las etiquetas que correspondan de esta lista: ${etiquetas.join(", ") || "(ninguna)"}; para huevo_entero indica cuántas unidades. En "comentario" di en 1 o 2 frases cómo calza con lo que le quedaba (si se pasa o le falta algo, dilo sin dramatismo).`,
  });

  const r = await claude(env, {
    model: modelo,
    max_tokens: 1500,
    system: BYTE,
    tools: [{
      name: "registrar_comida",
      description: "Devuelve la comida separada en alimentos con macros y porciones.",
      input_schema: {
        type: "object",
        properties: {
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                nombre: { type: "string" }, cantidad: { type: "string", description: "Ej: 180 g, 1 unidad, 2 cdas" },
                kcal: { type: "number" }, pro: { type: "number" }, cho: { type: "number" }, gra: { type: "number" },
                etiquetas: { type: "object", additionalProperties: { type: "number" }, description: "Ej: {\"huevo_entero\": 2, \"fruta\": 1}" },
              },
              required: ["nombre", "cantidad", "kcal", "pro", "cho", "gra"],
            },
          },
          porciones: PORCIONES,
          comentario: { type: "string" },
          nombre_sugerido: { type: "string", description: "Nombre corto por si la guarda como receta" },
        },
        required: ["items", "porciones", "comentario"],
      },
    }],
    tool_choice: { type: "tool", name: "registrar_comida" },
    messages: [{ role: "user", content: contenido }],
  });

  const datos = resultadoHerramienta(r, "registrar_comida");
  const redondo = (n) => Math.round((Number(n) || 0) * 10) / 10;
  const items = (datos.items || []).map((i) => ({ ...i, kcal: redondo(i.kcal), pro: redondo(i.pro), cho: redondo(i.cho), gra: redondo(i.gra) }));
  const totales = items.reduce((t, i) => ({ kcal: t.kcal + i.kcal, pro: t.pro + i.pro, cho: t.cho + i.cho, gra: t.gra + i.gra }), { kcal: 0, pro: 0, cho: 0, gra: 0 });
  return { items, totales, porciones: datos.porciones || {}, comentario: datos.comentario, nombre_sugerido: datos.nombre_sugerido, estimado: true, uso: uso(r, env, modelo) };
}

/* ---------- /pauta ---------- */

async function leerPauta({ pdfBase64, imagenBase64 }, env) {
  if (!pdfBase64 && !imagenBase64) throw new Error("Falta el PDF o la foto");
  const modelo = env.MODELO_PRECISO;
  const archivo = pdfBase64
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdfBase64 } }
    : { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imagenBase64 } };

  const r = await claude(env, {
    model: modelo,
    max_tokens: 8000,
    system: "Extraes planes de alimentación de nutricionistas chilenas a JSON, con exactitud. No inventes datos: si algo no aparece, omítelo.",
    tools: [{
      name: "guardar_pautas",
      description: "Devuelve cada pauta (página de plan) encontrada en el documento.",
      input_schema: {
        type: "object",
        properties: {
          pautas: {
            type: "array",
            items: {
              type: "object",
              properties: {
                tipo: { type: "string", enum: ["normo", "deficit"] },
                deficit_pct: { type: "number" },
                inicio: { type: "string", description: "AAAA-MM-DD" },
                semanas: { type: "number" },
                controles: { type: "array", items: { type: "string", description: "AAAA-MM-DD" } },
                metas: { type: "object", properties: { kcal: { type: "number" }, pro_g: { type: "number" }, cho_g: { type: "number" }, gra_g: { type: "number" } }, required: ["kcal", "pro_g", "cho_g", "gra_g"] },
                comidas: { type: "object", description: "Por tiempo de comida (desayuno, merienda, almuerzo, once, cena...), las porciones. Claves de porción: frutas, vegetales, almidones, proteinas_baja_grasa, proteinas_media_grasa, lacteos, grasa_t1, grasa_t2.", additionalProperties: PORCIONES },
                menus_ejemplo: { type: "array", items: { type: "object", properties: { nombre: { type: "string" }, comida_sugerida: { type: "string" }, ingredientes: { type: "array", items: { type: "string" } }, porciones: PORCIONES }, required: ["nombre", "comida_sugerida", "ingredientes"] } },
                equivalencias: { type: "array", items: { type: "object", properties: { alimento: { type: "string" }, cantidad: { type: "string" }, porciones: PORCIONES } } },
                metas_habitos: { type: "array", description: "Metas personales. etiqueta en minúsculas (agua, pasos, pescado, huevo_entero, fruta, frutos_secos, bebida, alcohol, ultraprocesado...). frecuencia diaria|semanal; tipo min|max; cuenta veces|dias|unidades.", items: { type: "object", properties: { nombre: { type: "string" }, etiqueta: { type: "string" }, meta: { type: "number" }, unidad: { type: "string" }, frecuencia: { type: "string" }, tipo: { type: "string" }, cuenta: { type: "string" } }, required: ["nombre", "etiqueta", "meta", "frecuencia"] } },
                recomendaciones: { type: "array", items: { type: "string" }, description: "Recomendaciones clave, cortas" },
                pendientes: { type: "array", items: { type: "object", properties: { fecha: { type: "string" }, cuando: { type: "string" }, que: { type: "string" } } } },
              },
              required: ["tipo", "metas", "comidas"],
            },
          },
        },
        required: ["pautas"],
      },
    }],
    tool_choice: { type: "tool", name: "guardar_pautas" },
    messages: [{ role: "user", content: [archivo, { type: "text", text: "Extrae todas las pautas de este documento. Si hay una normocalórica y una de déficit, devuelve ambas. La línea 'dist' trae las metas (kcal, g/kg y gramos de proteína, carbohidratos y grasa)." }] }],
  });

  const datos = resultadoHerramienta(r, "guardar_pautas");
  const pautas = (datos.pautas || []).map((p, i) => {
    const id = `pauta-${p.inicio || new Date().toISOString().slice(0, 10)}-${p.tipo}-${i}`;
    return {
      ...p, id,
      menus_ejemplo: (p.menus_ejemplo || []).map((m, j) => ({ ...m, id: `${id}-menu-${j}` })),
    };
  });
  return { pautas, uso: uso(r, env, modelo) };
}

/* ---------- /chat ---------- */

async function conversar({ mensajes = [], imagenBase64, contextoDia, pauta }, env) {
  const modelo = env.MODELO_RAPIDO;

  // La API pide que los mensajes alternen usuaria/asistente y empiecen por la usuaria
  const historial = [];
  for (const m of mensajes) {
    const role = m.rol === "yo" ? "user" : "assistant";
    if (!m.texto) continue;
    if (historial.length && historial[historial.length - 1].role === role) historial[historial.length - 1].content += `\n${m.texto}`;
    else historial.push({ role, content: m.texto });
  }
  while (historial.length && historial[0].role !== "user") historial.shift();
  if (!historial.length) throw new Error("No hay mensaje");
  const ultimo = historial[historial.length - 1];
  if (imagenBase64 && ultimo.role === "user") {
    ultimo.content = [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: imagenBase64 } }, { type: "text", text: ultimo.content }];
  }

  const pedido = {
    model: modelo,
    max_tokens: 1200,
    system: `${BYTE}
Respuestas cortas (3 a 6 frases o una lista breve). Usa los datos de su día y su pauta para responder concreto.
Para alimentos comunes (pan, huevo, palta, frutas, arroz, carnes, lácteos) estima tú los valores, sin buscar en la web. Busca en la web solo productos de marca específicos o cuando ella te lo pida, y di de dónde sacaste el dato.
Si te cuenta lo que comió (por ejemplo "hoy de desayuno comí..."), usa la herramienta anotar_comida para que pueda guardarlo con un toque, y en tu texto dile en 1 o 2 frases cómo calza con su pauta.
Si te pide guardar o ajustar una receta, usa la herramienta proponer_receta con las porciones calculadas.
Siempre escribe algo de texto en tu respuesta, aunque uses una herramienta.

Su pauta: ${JSON.stringify(pauta || {})}
Su día: ${JSON.stringify(contextoDia || {})}`,
    tools: [
      { type: "web_search_20250305", name: "web_search", max_uses: 3, user_location: { type: "approximate", country: "CL", timezone: "America/Santiago" } },
      {
        name: "anotar_comida",
        description: "Cuando ella cuenta lo que comió: separa en alimentos con macros y porciones para que lo guarde con un toque.",
        input_schema: {
          type: "object",
          properties: {
            comida: { type: "string", description: "desayuno, merienda, almuerzo, once o cena (según lo que diga o la hora)" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  nombre: { type: "string" }, cantidad: { type: "string" },
                  kcal: { type: "number" }, pro: { type: "number" }, cho: { type: "number" }, gra: { type: "number" },
                  etiquetas: { type: "object", additionalProperties: { type: "number" } },
                },
                required: ["nombre", "cantidad", "kcal", "pro", "cho", "gra"],
              },
            },
            porciones: PORCIONES,
          },
          required: ["comida", "items", "porciones"],
        },
      },
      {
        name: "proponer_receta",
        description: "Propone guardar una receta en la app. La usuaria confirma con un botón.",
        input_schema: {
          type: "object",
          properties: {
            nombre: { type: "string" },
            comida_sugerida: { type: "string", description: "desayuno, merienda, almuerzo, once o cena" },
            ingredientes: { type: "array", items: { type: "string" } },
            totales: { type: "object", properties: { kcal: { type: "number" }, pro: { type: "number" }, cho: { type: "number" }, gra: { type: "number" } } },
            porciones: PORCIONES,
          },
          required: ["nombre", "ingredientes", "porciones"],
        },
      },
    ],
    messages: historial,
  };

  // La búsqueda web puede necesitar que se continúe la respuesta ("pause_turn")
  let r = await claude(env, pedido);
  let usoTotal = uso(r, env, modelo);
  for (let i = 0; i < 4 && r.stop_reason === "pause_turn"; i++) {
    pedido.messages = [...historial, { role: "assistant", content: r.content }];
    r = await claude(env, pedido);
    usoTotal = sumarUso(usoTotal, uso(r, env, modelo));
  }

  const texto = r.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  const receta = r.content.find((b) => b.type === "tool_use" && b.name === "proponer_receta")?.input || null;
  const anotada = r.content.find((b) => b.type === "tool_use" && b.name === "anotar_comida")?.input || null;

  let comida = null;
  if (anotada?.items?.length) {
    const redondo = (n) => Math.round((Number(n) || 0) * 10) / 10;
    const items = anotada.items.map((i) => ({ ...i, kcal: redondo(i.kcal), pro: redondo(i.pro), cho: redondo(i.cho), gra: redondo(i.gra) }));
    const totales = items.reduce((t, i) => ({ kcal: t.kcal + i.kcal, pro: t.pro + i.pro, cho: t.cho + i.cho, gra: t.gra + i.gra }), { kcal: 0, pro: 0, cho: 0, gra: 0 });
    comida = { comida: anotada.comida, items, totales, porciones: anotada.porciones || {} };
  }

  if (!texto && !receta && !comida) {
    // Se ve en "npx wrangler tail" para entender qué pasó
    console.log("Respuesta vacía", r.stop_reason, JSON.stringify(r.content.map((b) => b.type)));
  }
  return {
    texto: texto
      || (comida ? "Lo anoté abajo: revisa y guárdalo." : "")
      || (receta ? `Te propongo guardar “${receta.nombre}”.` : "")
      || `No alcancé a armar la respuesta (motivo: ${r.stop_reason}). ¿Me lo repites?`,
    receta,
    comida,
    uso: usoTotal,
  };
}

/* ---------- /resumen ---------- */

async function resumen({ semana, pauta }, env) {
  const modelo = env.MODELO_PRECISO;
  const r = await claude(env, {
    model: modelo,
    max_tokens: 900,
    system: BYTE,
    messages: [{
      role: "user",
      content: `Escribe el resumen de esta semana (máximo 160 palabras, sin títulos, en párrafos cortos):
1) cómo le fue con la pauta (días dentro, altos o muy bajos), 2) tendencia de peso y medidas si hay datos,
3) metas semanales cumplidas o no, 4) una o dos cosas concretas para la próxima semana.
Tono cálido y honesto. Si hubo días muy por debajo de la meta, recuérdale que su nutricionista advierte que eso tampoco ayuda.

Pauta: ${JSON.stringify({ tipo: pauta?.tipo, metas: pauta?.metas })}
Semana: ${JSON.stringify(semana)}`,
    }],
  });
  const texto = r.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  return { texto, uso: uso(r, env, modelo) };
}
