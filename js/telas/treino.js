// Tela "Treino ao vivo": a tela usada na academia. Contrato de tela no topo de site/js/app.js.
// Rotas: #/treino?ficha=<id> (novo) · #/treino/<id> (continuar) · #/treino (continua o aberto ou começa o próximo da vez).
// O treino é salvo no banco a cada mudança; o descanso é calculado pelo horário de término (Date.now),
// porque o iPhone congela timers com a tela apagada.

import { elementoMidia } from '../catalogo.js';
import {
  montarTreino, proximaSerieAberta, limparNaoFeitas, contarSeries, contarSeriesDoExercicio, serieNova, rotuloDaSerie,
  fimDoDescanso, segundosRestantes, ajustarFimDoDescanso, formatarRelogio, formatarDuracao,
  interpretarNumero, rotuloDoTreino, textoDasSeries,
} from './treino-logica.js';
import { faseDoDescanso, sortearFrase, criarCartaoZoeira, textoResumoDoDescanso } from './treino-zoeira.js';

const DESCANSO_PADRAO_SEG = 90;
const TOLERANCIA_AO_VIVO_MS = 2500; // se o aviso chegou até 2,5 s depois do fim, o celular estava ligado
const ZOEIRA_NA_TELA_MS = 2000; // quanto tempo o cartão da zoeira fica na tela
const ZOEIRA_SAIDA_MS = 250; // o último trecho é a saída suave (já contado nos 2 s)

let sessao = null;

export default {
  titulo: 'Treino',
  aba: 'hoje',
  telaCheia: true,
  async render(raiz, ctx) {
    sessao = criarSessao(raiz, ctx);
    await sessao.iniciar();
  },
  desmontar() {
    sessao?.encerrar();
    sessao = null;
  },
};

function criarSessao(raiz, ctx) {
  const { el, icone } = ctx.util;
  const { banco, regras, util } = ctx;

  let morta = false;
  let treino = null;
  let treinos = [];
  let exerciciosPorId = new Map();
  let incrementoPadrao = regras.INCREMENTO_PADRAO_KG;
  let descansoPadrao = DESCANSO_PADRAO_SEG;
  let bipeLigado = true;
  let pos = { exercicio: 0, serie: 0 };
  let descanso = null; // { fim, terminou, aoVivo, planejado (segundos do descanso, com os ± 15 s da contagem) }
  let zoeiraLigada = true;
  let notaPendente = null; // { fase, extraSeg } da volta já marcada; vai para a próxima série concluída
  let frasesUsadas = {}; // frases já sorteadas neste treino, por fase
  let cartaoZoeira = null;
  let temposZoeira = [];
  let audio = null;
  let wake = null;
  let pedindoTela = false;
  let gravarEntradaAberta = null; // função que grava o campo de digitação aberto agora (ou null)
  let intervalo = null;
  let fila = Promise.resolve();
  const folhas = new Set();
  const nos = {}; // elementos que a tela guarda para atualizar

  // ---------- Dados ----------

  /** Grava o treino na fila. Resolve true se gravou e false se falhou (o aviso já aparece na tela). */
  function salvar() {
    fila = fila
      .then(() => banco.salvar('treinos', treino))
      .then(() => true)
      .catch((erro) => {
        console.error(erro);
        ctx.aviso('Não consegui salvar o treino. Tente de novo.', 'erro');
        return false;
      });
    return fila;
  }

  const exercicioAtual = () => treino.exercicios[pos.exercicio];
  const serieAtual = () => exercicioAtual()?.series[pos.serie];
  const cadastro = (item) => exerciciosPorId.get(item.exercicioId) ?? null;
  const itemCatalogo = (item) => ctx.catalogo.porId(cadastro(item)?.catalogoId);
  const emSegundos = (item) => itemCatalogo(item)?.medida === 'segundos';
  const semCarga = (item) => Boolean(itemCatalogo(item)?.semCarga);
  const mudaDePasso = (item) => {
    const inc = cadastro(item)?.incrementoKg ?? incrementoPadrao;
    return Number.isFinite(inc) && inc > 0 ? inc : regras.INCREMENTO_PADRAO_KG;
  };
  const descansoDe = (item) => (Number.isFinite(item?.alvo?.descansoSeg) ? item.alvo.descansoSeg : descansoPadrao);
  const plural = (n, um, varios) => (n === 1 ? um : varios);
  // No iPhone, tocar num botão não tira o foco do campo digitado: grava o valor antes de qualquer ação,
  // senão a série seria marcada com o peso antigo e o número digitado cairia na série seguinte.
  // Grava direto (sem depender do evento de perder o foco, que nem sempre dispara) e depois fecha o teclado.
  const confirmarDigitacao = () => {
    if (gravarEntradaAberta) gravarEntradaAberta();
    const ativo = document.activeElement;
    if (ativo?.classList?.contains('treino-entrada')) ativo.blur();
  };

  // ---------- Começo ----------

  async function iniciar() {
    const [listaExercicios, listaTreinos, fichas] = await Promise.all([
      banco.listar('exercicios'), banco.listar('treinos'), banco.listar('fichas'),
    ]);
    if (morta) return;
    exerciciosPorId = new Map(listaExercicios.map((e) => [e.id, e]));
    treinos = listaTreinos;
    const inc = Number(await banco.ajuste('incrementoPadraoKg', regras.INCREMENTO_PADRAO_KG));
    if (Number.isFinite(inc) && inc > 0) incrementoPadrao = inc;
    const desc = Number(await banco.ajuste('descansoPadraoSeg', DESCANSO_PADRAO_SEG));
    if (Number.isFinite(desc) && desc >= 0) descansoPadrao = desc;
    bipeLigado = (await banco.ajuste('bipeDescanso', true)) !== false;
    zoeiraLigada = (await banco.ajuste('zoeiraDescanso', true)) !== false;
    if (morta) return;

    treino = await resolverTreino(fichas);
    if (morta || !treino) return;
    if (treino.status === 'finalizado') { desenharResumo(); return; }
    if (treino.status !== 'aberto') {
      mostrarVazio('Este treino foi descartado.', 'Ele não entra no histórico.');
      return;
    }
    if (!treino.exercicios.length) {
      mostrarVazio('Este treino não tem exercícios.', 'Descarte e comece de novo por uma ficha com exercícios.', [
        el('button', { class: 'botao botao-perigo', onclick: descartarTreino }, 'Descartar treino'),
      ]);
      return;
    }
    pos = proximaSerieAberta(treino, { exercicio: 0, serie: -1 }) ?? { exercicio: 0, serie: 0 };
    montarTela();
    ligarRelogio();
    pedirTelaAcesa();
  }

  async function resolverTreino(fichas) {
    const idDaRota = ctx.rota.partes[0];
    const fichaId = ctx.rota.consulta.get('ficha');
    if (idDaRota) {
      const achado = treinos.find((t) => t.id === idDaRota);
      if (!achado) mostrarVazio('Não achei este treino.', 'Ele pode ter sido apagado.');
      return achado ?? null;
    }
    const abertos = treinos
      .filter((t) => t.status === 'aberto')
      .sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
    if (fichaId) {
      const ficha = fichas.find((f) => f.id === fichaId);
      if (!ficha) {
        mostrarVazio('Não achei esta ficha.', 'Escolha uma ficha na aba Fichas.', [botaoFichas()]);
        return null;
      }
      if (abertos.length) {
        const continuar = await ctx.confirmar(
          `Você já tem um treino aberto (${abertos[0].fichaNome || 'sem nome'}). Quer continuar esse?`,
          { ok: 'Continuar o aberto', cancelar: 'Começar o novo' },
        );
        if (morta) return null;
        if (continuar) return abertos[0];
        const certeza = await ctx.confirmar(
          'Descartar o treino aberto e começar o novo? O aberto não entra no histórico.',
          { ok: 'Descartar e começar', cancelar: 'Voltar ao aberto', perigo: true },
        );
        if (morta) return null;
        if (!certeza) return abertos[0];
        for (const aberto of abertos) {
          aberto.status = 'descartado';
          aberto.descartadoEm = util.agoraIso();
          await banco.salvar('treinos', aberto);
        }
      }
      return criarNovo(ficha);
    }
    if (abertos.length) return abertos[0];
    const proxima = regras.proximaFicha(fichas, treinos);
    if (!proxima) {
      mostrarVazio('Você ainda não tem fichas.', 'Monte uma ficha para começar a treinar.', [botaoFichas()]);
      return null;
    }
    return criarNovo(proxima);
  }

  async function criarNovo(ficha) {
    if (!ficha.itens?.length) {
      mostrarVazio('Esta ficha ainda não tem exercícios.', 'Adicione exercícios na ficha para treinar.', [botaoFichas()]);
      return null;
    }
    const novo = montarTreino(ficha, exerciciosPorId, treinos, util.agoraIso(), util.novoId());
    await banco.salvar('treinos', novo);
    // Troca a URL sem reabrir a tela: se o app recarregar, continua este treino e não cria outro.
    history.replaceState(null, '', `#/treino/${novo.id}`);
    return novo;
  }

  function botaoFichas() {
    return el('button', { class: 'botao botao-primario', onclick: () => ctx.navegar('fichas') }, 'Ir para Fichas');
  }

  function mostrarVazio(titulo, texto, botoes = []) {
    raiz.replaceChildren(el('div', { class: 'treino-tela' },
      el('div', { class: 'treino-topo' },
        el('button', { class: 'treino-voltar', onclick: () => ctx.navegar('hoje') }, icone('voltar', 22), 'Hoje')),
      el('div', { class: 'vazio' },
        icone('exercicios', 44),
        el('p', {}, titulo),
        el('p', { class: 'muted' }, texto),
        el('div', { class: 'pilha' }, botoes))));
  }

  // ---------- Montagem da tela ----------

  function montarTela() {
    document.body.classList.add('treino-aberto');
    nos.relogio = el('span', { class: 'tabular' }, '0:00');
    nos.progresso = el('div', { class: 'treino-progresso' });
    nos.exercicio = el('section', { class: 'treino-exercicio' });
    nos.tabela = el('section', { class: 'treino-tabela-area' });
    nos.passoPeso = criarPasso();
    nos.passoReps = criarPasso();
    nos.navegacao = el('div', { class: 'treino-navegacao' });
    nos.descanso = el('div', {});
    nos.acao = el('div', { class: 'treino-acao' });

    nos.tela = el('div', { class: 'treino-tela' },
      el('header', { class: 'treino-topo' },
        el('button', { class: 'treino-voltar', 'aria-label': 'Voltar para Hoje', onclick: () => ctx.navegar('hoje') },
          icone('voltar', 22), rotuloDoTreino(treino.fichaNome)),
        el('div', { class: 'treino-topo-dir' },
          el('span', { class: 'treino-relogio', 'aria-label': 'Tempo de treino' }, icone('relogio', 18), nos.relogio),
          el('button', { class: 'botao botao-icone', 'aria-label': 'Menu do treino', onclick: abrirMenu }, '⋯'))),
      nos.progresso,
      nos.exercicio,
      nos.tabela,
      el('div', { class: 'treino-passos' }, nos.passoPeso.raiz, nos.passoReps.raiz),
      nos.navegacao);
    const barra = el('div', { class: 'treino-barra' }, el('div', { class: 'treino-barra-interna' }, nos.descanso, nos.acao));
    raiz.replaceChildren(nos.tela, barra);
    desenharTudo();
  }

  function desenharTudo() {
    desenharProgresso();
    desenharExercicio();
    refrescar();
    desenharDescanso();
  }

  /** Atualiza o que muda a cada toque: tabela, passos, navegação, botão de baixo e progresso. */
  function refrescar() {
    desenharProgresso();
    desenharTabela();
    atualizarPassos();
    desenharNavegacao();
    desenharAcao();
  }

  function desenharProgresso() {
    // Medida escolhida: séries marcadas ÷ séries planejadas do treino todo. A posição ("Exercício 2 de 6")
    // fica no texto. A barra mede trabalho feito, então anda a cada "Concluir série".
    const c = contarSeries(treino);
    const pct = c.total ? Math.round((c.feitas / c.total) * 100) : 0;
    nos.progresso.replaceChildren(
      el('button', { class: 'treino-posicao', 'aria-label': 'Ver todos os exercícios', onclick: abrirSumario },
        el('span', { class: 'treino-posicao-texto' }, `Exercício ${pos.exercicio + 1} de ${treino.exercicios.length}`),
        el('span', { class: 'muted' }, `${c.feitas}/${c.total} séries`),
        icone('seta', 16)),
      el('div', { class: 'treino-prog', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) },
        el('div', { class: 'treino-prog-cheia', style: { width: `${pct}%` } })));
  }

  function desenharExercicio() {
    const item = exercicioAtual();
    const cad = cadastro(item);
    const cat = itemCatalogo(item);
    const registro = regras.ultimoRegistro(treinos, item.exercicioId);
    // exercício medido em tempo (prancha) não tem carga para subir
    const sugestao = emSegundos(item) ? null : regras.sugestaoDeCarga(treinos, item.exercicioId, item.alvo?.repsMax, mudaDePasso(item));
    const aparelho = [cad?.aparelho, cad?.ajuste].filter(Boolean).join(' · ');
    const sugestaoUtil = sugestao
      && item.series.some((s) => !s.feitaEm && s.tipo !== 'aquecimento' && s.pesoKg !== sugestao.pesoKg);

    // replaceChildren nativo escreve "null" como texto: os itens opcionais saem pelo filter(Boolean)
    nos.exercicio.replaceChildren(...[
      elementoMidia(cat, { classe: 'treino-midia' }),
      el('h1', { class: 'treino-nome' }, item.nome),
      aparelho ? el('div', { class: 'treino-aparelho' }, icone('ajuste', 18), el('span', {}, aparelho)) : null,
      cat?.dica ? el('p', { class: 'treino-dica muted' }, cat.dica) : null,
      el('div', { class: 'cartao treino-ultima' },
        registro
          ? el('span', {}, el('span', { class: 'muted' }, `Última vez (${util.formatarDataCurta(registro.data)}): `),
            textoDasSeries(registro.series, emSegundos(item)))
          : el('span', { class: 'muted' }, 'Primeira vez neste exercício')),
      sugestaoUtil
        ? el('div', { class: 'treino-sugestao' },
          el('button', { class: 'chip treino-chip-sugestao', onclick: () => aplicarSugestao(sugestao) },
            `Sugestão: ${util.formatarKg(sugestao.pesoKg)} kg`),
          el('span', { class: 'muted' }, sugestao.motivo))
        : null,
    ].filter(Boolean));
  }

  function desenharTabela() {
    const item = exercicioAtual();
    const segundos = emSegundos(item);
    const corpo = semCarga(item);
    const linhas = item.series.map((s, i) => {
      const feita = Boolean(s.feitaEm);
      const classes = ['treino-linha'];
      if (i === pos.serie) classes.push('atual');
      if (feita) classes.push('feita');
      if (s.tipo === 'aquecimento') classes.push('aquecimento');
      return el('div', {
        class: classes.join(' '), role: 'button', tabindex: 0, 'aria-label': `Série ${rotuloDaSerie(item.series, i)}`,
        onclick: () => selecionar(i),
      },
      el('span', { class: 'treino-col-serie' }, rotuloDaSerie(item.series, i)),
      el('span', { class: 'treino-col-kg tabular' }, corpo && s.pesoKg === 0 ? 'corpo' : util.formatarKg(s.pesoKg)),
      el('span', { class: 'treino-col-reps tabular' }, segundos ? `${s.reps} s` : String(s.reps)),
      el('span', { class: 'treino-col-ok' }, feita ? icone('ok', 26) : icone('circulo', 26)));
    });
    const s = serieAtual();
    nos.tabela.replaceChildren(
      el('div', { class: 'treino-tabela' },
        el('div', { class: 'treino-linha treino-cabecalho' },
          el('span', { class: 'treino-col-serie' }, 'Série'),
          el('span', { class: 'treino-col-kg' }, 'kg'),
          el('span', { class: 'treino-col-reps' }, segundos ? 'tempo' : 'reps'),
          el('span', { class: 'treino-col-ok' }, '✓')),
        linhas,
        item.series.length ? null : el('p', { class: 'muted treino-sem-series' }, 'Sem séries. Toque em "+ série".')),
      el('div', { class: 'treino-extras' },
        el('button', { class: 'botao botao-fantasma', onclick: adicionarSerie }, '+ série'),
        s ? el('button', {
          class: 'chip', 'aria-pressed': String(s.tipo === 'aquecimento'), onclick: alternarAquecimento,
        }, 'Aquecimento') : null,
        s?.feitaEm ? el('button', { class: 'botao botao-fantasma', onclick: desmarcarSerie }, 'Desmarcar') : null,
        s ? el('button', { class: 'botao botao-fantasma botao-perigo', onclick: apagarSerie }, 'Apagar série') : null));
  }

  function desenharNavegacao() {
    const ultimo = pos.exercicio === treino.exercicios.length - 1;
    nos.navegacao.replaceChildren(...[
      el('div', { class: 'grade-2' },
        el('button', { class: 'botao', disabled: pos.exercicio === 0, onclick: () => irPara(pos.exercicio - 1) }, '‹ Anterior'),
        el('button', { class: 'botao', disabled: ultimo, onclick: () => irPara(pos.exercicio + 1) }, 'Próximo ›')),
      ultimo ? el('button', { class: 'botao botao-largo', onclick: finalizar }, 'Finalizar treino') : null,
    ].filter(Boolean));
  }

  function desenharAcao() {
    const item = exercicioAtual();
    const c = contarSeries(treino);
    const tudoFeito = c.total > 0 && c.naoFeitas === 0;
    if (tudoFeito) {
      nos.acao.replaceChildren(
        el('button', { class: 'botao botao-primario botao-largo treino-concluir', onclick: finalizar }, 'Finalizar treino'));
      return;
    }
    nos.acao.replaceChildren(
      el('button', {
        class: 'botao botao-primario botao-largo treino-concluir', disabled: !serieAtual(), onclick: concluirSerie,
      }, 'Concluir série'),
      el('p', { class: 'treino-depois muted' },
        `depois: descanso de ${util.formatarCronometro(descansoDe(item))} ${bipeLigado ? 'com bipe' : 'sem bipe'}`));
  }

  // ---------- Passos (− valor +) ----------

  /** Passo persistente: os botões não são recriados a cada toque, só o texto muda. */
  function criarPasso() {
    const texto = el('span', { class: 'treino-valor-texto' });
    const unidade = el('span', { class: 'unidade' });
    const valor = el('div', { class: 'valor', role: 'button', tabindex: 0 }, texto, unidade);
    const menos = el('button', { 'aria-label': 'Diminuir' }, icone('menos', 24));
    const mais = el('button', { 'aria-label': 'Aumentar' }, icone('mais', 24));
    const raizPasso = el('div', { class: 'passo' }, menos, valor, mais);
    const passo = { raiz: raizPasso, texto, unidade, valor, menos, mais, editando: false, aoDigitar: null, textoParaEditar: '', inteiro: false, modo: 'decimal' };
    valor.addEventListener('click', () => abrirEntrada(passo));
    return passo;
  }

  function abrirEntrada(passo) {
    if (passo.editando || !passo.aoDigitar) return;
    passo.editando = true;
    const entrada = el('input', {
      type: 'text', class: 'treino-entrada', inputmode: passo.modo, autocomplete: 'off',
      'aria-label': 'Digitar valor', value: passo.textoParaEditar,
    });
    passo.valor.replaceChildren(entrada, passo.unidade);
    let terminou = false;
    const fechar = () => {
      if (terminou) return;
      terminou = true;
      if (gravarEntradaAberta === fechar) gravarEntradaAberta = null;
      passo.editando = false;
      const n = interpretarNumero(entrada.value, { inteiro: passo.inteiro });
      if (n != null) passo.aoDigitar(n);
      else atualizarPassos();
    };
    gravarEntradaAberta = fechar;
    entrada.addEventListener('blur', fechar);
    entrada.addEventListener('keydown', (e) => { if (e.key === 'Enter') entrada.blur(); });
    entrada.focus();
    entrada.select();
  }

  function atualizarPassos() {
    const item = exercicioAtual();
    const s = serieAtual();
    const { passoPeso, passoReps } = nos;
    passoPeso.raiz.hidden = !s;
    passoReps.raiz.hidden = !s;
    if (!s) return;
    const segundos = emSegundos(item);
    const inc = mudaDePasso(item);
    const passoDeReps = segundos ? 5 : 1;

    // peso
    passoPeso.aoDigitar = (n) => mudarPeso(n);
    passoPeso.menos.onclick = () => mudarPeso(s.pesoKg - inc);
    passoPeso.mais.onclick = () => mudarPeso(s.pesoKg + inc);
    passoPeso.inteiro = false;
    passoPeso.modo = 'decimal';
    passoPeso.textoParaEditar = s.pesoKg ? String(s.pesoKg).replace('.', ',') : '';
    if (!passoPeso.editando) {
      const corpo = semCarga(item) && s.pesoKg === 0;
      passoPeso.valor.replaceChildren(
        el('span', { class: corpo ? 'treino-valor-texto treino-valor-pequeno' : 'treino-valor-texto' }, corpo ? 'peso do corpo' : util.formatarKg(s.pesoKg)),
        el('span', { class: 'unidade' }, 'kg'));
      passoPeso.unidade = passoPeso.valor.lastChild;
    }

    // repetições ou segundos
    passoReps.aoDigitar = (n) => mudarReps(n);
    passoReps.menos.onclick = () => mudarReps(s.reps - passoDeReps);
    passoReps.mais.onclick = () => mudarReps(s.reps + passoDeReps);
    passoReps.inteiro = true;
    passoReps.modo = 'numeric';
    passoReps.textoParaEditar = String(s.reps);
    if (!passoReps.editando) {
      passoReps.valor.replaceChildren(
        el('span', { class: 'treino-valor-texto' }, String(s.reps)),
        el('span', { class: 'unidade' }, segundos ? 's' : 'reps'));
      passoReps.unidade = passoReps.valor.lastChild;
    }
  }

  function mudarPeso(valor) {
    const s = serieAtual();
    if (!s) return;
    const novo = Math.min(999, Math.max(0, Math.round(valor * 100) / 100));
    if (novo !== s.pesoKg) marcarVolta(); // depois do fim da contagem, mexer na série seguinte conta como volta
    s.pesoKg = novo;
    salvar();
    refrescar();
  }

  function mudarReps(valor) {
    const s = serieAtual();
    if (!s) return;
    const novo = Math.min(999, Math.max(0, Math.round(valor)));
    if (novo !== s.reps) marcarVolta();
    s.reps = novo;
    salvar();
    refrescar();
  }

  // ---------- Ações nas séries ----------

  function selecionar(indice) {
    confirmarDigitacao();
    pos = { exercicio: pos.exercicio, serie: indice };
    refrescar();
  }

  function adicionarSerie() {
    confirmarDigitacao();
    const item = exercicioAtual();
    item.series.push(serieNova(item));
    pos.serie = item.series.length - 1;
    salvar();
    refrescar();
  }

  function alternarAquecimento() {
    confirmarDigitacao();
    const s = serieAtual();
    if (!s) return;
    s.tipo = s.tipo === 'aquecimento' ? 'valida' : 'aquecimento';
    salvar();
    refrescar();
    desenharExercicio();
  }

  function desmarcarSerie() {
    confirmarDigitacao();
    const s = serieAtual();
    if (!s) return;
    s.feitaEm = null;
    delete s.descansoAntes;
    salvar();
    refrescar();
  }

  function apagarSerie() {
    confirmarDigitacao();
    const item = exercicioAtual();
    const indice = pos.serie;
    const [removida] = item.series.splice(indice, 1);
    if (!removida) return;
    pos.serie = Math.max(0, Math.min(indice, item.series.length - 1));
    salvar();
    refrescar();
    ctx.aviso('Série apagada.', 'info', {
      acao: 'Desfazer',
      duracao: 5000,
      aoAgir: () => {
        item.series.splice(Math.min(indice, item.series.length), 0, removida);
        salvar();
        if (treino.exercicios[pos.exercicio] === item) { pos.serie = Math.min(indice, item.series.length - 1); refrescar(); }
      },
    });
  }

  function aplicarSugestao(sugestao) {
    confirmarDigitacao();
    const item = exercicioAtual();
    for (const s of item.series) {
      if (!s.feitaEm && s.tipo !== 'aquecimento') s.pesoKg = sugestao.pesoKg;
    }
    salvar();
    desenharExercicio();
    refrescar();
    ctx.aviso(`${util.formatarKg(sugestao.pesoKg)} kg nas séries que faltam.`, 'ok');
  }

  function concluirSerie() {
    confirmarDigitacao();
    const item = exercicioAtual();
    const s = serieAtual();
    if (!s) return;
    destravarAudio();
    s.feitaEm = util.agoraIso();
    // Só quem marcou a volta (Bora! ou ajuste depois do fim da contagem) ganha nota. Sem volta marcada, o tempo
    // da própria série entraria na conta: nada de nota nem de mensagem.
    if (notaPendente) s.descansoAntes = notaPendente;
    else delete s.descansoAntes;
    notaPendente = null;
    salvar();
    const proxima = proximaSerieAberta(treino, pos);
    if (!proxima) {
      descanso = null;
      desenharDescanso();
      refrescar();
      ctx.aviso('Todas as séries foram marcadas. Pode finalizar o treino.', 'ok');
      return;
    }
    const mudouDeExercicio = proxima.exercicio !== pos.exercicio;
    pos = proxima;
    iniciarDescanso(descansoDe(item));
    if (mudouDeExercicio) {
      desenharExercicio();
      window.scrollTo(0, 0);
    }
    refrescar();
  }

  function irPara(indice) {
    confirmarDigitacao();
    if (indice < 0 || indice >= treino.exercicios.length) return;
    const item = treino.exercicios[indice];
    const aberta = item.series.findIndex((s) => !s.feitaEm);
    pos = { exercicio: indice, serie: aberta >= 0 ? aberta : Math.max(0, item.series.length - 1) };
    desenharExercicio();
    refrescar();
    window.scrollTo(0, 0);
  }

  // ---------- Descanso ----------

  function iniciarDescanso(segundos) {
    descanso = { fim: fimDoDescanso(Date.now(), segundos), terminou: false, aoVivo: true, planejado: Math.max(0, Number(segundos) || 0) };
    notaPendente = null;
    desenharDescanso();
  }

  function mexerNoDescanso(delta) {
    if (!descanso) return;
    const agora = Date.now();
    if (descanso.terminou) descanso = { fim: fimDoDescanso(agora, delta), terminou: false, aoVivo: true, planejado: descanso.planejado };
    else {
      descanso.fim = ajustarFimDoDescanso(descanso.fim, delta, agora);
      descanso.planejado = Math.max(0, descanso.planejado + delta);
    }
    desenharDescanso();
    tick();
  }

  function pularDescanso() {
    descanso = null;
    desenharDescanso();
  }

  const extraAgora = () => Math.max(0, (Date.now() - descanso.fim) / 1000);
  const faseAgora = () => faseDoDescanso(extraAgora(), descanso.planejado);

  /** A pessoa voltou para a série depois do fim da contagem: guarda a nota e mostra a zoeira. */
  function marcarVolta() {
    if (!descanso?.terminou) return;
    const extraSeg = Math.round(extraAgora());
    const fase = faseAgora();
    notaPendente = { fase, extraSeg };
    descanso = null;
    desenharDescanso();
    if (zoeiraLigada) mostrarZoeira(fase);
  }

  function aoTocarBora() {
    confirmarDigitacao();
    marcarVolta();
  }

  function removerZoeira() {
    for (const t of temposZoeira) clearTimeout(t);
    temposZoeira = [];
    cartaoZoeira?.remove();
    cartaoZoeira = null;
  }

  /** Cartão de mensagem: sobre a área de cima, sem foco e sem toque, some sozinho em uns 2 s. */
  function mostrarZoeira(fase) {
    removerZoeira();
    const sorteio = sortearFrase(fase, frasesUsadas);
    frasesUsadas = sorteio.usadas;
    cartaoZoeira = criarCartaoZoeira(fase, sorteio.frase);
    document.body.append(cartaoZoeira);
    const camada = cartaoZoeira;
    temposZoeira.push(
      setTimeout(() => camada.classList.add('saindo'), ZOEIRA_NA_TELA_MS - ZOEIRA_SAIDA_MS),
      setTimeout(() => { if (cartaoZoeira === camada) removerZoeira(); }, ZOEIRA_NA_TELA_MS));
  }

  function botaoDescanso(texto, aoTocar, extra = '') {
    return el('button', { class: `botao ${extra}`.trim(), onclick: aoTocar }, texto);
  }

  function desenharDescanso() {
    nos.contagem = null;
    nos.estadoDescanso = null;
    nos.cartaoDescanso = null;
    nos.tela.classList.toggle('com-descanso', Boolean(descanso));
    if (!descanso) {
      nos.descanso.replaceChildren();
      return;
    }
    if (!descanso.terminou) {
      nos.contagem = el('span', { class: 'numero-grande' }, util.formatarCronometro(segundosRestantes(descanso.fim, Date.now())));
      nos.descanso.replaceChildren(el('div', { class: 'treino-descanso', role: 'timer' },
        el('div', { class: 'linha' }, el('span', { class: 'rotulo' }, 'Descanso'), nos.contagem),
        el('div', { class: 'treino-descanso-botoes' },
          botaoDescanso('−15 s', () => mexerNoDescanso(-15)),
          botaoDescanso('+15 s', () => mexerNoDescanso(15)),
          botaoDescanso('Pular', pularDescanso))));
      return;
    }
    nos.estadoDescanso = el('span', { class: 'treino-descanso-texto tabular' }, textoDeTerminado());
    nos.cartaoDescanso = el('div', { class: `treino-descanso pronto fase-${faseAgora()}`, role: 'timer' },
      el('div', { class: 'linha' }, nos.estadoDescanso, icone('ok', 30)),
      el('div', { class: 'treino-descanso-botoes' },
        botaoDescanso('+15 s', () => mexerNoDescanso(15)),
        botaoDescanso('Bora!', aoTocarBora, 'botao-primario treino-bora')));
    nos.descanso.replaceChildren(nos.cartaoDescanso);
  }

  /** "Tempo extra +0:20": do fim da contagem até agora (vale também para quem voltou de outro app). */
  function textoDeTerminado() {
    return `Tempo extra +${formatarRelogio(extraAgora())}`;
  }

  function terminarDescanso(agora) {
    descanso.terminou = true;
    descanso.aoVivo = agora - descanso.fim <= TOLERANCIA_AO_VIVO_MS;
    if (descanso.aoVivo) {
      tocarBipes();
      try { navigator.vibrate?.([200, 100, 200, 100, 200]); } catch { /* sem vibração neste aparelho */ }
    }
    desenharDescanso();
  }

  // ---------- Relógio ----------

  function ligarRelogio() {
    tick();
    intervalo = setInterval(tick, 500);
    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    document.addEventListener('click', destravarAudio, true);
    document.addEventListener('touchend', destravarAudio, true);
  }

  function tick() {
    if (morta || !treino || treino.status !== 'aberto') return;
    const agora = Date.now();
    if (nos.relogio) nos.relogio.textContent = formatarRelogio((agora - Date.parse(treino.inicio)) / 1000);
    if (!descanso) return;
    if (!descanso.terminou) {
      const resta = segundosRestantes(descanso.fim, agora);
      if (resta > 0) {
        if (nos.contagem) nos.contagem.textContent = util.formatarCronometro(resta);
      } else {
        terminarDescanso(agora);
      }
    } else if (nos.estadoDescanso) {
      nos.estadoDescanso.textContent = textoDeTerminado();
      if (nos.cartaoDescanso) nos.cartaoDescanso.className = `treino-descanso pronto fase-${faseAgora()}`;
    }
  }

  function aoMudarVisibilidade() {
    if (document.visibilityState === 'visible') {
      pedirTelaAcesa();
      tick();
    }
  }

  // ---------- Som, tela acesa ----------

  /** O iOS só libera o som depois de um toque: cria ou retoma o AudioContext a cada toque. */
  function destravarAudio() {
    try {
      const Contexto = window.AudioContext || window.webkitAudioContext;
      if (!Contexto) return;
      if (!audio) {
        audio = new Contexto();
        const vazio = audio.createBuffer(1, 1, 22050);
        const fonte = audio.createBufferSource();
        fonte.buffer = vazio;
        fonte.connect(audio.destination);
        fonte.start(0);
      }
      // no iOS o áudio também fica "interrupted" depois de bloquear a tela ou trocar de app
      if (audio.state !== 'running') audio.resume();
    } catch { /* sem áudio: o aviso visual e a vibração continuam */ }
  }

  function tocarBipes() {
    if (!bipeLigado || !audio) return;
    try {
      if (audio.state !== 'running') audio.resume();
      const inicio = audio.currentTime + 0.03;
      for (let i = 0; i < 3; i += 1) {
        const t = inicio + i * 0.28;
        const osc = audio.createOscillator();
        const ganho = audio.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        ganho.gain.setValueAtTime(0.0001, t);
        ganho.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
        ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        osc.connect(ganho);
        ganho.connect(audio.destination);
        osc.start(t);
        osc.stop(t + 0.18);
      }
    } catch { /* sem áudio */ }
  }

  async function pedirTelaAcesa() {
    if (pedindoTela) return; // dois pedidos ao mesmo tempo criariam duas travas e uma vazaria
    pedindoTela = true;
    try {
      if (!navigator.wakeLock || document.visibilityState !== 'visible' || morta) return;
      if (wake && !wake.released) return;
      wake = await navigator.wakeLock.request('screen');
      if (morta) soltarTela();
    } catch { /* o aparelho pode negar (economia de bateria): o treino segue normal */ } finally {
      pedindoTela = false;
    }
  }

  function soltarTela() {
    try { wake?.release(); } catch { /* já solto */ }
    wake = null;
  }

  // ---------- Folhas (menu e sumário) ----------

  function abrirFolha(...filhos) {
    const fechar = () => { fundo.remove(); folhas.delete(fundo); };
    const fundo = el('div', { class: 'fundo-modal', onclick: (e) => { if (e.target === fundo) fechar(); } },
      el('div', { class: 'modal treino-folha', role: 'dialog', 'aria-modal': 'true' }, filhos));
    folhas.add(fundo);
    document.body.append(fundo);
    return fechar;
  }

  function fecharFolhas() {
    for (const fundo of folhas) fundo.remove();
    folhas.clear();
  }

  function abrirMenu() {
    const fechar = abrirFolha(
      el('div', { class: 'pilha' },
        el('button', { class: 'botao', onclick: () => { fechar(); abrirSumario(); } }, 'Ver todos os exercícios'),
        el('button', { class: 'botao botao-primario', onclick: () => { fechar(); finalizar(); } }, 'Finalizar treino'),
        el('button', { class: 'botao botao-perigo', onclick: () => { fechar(); descartarTreino(); } }, 'Descartar treino'),
        el('button', { class: 'botao botao-fantasma', onclick: () => fechar() }, 'Fechar')));
  }

  function abrirSumario() {
    const fechar = abrirFolha(
      el('p', { class: 'treino-folha-titulo' }, 'Exercícios do treino'),
      el('div', { class: 'treino-sumario' }, treino.exercicios.map((item, i) => {
        const c = contarSeriesDoExercicio(item);
        const completo = c.total > 0 && c.feitas === c.total;
        return el('button', {
          class: `treino-sumario-item${i === pos.exercicio ? ' atual' : ''}${completo ? ' completo' : ''}`,
          onclick: () => { fechar(); irPara(i); },
        },
        el('span', { class: 'treino-sumario-numero' }, String(i + 1)),
        el('span', { class: 'treino-sumario-nome' }, item.nome),
        el('span', { class: 'muted tabular' }, `${c.feitas}/${c.total}`),
        completo ? icone('ok', 22) : null);
      })),
      el('button', { class: 'botao botao-fantasma botao-largo', onclick: () => fechar() }, 'Fechar'));
  }

  // ---------- Finalizar e descartar ----------

  async function finalizar() {
    fecharFolhas();
    confirmarDigitacao();
    const c = contarSeries(treino);
    // Sem nenhuma série marcada não há treino para contar no ano: o caminho é descartar.
    if (c.feitas === 0) {
      await descartarTreino();
      return;
    }
    let texto = 'Finalizar o treino?';
    if (c.naoFeitas > 0) {
      texto = `Ainda ${plural(c.naoFeitas, 'falta', 'faltam')} ${c.naoFeitas} ${plural(c.naoFeitas, 'série planejada', 'séries planejadas')} sem marcar. `
        + `${plural(c.naoFeitas, 'Ela será removida', 'Elas serão removidas')} do treino. Finalizar mesmo assim?`;
    }
    const ok = await ctx.confirmar(texto, { ok: 'Finalizar' });
    if (!ok || morta) return;
    const anterior = treino;
    const pronto = limparNaoFeitas(treino);
    pronto.status = 'finalizado';
    pronto.fim = util.agoraIso();
    treino = pronto;
    descanso = null;
    notaPendente = null;
    if (!(await salvar())) {
      // não gravou: o treino continua aberto (na tela e no banco) e dá para tocar em Finalizar de novo
      treino = anterior;
      desenharTudo();
      return;
    }
    try { treinos = await banco.listar('treinos'); } catch (erro) { console.error(erro); }
    if (morta) return;
    desenharResumo();
  }

  async function descartarTreino() {
    fecharFolhas();
    const ok = await ctx.confirmar('Descartar este treino? Ele não entra no histórico e não dá para desfazer.', {
      ok: 'Descartar', perigo: true,
    });
    if (!ok || morta) return;
    treino.status = 'descartado';
    treino.descartadoEm = util.agoraIso();
    descanso = null;
    notaPendente = null;
    await salvar();
    if (morta) return;
    ctx.navegar('hoje');
  }

  // ---------- Resumo ----------

  function desenharResumo() {
    pararRelogios();
    removerZoeira();
    document.body.classList.remove('treino-aberto');
    const minutos = regras.duracaoMinutos(treino);
    const volume = regras.volumeDoTreino(treino);
    const feitas = treino.exercicios.reduce((soma, item) => soma + regras.seriesValidas(item).length, 0);
    const ano = util.anoLocal(treino.fim);
    const numero = regras.treinosNoAno(treinos.some((t) => t.id === treino.id) ? treinos : [...treinos, treino], ano);
    const caixa = (rotulo, valor) => el('div', { class: 'cartao treino-resumo-caixa' },
      el('div', { class: 'rotulo' }, rotulo), el('div', { class: 'treino-resumo-valor tabular' }, valor));

    raiz.replaceChildren(el('div', { class: 'treino-tela treino-resumo' },
      el('div', { class: 'treino-resumo-topo' },
        icone('trofeu', 44),
        el('h1', { class: 'titulo-tela' }, 'Treino finalizado'),
        el('p', { class: 'muted' }, `${treino.fichaNome || 'Treino'} · ${util.formatarDataComDia(util.dataLocal(treino.fim))}`)),
      el('div', { class: 'grade-2' },
        caixa('Duração', formatarDuracao(minutos)),
        caixa('Volume', `${util.formatarKg(volume)} kg`),
        caixa('Séries feitas', String(feitas)),
        caixa('No ano', `Nº ${numero}`)),
      el('p', { class: 'treino-resumo-ano' }, `Treino nº ${numero} de ${ano}`),
      textoResumoDoDescanso(treino) ? el('p', { class: 'treino-resumo-descanso muted' }, textoResumoDoDescanso(treino)) : null,
      el('div', { class: 'secao' }, 'Exercícios'),
      el('div', { class: 'lista' }, treino.exercicios
        .map((item) => ({ item, validas: regras.seriesValidas(item) }))
        .filter(({ validas }) => validas.length)
        .map(({ item, validas }) => el('div', { class: 'treino-resumo-item' },
          el('div', { class: 'treino-resumo-nome' }, item.nome),
          el('div', { class: 'muted tabular' },
            textoDasSeries(validas.map((s) => ({ pesoKg: s.pesoKg, reps: s.reps })), emSegundos(item)))))),
      el('button', { class: 'botao botao-primario botao-largo treino-resumo-voltar', onclick: () => ctx.navegar('hoje') }, 'Voltar para Hoje')));
    window.scrollTo(0, 0);
  }

  // ---------- Fim ----------

  function pararRelogios() {
    if (intervalo) clearInterval(intervalo);
    intervalo = null;
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    document.removeEventListener('click', destravarAudio, true);
    document.removeEventListener('touchend', destravarAudio, true);
    soltarTela();
  }

  function encerrar() {
    morta = true;
    pararRelogios();
    removerZoeira();
    fecharFolhas();
    document.body.classList.remove('treino-aberto');
    try { audio?.close?.(); } catch { /* já fechado */ }
    audio = null;
  }

  return { iniciar, encerrar };
}
