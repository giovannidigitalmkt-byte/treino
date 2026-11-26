// Regras do app: contas puras, sem tela e sem banco. Tudo aqui tem teste em testes/regras.test.js.
// Arquivo comum: só o chat principal edita.
//
// Formato de um treino (store "treinos"):
//   { id, fichaId, fichaNome, inicio, fim, status: 'aberto'|'finalizado'|'descartado',
//     exercicios: [{ exercicioId, nome, series: [{ pesoKg, reps, tipo: 'valida'|'aquecimento', feitaEm }] }] }
// Uma série só conta quando foi marcada (feitaEm preenchido), é válida e tem repetição.
// Um treino só conta quando está finalizado, e conta no ano da data em que terminou (fuso de São Paulo).

import { dataLocal, diasEntre } from './util.js';

export const INCREMENTO_PADRAO_KG = 2.5;

/** Só os treinos finalizados. */
export function finalizados(treinos) {
  return (treinos ?? []).filter((t) => t && t.status === 'finalizado' && t.fim);
}

/** Finalizados do mais recente para o mais antigo. */
export function ordenarRecentes(treinos) {
  return finalizados(treinos).sort((a, b) => Date.parse(b.fim) - Date.parse(a.fim));
}

/** Quantos treinos finalizados no ano (fuso de São Paulo). */
export function treinosNoAno(treinos, ano) {
  return finalizados(treinos).filter((t) => Number(dataLocal(t.fim).slice(0, 4)) === ano).length;
}

/** { treino, data: 'AAAA-MM-DD', diasAtras } do último treino finalizado, ou null. */
export function ultimoTreino(treinos, agora = new Date()) {
  const [treino] = ordenarRecentes(treinos);
  if (!treino) return null;
  const data = dataLocal(treino.fim);
  return { treino, data, diasAtras: diasEntre(data, dataLocal(agora)) };
}

/** Séries que contam de um exercício do treino: marcadas, válidas e com repetição. */
export function seriesValidas(itemDoTreino) {
  return (itemDoTreino?.series ?? []).filter((s) => s
    && s.tipo !== 'aquecimento'
    && s.feitaEm
    && Number.isFinite(s.pesoKg)
    && Number.isFinite(s.reps)
    && s.reps > 0);
}

/**
 * Histórico de um exercício (do mais recente para o mais antigo), só com treinos em que ele teve série válida:
 * [{ treinoId, data, fim, series: [{ pesoKg, reps }] }]
 */
export function historicoDoExercicio(treinos, exercicioId) {
  const saida = [];
  for (const treino of ordenarRecentes(treinos)) {
    const series = (treino.exercicios ?? [])
      .filter((item) => item.exercicioId === exercicioId)
      .flatMap((item) => seriesValidas(item));
    if (series.length) {
      saida.push({
        treinoId: treino.id,
        data: dataLocal(treino.fim),
        fim: treino.fim,
        series: series.map((s) => ({ pesoKg: s.pesoKg, reps: s.reps })),
      });
    }
  }
  return saida;
}

/** A última vez que o exercício teve série válida, ou null. */
export function ultimoRegistro(treinos, exercicioId) {
  return historicoDoExercicio(treinos, exercicioId)[0] ?? null;
}

/** Maior peso válido da última vez (o "último peso" do aparelho), ou null. */
export function ultimoPesoMaximo(treinos, exercicioId) {
  const registro = ultimoRegistro(treinos, exercicioId);
  return registro ? Math.max(...registro.series.map((s) => s.pesoKg)) : null;
}

/** Fichas no rodízio (ativa !== false), na ordem. */
export function fichasAtivas(fichas) {
  return (fichas ?? []).filter((f) => f && f.ativa !== false).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
}

/** Próxima ficha do rodízio A → B → C → A, ou null sem fichas. */
export function proximaFicha(fichas, treinos) {
  const ativas = fichasAtivas(fichas);
  if (!ativas.length) return null;
  const ultimo = ordenarRecentes(treinos).find((t) => t.fichaId);
  if (!ultimo) return ativas[0];
  const posicao = ativas.findIndex((f) => f.id === ultimo.fichaId);
  if (posicao >= 0) return ativas[(posicao + 1) % ativas.length];
  const usada = (fichas ?? []).find((f) => f && f.id === ultimo.fichaId);
  if (usada) return ativas.find((f) => (f.ordem ?? 0) > (usada.ordem ?? 0)) ?? ativas[0];
  return ativas[0];
}

/**
 * Sugere subir a carga quando TODAS as séries válidas bateram o topo da faixa (repsMax)
 * nas 2 últimas vezes. Devolve { pesoKg, de, motivo } ou null.
 */
export function sugestaoDeCarga(treinos, exercicioId, repsMax, incrementoKg = INCREMENTO_PADRAO_KG) {
  if (!Number.isFinite(repsMax) || repsMax <= 0) return null;
  const [ultima, penultima] = historicoDoExercicio(treinos, exercicioId);
  if (!ultima || !penultima) return null;
  const bateuTopo = (sessao) => sessao.series.every((s) => s.reps >= repsMax);
  if (!bateuTopo(ultima) || !bateuTopo(penultima)) return null;
  const de = Math.max(...ultima.series.map((s) => s.pesoKg));
  const incremento = Number.isFinite(incrementoKg) && incrementoKg > 0 ? incrementoKg : INCREMENTO_PADRAO_KG;
  return {
    pesoKg: Math.round((de + incremento) * 100) / 100,
    de,
    motivo: `Você fez ${repsMax} repetições ou mais em todas as séries nas 2 últimas vezes.`,
  };
}

/** Soma de peso × repetições das séries válidas do treino. */
export function volumeDoTreino(treino) {
  return (treino?.exercicios ?? [])
    .flatMap((item) => seriesValidas(item))
    .reduce((soma, s) => soma + s.pesoKg * s.reps, 0);
}

/** Duração do treino em minutos (arredondada), ou null se não terminou. */
export function duracaoMinutos(treino) {
  if (!treino?.inicio || !treino?.fim) return null;
  return Math.max(0, Math.round((Date.parse(treino.fim) - Date.parse(treino.inicio)) / 60000));
}

/** Data 'AAAA-MM-DD' da última vez que a ficha foi feita (treino finalizado), ou null. */
export function ultimaVezDaFicha(treinos, fichaId) {
  const treino = ordenarRecentes(treinos).find((t) => t.fichaId === fichaId);
  return treino ? dataLocal(treino.fim) : null;
}

/** Duração estimada da ficha em minutos, em múltiplos de 5: cada série ≈ 40 s de execução + o descanso. */
export function estimativaMinutos(ficha, descansoPadraoSeg = 90) {
  const segundos = (ficha?.itens ?? []).reduce((soma, item) => {
    const series = Number.isFinite(item.series) && item.series > 0 ? item.series : 3;
    const descanso = Number.isFinite(item.descansoSeg) && item.descansoSeg >= 0 ? item.descansoSeg : descansoPadraoSeg;
    return soma + series * (40 + descanso);
  }, 0);
  if (!segundos) return 0;
  return Math.max(5, Math.round(segundos / 60 / 5) * 5);
}

/** Pede backup quando nunca houve um ou quando o último tem 7 dias ou mais. */
export function precisaBackup(ultimoBackupIso, agora = new Date(), dias = 7) {
  if (!ultimoBackupIso) return true;
  return diasEntre(dataLocal(ultimoBackupIso), dataLocal(agora)) >= dias;
}
