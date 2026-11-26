// Service worker: guarda o app inteiro (e a mídia do catálogo) para funcionar sem internet.
// Arquivo comum: só o chat principal edita. TODO arquivo novo em site/ precisa entrar em ARQUIVOS.
// A cada publicação, VERSAO muda (scripts/publicar.sh), e o app oferece "Atualizar".

const VERSAO = '2026.11.26-2022';
const CACHE = `treino-${VERSAO}`;

const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './css/telas/hoje.css',
  './css/telas/treino.css',
  './css/telas/fichas.css',
  './css/telas/exercicios.css',
  './css/telas/corpo.css',
  './css/telas/ajustes.css',
  './css/telas/creditos.css',
  './js/app.js',
  './js/util.js',
  './js/regras.js',
  './js/banco.js',
  './js/catalogo.js',
  './js/backup.js',
  './js/zip.js',
  './js/telas/hoje.js',
  './js/telas/treino.js',
  './js/telas/treino-logica.js',
  './js/telas/treino-zoeira.js',
  './js/telas/fichas.js',
  './js/telas/fichas-logica.js',
  './js/telas/fichas-rotinas.js',
  './js/telas/exercicios.js',
  './js/telas/corpo.js',
  './js/telas/ajustes.js',
  './js/telas/creditos.js',
  './icones/icone.svg',
  './icones/apple-touch-icon.png',
  './icones/icone-192.png',
  './icones/icone-512.png',
  './icones/icone-512-maskable.png',
  './midia/catalogo.json',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ARQUIVOS.map((url) => new Request(url, { cache: 'reload' })));
    // Mídia dos exercícios listada no catálogo, uma a uma: uma imagem que falhe não pode
    // derrubar a instalação (o addAll é tudo ou nada). Sem a imagem, o app mostra o ícone.
    const resposta = await cache.match('./midia/catalogo.json');
    if (resposta) {
      const catalogo = await resposta.json();
      const midias = (catalogo.itens ?? []).flatMap((item) => item.midia?.arquivos ?? []);
      await Promise.allSettled(midias.map((arquivo) => cache.add(new Request('./' + arquivo.replace(/^\.?\//, ''), { cache: 'reload' }))));
    }
  })());
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    for (const nome of await caches.keys()) {
      if (nome.startsWith('treino-') && nome !== CACHE) await caches.delete(nome);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (evento) => {
  if (evento.data?.tipo === 'pular-espera') self.skipWaiting();
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  if (new URL(pedido.url).origin !== self.location.origin) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardado = await cache.match(pedido, { ignoreSearch: true });
    if (guardado) return guardado;
    try {
      return await fetch(pedido);
    } catch (erro) {
      if (pedido.mode === 'navigate') {
        const inicio = await cache.match('./index.html');
        if (inicio) return inicio;
      }
      throw erro;
    }
  })());
});
