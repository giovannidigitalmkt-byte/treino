// Backup: exporta e importa um .zip com dados.json + fotos/<id>.jpg. Dono: agente de telas 1.
// A conta do zip vive em zip.js (pura, testada no terminal); aqui só entram o banco e o Blob.
//
// dados.json = resultado de banco.exportarTudo(), com o Blob de cada foto trocado por { arquivo: 'fotos/<id>.jpg' }.

import { montarZip, lerZip, textoParaBytes, bytesParaTexto } from './zip.js';
import { hoje } from './util.js';

const ARQUIVO_DADOS = 'dados.json';
const NAO_E_BACKUP = 'Este arquivo não é um backup do app de treino.';

function caminhoDaFoto(id) {
  return `fotos/${id}.jpg`;
}

async function bytesDe(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

/** Monta o .zip do backup a partir do banco. Devolve { blob, nome, bytes }. */
export async function montarBackup(banco) {
  const copia = await banco.exportarTudo();
  const entradas = [];
  const fotos = [];
  for (const foto of copia.dados.fotos ?? []) {
    // foto sem imagem fica de fora: o ponteiro sem arquivo faria o leitor recusar o backup inteiro
    if (!foto.blob) continue;
    const caminho = caminhoDaFoto(foto.id);
    entradas.push({ nome: caminho, bytes: await bytesDe(foto.blob) });
    fotos.push({ ...foto, blob: { arquivo: caminho } });
  }
  const dados = { ...copia, dados: { ...copia.dados, fotos } };
  entradas.unshift({ nome: ARQUIVO_DADOS, bytes: textoParaBytes(JSON.stringify(dados)) });
  const bytes = montarZip(entradas);
  return { blob: new Blob([bytes], { type: 'application/zip' }), nome: `treino-backup-${hoje()}.zip`, bytes };
}

/**
 * Lê um backup (File, Blob ou Uint8Array) e devolve a cópia pronta para banco.importarTudo,
 * com as fotos de volta como Blob 'image/jpeg'. Lança Error em português se não for um backup do app.
 */
export async function lerBackup(arquivoOuBlob) {
  const bytes = arquivoOuBlob instanceof Uint8Array ? arquivoOuBlob : await bytesDe(arquivoOuBlob);
  let entradas;
  try {
    entradas = lerZip(bytes);
  } catch (erro) {
    if (/senha|comprimido|corrompido|cortado/.test(erro.message)) throw erro;
    throw new Error('Este arquivo não é um zip. Escolha o arquivo treino-backup-….zip que o app salvou.');
  }
  const porNome = new Map(entradas.map((e) => [e.nome, e.bytes]));
  const brutos = porNome.get(ARQUIVO_DADOS);
  if (!brutos) throw new Error(NAO_E_BACKUP);
  let copia;
  try {
    copia = JSON.parse(bytesParaTexto(brutos));
  } catch {
    throw new Error(NAO_E_BACKUP);
  }
  if (!copia || copia.app !== 'treino' || !copia.dados || typeof copia.dados !== 'object') throw new Error(NAO_E_BACKUP);
  copia.dados.fotos = (copia.dados.fotos ?? []).map((foto) => {
    const conteudo = foto?.blob?.arquivo ? porNome.get(foto.blob.arquivo) : null;
    if (!conteudo) throw new Error('O backup está incompleto: falta uma foto dentro do arquivo.');
    return { ...foto, blob: new Blob([conteudo], { type: 'image/jpeg' }) };
  });
  return copia;
}

/** Resumo de uma cópia lida: quantos treinos finalizados, fotos e a data do backup. */
export function resumoDoBackup(copia) {
  const d = copia.dados ?? {};
  return {
    treinos: (d.treinos ?? []).filter((t) => t.status === 'finalizado').length,
    fotos: (d.fotos ?? []).length,
    exportadoEm: copia.exportadoEm ?? null,
  };
}

/**
 * Lê o arquivo e troca TUDO no banco pelo conteúdo dele. O banco só é tocado depois de o arquivo
 * ser lido e validado por inteiro. `confirmar(resumo)` (opcional) pode recusar: devolve null.
 */
export async function importarBackup(banco, arquivo, { confirmar } = {}) {
  const copia = await lerBackup(arquivo);
  const resumo = resumoDoBackup(copia);
  if (confirmar && !(await confirmar(resumo))) return null;
  await banco.importarTudo(copia);
  return resumo;
}
