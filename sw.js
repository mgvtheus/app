// Faz o app abrir e funcionar sem internet. A versão é trocada pelo construir.py.
const VERSAO = "133936f6de";
const CASCA = "casca-" + VERSAO;
const ARQUIVOS = ["./", "index.html", "estilo.css", "dados.js", "fsrs.js", "app.js", "tracos.json", "licenca-tracos.txt", "manifest.webmanifest",
  "icone-180.png", "icone-192.png", "icone-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CASCA)
    .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("casca-") && k !== CASCA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Primeiro o que está guardado no aparelho; a rede só entra se faltar algo.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
