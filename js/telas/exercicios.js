// Tela "Exercícios": lista + catálogo (#/exercicios), exercício dele (#/exercicios/<id>)
// e item do catálogo ainda não usado (#/exercicios/catalogo:<catalogoId>).
// Contrato de tela: ver o topo de site/js/app.js. Contas puras em fichas-logica.js.

import { filtrar, nomeParaCopia, lerNumero } from './fichas-logica.js';
import { elementoMidia } from '../catalogo.js';

const SVG = 'http://www.w3.org/2000/svg';

const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');

/** Miniatura: primeira imagem da mídia ou o ícone. */
function miniatura(ctx, item) {
  const { el, icone } = ctx.util;
  const primeira = item?.midia?.arquivos?.[0];
  if (primeira) return el('div', { class: 'exercicios-mini' }, el('img', { src: primeira, alt: '', loading: 'lazy', decoding: 'async' }));
  return el('div', { class: 'exercicios-mini exercicios-mini-vazia' }, icone('exercicios', 22));
}

function voltar(ctx, destino = '#/exercicios', texto = 'Exercícios') {
  return ctx.util.el('a', { class: 'botao botao-fantasma exercicios-voltar', href: destino }, ctx.util.icone('voltar', 20), texto);
}

function criarRegistro(ctx, { nome, grupo, catalogoId, aparelho = '', ajuste = '', observacoes = '', incrementoKg = null }) {
  const agora = ctx.util.agoraIso();
  return {
    id: ctx.util.novoId(), nome, grupo, catalogoId: catalogoId ?? null,
    aparelho, ajuste, observacoes, incrementoKg, criadoEm: agora, atualizadoEm: agora,
  };
}

// ---------------------------------------------------------------- lista

async function desenharLista(raiz, ctx) {
  const { el, icone, formatarKg, formatarDataCurta } = ctx.util;
  const meus = (await ctx.banco.listar('exercicios')).sort(porNome);
  const treinos = await ctx.banco.listar('treinos');
  const donosDoCatalogo = new Map();
  for (const e of meus) if (e.catalogoId && !donosDoCatalogo.has(e.catalogoId)) donosDoCatalogo.set(e.catalogoId, e);

  function linhaMeu(e) {
    const item = ctx.catalogo.porId(e.catalogoId);
    const registro = ctx.regras.ultimoRegistro(treinos, e.id);
    const peso = ctx.regras.ultimoPesoMaximo(treinos, e.id);
    return el('a', { class: 'item-lista', href: `#/exercicios/${encodeURIComponent(e.id)}` },
      miniatura(ctx, item),
      el('div', { class: 'exercicios-texto' }, el('div', {}, e.nome), el('div', { class: 'muted' }, e.aparelho || e.grupo)),
      el('span', { class: 'muted exercicios-ultimo' }, registro
        ? `${item?.medida === 'segundos' ? `${Math.max(...registro.series.map((s) => s.reps))} s` : `${formatarKg(peso)} kg`} · ${formatarDataCurta(registro.data)}`
        : 'sem registro'));
  }

  let texto = '';
  let grupo = null;
  const chips = el('div', { class: 'chips exercicios-chips' });
  const resultados = el('div', {});

  function desenharChips() {
    chips.replaceChildren(...ctx.catalogo.grupos.map((g) => el('button', {
      class: 'chip', 'aria-pressed': String(grupo === g),
      onclick: () => { grupo = grupo === g ? null : g; desenharChips(); atualizarCatalogo(); },
    }, g)));
  }

  function atualizarCatalogo() {
    const achados = filtrar(ctx.catalogo.itens, texto, grupo);
    if (!ctx.catalogo.itens.length) {
      resultados.replaceChildren(el('div', { class: 'vazio' }, icone('info', 32), el('p', {}, 'O catálogo não carregou. Você ainda pode criar exercícios pelas fichas.')));
      return;
    }
    if (!achados.length) {
      resultados.replaceChildren(el('div', { class: 'vazio' }, el('p', {}, 'Nenhum exercício do catálogo com essa busca.')));
      return;
    }
    resultados.replaceChildren(el('div', { class: 'lista' }, achados.map((c) => {
      const meu = donosDoCatalogo.get(c.id);
      return el('a', {
        class: 'item-lista',
        href: meu ? `#/exercicios/${encodeURIComponent(meu.id)}` : `#/exercicios/catalogo:${encodeURIComponent(c.id)}`,
      },
      miniatura(ctx, c),
      el('div', { class: 'exercicios-texto' }, el('div', {}, c.nome), el('div', { class: 'muted' }, c.grupo)),
      meu ? el('span', { class: 'exercicios-tem' }, icone('ok', 18), 'na sua lista') : icone('seta', 18));
    })));
  }

  raiz.append(
    el('h1', { class: 'titulo-tela' }, 'Exercícios'),
    el('div', { class: 'secao' }, 'Seus exercícios'),
    meus.length
      ? el('div', { class: 'lista' }, meus.map(linhaMeu))
      : el('div', { class: 'cartao vazio' }, icone('exercicios', 36), el('p', {}, 'Nenhum ainda. Escolha um do catálogo abaixo ou monte uma ficha.')),
    el('div', { class: 'secao' }, 'Catálogo'),
    el('input', {
      type: 'search', placeholder: 'Buscar no catálogo', 'aria-label': 'Buscar no catálogo', autocomplete: 'off',
      oninput: (e) => { texto = e.target.value; atualizarCatalogo(); },
    }),
    chips,
    resultados);
  desenharChips();
  atualizarCatalogo();
}

// ---------------------------------------------------------------- gráfico

function graficoPesos(ctx, historico) {
  const { el, formatarKg, formatarDataCurta } = ctx.util;
  const pontos = historico.slice(0, 30).reverse().map((h) => ({ data: h.data, peso: Math.max(...h.series.map((s) => s.pesoKg)) }));
  const L = 320; const A = 150; const ME = 38; const MD = 12; const MT = 14; const MB = 26;
  let min = Math.min(...pontos.map((p) => p.peso));
  let max = Math.max(...pontos.map((p) => p.peso));
  if (min === max) { min -= 1; max += 1; }
  const x = (i) => ME + (i * (L - ME - MD)) / (pontos.length - 1);
  const y = (v) => MT + ((max - v) * (A - MT - MB)) / (max - min);

  const no = (tag, atributos, texto) => {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, String(v));
    if (texto != null) n.textContent = texto;
    return n;
  };
  const svg = no('svg', { viewBox: `0 0 ${L} ${A}`, role: 'img', 'aria-label': 'Maior peso por data', class: 'exercicios-grafico' });
  svg.append(
    no('line', { x1: ME, x2: L - MD, y1: y(max), y2: y(max), stroke: 'var(--borda)', 'stroke-width': 1 }),
    no('line', { x1: ME, x2: L - MD, y1: y(min), y2: y(min), stroke: 'var(--borda)', 'stroke-width': 1 }),
    no('text', { x: ME - 6, y: y(max) + 4, 'text-anchor': 'end', fill: 'var(--texto-2)', 'font-size': 10 }, formatarKg(Math.round(max * 10) / 10)),
    no('text', { x: ME - 6, y: y(min) + 4, 'text-anchor': 'end', fill: 'var(--texto-2)', 'font-size': 10 }, formatarKg(Math.round(min * 10) / 10)),
    no('text', { x: ME, y: A - 6, 'text-anchor': 'start', fill: 'var(--texto-2)', 'font-size': 10 }, formatarDataCurta(pontos[0].data)),
    no('text', { x: L - MD, y: A - 6, 'text-anchor': 'end', fill: 'var(--texto-2)', 'font-size': 10 }, formatarDataCurta(pontos[pontos.length - 1].data)),
    no('polyline', {
      points: pontos.map((p, i) => `${x(i).toFixed(1)},${y(p.peso).toFixed(1)}`).join(' '),
      fill: 'none', stroke: 'var(--destaque)', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
    }),
    ...pontos.map((p, i) => no('circle', { cx: x(i).toFixed(1), cy: y(p.peso).toFixed(1), r: 3.5, fill: 'var(--destaque)' })));
  return el('div', { class: 'cartao exercicios-grafico-caixa' },
    el('div', { class: 'rotulo' }, 'Maior peso por data (kg)'), svg);
}

// ---------------------------------------------------------------- exercício dele

async function desenharExercicio(raiz, ctx, id) {
  const { el, icone, formatarKg, formatarSeries, formatarDataComDia, formatarDataCurta } = ctx.util;
  const exercicio = await ctx.banco.obter('exercicios', id);
  if (!exercicio) {
    raiz.append(voltar(ctx), el('div', { class: 'vazio' }, icone('exercicios', 40), el('p', {}, 'Este exercício não existe mais.')));
    return;
  }
  const item = ctx.catalogo.porId(exercicio.catalogoId);
  const treinos = await ctx.banco.listar('treinos');
  const historico = ctx.regras.historicoDoExercicio(treinos, exercicio.id);

  async function salvar() {
    exercicio.atualizadoEm = ctx.util.agoraIso();
    await ctx.banco.salvar('exercicios', exercicio);
  }

  const texto = (rotulo, campo, opcoes = {}) => {
    const entrada = opcoes.longo
      ? el('textarea', { rows: 3, placeholder: opcoes.dica, maxlength: 600 })
      : el('input', { type: 'text', placeholder: opcoes.dica, maxlength: 120, autocomplete: 'off' });
    entrada.value = exercicio[campo] ?? '';
    entrada.addEventListener('change', async () => {
      const valor = entrada.value.trim();
      if (campo === 'nome' && !valor) { entrada.value = exercicio.nome; ctx.aviso('O nome não pode ficar vazio.', 'erro'); return; }
      exercicio[campo] = valor;
      await salvar();
      ctx.aviso('Salvo.', 'ok', { duracao: 1200 });
    });
    return el('label', { class: 'campo' }, el('span', {}, rotulo), entrada);
  };

  const campoIncremento = el('input', {
    type: 'text', inputmode: 'decimal', autocomplete: 'off',
    placeholder: `Padrão: ${formatarKg(ctx.regras.INCREMENTO_PADRAO_KG)}`,
  });
  campoIncremento.value = exercicio.incrementoKg == null ? '' : formatarKg(exercicio.incrementoKg);
  campoIncremento.addEventListener('change', async () => {
    const valor = lerNumero(campoIncremento.value);
    if (Number.isNaN(valor) || (valor !== null && (valor <= 0 || valor > 50))) {
      campoIncremento.value = exercicio.incrementoKg == null ? '' : formatarKg(exercicio.incrementoKg);
      ctx.aviso('Use um número como 2,5 (ou deixe vazio para o padrão).', 'erro');
      return;
    }
    exercicio.incrementoKg = valor;
    await salvar();
    ctx.aviso('Salvo.', 'ok', { duracao: 1200 });
  });

  async function duplicar() {
    const todos = await ctx.banco.listar('exercicios');
    const copia = criarRegistro(ctx, {
      nome: nomeParaCopia(exercicio.nome, todos.map((e) => e.nome)),
      grupo: exercicio.grupo,
      catalogoId: exercicio.catalogoId,
      observacoes: exercicio.observacoes,
      incrementoKg: exercicio.incrementoKg,
    });
    await ctx.banco.salvar('exercicios', copia);
    ctx.aviso('Cópia criada. Preencha o aparelho dela.', 'ok');
    ctx.navegar(`exercicios/${copia.id}`);
  }

  async function apagar() {
    const fichas = await ctx.banco.listar('fichas');
    const nelas = fichas.filter((f) => (f.itens ?? []).some((i) => i.exercicioId === exercicio.id));
    const aviso = nelas.length
      ? ` Ele está ${nelas.length === 1 ? 'na ficha' : 'nas fichas'} ${nelas.map((f) => f.nome).join(', ')} e será tirado ${nelas.length === 1 ? 'dela' : 'delas'}.`
      : '';
    if (!(await ctx.confirmar(`Apagar "${exercicio.nome}"?${aviso} Os treinos já feitos continuam no histórico.`, { ok: 'Apagar', perigo: true }))) return;
    for (const f of nelas) {
      await ctx.banco.salvar('fichas', { ...f, itens: f.itens.filter((i) => i.exercicioId !== exercicio.id), atualizadoEm: ctx.util.agoraIso() });
    }
    await ctx.banco.apagar('exercicios', exercicio.id);
    ctx.navegar('exercicios');
  }

  const ultimo = historico[0];
  const emTempo = item?.medida === 'segundos'; // prancha: mostra segundos, não quilos
  // append nativo escreve "null" como texto: os itens opcionais saem pelo filter(Boolean)
  raiz.append(...[
    voltar(ctx),
    elementoMidia(item),
    el('h1', { class: 'titulo-tela exercicios-nome' }, exercicio.nome),
    el('p', { class: 'subtitulo' }, exercicio.grupo),
    item?.midia ? el('p', { class: 'exercicios-credito muted' },
      `Imagem: ${item.midia.autor ?? 'autor desconhecido'} · ${item.midia.licenca ?? ''} · `,
      el('a', { href: '#/creditos' }, 'créditos')) : null,
    el('div', { class: 'cartao cartao-destaque exercicios-ultimo-peso' },
      ultimo
        ? (emTempo
          ? el('span', {}, 'Último tempo: ', el('strong', {}, `${Math.max(...ultimo.series.map((s) => s.reps))} s`), ` (${formatarDataCurta(ultimo.data)})`)
          : el('span', {}, 'Último peso: ', el('strong', {}, `${formatarKg(ctx.regras.ultimoPesoMaximo(treinos, exercicio.id))} kg`), ` (${formatarDataCurta(ultimo.data)})`))
        : el('span', { class: 'muted' }, 'Ainda sem registro deste exercício.')),
    el('div', { class: 'secao' }, 'Detalhes'),
    texto('Nome', 'nome', { dica: 'Nome do exercício' }),
    texto('Aparelho', 'aparelho', { dica: 'Ex.: Leg press 45° azul' }),
    texto('Ajuste', 'ajuste', { dica: 'Ex.: banco no 4, pino no 7' }),
    texto('Observações', 'observacoes', { longo: true, dica: 'Pegada, cadência, dor, dicas…' }),
    el('label', { class: 'campo' }, el('span', {}, 'Incremento próprio (kg). Vazio usa o padrão.'), campoIncremento),
    historico.length >= 2 && !emTempo ? graficoPesos(ctx, historico) : null,
    el('div', { class: 'secao' }, 'Últimas vezes'),
    historico.length
      ? el('div', { class: 'lista' }, historico.slice(0, 10).map((h) => el('div', { class: 'item-lista exercicios-hist' },
        el('span', { class: 'exercicios-hist-data' }, formatarDataComDia(h.data)),
        el('span', { class: 'tabular' }, emTempo ? h.series.map((s) => `${s.reps} s`).join(' · ') : formatarSeries(h.series)))))
      : el('div', { class: 'cartao vazio' }, el('p', {}, 'O histórico aparece depois do primeiro treino.')),
    el('div', { class: 'pilha exercicios-fim' },
      el('button', { class: 'botao botao-largo', onclick: duplicar }, icone('fichas', 20), 'Duplicar para outro aparelho'),
      el('button', { class: 'botao botao-perigo botao-largo', onclick: apagar }, icone('lixo', 20), 'Apagar exercício')),
  ].filter(Boolean));
}

// ---------------------------------------------------------------- item do catálogo

async function desenharItemDoCatalogo(raiz, ctx, catalogoId) {
  const { el, icone } = ctx.util;
  const item = ctx.catalogo.porId(catalogoId);
  if (!item) {
    raiz.append(voltar(ctx), el('div', { class: 'vazio' }, icone('info', 40), el('p', {}, 'Não achei este exercício no catálogo.')));
    return;
  }
  const meu = (await ctx.banco.listar('exercicios')).find((e) => e.catalogoId === item.id);

  let usando = false;
  async function usar() {
    if (usando) return; // toque duplo criaria o exercício duas vezes
    usando = true;
    const registro = criarRegistro(ctx, { nome: item.nome, grupo: item.grupo, catalogoId: item.id });
    await ctx.banco.salvar('exercicios', registro);
    ctx.navegar(`exercicios/${registro.id}`);
  }

  // append nativo escreve "null" como texto: os itens opcionais saem pelo filter(Boolean)
  raiz.append(...[
    voltar(ctx),
    elementoMidia(item),
    el('h1', { class: 'titulo-tela exercicios-nome' }, item.nome),
    el('p', { class: 'subtitulo' }, item.grupo),
    item.dica ? el('p', {}, item.dica) : null,
    item.midia ? el('p', { class: 'exercicios-credito muted' },
      `Imagem: ${item.midia.autor ?? 'autor desconhecido'} · ${item.midia.licenca ?? ''} · `,
      el('a', { href: '#/creditos' }, 'créditos')) : null,
    meu ? el('div', { class: 'cartao' }, el('p', {}, 'Você já tem este exercício na sua lista.'),
      el('a', { class: 'botao botao-largo', href: `#/exercicios/${encodeURIComponent(meu.id)}` }, 'Abrir o meu')) : null,
    el('button', { class: `botao botao-largo exercicios-usar ${meu ? '' : 'botao-primario'}`, onclick: usar },
      icone('mais', 20), meu ? 'Usar de novo (outro aparelho)' : 'Usar este exercício'),
  ].filter(Boolean));
}

export default {
  titulo: 'Exercícios',
  aba: 'exercicios',
  async render(raiz, ctx) {
    const parte = ctx.rota.partes[0];
    if (!parte) await desenharLista(raiz, ctx);
    else if (parte.startsWith('catalogo:')) await desenharItemDoCatalogo(raiz, ctx, parte.slice('catalogo:'.length));
    else await desenharExercicio(raiz, ctx, parte);
  },
};
