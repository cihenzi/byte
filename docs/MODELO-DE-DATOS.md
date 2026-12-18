# Modelo de datos

Cómo guarda la app cada cosa. Todo vive en el propio teléfono, en `localStorage`
con la clave `byte:v1` (ver DECISIONES D12). Nada sale de ahí salvo lo que se manda a
Claude para calcular.

## 0. La caja completa

```json
{
  "version": 1,
  "pautas": [ ... ],            // ver 1
  "pautaActiva": "pauta-2026-10-19-deficit",
  "registros": { "2026-12-16": [ ... ] },   // ver 2
  "habitos": { "2026-12-16": { ... } },     // ver 4
  "recetas": [ ... ],           // ver 3
  "alimentos": [ { "clave": "huevo | 2 u", "nombre": "Huevo", "cantidad": "2 u",
                   "kcal": 143, "pro": 12.6, "cho": 0.8, "gra": 9.5, "usos": 4, "ultimo": "2026-12-18" } ],
  "medidas": [ ... ],           // ver 5
  "chat": [ { "rol": "yo", "texto": "...", "fecha": "..." } ],
  "resumenes": { "2026-12-14": "texto del resumen de esa semana" },
  "gasto": { "2026-12": 0.42 },
  "config": { "ejercicio": { "sesiones_semana": 3 }, "workerUrl": "...", "token": "...", "recordatorios": { "agua": true } }
}
```

## 1. Pauta

Una pauta es lo que manda la nutricionista. Claude la lee del PDF y la convierte
a este formato. Se guardan todas, con su fecha, para tener historial.

```json
{
  "id": "pauta-2026-10-19-deficit",
  "tipo": "deficit",            // "normo" o "deficit"
  "deficit_pct": 18,
  "inicio": "2026-10-19",
  "semanas": 12,
  "controles": ["2026-11-09", "2026-12-07", "2027-01-04"],
  "metas": { "kcal": 1613, "pro_g": 106, "cho_g": 155, "gra_g": 63 },
  "comidas": {
    "desayuno": { "almidones": 2, "proteinas_media_grasa": 3, "grasa_t1": 1 },
    "merienda": { "lacteos": 1, "frutas": 1, "almidones": 1, "grasa_t1": 5, "grasa_t2": 1 },
    "almuerzo": { "vegetales": 3, "almidones": 2, "proteinas_baja_grasa": 4 },
    "cena":     { "frutas": 2, "almidones": 1, "proteinas_baja_grasa": 5, "grasa_t2": 1 }
  },
  "menus_ejemplo": [ "… se convierten en recetas guardadas …" ],
  "equivalencias": [
    { "alimento": "Yogur natural 0%", "cantidad": "120 g", "porciones": { "proteinas": 1 } }
  ],
  "metas_habitos": [
    { "nombre": "Agua", "meta": 2.5, "unidad": "L", "frecuencia": "diaria" },
    { "nombre": "Pasos", "meta": 6500, "unidad": "pasos", "frecuencia": "diaria" },
    { "nombre": "Pescado o mariscos", "etiqueta": "pescado", "meta": 3, "frecuencia": "semanal", "tipo": "min", "cuenta": "veces" },
    { "nombre": "Huevos enteros", "etiqueta": "huevo_entero", "meta": 5, "frecuencia": "semanal", "tipo": "max", "cuenta": "unidades" }
  ],
  "recomendaciones": ["Preferir carnes y lácteos sin grasa", "..."],
  "pendientes": [{ "fecha": "2026-12-31", "cuando": "DIC 2026", "que": "Repetir exámenes" }]
}
```

- `tipo`: `min` (llegar al menos a la meta) o `max` (no pasarse).
- `cuenta`: `veces` (registros con la etiqueta), `dias` (días distintos) o `unidades`
  (suma, por ejemplo huevos).
- `etiqueta`: el nombre que Claude usa para marcar alimentos al registrarlos (D16).

## 2. Registro de comida

Lo que se guarda cada vez que anoto algo.

```json
{
  "id": "2026-12-16-cena-1",
  "fecha": "2026-12-16",
  "comida": "cena",
  "descripcion": "Batido con frutilla, un plátano, 2 cdas de harina de avena…",
  "hora": "20:15",
  "fuente": "texto",          // "texto" | "foto" | "codigo" | "receta" | "manual"
  "items": [
    { "nombre": "Frutilla", "cantidad": "180 g", "kcal": 58, "pro": 1, "cho": 14, "gra": 0.5,
      "etiquetas": { "fruta": 1 } }
  ],
  "totales": { "kcal": 403, "pro": 34, "cho": 52, "gra": 8 },
  "porciones": { "frutas": 2, "almidones": 1, "proteinas": 5, "grasa_t2": 1 },
  "estimado": true            // true si lo calculó Claude
}
```

## 3. Receta guardada

```json
{
  "id": "batido-frutilla-platano",
  "nombre": "Batido frutilla y plátano",
  "comida_sugerida": "cena",
  "favorita": true,
  "ingredientes": ["…"],
  "totales": { "kcal": 403, "pro": 34, "cho": 52, "gra": 8 },
  "porciones": { "frutas": 2, "almidones": 1, "proteinas": 5, "grasa_t2": 1 }
}
```

## 4. Hábitos del día

```json
{ "fecha": "2026-12-16", "agua_l": 1.5, "pasos": 4200, "bebidas": 0, "alcohol": 0, "peso_kg": null, "gym": 1 }
```

## 5. Medidas

```json
{ "fecha": "2026-09-28", "pct_grasa": 32.35, "cintura_cm": 80, "peso_kg": null }
```
