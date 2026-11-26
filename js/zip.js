// Zip mínimo, sem dependência: monta e lê arquivos .zip no método "store" (sem compressão),
// com CRC-32 e nomes em UTF-8 (flag 0x0800). Conta pura sobre Uint8Array, sem DOM, Blob nem banco:
// por isso roda e é testado no terminal (testes/backup.test.js). Dono: agente de telas 1.
//
// Formato (tudo em little-endian):
//   [cabeçalho local + nome + dados] × N  →  [diretório central] × N  →  [fim do diretório central]

const ASSINATURA_LOCAL = 0x04034b50;
const ASSINATURA_CENTRAL = 0x02014b50;
const ASSINATURA_FIM = 0x06054b50;
const FLAG_UTF8 = 0x0800;
const VERSAO_ZIP = 20;
const TAMANHO_FIM = 22;
const MAX_ZIP32 = 0xffffffff;

// ---------- CRC-32 ----------

const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1;
    tabela[n] = c >>> 0;
  }
  return tabela;
})();

/** CRC-32 (o mesmo do zip) de bytes; devolve número sem sinal. crc32 de "123456789" = 0xCBF43926. */
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = TABELA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---------- UTF-8 (próprio, porque o motor do terminal não tem TextEncoder) ----------

/** Texto → bytes UTF-8. */
export function textoParaBytes(texto) {
  const saida = [];
  for (const simbolo of String(texto)) {
    let p = simbolo.codePointAt(0);
    if (p >= 0xd800 && p <= 0xdfff) p = 0xfffd; // metade de par solto vira "�"
    if (p < 0x80) saida.push(p);
    else if (p < 0x800) saida.push(0xc0 | (p >> 6), 0x80 | (p & 63));
    else if (p < 0x10000) saida.push(0xe0 | (p >> 12), 0x80 | ((p >> 6) & 63), 0x80 | (p & 63));
    else saida.push(0xf0 | (p >> 18), 0x80 | ((p >> 12) & 63), 0x80 | ((p >> 6) & 63), 0x80 | (p & 63));
  }
  return Uint8Array.from(saida);
}

/** Bytes UTF-8 → texto. Sequência inválida vira "�", sem quebrar. */
export function bytesParaTexto(bytes) {
  const pedacos = [];
  let atual = '';
  let i = 0;
  const n = bytes.length;
  const continuacao = (j) => j < n && (bytes[j] & 0xc0) === 0x80;
  while (i < n) {
    const b = bytes[i];
    let p = 0xfffd;
    let tamanho = 1;
    if (b < 0x80) {
      p = b;
    } else if (b >= 0xc2 && b < 0xe0 && continuacao(i + 1)) {
      p = ((b & 0x1f) << 6) | (bytes[i + 1] & 63);
      tamanho = 2;
    } else if (b >= 0xe0 && b < 0xf0 && continuacao(i + 1) && continuacao(i + 2)) {
      const c = ((b & 0x0f) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63);
      if (c >= 0x800 && !(c >= 0xd800 && c <= 0xdfff)) { p = c; tamanho = 3; }
    } else if (b >= 0xf0 && b < 0xf5 && continuacao(i + 1) && continuacao(i + 2) && continuacao(i + 3)) {
      const c = ((b & 0x07) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63);
      if (c >= 0x10000 && c <= 0x10ffff) { p = c; tamanho = 4; }
    }
    atual += String.fromCodePoint(p);
    i += tamanho;
    if (atual.length > 8192) { pedacos.push(atual); atual = ''; }
  }
  pedacos.push(atual);
  return pedacos.join('');
}

// ---------- Montar ----------

function dataHoraDos(data) {
  const ano = Math.min(2107, Math.max(1980, data.getUTCFullYear()));
  const dia = ((ano - 1980) << 9) | ((data.getUTCMonth() + 1) << 5) | data.getUTCDate();
  const hora = (data.getUTCHours() << 11) | (data.getUTCMinutes() << 5) | (data.getUTCSeconds() >> 1);
  return { dia, hora };
}

/**
 * Entradas [{ nome, bytes }] → Uint8Array com o .zip (método store).
 * `data` (Date) vira a data de cada arquivo; o padrão é agora.
 */
export function montarZip(entradas, data = new Date()) {
  const { dia, hora } = dataHoraDos(data);
  const prontas = entradas.map(({ nome, bytes }) => {
    const nomeBytes = textoParaBytes(nome);
    if (nomeBytes.length > 0xffff) throw new Error('Nome de arquivo grande demais para o zip.');
    return { nomeBytes, bytes, crc: crc32(bytes) };
  });
  if (prontas.length > 0xffff) throw new Error('Arquivos demais para o zip.');

  let total = TAMANHO_FIM;
  for (const e of prontas) total += 30 + e.nomeBytes.length + e.bytes.length + 46 + e.nomeBytes.length;
  if (total > MAX_ZIP32) throw new Error('Backup grande demais para o formato zip simples.');

  const saida = new Uint8Array(total);
  const vista = new DataView(saida.buffer);
  let pos = 0;
  const posicoes = [];

  for (const e of prontas) {
    posicoes.push(pos);
    vista.setUint32(pos, ASSINATURA_LOCAL, true);
    vista.setUint16(pos + 4, VERSAO_ZIP, true);
    vista.setUint16(pos + 6, FLAG_UTF8, true);
    vista.setUint16(pos + 8, 0, true); // método 0 = store
    vista.setUint16(pos + 10, hora, true);
    vista.setUint16(pos + 12, dia, true);
    vista.setUint32(pos + 14, e.crc, true);
    vista.setUint32(pos + 18, e.bytes.length, true);
    vista.setUint32(pos + 22, e.bytes.length, true);
    vista.setUint16(pos + 26, e.nomeBytes.length, true);
    vista.setUint16(pos + 28, 0, true);
    saida.set(e.nomeBytes, pos + 30);
    saida.set(e.bytes, pos + 30 + e.nomeBytes.length);
    pos += 30 + e.nomeBytes.length + e.bytes.length;
  }

  const inicioCentral = pos;
  prontas.forEach((e, i) => {
    vista.setUint32(pos, ASSINATURA_CENTRAL, true);
    vista.setUint16(pos + 4, VERSAO_ZIP, true);
    vista.setUint16(pos + 6, VERSAO_ZIP, true);
    vista.setUint16(pos + 8, FLAG_UTF8, true);
    vista.setUint16(pos + 10, 0, true);
    vista.setUint16(pos + 12, hora, true);
    vista.setUint16(pos + 14, dia, true);
    vista.setUint32(pos + 16, e.crc, true);
    vista.setUint32(pos + 20, e.bytes.length, true);
    vista.setUint32(pos + 24, e.bytes.length, true);
    vista.setUint16(pos + 28, e.nomeBytes.length, true);
    vista.setUint16(pos + 30, 0, true); // extra
    vista.setUint16(pos + 32, 0, true); // comentário
    vista.setUint16(pos + 34, 0, true); // disco
    vista.setUint16(pos + 36, 0, true); // atributos internos
    vista.setUint32(pos + 38, 0, true); // atributos externos
    vista.setUint32(pos + 42, posicoes[i], true);
    saida.set(e.nomeBytes, pos + 46);
    pos += 46 + e.nomeBytes.length;
  });

  vista.setUint32(pos, ASSINATURA_FIM, true);
  vista.setUint16(pos + 4, 0, true);
  vista.setUint16(pos + 6, 0, true);
  vista.setUint16(pos + 8, prontas.length, true);
  vista.setUint16(pos + 10, prontas.length, true);
  vista.setUint32(pos + 12, pos - inicioCentral, true);
  vista.setUint32(pos + 16, inicioCentral, true);
  vista.setUint16(pos + 20, 0, true);
  return saida;
}

// ---------- Ler ----------

const NAO_E_ZIP = 'Este arquivo não é um zip válido.';

/**
 * Bytes de um .zip → entradas [{ nome, bytes }]. Só entende o método store (o que este app grava).
 * Lança Error com mensagem em português quando não é zip, está cortado, corrompido ou comprimido.
 */
export function lerZip(bytes) {
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  if (bytes.length < TAMANHO_FIM) throw new Error(NAO_E_ZIP);
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Fim do diretório central: procura de trás para frente (pode ter comentário depois).
  let fim = -1;
  const limite = Math.max(0, bytes.length - TAMANHO_FIM - 0xffff);
  for (let i = bytes.length - TAMANHO_FIM; i >= limite; i -= 1) {
    if (vista.getUint32(i, true) === ASSINATURA_FIM) { fim = i; break; }
  }
  if (fim < 0) throw new Error(NAO_E_ZIP);

  const quantidade = vista.getUint16(fim + 10, true);
  const inicioCentral = vista.getUint32(fim + 16, true);
  if (inicioCentral >= bytes.length) throw new Error('O zip está cortado ou corrompido.');

  const entradas = [];
  let pos = inicioCentral;
  for (let i = 0; i < quantidade; i += 1) {
    if (pos + 46 > bytes.length || vista.getUint32(pos, true) !== ASSINATURA_CENTRAL) {
      throw new Error('O zip está cortado ou corrompido.');
    }
    const flags = vista.getUint16(pos + 8, true);
    const metodo = vista.getUint16(pos + 10, true);
    const crc = vista.getUint32(pos + 16, true);
    const tamanho = vista.getUint32(pos + 24, true);
    const tamanhoNome = vista.getUint16(pos + 28, true);
    const tamanhoExtra = vista.getUint16(pos + 30, true);
    const tamanhoComentario = vista.getUint16(pos + 32, true);
    const inicioLocal = vista.getUint32(pos + 42, true);
    if (pos + 46 + tamanhoNome > bytes.length) throw new Error('O zip está cortado ou corrompido.');
    const nome = bytesParaTexto(bytes.subarray(pos + 46, pos + 46 + tamanhoNome));
    pos += 46 + tamanhoNome + tamanhoExtra + tamanhoComentario;

    if (flags & 1) throw new Error('Este zip tem senha. Use o arquivo de backup original.');
    if (metodo !== 0) throw new Error('Este zip está comprimido. Use o arquivo de backup original, sem recompactar.');
    if (inicioLocal + 30 > bytes.length || vista.getUint32(inicioLocal, true) !== ASSINATURA_LOCAL) {
      throw new Error('O zip está cortado ou corrompido.');
    }
    const comeco = inicioLocal + 30 + vista.getUint16(inicioLocal + 26, true) + vista.getUint16(inicioLocal + 28, true);
    if (comeco + tamanho > bytes.length) throw new Error('O zip está cortado ou corrompido.');
    const dados = bytes.slice(comeco, comeco + tamanho); // cópia, para não prender o arquivo inteiro
    if (crc32(dados) !== crc) throw new Error(`O arquivo "${nome}" dentro do zip está corrompido.`);
    entradas.push({ nome, bytes: dados });
  }
  return entradas;
}
