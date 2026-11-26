// Tela "Fichas": lista (#/fichas) e edição de uma ficha (#/fichas/<id>).
// Contrato de tela: ver o topo de site/js/app.js. Contas puras em fichas-logica.js.

import { proximaLetra, mover, novoItem, textoAlvo, filtrar } from './fichas-logica.js';
import { OBJETIVOS, NIVEIS, niveisDoObjetivo, diasDoNivel, buscarRotina, ajustarEscolha, montarFichas } from './fichas-rotinas.js';

const DESCANSO_PADRAO = 90;

const ordenadas = (fichas) => [...fichas].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

async function descansoPadrao(ctx) {
  const valor = await ctx.banco.ajuste('descansoPadraoSeg', DESCANSO_PADRAO);
  return Number.isFinite(valor) && valor >= 0 ? valor : DESCANSO_PADRAO;
}

// ---------------------------------------------------------------- lista

async function desenharLista(raiz, ctx) {
  const { el, icone } = ctx.util;
  const padrao = await descansoPadrao(ctx);
  let fichas = ordenadas(await ctx.banco.listar('fichas'));

  const lista = el('div', { class: 'fichas-lista' });

  async function deslocar(indice, destino) {
    const nova = mover(fichas, indice, destino);
    const agora = ctx.util.agoraIso();
    for (let i = 0; i < nova.length; i += 1) {
      if (nova[i].ordem !== i) await ctx.banco.salvar('fichas', { ...nova[i], ordem: i, atualizadoEm: agora });
    }
    fichas = ordenadas(await ctx.banco.listar('fichas'));
    desenhar();
  }

  function cartao(ficha, i) {
    const n = ficha.itens?.length ?? 0;
    const resumo = n === 0
      ? 'Sem exercícios ainda'
      : `${plural(n, 'exercício', 'exercícios')} · cerca de ${ctx.regras.estimativaMinutos(ficha, padrao)} min`;
    return el('div', { class: 'cartao fichas-cartao' },
      el('a', { class: 'fichas-cartao-link', href: `#/fichas/${encodeURIComponent(ficha.id)}` },
        el('div', { class: 'fichas-cartao-titulo' }, ficha.titulo ? `${ficha.nome} · ${ficha.titulo}` : ficha.nome),
        el('div', { class: 'muted' }, resumo),
        ficha.ativa === false ? el('span', { class: 'fichas-selo' }, 'fora do rodízio') : null),
      el('div', { class: 'fichas-ordem' },
        el('button', {
          class: 'botao botao-icone', 'aria-label': `Subir ficha ${ficha.nome}`, disabled: i === 0,
          onclick: () => deslocar(i, i - 1),
        }, icone('subir', 20)),
        el('button', {
          class: 'botao botao-icone', 'aria-label': `Descer ficha ${ficha.nome}`, disabled: i === fichas.length - 1,
          onclick: () => deslocar(i, i + 1),
        }, el('span', { class: 'fichas-gira' }, icone('subir', 20)))));
  }

  function desenhar() {
    if (!fichas.length) {
      lista.replaceChildren(el('div', { class: 'vazio' }, icone('fichas', 40),
        el('p', {}, 'Você ainda não tem fichas. Crie a primeira e escolha os exercícios.')));
      return;
    }
    lista.replaceChildren(...fichas.map(cartao));
  }

  async function nova() {
    const agora = ctx.util.agoraIso();
    const ficha = {
      id: ctx.util.novoId(),
      nome: proximaLetra(fichas),
      titulo: '',
      ordem: fichas.reduce((m, f) => Math.max(m, f.ordem ?? 0), -1) + 1,
      ativa: true,
      itens: [],
      criadoEm: agora,
      atualizadoEm: agora,
    };
    await ctx.banco.salvar('fichas', ficha);
    ctx.navegar(`fichas/${ficha.id}`);
  }

  raiz.append(
    el('h1', { class: 'titulo-tela' }, 'Fichas'),
    el('p', { class: 'subtitulo' }, 'A ordem aqui é a ordem do rodízio.'),
    el('div', { class: 'fichas-bloco' }, lista),
    el('button', { class: 'botao botao-primario botao-largo fichas-nova', onclick: nova }, icone('mais', 20), 'Nova ficha'),
    el('a', { class: 'botao botao-largo fichas-rotinas-entrada', href: '#/fichas/rotinas' }, icone('fichas', 20), 'Rotinas prontas'),
    el('p', { class: 'muted fichas-rotinas-dica' }, 'Não quer montar? Escolha o objetivo e o app cria as fichas.'));
  desenhar();
}

// ---------------------------------------------------------------- rotinas prontas

async function desenharRotinas(raiz, ctx) {
  const { el, icone } = ctx.util;
  const padrao = await descansoPadrao(ctx);
  let escolha = ajustarEscolha(OBJETIVOS[0].id, 'iniciante', 3);
  let criando = false;

  const blocoObjetivo = el('div', { class: 'fichas-rot-objetivos' });
  const chipsNivel = el('div', { class: 'chips fichas-rot-chips' });
  const chipsDias = el('div', { class: 'chips fichas-rot-chips' });
  const nivelTexto = el('p', { class: 'muted fichas-rot-nota' });
  const previa = el('div', { class: 'fichas-rot-previa' });

  const nomeDoExercicio = (id) => ctx.catalogo.porId(id)?.nome ?? id;

  function desenharPrevia() {
    const rotina = buscarRotina(escolha.objetivo, escolha.nivel, escolha.dias);
    if (!rotina) { previa.replaceChildren(); return; }
    previa.replaceChildren(
      el('div', { class: 'secao' }, 'Sua rotina'),
      el('div', { class: 'cartao fichas-rot-resumo' },
        el('div', { class: 'fichas-rot-nome' }, rotina.nome),
        el('div', { class: 'muted' }, rotina.descricao),
        el('div', { class: 'muted fichas-rot-aviso' }, 'Os pesos você descobre treinando, e tudo pode ser editado depois.')),
      ...rotina.fichas.map((modelo, i) => {
        const ficha = { itens: modelo.itens.map(([, series, , , descanso]) => ({ series, descansoSeg: descanso })) };
        return el('div', { class: 'cartao fichas-rot-ficha' },
          el('div', { class: 'fichas-rot-ficha-titulo' }, `${String.fromCharCode(65 + i)} · ${modelo.titulo}`),
          el('div', { class: 'muted' }, `${plural(modelo.itens.length, 'exercício', 'exercícios')} · cerca de ${ctx.regras.estimativaMinutos(ficha, padrao)} min`),
          el('ul', { class: 'fichas-rot-itens' }, modelo.itens.map(([id, series, min, max, descanso]) => {
            const medida = ctx.catalogo.porId(id)?.medida === 'segundos' ? 'segundos' : 'reps';
            return el('li', {}, el('span', { class: 'fichas-rot-ex' }, nomeDoExercicio(id)),
              el('span', { class: 'muted fichas-rot-alvo' }, textoAlvo({ series, repsMin: min, repsMax: max, descansoSeg: descanso }, medida)));
          })));
      }),
      el('button', { class: 'botao botao-primario botao-largo fichas-rot-usar', onclick: () => usar(rotina) }, icone('ok', 20), 'Usar esta rotina'));
  }

  function desenharEscolha() {
    blocoObjetivo.replaceChildren(...OBJETIVOS.map((o) => el('button', {
      class: 'cartao fichas-rot-objetivo', 'aria-pressed': String(escolha.objetivo === o.id),
      onclick: () => { escolha = ajustarEscolha(o.id, escolha.nivel, escolha.dias); desenharEscolha(); },
    }, el('div', { class: 'fichas-rot-objetivo-nome' }, o.nome), el('div', { class: 'muted' }, o.texto))));
    chipsNivel.replaceChildren(...niveisDoObjetivo(escolha.objetivo).map((n) => el('button', {
      class: 'chip', 'aria-pressed': String(escolha.nivel === n.id),
      onclick: () => { escolha = ajustarEscolha(escolha.objetivo, n.id, escolha.dias); desenharEscolha(); },
    }, n.nome)));
    nivelTexto.textContent = NIVEIS.find((n) => n.id === escolha.nivel)?.texto ?? '';
    chipsDias.replaceChildren(...diasDoNivel(escolha.objetivo, escolha.nivel).map((d) => el('button', {
      class: 'chip', 'aria-pressed': String(escolha.dias === d),
      onclick: () => { escolha = { ...escolha, dias: d }; desenharEscolha(); },
    }, `${d} dias`)));
    desenharPrevia();
  }

  async function usar(rotina) {
    if (criando) return; // toque duplo criaria as fichas duas vezes
    criando = true;
    try {
      const [fichas, exercicios] = await Promise.all([ctx.banco.listar('fichas'), ctx.banco.listar('exercicios')]);
      const noRodizio = fichas.filter((f) => f.ativa !== false);
      let modo = 'acrescentar';
      if (noRodizio.length) {
        const tirar = await ctx.confirmar(
          `Você já tem ${plural(noRodizio.length, 'ficha', 'fichas')} no rodízio. Quer tirar as atuais do rodízio? Elas ficam guardadas e nada é apagado.`,
          { ok: 'Tirar as atuais', cancelar: 'Só acrescentar' });
        if (tirar) modo = 'substituir';
      }
      const agora = ctx.util.agoraIso();
      const feito = montarFichas({
        rotinaId: rotina.id, itensCatalogo: ctx.catalogo.itens, exercicios, fichas, modo,
        novoId: ctx.util.novoId, agora, descansoPadrao: padrao,
      });
      for (const e of feito.exerciciosNovos) await ctx.banco.salvar('exercicios', e);
      for (const f of feito.fichasNovas) await ctx.banco.salvar('fichas', f);
      for (const f of feito.fichasAlteradas) await ctx.banco.salvar('fichas', f);
      ctx.aviso(`${plural(feito.fichasNovas.length, 'ficha criada', 'fichas criadas')}.`, 'ok');
      ctx.navegar('fichas');
    } catch (erro) {
      ctx.aviso('Não consegui criar as fichas. Tente de novo.', 'erro');
    } finally {
      criando = false;
    }
  }

  raiz.append(
    el('a', { class: 'botao botao-fantasma fichas-voltar', href: '#/fichas' }, icone('voltar', 20), 'Fichas'),
    el('h1', { class: 'titulo-tela' }, 'Rotinas prontas'),
    el('p', { class: 'subtitulo' }, 'Escolha o que você quer. O app cria as fichas e você ainda pode mudar tudo.'),
    el('div', { class: 'secao' }, 'Seu objetivo'), blocoObjetivo,
    el('div', { class: 'secao' }, 'Seu nível'), chipsNivel, nivelTexto,
    el('div', { class: 'secao' }, 'Dias por semana'), chipsDias,
    previa);
  desenharEscolha();
}

// ---------------------------------------------------------------- seletor de exercício

function abrirSeletor(ctx, { exercicios, itensDaFicha, aoEscolher, aoFechar }) {
  const { el, icone } = ctx.util;
  let texto = '';
  let grupo = null;
  let criando = false;

  const campoBusca = el('input', {
    type: 'search', placeholder: 'Buscar exercício', 'aria-label': 'Buscar exercício', autocomplete: 'off',
    oninput: (e) => { texto = e.target.value; atualizarLista(); },
  });
  const chips = el('div', { class: 'chips fichas-chips' });
  const resultados = el('div', { class: 'fichas-resultados' });
  const areaCriar = el('div', {});

  const naFicha = () => new Set(itensDaFicha().map((i) => i.exercicioId));

  function desenharChips() {
    chips.replaceChildren(...ctx.catalogo.grupos.map((g) => el('button', {
      class: 'chip', 'aria-pressed': String(grupo === g),
      onclick: () => { grupo = grupo === g ? null : g; desenharChips(); atualizarLista(); },
    }, g)));
  }

  function linha(nome, detalhe, marcado, aoTocar) {
    return el('button', { class: 'item-lista', onclick: aoTocar },
      el('div', { class: 'fichas-linha-texto' }, el('div', {}, nome), detalhe ? el('div', { class: 'muted' }, detalhe) : null),
      marcado ? el('span', { class: 'fichas-na-ficha' }, icone('ok', 20), 'na ficha') : icone('mais', 20));
  }

  function atualizarLista() {
    const dentro = naFicha();
    const meus = filtrar(exercicios(), texto, grupo);
    const idsCatalogoMeus = new Set(exercicios().map((e) => e.catalogoId).filter(Boolean));
    const doCatalogo = filtrar(ctx.catalogo.itens, texto, grupo).filter((c) => !idsCatalogoMeus.has(c.id));
    const blocos = [];
    if (meus.length) {
      blocos.push(el('div', { class: 'secao' }, 'Seus exercícios'),
        el('div', { class: 'lista' }, meus.map((e) => linha(e.nome, e.aparelho || e.grupo, dentro.has(e.id), () => aoEscolher({ existente: e })))));
    }
    if (doCatalogo.length) {
      blocos.push(el('div', { class: 'secao' }, 'Catálogo'),
        el('div', { class: 'lista' }, doCatalogo.map((c) => linha(c.nome, c.grupo, false, () => aoEscolher({ catalogoItem: c })))));
    }
    if (!blocos.length) blocos.push(el('div', { class: 'vazio' }, el('p', {}, 'Nada encontrado. Você pode criar um exercício próprio.')));
    resultados.replaceChildren(...blocos);
  }

  function desenharCriar() {
    if (!criando) {
      areaCriar.replaceChildren(el('button', {
        class: 'botao botao-largo', onclick: () => { criando = true; desenharCriar(); },
      }, icone('editar', 20), 'Criar exercício próprio'));
      return;
    }
    const nome = el('input', { type: 'text', placeholder: 'Ex.: Remada na polia', autocomplete: 'off', maxlength: 80 });
    const seletorGrupo = el('select', {}, ctx.catalogo.grupos.map((g) => el('option', { value: g }, g)));
    areaCriar.replaceChildren(el('div', { class: 'cartao' },
      el('label', { class: 'campo' }, el('span', {}, 'Nome'), nome),
      el('label', { class: 'campo' }, el('span', {}, 'Grupo muscular'), seletorGrupo),
      el('div', { class: 'linha' },
        el('button', { class: 'botao', onclick: () => { criando = false; desenharCriar(); } }, 'Cancelar'),
        el('button', {
          class: 'botao botao-primario',
          onclick: () => {
            const valor = nome.value.trim();
            if (!valor) { ctx.aviso('Escreva o nome do exercício.', 'erro'); nome.focus(); return; }
            criando = false;
            desenharCriar();
            aoEscolher({ novo: { nome: valor, grupo: seletorGrupo.value } });
          },
        }, 'Criar e adicionar'))));
  }

  const painel = el('div', { class: 'fichas-seletor', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Adicionar exercício' },
    el('div', { class: 'fichas-seletor-topo' },
      el('h2', { class: 'fichas-seletor-titulo' }, 'Adicionar exercício'),
      el('button', { class: 'botao botao-primario', onclick: fechar }, 'Pronto')),
    campoBusca, chips, areaCriar, resultados);

  function fechar() {
    painel.remove();
    aoFechar();
  }

  document.body.append(painel);
  desenharChips();
  desenharCriar();
  atualizarLista();
  return { atualizar: atualizarLista, fechar: () => painel.remove() };
}

// ---------------------------------------------------------------- edição

async function desenharEdicao(raiz, ctx, id, estado) {
  const { el, icone } = ctx.util;
  const ficha = await ctx.banco.obter('fichas', id);
  if (!ficha) {
    raiz.append(el('div', { class: 'vazio' }, icone('fichas', 40), el('p', {}, 'Esta ficha não existe mais.'),
      el('a', { class: 'botao', href: '#/fichas' }, 'Ver fichas')));
    return;
  }
  ficha.itens ??= [];
  const padrao = await descansoPadrao(ctx);
  let exercicios = await ctx.banco.listar('exercicios');
  const abertos = new Set(); // itens com os passos de edição à mostra
  const porId = () => new Map(exercicios.map((e) => [e.id, e]));

  async function salvar() {
    ficha.atualizadoEm = ctx.util.agoraIso();
    await ctx.banco.salvar('fichas', ficha);
  }

  // Dados da ficha
  const campoNome = el('input', {
    type: 'text', value: ficha.nome ?? '', maxlength: 20, autocomplete: 'off', 'aria-label': 'Nome da ficha',
    oninput: (e) => { ficha.nome = e.target.value.trim(); salvar(); },
  });
  const campoTitulo = el('input', {
    type: 'text', value: ficha.titulo ?? '', maxlength: 60, placeholder: 'Ex.: Peito e tríceps', autocomplete: 'off', 'aria-label': 'Título da ficha',
    oninput: (e) => { ficha.titulo = e.target.value.trim(); salvar(); },
  });
  const botaoRodizio = el('button', {
    class: 'chip fichas-rodizio', 'aria-pressed': String(ficha.ativa !== false),
    onclick: async () => {
      ficha.ativa = ficha.ativa === false;
      botaoRodizio.setAttribute('aria-pressed', String(ficha.ativa));
      await salvar();
    },
  }, 'No rodízio');

  const listaItens = el('div', { class: 'fichas-itens' });
  const resumo = el('p', { class: 'muted' });

  // Um "passo": − valor +
  function passo(rotulo, valor, unidade, aoMudar) {
    return el('div', {},
      el('div', { class: 'rotulo' }, rotulo),
      el('div', { class: 'passo' },
        el('button', { 'aria-label': `Diminuir ${rotulo}`, onclick: () => aoMudar(-1) }, icone('menos', 22)),
        el('div', { class: 'valor' }, String(valor), el('span', { class: 'unidade' }, unidade)),
        el('button', { 'aria-label': `Aumentar ${rotulo}`, onclick: () => aoMudar(1) }, icone('mais', 22))));
  }

  async function mudar(item, campo, delta, medida) {
    const segundos = medida === 'segundos';
    const passoReps = segundos ? 5 : 1;
    const topoReps = segundos ? 600 : 100;
    const limite = (v, min, max) => Math.min(max, Math.max(min, v));
    if (campo === 'series') item.series = limite((item.series ?? 3) + delta, 1, 12);
    if (campo === 'descansoSeg') item.descansoSeg = limite((item.descansoSeg ?? padrao) + delta * 15, 0, 600);
    if (campo === 'repsMin') {
      item.repsMin = limite((item.repsMin ?? 8) + delta * passoReps, 1, topoReps);
      if (item.repsMax < item.repsMin) item.repsMax = item.repsMin;
    }
    if (campo === 'repsMax') {
      item.repsMax = limite((item.repsMax ?? 12) + delta * passoReps, 1, topoReps);
      if (item.repsMin > item.repsMax) item.repsMin = item.repsMax;
    }
    await salvar();
    desenharItens();
  }

  async function deslocar(i, j) {
    ficha.itens = mover(ficha.itens, i, j);
    // a marca de "aberto" segue o item que mudou de lugar
    const eraAberto = [...abertos];
    abertos.clear();
    for (const k of eraAberto) abertos.add(k === i ? j : k === j ? i : k);
    await salvar();
    desenharItens();
  }

  async function remover(i) {
    const nome = porId().get(ficha.itens[i]?.exercicioId)?.nome ?? 'este exercício';
    if (!(await ctx.confirmar(`Tirar "${nome}" da ficha? O exercício continua na sua lista.`, { ok: 'Tirar', perigo: true }))) return;
    ficha.itens.splice(i, 1);
    abertos.clear();
    await salvar();
    desenharItens();
  }

  function cartaoItem(item, i) {
    const exercicio = porId().get(item.exercicioId);
    const medida = ctx.catalogo.porId(exercicio?.catalogoId)?.medida ?? 'reps';
    const unidadeReps = medida === 'segundos' ? 'segundos' : 'repetições';
    const aberto = abertos.has(i);
    const ultimo = ficha.itens.length - 1;
    return el('div', { class: 'cartao fichas-item' },
      el('div', { class: 'fichas-item-topo' },
        el('div', { class: 'fichas-item-nome' },
          el('div', { class: 'fichas-item-titulo' }, exercicio?.nome ?? 'Exercício removido'),
          el('div', { class: 'muted' }, textoAlvo(item, medida))),
        el('button', {
          class: 'botao botao-icone', 'aria-label': 'Editar alvo', 'aria-expanded': String(aberto),
          onclick: () => { if (aberto) abertos.delete(i); else abertos.add(i); desenharItens(); },
        }, icone('editar', 20))),
      aberto ? el('div', { class: 'fichas-passos grade-2' },
        passo('Séries', item.series, 'séries', (d) => mudar(item, 'series', d, medida)),
        passo('Descanso', ctx.util.formatarCronometro(item.descansoSeg ?? padrao), 'min:s', (d) => mudar(item, 'descansoSeg', d, medida)),
        passo('Mínimo', item.repsMin, unidadeReps, (d) => mudar(item, 'repsMin', d, medida)),
        passo('Máximo', item.repsMax, unidadeReps, (d) => mudar(item, 'repsMax', d, medida))) : null,
      el('div', { class: 'fichas-item-acoes' },
        el('button', { class: 'botao botao-icone', 'aria-label': 'Subir exercício', disabled: i === 0, onclick: () => deslocar(i, i - 1) }, icone('subir', 20)),
        el('button', { class: 'botao botao-icone', 'aria-label': 'Descer exercício', disabled: i === ultimo, onclick: () => deslocar(i, i + 1) },
          el('span', { class: 'fichas-gira' }, icone('subir', 20))),
        el('button', { class: 'botao botao-icone botao-perigo', 'aria-label': 'Tirar da ficha', onclick: () => remover(i) }, icone('lixo', 20))));
  }

  function desenharItens() {
    resumo.textContent = ficha.itens.length
      ? `${plural(ficha.itens.length, 'exercício', 'exercícios')} · cerca de ${ctx.regras.estimativaMinutos(ficha, padrao)} min`
      : '';
    if (!ficha.itens.length) {
      listaItens.replaceChildren(el('div', { class: 'vazio' }, icone('exercicios', 40), el('p', {}, 'Nenhum exercício ainda. Toque em "Adicionar exercício".')));
      return;
    }
    listaItens.replaceChildren(...ficha.itens.map(cartaoItem));
  }

  let seletor = null;

  let escolhendo = false;
  async function escolher(escolha) {
    if (escolhendo) return; // toque duplo criaria o exercício duas vezes
    escolhendo = true;
    try {
      await escolherDeVerdade(escolha);
    } finally {
      escolhendo = false;
    }
  }

  async function escolherDeVerdade(escolha) {
    let exercicio = escolha.existente;
    let catalogoItem = ctx.catalogo.porId(exercicio?.catalogoId);
    if (!exercicio) {
      const agora = ctx.util.agoraIso();
      catalogoItem = escolha.catalogoItem ?? null;
      exercicio = {
        id: ctx.util.novoId(),
        nome: catalogoItem?.nome ?? escolha.novo.nome,
        grupo: catalogoItem?.grupo ?? escolha.novo.grupo,
        catalogoId: catalogoItem?.id ?? null,
        aparelho: '', ajuste: '', observacoes: '', incrementoKg: null,
        criadoEm: agora, atualizadoEm: agora,
      };
      await ctx.banco.salvar('exercicios', exercicio);
      exercicios = [...exercicios, exercicio];
    }
    ficha.itens.push(novoItem(exercicio.id, catalogoItem, padrao));
    await salvar();
    desenharItens();
    seletor?.atualizar();
    ctx.aviso(`"${exercicio.nome}" entrou na ficha.`, 'ok', { duracao: 1800 });
  }

  function abrir() {
    seletor = abrirSeletor(ctx, {
      exercicios: () => [...exercicios].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      itensDaFicha: () => ficha.itens,
      aoEscolher: escolher,
      aoFechar: () => { seletor = null; },
    });
    estado.seletor = seletor;
  }

  async function apagar() {
    if (!(await ctx.confirmar(`Apagar a ficha ${ficha.nome}${ficha.titulo ? ` (${ficha.titulo})` : ''}? Os treinos já feitos continuam no histórico.`, { ok: 'Apagar', perigo: true }))) return;
    await ctx.banco.apagar('fichas', ficha.id);
    ctx.navegar('fichas');
  }

  raiz.append(
    el('a', { class: 'botao botao-fantasma fichas-voltar', href: '#/fichas' }, icone('voltar', 20), 'Fichas'),
    el('h1', { class: 'titulo-tela' }, 'Editar ficha'),
    el('div', { class: 'cartao fichas-dados' },
      el('div', { class: 'fichas-dados-linha' },
        el('label', { class: 'campo fichas-campo-letra' }, el('span', {}, 'Letra'), campoNome),
        el('label', { class: 'campo fichas-campo-titulo' }, el('span', {}, 'Título'), campoTitulo)),
      el('div', { class: 'linha' }, botaoRodizio, el('span', { class: 'muted' }, 'Fichas fora do rodízio não entram na sequência.'))),
    el('div', { class: 'secao' }, 'Exercícios'),
    resumo,
    listaItens,
    el('button', { class: 'botao botao-largo fichas-adicionar', onclick: abrir }, icone('mais', 20), 'Adicionar exercício'),
    el('div', { class: 'pilha fichas-fim' },
      el('button', {
        class: 'botao botao-primario botao-largo',
        onclick: () => {
          if (!ficha.itens.length) { ctx.aviso('Adicione pelo menos um exercício antes de começar.', 'erro'); return; }
          ctx.navegar(`treino?ficha=${encodeURIComponent(ficha.id)}`);
        },
      }, icone('play', 20), 'Começar este treino'),
      el('button', { class: 'botao botao-perigo botao-largo', onclick: apagar }, icone('lixo', 20), 'Apagar ficha')));
  desenharItens();
}

export default {
  titulo: 'Fichas',
  aba: 'fichas',
  _estado: null,
  async render(raiz, ctx) {
    this._estado = { seletor: null };
    const id = ctx.rota.partes[0];
    if (id === 'rotinas') await desenharRotinas(raiz, ctx);
    else if (id) await desenharEdicao(raiz, ctx, id, this._estado);
    else await desenharLista(raiz, ctx);
  },
  desmontar() {
    this._estado?.seletor?.fechar(); // o seletor mora no <body>: some junto com a tela
    this._estado = null;
  },
};
