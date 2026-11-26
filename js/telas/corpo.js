// Tela "Corpo" (#/corpo): fotos por data, comparação lado a lado e peso corporal.
// As fotos ficam só no IndexedDB do aparelho. Contrato de tela: ver o topo de site/js/app.js.

import { lerNumero } from './fichas-logica.js';

const POSES = [
  { id: 'frente', nome: 'Frente' },
  { id: 'lado', nome: 'Lado' },
  { id: 'costas', nome: 'Costas' },
];
const nomeDaPose = (id) => POSES.find((p) => p.id === id)?.nome ?? id;
const dataComAno = (ymd) => ymd.split('-').reverse().join('/');

let urls = [];
let visor = null;

function soltarUrls() {
  for (const u of urls) URL.revokeObjectURL(u);
  urls = [];
}

function urlDe(blob) {
  const u = URL.createObjectURL(blob);
  urls.push(u);
  return u;
}

async function desenhar(raiz, ctx) {
  const { el, icone, formatarKg } = ctx.util;
  let poseNova = 'frente';
  let poseComparar = 'frente';
  let antes = null; // data escolhida na comparação (null = padrão)
  let depois = null;
  let salvando = false;

  const area = el('div', {});
  raiz.append(
    el('h1', { class: 'titulo-tela' }, 'Corpo'),
    el('p', { class: 'subtitulo corpo-nota' }, 'As fotos ficam só neste iPhone, fora da galeria, e entram no backup.'),
    area);

  async function dados() {
    const fotos = await ctx.banco.listar('fotos');
    const medidas = (await ctx.banco.listar('medidas')).filter((m) => m.tipo === 'peso');
    return { fotos, medidas };
  }

  async function atualizar() {
    const { fotos, medidas } = await dados();
    soltarUrls();
    fecharVisor();
    area.replaceChildren(
      blocoNova(),
      blocoLista(fotos),
      blocoComparar(fotos),
      blocoPeso(medidas));
  }

  // ---- escolher pose (chips)
  function chipsDePose(atual, aoEscolher) {
    return el('div', { class: 'chips corpo-poses' }, POSES.map((p) => el('button', {
      class: 'chip', 'aria-pressed': String(atual === p.id), onclick: () => aoEscolher(p.id),
    }, p.nome)));
  }

  // ---- nova foto
  function blocoNova() {
    const entrada = el('input', {
      type: 'file', accept: 'image/*', class: 'corpo-arquivo', 'aria-hidden': 'true', tabindex: -1,
      onchange: async () => {
        const arquivo = entrada.files?.[0];
        entrada.value = '';
        if (!arquivo || salvando) return;
        salvando = true;
        const aviso = ctx.aviso('Salvando a foto…', 'info', { duracao: 0 });
        try {
          const { blob, largura, altura } = await ctx.util.reduzirImagem(arquivo, 1600);
          await ctx.banco.salvar('fotos', {
            id: ctx.util.novoId(), data: ctx.util.hoje(), pose: poseNova, blob, largura, altura, pesoCorporalKg: null, obs: '',
          });
          aviso.remove();
          ctx.aviso('Foto salva.', 'ok');
          salvando = false;
          await atualizar();
        } catch (erro) {
          aviso.remove();
          salvando = false;
          ctx.aviso(`Não consegui salvar a foto. ${erro?.message ?? ''}`.trim(), 'erro', { duracao: 5000 });
        }
      },
    });
    const caixa = el('div', { class: 'cartao' },
      el('div', { class: 'rotulo' }, 'Qual pose?'),
      chipsDePose(poseNova, (p) => { poseNova = p; caixa.replaceWith(blocoNova()); }),
      el('button', { class: 'botao botao-primario botao-largo corpo-tirar', onclick: () => entrada.click() },
        icone('foto', 20), 'Tirar ou escolher foto'),
      entrada);
    return caixa;
  }

  // ---- lista por data
  function blocoLista(fotos) {
    const grupos = new Map();
    for (const f of fotos) {
      if (!grupos.has(f.data)) grupos.set(f.data, []);
      grupos.get(f.data).push(f);
    }
    const datas = [...grupos.keys()].sort().reverse();
    const ordemPose = (f) => POSES.findIndex((p) => p.id === f.pose);
    const conteudo = datas.length
      ? datas.map((data) => {
        const doDia = grupos.get(data).sort((a, b) => ordemPose(a) - ordemPose(b));
        return el('div', { class: 'cartao' },
          el('div', { class: 'corpo-data' }, dataComAno(data)),
          el('div', { class: 'corpo-miniaturas' }, doDia.map((f) => el('button', {
            class: 'corpo-miniatura', 'aria-label': `Abrir foto ${nomeDaPose(f.pose)} de ${dataComAno(data)}`,
            onclick: () => abrirVisor(f),
          }, el('img', { src: urlDe(f.blob), alt: '', decoding: 'async' }), el('span', {}, nomeDaPose(f.pose))))));
      })
      : [el('div', { class: 'cartao vazio' }, icone('foto', 36), el('p', {}, 'Nenhuma foto ainda. Tire a primeira para acompanhar a evolução.'))];
    return el('div', {}, el('div', { class: 'secao' }, 'Fotos'), ...conteudo);
  }

  // ---- visor de uma foto
  function abrirVisor(foto) {
    fecharVisor();
    const obs = el('textarea', { rows: 3, maxlength: 400, placeholder: 'Observação (ex.: de jejum, luz da janela)' });
    obs.value = foto.obs ?? '';
    obs.addEventListener('change', async () => {
      foto.obs = obs.value.trim();
      await ctx.banco.salvar('fotos', foto);
      ctx.aviso('Salvo.', 'ok', { duracao: 1200 });
    });
    visor = el('div', { class: 'corpo-visor', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Foto do corpo' },
      el('div', { class: 'corpo-visor-topo' },
        el('div', {}, el('strong', {}, nomeDaPose(foto.pose)), ` · ${dataComAno(foto.data)}`),
        el('button', { class: 'botao botao-icone', 'aria-label': 'Fechar', onclick: fecharVisor }, icone('fechar', 22))),
      el('img', { class: 'corpo-visor-imagem', src: urlDe(foto.blob), alt: `Foto ${nomeDaPose(foto.pose)} de ${dataComAno(foto.data)}` }),
      el('div', { class: 'corpo-visor-base' },
        el('label', { class: 'campo' }, el('span', {}, 'Observação'), obs),
        el('button', {
          class: 'botao botao-perigo botao-largo',
          onclick: async () => {
            if (!(await ctx.confirmar('Apagar esta foto? Não dá para desfazer.', { ok: 'Apagar', perigo: true }))) return;
            await ctx.banco.apagar('fotos', foto.id);
            await atualizar();
          },
        }, icone('lixo', 20), 'Apagar foto')));
    document.body.append(visor);
  }

  // ---- comparar
  function blocoComparar(fotos) {
    return el('div', {}, el('div', { class: 'secao' }, 'Comparar'), caixaComparar(fotos));
  }

  function caixaComparar(fotos) {
    const doPose = fotos.filter((f) => f.pose === poseComparar);
    const porData = new Map();
    for (const f of doPose) porData.set(f.data, f); // a última de cada dia
    const datas = [...porData.keys()].sort();
    const caixa = el('div', { class: 'cartao' }, chipsDePose(poseComparar, (p) => {
      poseComparar = p; antes = null; depois = null;
      caixa.replaceWith(caixaComparar(fotos));
    }));
    if (datas.length < 2) {
      caixa.append(el('p', { class: 'muted corpo-aviso' }, `Para comparar, você precisa de fotos de "${nomeDaPose(poseComparar).toLowerCase()}" em duas datas diferentes.`));
    } else {
      if (!datas.includes(antes)) antes = datas[0];
      if (!datas.includes(depois)) depois = datas[datas.length - 1];
      const escolha = (rotulo, atual, aoMudar) => el('label', { class: 'campo corpo-campo-data' }, el('span', {}, rotulo),
        el('select', { onchange: (e) => aoMudar(e.target.value) },
          [...datas].reverse().map((d) => el('option', { value: d, selected: d === atual }, dataComAno(d)))));
      const lado = (data) => el('figure', { class: 'corpo-lado' },
        el('img', { src: urlDe(porData.get(data).blob), alt: `${nomeDaPose(poseComparar)} em ${dataComAno(data)}` }),
        el('figcaption', {}, dataComAno(data)));
      caixa.append(
        el('div', { class: 'grade-2 corpo-escolhas' },
          escolha('Antes', antes, (d) => { antes = d; caixa.replaceWith(caixaComparar(fotos)); }),
          escolha('Depois', depois, (d) => { depois = d; caixa.replaceWith(caixaComparar(fotos)); })),
        el('div', { class: 'grade-2' }, lado(antes), lado(depois)));
    }
    return caixa;
  }

  // ---- peso corporal
  function blocoPeso(medidas) {
    const recentes = [...medidas].sort((a, b) => (b.data + (b.criadoEm ?? '')).localeCompare(a.data + (a.criadoEm ?? ''))).slice(0, 8);
    const campo = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'Ex.: 82,4', autocomplete: 'off', 'aria-label': 'Peso corporal em kg' });
    const registrar = async () => {
      const valor = lerNumero(campo.value);
      if (valor === null || Number.isNaN(valor) || valor < 20 || valor > 400) {
        ctx.aviso('Digite o peso em kg, por exemplo 82,4.', 'erro');
        campo.focus();
        return;
      }
      await ctx.banco.salvar('medidas', { id: ctx.util.novoId(), data: ctx.util.hoje(), tipo: 'peso', valor, criadoEm: ctx.util.agoraIso() });
      ctx.aviso('Peso registrado.', 'ok');
      await atualizar();
    };
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') registrar(); });
    return el('div', {},
      el('div', { class: 'secao' }, 'Peso corporal'),
      el('div', { class: 'cartao' },
        el('div', { class: 'corpo-peso-form' }, campo, el('button', { class: 'botao botao-primario', onclick: registrar }, 'Registrar'))),
      recentes.length ? el('div', { class: 'lista corpo-pesos' }, recentes.map((m) => el('div', { class: 'item-lista' },
        el('span', { class: 'muted corpo-peso-data' }, dataComAno(m.data)),
        el('strong', { class: 'tabular' }, `${formatarKg(m.valor)} kg`),
        el('button', {
          class: 'botao botao-icone botao-fantasma corpo-peso-apagar', 'aria-label': `Apagar peso de ${dataComAno(m.data)}`,
          onclick: async () => {
            if (!(await ctx.confirmar(`Apagar o registro de ${formatarKg(m.valor)} kg?`, { ok: 'Apagar', perigo: true }))) return;
            await ctx.banco.apagar('medidas', m.id);
            await atualizar();
          },
        }, icone('lixo', 20))))) : null);
  }

  await atualizar();
}

function fecharVisor() {
  visor?.remove();
  visor = null;
}

export default {
  titulo: 'Corpo',
  aba: 'corpo',
  async render(raiz, ctx) {
    await desenhar(raiz, ctx);
  },
  desmontar() {
    fecharVisor();
    soltarUrls();
  },
};
