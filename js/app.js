// Casca do app: abre o banco, carrega o catálogo, troca de tela pela URL (#/rota/parte?chave=valor)
// e entrega o "ctx" para cada tela. Arquivo comum: só o chat principal edita.
//
// CONTRATO DE TELA (site/js/telas/<nome>.js)
//   export default {
//     titulo: 'Hoje',             // vai para o título da janela
//     aba: 'hoje',                // aba de baixo que fica acesa (padrão: o nome da rota)
//     telaCheia: false,           // true esconde as abas (ex.: treino ao vivo)
//     async render(raiz, ctx) {}, // desenha dentro de `raiz`, que chega vazio
//     desmontar() {},             // opcional: parar timers e soltar ouvintes globais
//   }
//
// ctx = {
//   banco,      // site/js/banco.js (listar, obter, salvar, apagar, ajuste, definirAjuste, exportarTudo, importarTudo)
//   regras,     // site/js/regras.js
//   util,       // site/js/util.js (el, icone, datas, formatarKg …)
//   catalogo,   // site/js/catalogo.js já carregado (itens, porId, porGrupo, buscar, grupos)
//   rota,       // { nome, partes: [...], consulta: URLSearchParams }
//   navegar(destino), voltar(padrao), recarregar(),
//   aviso(texto, tipo = 'info'|'ok'|'erro', { acao, aoAgir, duracao }),
//   confirmar(texto, { ok, cancelar, perigo }) → Promise<boolean>,
// }
// Rotas: hoje · treino[/<treinoId>] · fichas[/<fichaId>] · exercicios[/<exercicioId>] · corpo · ajustes · creditos

import { criarBanco } from './banco.js';
import * as regras from './regras.js';
import * as util from './util.js';
import { carregarCatalogo } from './catalogo.js';

const TELAS = {
  hoje: () => import('./telas/hoje.js'),
  treino: () => import('./telas/treino.js'),
  fichas: () => import('./telas/fichas.js'),
  exercicios: () => import('./telas/exercicios.js'),
  corpo: () => import('./telas/corpo.js'),
  ajustes: () => import('./telas/ajustes.js'),
  creditos: () => import('./telas/creditos.js'),
};

const ABAS = [
  { rota: 'hoje', nome: 'Hoje', icone: 'hoje' },
  { rota: 'fichas', nome: 'Fichas', icone: 'fichas' },
  { rota: 'exercicios', nome: 'Exercícios', icone: 'exercicios' },
  { rota: 'corpo', nome: 'Corpo', icone: 'corpo' },
  { rota: 'ajustes', nome: 'Ajustes', icone: 'ajustes' },
];

let banco = null;
let catalogo = null;
let telaAtual = null;
let vez = 0;

function lerRota(hash = location.hash) {
  const limpo = hash.replace(/^#\/?/, '');
  const [caminho, busca = ''] = limpo.split('?');
  const partes = caminho.split('/').filter(Boolean).map(decodeURIComponent);
  return { nome: partes[0] || 'hoje', partes: partes.slice(1), consulta: new URLSearchParams(busca) };
}

function navegar(destino) {
  const alvo = '#/' + String(destino).replace(/^#?\/?/, '');
  if (location.hash === alvo) mostrar();
  else location.hash = alvo;
}

function voltar(padrao = 'hoje') {
  if (history.length > 1) history.back();
  else navegar(padrao);
}

function aviso(texto, tipo = 'info', { acao, aoAgir, duracao = 2800 } = {}) {
  const caixa = document.getElementById('avisos');
  const item = util.el('div', { class: `aviso ${tipo}`, role: 'status' }, util.el('span', {}, texto));
  if (acao && aoAgir) {
    item.append(util.el('button', { class: 'botao botao-fantasma', onclick: () => { item.remove(); aoAgir(); } }, acao));
  }
  caixa.append(item);
  if (duracao) setTimeout(() => item.remove(), duracao);
  return item;
}

function confirmar(texto, { ok = 'Confirmar', cancelar = 'Cancelar', perigo = false } = {}) {
  return new Promise((resolver) => {
    // trocar de tela com a pergunta aberta conta como "não"
    const aoNavegar = () => fechar(false);
    const fechar = (resposta) => {
      window.removeEventListener('hashchange', aoNavegar);
      fundo.remove();
      resolver(resposta);
    };
    window.addEventListener('hashchange', aoNavegar);
    const fundo = util.el('div', { class: 'fundo-modal', onclick: (e) => { if (e.target === fundo) fechar(false); } },
      util.el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
        util.el('p', {}, texto),
        util.el('div', { class: 'linha' },
          util.el('button', { class: 'botao', onclick: () => fechar(false) }, cancelar),
          util.el('button', { class: `botao ${perigo ? 'botao-perigo' : 'botao-primario'}`, onclick: () => fechar(true) }, ok))));
    document.body.append(fundo);
  });
}

function desenharAbas(atual) {
  document.getElementById('abas').replaceChildren(...ABAS.map((aba) => util.el('a', {
    class: 'aba',
    href: `#/${aba.rota}`,
    'aria-current': aba.rota === atual ? 'page' : null,
  }, util.icone(aba.icone, 24), aba.nome)));
}

function mostrarErro(raiz, erro) {
  console.error(erro);
  raiz.replaceChildren(util.el('div', { class: 'cartao' },
    util.el('p', {}, 'Algo deu errado nesta tela.'),
    util.el('p', { class: 'muted' }, String(erro?.message ?? erro)),
    util.el('button', { class: 'botao', onclick: () => navegar('hoje') }, 'Voltar para Hoje')));
}

async function mostrar() {
  const minhaVez = ++vez;
  const rota = lerRota();
  const carregar = TELAS[rota.nome] ?? TELAS.hoje;
  const raiz = document.getElementById('tela');
  // Campo com foco ainda não gravou (o iPhone grava no "change"/"blur"): tirar o foco antes de sair da tela.
  const ativo = document.activeElement;
  if (ativo && ativo !== document.body && typeof ativo.blur === 'function') ativo.blur();
  try { await telaAtual?.desmontar?.(); } catch (erro) { console.error(erro); }
  telaAtual = null;
  let modulo;
  try {
    modulo = (await carregar()).default;
  } catch (erro) {
    mostrarErro(raiz, erro);
    return;
  }
  if (minhaVez !== vez) return; // outra navegação começou no meio do caminho
  telaAtual = modulo;
  document.body.classList.toggle('tela-cheia', Boolean(modulo.telaCheia));
  desenharAbas(modulo.aba ?? rota.nome);
  document.title = modulo.titulo ? `${modulo.titulo} · Gio Treino` : 'Gio Treino';
  // Cada tela desenha num quadro novo: se o usuário trocar de tela no meio de um render lento,
  // o render antigo escreve num quadro que já saiu da página e não suja a tela nova.
  const quadro = document.createElement('div');
  quadro.className = 'quadro-tela';
  raiz.replaceChildren(quadro);
  window.scrollTo(0, 0);
  try {
    await modulo.render(quadro, { banco, regras, util, catalogo, rota, navegar, voltar, aviso, confirmar, recarregar: mostrar });
  } catch (erro) {
    mostrarErro(raiz, erro);
  }
}

async function pedirPersistencia() {
  try {
    if (!navigator.storage?.persist) return;
    const concedida = (await navigator.storage.persisted()) || (await navigator.storage.persist());
    await banco.definirAjuste('persistencia', { concedida, em: util.agoraIso() });
  } catch (erro) {
    console.warn('Pedido de armazenamento persistente falhou:', erro);
  }
}

function usarServiceWorker() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return 'serviceWorker' in navigator && (!local || new URLSearchParams(location.search).has('sw'));
}

async function registrarServiceWorker() {
  if (!usarServiceWorker()) return;
  try {
    const tinhaControlador = Boolean(navigator.serviceWorker.controller);
    const registro = await navigator.serviceWorker.register('./sw.js');
    const oferecer = (trabalhador) => {
      if (!trabalhador || !navigator.serviceWorker.controller) return;
      aviso('Versão nova do app pronta.', 'ok', {
        acao: 'Atualizar',
        aoAgir: () => trabalhador.postMessage({ tipo: 'pular-espera' }),
        duracao: 0,
      });
    };
    if (registro.waiting) oferecer(registro.waiting);
    registro.addEventListener('updatefound', () => {
      const novo = registro.installing;
      novo?.addEventListener('statechange', () => { if (novo.state === 'installed') oferecer(novo); });
    });
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!tinhaControlador || recarregou) return;
      recarregou = true;
      location.reload();
    });
  } catch (erro) {
    console.warn('Service worker não registrou:', erro);
  }
}

async function iniciar() {
  try {
    banco = await criarBanco();
  } catch (erro) {
    document.getElementById('tela').replaceChildren(util.el('div', { class: 'cartao' },
      util.el('p', {}, 'Não consegui abrir os dados do app.'),
      util.el('p', { class: 'muted' }, String(erro?.message ?? erro))));
    return;
  }
  catalogo = await carregarCatalogo();
  // Para conferência no navegador de teste (não expõe nada para fora do aparelho).
  window.treinoApp = { banco, catalogo, regras, util, mostrar };
  window.addEventListener('hashchange', mostrar);
  if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', '#/hoje');
  await mostrar();
  pedirPersistencia();
  registrarServiceWorker();
}

iniciar();
