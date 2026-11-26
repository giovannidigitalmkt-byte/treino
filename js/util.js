// Utilitários compartilhados: datas no fuso de São Paulo, números em pt-BR,
// construção de elementos, ícones e redução de foto.
// Arquivo comum: só o chat principal edita. As telas importam daqui.

export const FUSO = 'America/Sao_Paulo';

/** Versão do app (scripts/publicar.sh mantém igual à VERSAO do sw.js). */
export const VERSAO_APP = '2026.11.26-2022';

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const formatoPartes = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function comoData(momento) {
  return momento instanceof Date ? momento : new Date(momento);
}

function partes(momento) {
  const p = {};
  for (const { type, value } of formatoPartes.formatToParts(comoData(momento))) p[type] = value;
  return p;
}

/** Momento (ISO ou Date) → 'AAAA-MM-DD' no fuso de São Paulo. */
export function dataLocal(momento) {
  const p = partes(momento);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Momento (ISO ou Date) → 'HH:MM' no fuso de São Paulo. */
export function horaLocal(momento) {
  const p = partes(momento);
  return `${p.hour}:${p.minute}`;
}

/** Ano (número) do momento no fuso de São Paulo. */
export function anoLocal(momento) {
  return Number(dataLocal(momento).slice(0, 4));
}

/** Data de hoje 'AAAA-MM-DD' no fuso de São Paulo. */
export function hoje() {
  return dataLocal(new Date());
}

function separar(ymd) {
  const [a, m, d] = ymd.split('-').map(Number);
  return { a, m, d };
}

/** 0 = domingo … 6 = sábado, para uma data 'AAAA-MM-DD'. */
export function diaDaSemana(ymd) {
  const { a, m, d } = separar(ymd);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

/** Dias de calendário de A até B (B − A), datas 'AAAA-MM-DD'. */
export function diasEntre(ymdA, ymdB) {
  const A = separar(ymdA);
  const B = separar(ymdB);
  return Math.round((Date.UTC(B.a, B.m - 1, B.d) - Date.UTC(A.a, A.m - 1, A.d)) / 86400000);
}

/** '2026-11-24' → '24/11' */
export function formatarDataCurta(ymd) {
  const { m, d } = separar(ymd);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** '2026-11-24' → 'ter, 24/11' */
export function formatarDataComDia(ymd) {
  return `${DIAS_CURTOS[diaDaSemana(ymd)]}, ${formatarDataCurta(ymd)}`;
}

/** '2026-11-26' → 'Quinta, 26 de novembro'; dia 1 vira '1º'. */
export function formatarDataLonga(ymd) {
  const { m, d } = separar(ymd);
  return `${DIAS_LONGOS[diaDaSemana(ymd)]}, ${d === 1 ? '1º' : d} de ${MESES[m - 1]}`;
}

/** 0 → 'hoje', 1 → 'ontem', n → 'há n dias' */
export function textoDiasAtras(n) {
  if (n <= 0) return 'hoje';
  if (n === 1) return 'ontem';
  return `há ${n} dias`;
}

/** 52.5 → '52,5'; 50 → '50'; 1250 → '1.250'; vazio → '–' */
export function formatarKg(n) {
  if (n == null || !Number.isFinite(n)) return '–';
  return (Math.round(n * 100) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

/** Séries [{pesoKg, reps}] → '50 kg × 10 · 10 · 9' (mesmo peso) ou '50 kg × 10 · 52,5 kg × 8'. */
export function formatarSeries(series) {
  if (!series || series.length === 0) return '';
  const pesos = new Set(series.map((s) => s.pesoKg));
  if (pesos.size === 1) return `${formatarKg(series[0].pesoKg)} kg × ${series.map((s) => s.reps).join(' · ')}`;
  return series.map((s) => `${formatarKg(s.pesoKg)} kg × ${s.reps}`).join(' · ');
}

/** Segundos → 'm:ss' */
export function formatarCronometro(segundos) {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Bytes → '850 KB' ou '12,4 MB' */
export function tamanhoLegivel(bytes) {
  if (!Number.isFinite(bytes)) return '–';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

export function novoId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function agoraIso() {
  return new Date().toISOString();
}

/**
 * Cria um elemento. Texto sempre entra como texto, nunca como HTML.
 *   el('button', { class: 'botao', onclick: salvar }, 'Salvar')
 * Atributo com valor null/false é ignorado; funções em "on…" viram ouvintes.
 */
export function el(tag, atributos = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [chave, valor] of Object.entries(atributos ?? {})) {
    if (valor == null || valor === false) continue;
    if (chave === 'class') no.className = valor;
    else if (chave === 'style' && typeof valor === 'object') Object.assign(no.style, valor);
    else if (chave.startsWith('on') && typeof valor === 'function') no.addEventListener(chave.slice(2).toLowerCase(), valor);
    else if (chave in no && typeof valor !== 'string') no[chave] = valor;
    else no.setAttribute(chave, valor === true ? '' : String(valor));
  }
  for (const filho of filhos.flat(Infinity)) {
    if (filho == null || filho === false) continue;
    no.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return no;
}

const ICONES = {
  hoje: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/>',
  fichas: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  exercicios: '<path d="M2.5 12h19"/><path d="M5.5 8.5v7M8.5 6v12M15.5 6v12M18.5 8.5v7"/>',
  corpo: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  voltar: '<path d="m15 5-7 7 7 7"/>',
  seta: '<path d="m9 5 7 7-7 7"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
  circulo: '<circle cx="12" cy="12" r="9"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  lixo: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  foto: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 8"/>',
  ajuste: '<path d="M6 4v16M12 4v16M18 4v16"/><circle cx="6" cy="9" r="2"/><circle cx="12" cy="15" r="2"/><circle cx="18" cy="7" r="2"/>',
  ampulheta: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  subir: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  aviso: '<path d="M12 3 22 21H2z"/><path d="M12 10v5M12 18h.01"/>',
  trofeu: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  pausa: '<path d="M8 4v16M16 4v16"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
};

export const NOMES_ICONES = Object.keys(ICONES);

/** Ícone de traço (24×24) que herda a cor do texto. Nome desconhecido vira círculo. */
export function icone(nome, tamanho = 22) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const atributos = {
    viewBox: '0 0 24 24', width: tamanho, height: tamanho, fill: 'none', stroke: 'currentColor',
    'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  };
  for (const [k, v] of Object.entries(atributos)) svg.setAttribute(k, String(v));
  svg.innerHTML = ICONES[nome] ?? ICONES.circulo;
  return svg;
}

/** Reduz uma foto (File ou Blob) para JPEG com o lado maior ≤ ladoMaior. */
export async function reduzirImagem(arquivo, ladoMaior = 1600, qualidade = 0.85) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error('Não consegui abrir a imagem.'));
      i.src = url;
    });
    const escala = Math.min(1, ladoMaior / Math.max(img.naturalWidth, img.naturalHeight));
    const largura = Math.round(img.naturalWidth * escala);
    const altura = Math.round(img.naturalHeight * escala);
    const canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = altura;
    canvas.getContext('2d').drawImage(img, 0, 0, largura, altura);
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', qualidade));
    if (!blob) throw new Error('Não consegui gerar a imagem reduzida.');
    return { blob, largura, altura };
  } finally {
    URL.revokeObjectURL(url);
  }
}
