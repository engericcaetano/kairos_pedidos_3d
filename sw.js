/* Necessário só para o navegador oferecer "Instalar app". Não guarda dados: tudo vem sempre da internet. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
