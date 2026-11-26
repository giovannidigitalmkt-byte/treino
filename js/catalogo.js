// Catálogo de exercícios com mídia de licença aberta (site/midia/catalogo.json).
// Arquivo comum: só o chat principal edita.
//
// Item do catálogo:
//   { id, nome, grupo, nomeEn, semCarga?, medida?: 'reps'|'segundos', dica?,
//     midia: null | { tipo: 'par'|'imagem', arquivos: ['midia/x-1.webp', ...], fonte, autor, licenca, licencaUrl, origem } }

import { el, icone } from './util.js';

export const GRUPOS = ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Quadríceps', 'Posterior', 'Glúteos', 'Adutores', 'Panturrilha', 'Abdômen'];

let carregamento = null;

/** Texto sem acento e em minúsculas, para busca. */
export function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function carregarCatalogo() {
  carregamento ??= (async () => {
    let itens = [];
    try {
      const resposta = await fetch('./midia/catalogo.json');
      if (resposta.ok) itens = (await resposta.json()).itens ?? [];
    } catch {
      // sem catálogo: o app segue funcionando com exercícios criados por ele
    }
    const mapa = new Map(itens.map((item) => [item.id, item]));
    return {
      itens,
      grupos: GRUPOS,
      porId: (id) => (id ? mapa.get(id) ?? null : null),
      porGrupo: (grupo) => itens.filter((item) => item.grupo === grupo),
      buscar(texto) {
        const alvo = normalizar(texto);
        return alvo ? itens.filter((item) => normalizar(item.nome).includes(alvo)) : itens;
      },
    };
  })();
  return carregamento;
}

/**
 * Quadro com a mídia do exercício (animação em CSS, em site/css/app.css):
 * - 4 arquivos: os quadros fazem o movimento, 1 → 2 → 3 → 4 → 3 → 2 (os 2 do meio são criados a partir dos desenhos);
 * - 2 arquivos: troca início e fim;
 * - sem mídia: mostra o ícone do exercício. Aceita o item do catálogo (ou null).
 */
export function elementoMidia(item, { classe = '' } = {}) {
  const arquivos = item?.midia?.arquivos ?? [];
  if (!arquivos.length) {
    return el('div', {
      class: `midia-exercicio sem-midia ${classe}`.trim(),
      role: 'img',
      'aria-label': `Sem imagem para ${item?.nome ?? 'este exercício'}`,
    }, icone('exercicios', 44));
  }
  const tipo = arquivos.length >= 4 ? 'quadros' : arquivos.length > 1 ? 'par' : '';
  return el('div', {
    class: `midia-exercicio ${tipo} ${classe}`.replace(/\s+/g, ' ').trim(),
    role: 'img',
    'aria-label': item.nome,
  }, arquivos.slice(0, tipo === 'quadros' ? 4 : 2).map((src) => el('img', { src, alt: '', decoding: 'async' })));
}
