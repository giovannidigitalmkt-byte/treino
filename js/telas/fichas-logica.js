// Contas puras das telas Fichas e Exercícios (sem DOM, sem banco). Testes em testes/fichas.test.js.

import { formatarCronometro } from '../util.js';

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Próximo nome livre de ficha: A, B, C… pulando as usadas. Passou do Z, vira "Ficha 27", "Ficha 28"… */
export function proximaLetra(fichas) {
  const usadas = new Set((fichas ?? []).map((f) => String(f?.nome ?? '').trim()));
  const livre = LETRAS.find((letra) => !usadas.has(letra));
  if (livre) return livre;
  let n = 27;
  while (usadas.has(`Ficha ${n}`)) n += 1;
  return `Ficha ${n}`;
}

/** Devolve uma cópia da lista com o item de `de` movido para `para`. Fora do limite, devolve a cópia sem mudar. */
export function mover(lista, de, para) {
  const copia = [...(lista ?? [])];
  const valido = (i) => Number.isInteger(i) && i >= 0 && i < copia.length;
  if (!valido(de) || !valido(para) || de === para) return copia;
  const [item] = copia.splice(de, 1);
  copia.splice(para, 0, item);
  return copia;
}

/** Item novo de ficha. Exercício medido em segundos (prancha) vira 3 × 30–60 s; os demais, 3 × 8–12. */
export function novoItem(exercicioId, catalogoItem, descansoPadraoSeg = 90) {
  const segundos = catalogoItem?.medida === 'segundos';
  const descanso = Number.isFinite(descansoPadraoSeg) && descansoPadraoSeg >= 0 ? descansoPadraoSeg : 90;
  return {
    exercicioId,
    series: 3,
    repsMin: segundos ? 30 : 8,
    repsMax: segundos ? 60 : 12,
    descansoSeg: descanso,
    obs: '',
  };
}

/** "3 × 8–12 · descanso 1:30". Em segundos: "3 × 30–60 s · descanso 1:30". */
export function textoAlvo(item, medida = 'reps') {
  const series = Number.isFinite(item?.series) ? item.series : 3;
  const min = item?.repsMin;
  const max = item?.repsMax;
  const unidade = medida === 'segundos' ? ' s' : '';
  let faixa;
  if (Number.isFinite(min) && Number.isFinite(max) && min !== max) faixa = `${min}–${max}`;
  else faixa = String(Number.isFinite(max) ? max : Number.isFinite(min) ? min : '–');
  const descanso = Number.isFinite(item?.descansoSeg) ? item.descansoSeg : 0;
  const parteDescanso = descanso > 0 ? `descanso ${formatarCronometro(descanso)}` : 'sem descanso';
  return `${series} × ${faixa}${unidade} · ${parteDescanso}`;
}

/** Texto sem acento e em minúsculas, para busca. */
export function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Filtra itens { nome, grupo } por texto (sem acento) e por grupo muscular (null = todos). */
export function filtrar(lista, texto, grupo) {
  const alvo = normalizar(texto);
  return (lista ?? []).filter((x) => (!grupo || x.grupo === grupo) && (!alvo || normalizar(x.nome).includes(alvo)));
}

/** Nome para a cópia de um exercício: "Leg press" → "Leg press (2)", pulando os já usados. */
export function nomeParaCopia(nome, nomesExistentes) {
  const base = String(nome ?? '').replace(/\s*\(\d+\)\s*$/, '').trim();
  const usados = new Set(nomesExistentes ?? []);
  let n = 2;
  while (usados.has(`${base} (${n})`)) n += 1;
  return `${base} (${n})`;
}

/** Lê número digitado ("52,5" ou "52.5"). Vazio → null; inválido → NaN. */
export function lerNumero(texto) {
  const limpo = String(texto ?? '').trim().replace(',', '.');
  if (limpo === '') return null;
  if (!/^\d+(\.\d+)?$/.test(limpo)) return NaN;
  return Number(limpo);
}
