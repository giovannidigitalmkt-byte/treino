// Zoeira do descanso: fases do tempo extra, frases, sorteio sem repetir, resumo e o desenho do cartão.
// As contas são puras (rodam no terminal). O DOM só é tocado dentro das funções de desenho, chamadas pela tela.

/** Até quantos segundos de tempo extra ainda é "no tempo certo". */
export const LIMITE_TEMPO_CERTO_SEG = 15;
/** Folga mínima entre um limite e o seguinte, para a ordem ficar crescente mesmo com descanso curto. */
const FOLGA_MINIMA_SEG = 5;

/**
 * Limites do tempo extra, em segundos, para um descanso planejado de D segundos:
 * { certo, pouco, bastante } = fim das fases 1, 2 e 3 (acima de "bastante" é a fase 4).
 * Fase 1 até 15 s; fase 2 até 50% de D; fase 3 até 100% de D. Sempre em ordem estritamente crescente:
 * com D curto (20 s) ficam 15, 20 e 25 s, e a fase 2 nunca começa antes de 15 s.
 */
export function limitesDasFases(descansoSeg) {
  const d = Number.isFinite(Number(descansoSeg)) && Number(descansoSeg) > 0 ? Number(descansoSeg) : 0;
  const certo = LIMITE_TEMPO_CERTO_SEG;
  const pouco = Math.max(d / 2, certo + FOLGA_MINIMA_SEG);
  const bastante = Math.max(d, pouco + FOLGA_MINIMA_SEG);
  return { certo, pouco, bastante };
}

/** Fase (1 a 4) do tempo extra: 1 no tempo certo, 2 passou um pouco, 3 passou bastante, 4 passou do dobro. */
export function faseDoDescanso(extraSeg, descansoSeg) {
  const extra = Number.isFinite(Number(extraSeg)) ? Number(extraSeg) : 0;
  const { certo, pouco, bastante } = limitesDasFases(descansoSeg);
  if (extra <= certo) return 1;
  if (extra <= pouco) return 2;
  if (extra <= bastante) return 3;
  return 4;
}

/** Frases por fase: título grande e linha menor. Zoeira só da demora; nada sobre corpo, peso ou aparência. */
export const FRASES = {
  1: [
    { titulo: 'Meus parabéns, monstro!', linha: 'Descanso cravado.' },
    { titulo: 'Relógio suíço!', linha: 'Voltou na hora exata.' },
    { titulo: 'É assim que se treina', linha: 'Descanso na medida.' },
    { titulo: 'Monstro não enrola', linha: 'Descansou e voltou.' },
    { titulo: 'Cronometrado, hein?', linha: 'Nem um segundo a mais.' },
    { titulo: 'Bora, máquina!', linha: 'Pausa certinha, ferro na mão.' },
  ],
  2: [
    { titulo: 'Tá confortável aí, hein?', linha: 'O banco não é sofá.' },
    { titulo: 'Já ia pedir um café?', linha: 'Mas voltou a tempo, vai.' },
    { titulo: 'Deu uma espiadinha no celular?', linha: 'Só uma, né?' },
    { titulo: 'Uns segundinhos a mais', linha: 'O ferro viu.' },
    { titulo: 'Respira, mas não se acomoda', linha: 'Bora que o tempo é curto.' },
    { titulo: 'Tá fazendo hora?', linha: 'O ferro não vai embora.' },
  ],
  3: [
    { titulo: 'Frango dorminhoco', linha: 'Cochilou no aparelho?' },
    { titulo: 'Tá de férias, é?', linha: 'O descanso acabou faz tempo.' },
    { titulo: 'Quer um travesseiro?', linha: 'Posso trazer a coberta.' },
    { titulo: 'Esqueceu que estava treinando?', linha: 'Tem série esperando.' },
    { titulo: 'Isso é academia, não spa', linha: 'Hora de levantar.' },
    { titulo: 'Dormiu no ponto', linha: 'Até o halter bocejou.' },
  ],
  4: [
    { titulo: 'Acorda, frango!', linha: 'O ferro tá com saudade.' },
    { titulo: 'Voltou do Instagram?', linha: 'O feed não vai a lugar nenhum.' },
    { titulo: 'Já virou morador do banco?', linha: 'Vai pagar condomínio.' },
    { titulo: 'Foi comprar o ferro?', linha: 'Demorou, hein.' },
    { titulo: 'O descanso virou soneca', linha: 'E a soneca virou novela.' },
    { titulo: 'Alô, tem alguém aí?', linha: 'A série já mandou mensagem.' },
    { titulo: 'Saco de vacilo, acorda!', linha: 'Até o ferro cansou de esperar.' }, // frase dele, 26/11
  ],
};

const limitarFase = (fase) => Math.min(4, Math.max(1, Math.round(Number(fase)) || 1));

/**
 * Sorteia uma frase da fase sem repetir enquanto houver outra livre.
 * `usadas` é { 1: [índices], 2: [...], ... } do treino; devolve { indice, frase, usadas } com o estado novo
 * (não mexe no que entrou). Quando as frases da fase acabam, recomeça o ciclo sem repetir a última sorteada.
 */
export function sortearFrase(fase, usadas = {}, aleatorio = Math.random) {
  const f = limitarFase(fase);
  const lista = FRASES[f];
  const jaUsadas = (Array.isArray(usadas?.[f]) ? usadas[f] : []).filter((i) => Number.isInteger(i) && i >= 0 && i < lista.length);
  const todos = lista.map((_, i) => i);
  let ciclo = jaUsadas;
  let livres = todos.filter((i) => !jaUsadas.includes(i));
  if (!livres.length) {
    const ultimo = jaUsadas[jaUsadas.length - 1];
    ciclo = [];
    livres = lista.length > 1 ? todos.filter((i) => i !== ultimo) : todos;
  }
  const r = Number(aleatorio());
  const posicao = Math.min(livres.length - 1, Math.max(0, Math.floor((Number.isFinite(r) ? r : 0) * livres.length)));
  const indice = livres[posicao];
  return { indice, frase: lista[indice], usadas: { ...usadas, [f]: [...ciclo, indice] } };
}

/** { certos, total } das séries feitas que têm nota de descanso. `certos` = fase 1 (no tempo certo). */
export function resumoDoDescanso(treino) {
  let certos = 0;
  let total = 0;
  for (const item of treino?.exercicios ?? []) {
    for (const s of item?.series ?? []) {
      const fase = s?.descansoAntes?.fase;
      if (!s?.feitaEm || !Number.isInteger(fase) || fase < 1 || fase > 4) continue;
      total += 1;
      if (fase === 1) certos += 1;
    }
  }
  return { certos, total };
}

/** "Descanso no tempo certo em 12 de 16 séries", ou null quando nenhuma série tem nota. */
export function textoResumoDoDescanso(treino) {
  const { certos, total } = resumoDoDescanso(treino);
  if (!total) return null;
  return `Descanso no tempo certo em ${certos} de ${total} ${total === 1 ? 'série' : 'séries'}`;
}

// ---------- Desenho (só roda na tela) ----------

const NS = 'http://www.w3.org/2000/svg';

// Mesmo traço dos ícones do app (24 × 24, linha de 2, pontas redondas, cor da letra).
const FORMAS = {
  1: [['path', { d: 'M8 4h8v5a4 4 0 0 1-8 0z' }], ['path', { d: 'M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6' }]], // troféu
  2: [['path', { d: 'M7 11V7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v4' }], // poltrona
    ['path', { d: 'M4 11h2.5a1 1 0 0 1 1 1v3h9v-3a1 1 0 0 1 1-1H20a1 1 0 0 1 1 1v6H3v-6a1 1 0 0 1 1-1z' }],
    ['path', { d: 'M6 17v3M18 17v3' }]],
  3: [['path', { d: 'M3 13h5l-5 6h5' }], ['path', { d: 'M12 5h7l-7 8h7' }]], // zzz
  4: [['circle', { cx: 12, cy: 13, r: 7 }], ['path', { d: 'M12 10v3l2 1.5' }], // despertador
    ['path', { d: 'M5 3 2 6M19 3l3 3M7 20l-1.5 2M17 20l1.5 2' }]],
};

/** Ícone SVG da fase (troféu, poltrona, zzz, despertador), desenhado com createElementNS. */
export function iconeDaFase(fase, tamanho = 36) {
  const svg = document.createElementNS(NS, 'svg');
  const base = {
    viewBox: '0 0 24 24', width: tamanho, height: tamanho, fill: 'none', stroke: 'currentColor',
    'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'zoeira-icone-svg',
  };
  for (const [k, v] of Object.entries(base)) svg.setAttribute(k, String(v));
  for (const [tag, atributos] of FORMAS[limitarFase(fase)]) {
    const forma = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(atributos)) forma.setAttribute(k, String(v));
    svg.append(forma);
  }
  return svg;
}

/** Camada com o cartão da zoeira (ainda fora da tela). Texto sempre por textContent. */
export function criarCartaoZoeira(fase, frase) {
  const f = limitarFase(fase);
  const titulo = document.createElement('div');
  titulo.className = 'zoeira-titulo';
  titulo.textContent = frase.titulo;
  const linha = document.createElement('div');
  linha.className = 'zoeira-linha';
  linha.textContent = frase.linha;
  const texto = document.createElement('div');
  texto.className = 'zoeira-texto';
  texto.append(titulo, linha);
  const icone = document.createElement('div');
  icone.className = 'zoeira-icone';
  icone.append(iconeDaFase(f));
  const cartao = document.createElement('div');
  cartao.className = `zoeira-cartao zoeira-fase-${f}`;
  cartao.append(icone, texto);
  const camada = document.createElement('div');
  camada.className = 'zoeira-camada';
  camada.setAttribute('role', 'status');
  camada.setAttribute('aria-live', 'polite');
  camada.append(cartao);
  return camada;
}
