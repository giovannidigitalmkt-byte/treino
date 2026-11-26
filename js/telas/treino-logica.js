// Contas puras da tela "Treino ao vivo": sem DOM e sem banco. Tudo aqui tem teste em testes/treino.test.js.
//
// Formato do treino (ver regras.js): { id, fichaId, fichaNome, inicio, fim, status, exercicios: [
//   { exercicioId, nome, alvo: { series, repsMin, repsMax, descansoSeg }, series: [{ pesoKg, reps, tipo, feitaEm }] } ] }

import { ultimoRegistro, ultimoPesoMaximo } from '../regras.js';
import { formatarKg, formatarSeries } from '../util.js';

export const NOME_EXERCICIO_APAGADO = 'Exercício removido';

function inteiroPositivo(valor, padrao) {
  return Number.isFinite(valor) && valor > 0 ? Math.round(valor) : padrao;
}

/** Procura o exercício num Map, num array ou num objeto { id: exercício }. */
function buscarExercicio(exerciciosPorId, id) {
  if (!exerciciosPorId) return null;
  if (exerciciosPorId instanceof Map) return exerciciosPorId.get(id) ?? null;
  if (Array.isArray(exerciciosPorId)) return exerciciosPorId.find((e) => e && e.id === id) ?? null;
  return exerciciosPorId[id] ?? null;
}

/** 'B · Costas e bíceps' → 'Treino B'. Sem separador, usa o nome inteiro. */
export function rotuloDoTreino(fichaNome) {
  const nome = String(fichaNome ?? '').trim();
  if (!nome) return 'Treino';
  return `Treino ${nome.split(' · ')[0].trim()}`;
}

/**
 * Cria um treino novo a partir da ficha, já com as séries planejadas:
 * peso = maior peso da última vez (ou 0) e repetições = as da última vez na mesma posição (ou o topo da faixa).
 * Ficha sem itens gera treino sem exercícios.
 */
export function montarTreino(ficha, exerciciosPorId, treinosAnteriores, agoraIso, idNovo) {
  const exercicios = (ficha?.itens ?? []).map((item) => {
    const exercicio = buscarExercicio(exerciciosPorId, item.exercicioId);
    const repsMax = inteiroPositivo(item.repsMax, 10);
    const repsMin = Math.min(inteiroPositivo(item.repsMin, repsMax), repsMax);
    const alvo = {
      series: inteiroPositivo(item.series, 3),
      repsMin,
      repsMax,
      descansoSeg: Number.isFinite(item.descansoSeg) && item.descansoSeg >= 0 ? Math.round(item.descansoSeg) : null,
    };
    const ultimo = ultimoRegistro(treinosAnteriores, item.exercicioId);
    const peso = ultimoPesoMaximo(treinosAnteriores, item.exercicioId) ?? 0;
    const series = [];
    for (let i = 0; i < alvo.series; i += 1) {
      series.push({ pesoKg: peso, reps: ultimo?.series[i]?.reps ?? alvo.repsMax, tipo: 'valida', feitaEm: null });
    }
    return { exercicioId: item.exercicioId, nome: exercicio?.nome ?? NOME_EXERCICIO_APAGADO, alvo, series };
  });
  const fichaNome = [ficha?.nome, ficha?.titulo].filter(Boolean).join(' · ');
  return {
    id: idNovo,
    fichaId: ficha?.id ?? null,
    fichaNome,
    inicio: agoraIso,
    fim: null,
    status: 'aberto',
    exercicios,
  };
}

/**
 * Próxima série ainda não marcada, a partir da posição { exercicio, serie } (a própria série não conta).
 * Ordem da busca: o resto do mesmo exercício, as séries puladas antes dela, os exercícios seguintes e,
 * por último, os anteriores. Devolve { exercicio, serie } ou null quando tudo foi marcado.
 * Use serie: -1 para incluir a primeira série do exercício.
 */
export function proximaSerieAberta(treino, posicao = { exercicio: 0, serie: -1 }) {
  const exercicios = treino?.exercicios ?? [];
  if (!exercicios.length) return null;
  const atual = Math.min(Math.max(posicao?.exercicio ?? 0, 0), exercicios.length - 1);
  const serieAtual = Number.isFinite(posicao?.serie) ? posicao.serie : -1;
  const aberta = (e, s) => !exercicios[e].series[s]?.feitaEm;
  const procurar = (e, de, ate) => {
    for (let s = de; s < ate; s += 1) if (aberta(e, s)) return { exercicio: e, serie: s };
    return null;
  };
  const doMesmo = procurar(atual, serieAtual + 1, exercicios[atual].series.length)
    ?? procurar(atual, 0, Math.max(serieAtual, 0));
  if (doMesmo) return doMesmo;
  for (let e = atual + 1; e < exercicios.length; e += 1) {
    const achada = procurar(e, 0, exercicios[e].series.length);
    if (achada) return achada;
  }
  for (let e = 0; e < atual; e += 1) {
    const achada = procurar(e, 0, exercicios[e].series.length);
    if (achada) return achada;
  }
  return null;
}

/** Cópia do treino só com as séries marcadas (aquecimento marcado fica). O original não muda. */
export function limparNaoFeitas(treino) {
  return {
    ...treino,
    exercicios: (treino?.exercicios ?? []).map((item) => ({
      ...item,
      series: (item.series ?? []).filter((s) => s && s.feitaEm).map((s) => ({ ...s })),
    })),
  };
}

/** { total, feitas, naoFeitas } de todas as séries do treino (aquecimento incluso). */
export function contarSeries(treino) {
  let total = 0;
  let feitas = 0;
  for (const item of treino?.exercicios ?? []) {
    for (const s of item.series ?? []) {
      total += 1;
      if (s?.feitaEm) feitas += 1;
    }
  }
  return { total, feitas, naoFeitas: total - feitas };
}

/** Quantas séries do exercício já foram marcadas: { total, feitas }. */
export function contarSeriesDoExercicio(item) {
  const series = item?.series ?? [];
  return { total: series.length, feitas: series.filter((s) => s?.feitaEm).length };
}

/** Série nova no fim do exercício, copiando peso e repetições da última série (ou os valores do alvo). */
export function serieNova(item) {
  const ultima = item?.series?.[item.series.length - 1];
  return {
    pesoKg: ultima?.pesoKg ?? 0,
    reps: ultima?.reps ?? item?.alvo?.repsMax ?? 10,
    tipo: 'valida',
    feitaEm: null,
  };
}

/** Rótulo da primeira coluna: 'A' para aquecimento, senão o número entre as séries válidas (1, 2, 3…). */
export function rotuloDaSerie(series, indice) {
  if (series[indice]?.tipo === 'aquecimento') return 'A';
  let numero = 0;
  for (let i = 0; i <= indice; i += 1) if (series[i]?.tipo !== 'aquecimento') numero += 1;
  return String(numero);
}

/** Horário (ms) em que o descanso termina. Nunca antes de agora. */
export function fimDoDescanso(agoraMs, segundos) {
  return agoraMs + Math.max(0, Number(segundos) || 0) * 1000;
}

/** Segundos que faltam (inteiro, arredondado para cima), nunca negativos. */
export function segundosRestantes(fimMs, agoraMs) {
  return Math.max(0, Math.ceil((fimMs - agoraMs) / 1000));
}

/** Soma ou tira segundos do fim do descanso, sem deixar o fim ficar no passado. */
export function ajustarFimDoDescanso(fimMs, deltaSeg, agoraMs) {
  return Math.max(agoraMs, fimMs + deltaSeg * 1000);
}

/** Segundos → 'm:ss' ou 'h:mm:ss' (a partir de 1 hora). */
export function formatarRelogio(segundos) {
  const total = Math.max(0, Math.floor(Number(segundos) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Quanto tempo faz que o descanso terminou: '12 s' ou '1 min 05 s'. */
export function formatarAtraso(segundos) {
  const total = Math.max(0, Math.floor(Number(segundos) || 0));
  if (total < 60) return `${total} s`;
  return `${Math.floor(total / 60)} min ${String(total % 60).padStart(2, '0')} s`;
}

/** Minutos → '52 min' ou '1 h 05'. */
export function formatarDuracao(minutos) {
  if (!Number.isFinite(minutos)) return '–';
  if (minutos < 60) return `${minutos} min`;
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')}`;
}

/**
 * Lê o que ele digitou ('52,5', '52.5', ' 10 '). Devolve null quando não é um número válido e não negativo.
 * Com { inteiro: true } arredonda (repetições e segundos).
 */
export function interpretarNumero(texto, { inteiro = false } = {}) {
  const limpo = String(texto ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(limpo)) return null;
  const n = Number(limpo);
  if (!Number.isFinite(n)) return null;
  return inteiro ? Math.round(n) : Math.round(n * 100) / 100;
}

/** Séries [{pesoKg, reps}] em texto. Exercício medido em segundos mostra '45 s · 40 s'. */
export function textoDasSeries(series, emSegundos = false) {
  if (!emSegundos) return formatarSeries(series);
  return (series ?? []).map((s) => (s.pesoKg > 0 ? `${formatarKg(s.pesoKg)} kg × ${s.reps} s` : `${s.reps} s`)).join(' · ');
}
