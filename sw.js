/* =========================================================
   sw.js — Service worker
   ---------------------------------------------------------
   Un service worker es un script que el navegador deja
   corriendo "detrás" de la app. Aquí sirve para guardar los
   archivos de la app en el teléfono, así abre aunque no
   haya internet.

   IMPORTANTE: cada vez que cambies un archivo de la app,
   sube el número de VERSION. Así el teléfono sabe que hay
   archivos nuevos y los descarga.
   ========================================================= */

const VERSION = "byte-v10";

// Archivos que forman la app
const ARCHIVOS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/tokens.css",
  "./css/base.css",
  "./css/components.css",
  "./css/pantallas.css",
  "./js/app.js",
  "./js/util.js",
  "./js/estado.js",
  "./js/calculos.js",
  "./js/api.js",
  "./js/ui.js",
  "./js/fecha.js",
  "./js/pantallas/hoy.js",
  "./js/pantallas/registrar.js",
  "./js/pantallas/progreso.js",
  "./js/pantallas/calendario.js",
  "./js/pantallas/recetas.js",
  "./js/pantallas/chat.js",
  "./js/pantallas/ajustes.js",
  "./js/pantallas/control.js",
  "./js/pantallas/reporte.js",
  "./data/pauta-ejemplo.json",
  "./assets/byte.svg",
  "./assets/espinas-esquina.svg",
  "./assets/humo-marco.svg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
];

// 1) Instalación: descarga y guarda todos los archivos.
//    cache: "reload" obliga a pedirlos de nuevo a internet (no a una copia vieja).
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});

// 2) Activación: borra las versiones viejas guardadas
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// 3) Cada vez que la app pide un archivo propio:
//    primero internet (así siempre ves la última versión) y, si no hay conexión,
//    lo guardado. Lo de otros sitios (Byte, fuentes, Open Food Facts) no pasa por aquí.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then((resp) => {
        if (resp.ok) {
          const copia = resp.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copia));
        }
        return resp;
      })
      .catch(() => caches.match(e.request).then((g) => g || caches.match("./index.html")))
  );
});
