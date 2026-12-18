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

const VERSION = "byte-v1";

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
  "./js/pantallas/hoy.js",
  "./js/pantallas/registrar.js",
  "./js/pantallas/progreso.js",
  "./js/pantallas/calendario.js",
  "./js/pantallas/recetas.js",
  "./js/pantallas/chat.js",
  "./js/pantallas/ajustes.js",
  "./data/pauta-ejemplo.json",
  "./assets/byte.svg",
  "./assets/espinas-esquina.svg",
  "./assets/humo-marco.svg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
];

// 1) Instalación: descarga y guarda todos los archivos
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});

// 2) Activación: borra las versiones viejas guardadas
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// 3) Cada vez que la app pide un archivo:
//    - Lo que es de la propia app: primero lo guardado (rápido, sin internet),
//      y en segundo plano se actualiza.
//    - Lo de otros sitios (Byte, fuentes, Open Food Facts): se pide a internet.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then((guardado) => {
      const deRed = fetch(e.request).then((resp) => {
        if (resp.ok) caches.open(VERSION).then((c) => c.put(e.request, resp.clone()));
        return resp;
      }).catch(() => guardado);
      return guardado || deRed;
    })
  );
});
