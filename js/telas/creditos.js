// Tela "Créditos" (#/creditos, aba Ajustes): autoria e licença das imagens dos exercícios.
// Contrato de tela: ver o topo de site/js/app.js.

const ehLink = (texto) => /^https?:\/\//i.test(String(texto ?? ''));

export default {
  titulo: 'Créditos',
  aba: 'ajustes',
  async render(raiz, ctx) {
    const { el, icone } = ctx.util;
    const comMidia = ctx.catalogo.itens.filter((item) => item.midia).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    const link = (url, texto) => (ehLink(url)
      ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, texto)
      : el('span', {}, texto));

    raiz.append(
      el('a', { class: 'botao botao-fantasma creditos-voltar', href: '#/ajustes' }, icone('voltar', 20), 'Ajustes'),
      el('h1', { class: 'titulo-tela' }, 'Créditos'),
      el('p', { class: 'subtitulo' },
        'As imagens dos exercícios vêm de bases abertas. Licença CC BY-SA: pode usar e compartilhar, dando o crédito e mantendo a mesma licença. Ícones e código: feitos para este app.'),
      el('div', { class: 'secao' }, 'Imagens'),
      comMidia.length
        ? el('div', { class: 'pilha' }, comMidia.map((item) => {
          const m = item.midia;
          return el('div', { class: 'cartao creditos-item' },
            el('div', { class: 'creditos-nome' }, item.nome),
            el('div', { class: 'muted' }, 'Autor: ', m.autor ?? 'não informado'),
            el('div', { class: 'muted' }, 'Licença: ', link(m.licencaUrl, m.licenca ?? 'não informada')),
            el('div', { class: 'muted' }, 'Fonte: ', m.fonte ?? 'não informada',
              ehLink(m.origem) ? [' · ', link(m.origem, 'ver origem')] : null),
            m.adaptacao ? el('div', { class: 'muted' }, 'Adaptação: ', m.adaptacao) : null);
        }))
        : el('div', { class: 'cartao vazio' }, icone('foto', 36), el('p', {}, 'As imagens entram em breve.')));
  },
};
