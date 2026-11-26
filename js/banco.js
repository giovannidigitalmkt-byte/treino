// Banco local (IndexedDB). Os dados ficam só no aparelho.
// Arquivo comum: só o chat principal edita.
//
// Stores e formatos:
//   exercicios { id, nome, grupo, catalogoId|null, aparelho, ajuste, observacoes, incrementoKg|null, criadoEm, atualizadoEm }
//   fichas     { id, nome ('A'), titulo ('Peito e tríceps'), ordem, ativa, itens: [{ exercicioId, series, repsMin, repsMax, descansoSeg, obs }], criadoEm, atualizadoEm }
//   treinos    { id, fichaId, fichaNome, inicio, fim, status, exercicios: [...] }  (ver regras.js)
//   fotos      { id, data: 'AAAA-MM-DD', pose: 'frente'|'lado'|'costas', blob, largura, altura, pesoCorporalKg|null, obs }
//   medidas    { id, data, tipo, valor }
//   ajustes    { chave, valor }

export const NOME_BANCO = 'treino';
export const VERSAO_BANCO = 1;
export const STORES = ['exercicios', 'fichas', 'treinos', 'fotos', 'medidas', 'ajustes'];

function promessa(pedido) {
  return new Promise((ok, falha) => {
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => falha(pedido.error);
  });
}

function concluir(transacao) {
  return new Promise((ok, falha) => {
    transacao.oncomplete = () => ok();
    transacao.onerror = () => falha(transacao.error);
    transacao.onabort = () => falha(transacao.error ?? new Error('Transação cancelada.'));
  });
}

function abrir(nome) {
  return new Promise((ok, falha) => {
    const pedido = indexedDB.open(nome, VERSAO_BANCO);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      const criar = (store, opcoes, indices = []) => {
        if (db.objectStoreNames.contains(store)) return;
        const os = db.createObjectStore(store, opcoes);
        for (const [indice, campo] of indices) os.createIndex(indice, campo);
      };
      criar('exercicios', { keyPath: 'id' });
      criar('fichas', { keyPath: 'id' });
      criar('treinos', { keyPath: 'id' }, [['inicio', 'inicio'], ['status', 'status']]);
      criar('fotos', { keyPath: 'id' }, [['data', 'data']]);
      criar('medidas', { keyPath: 'id' }, [['data', 'data']]);
      criar('ajustes', { keyPath: 'chave' });
    };
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => falha(pedido.error);
    pedido.onblocked = () => falha(new Error('Os dados estão abertos em outra janela do app.'));
  });
}

/** Abre (ou cria) o banco e devolve as operações. O app usa o nome padrão; os testes usam outro. */
export async function criarBanco(nome = NOME_BANCO) {
  const db = await abrir(nome);
  const leitura = (store) => db.transaction(store, 'readonly').objectStore(store);

  async function escrever(store, operacao) {
    const transacao = db.transaction(store, 'readwrite');
    operacao(transacao.objectStore(store));
    await concluir(transacao);
  }

  return {
    nome,
    listar: (store) => promessa(leitura(store).getAll()),
    obter: (store, id) => promessa(leitura(store).get(id)),
    /** Quantos registros há no store, sem carregar o conteúdo (útil para fotos). */
    contar: (store) => promessa(leitura(store).count()),
    async salvar(store, objeto) {
      await escrever(store, (os) => os.put(objeto));
      return objeto;
    },
    apagar: (store, id) => escrever(store, (os) => os.delete(id)),
    async ajuste(chave, padrao = null) {
      const registro = await promessa(leitura('ajustes').get(chave));
      return registro ? registro.valor : padrao;
    },
    definirAjuste: (chave, valor) => escrever('ajustes', (os) => os.put({ chave, valor })),
    /** Tudo do banco num objeto só (fotos continuam como Blob). */
    async exportarTudo() {
      const dados = {};
      for (const store of STORES) dados[store] = await promessa(leitura(store).getAll());
      return { app: 'treino', versaoBanco: VERSAO_BANCO, exportadoEm: new Date().toISOString(), dados };
    },
    /**
     * Substitui TUDO pelo conteúdo do backup, numa transação só.
     * Valida antes de apagar; se qualquer gravação falhar, a transação é cancelada e nada muda.
     */
    async importarTudo(copia) {
      if (!copia || copia.app !== 'treino' || typeof copia.dados !== 'object' || copia.dados === null) {
        throw new Error('Este arquivo não é um backup do app de treino.');
      }
      for (const store of STORES) {
        const itens = copia.dados[store] ?? [];
        const chave = store === 'ajustes' ? 'chave' : 'id';
        if (!Array.isArray(itens) || itens.some((item) => !item || typeof item !== 'object' || item[chave] == null)) {
          throw new Error(`Backup com defeito em "${store}": nada foi alterado.`);
        }
      }
      const transacao = db.transaction(STORES, 'readwrite');
      const fim = concluir(transacao);
      try {
        for (const store of STORES) {
          const os = transacao.objectStore(store);
          os.clear();
          for (const item of copia.dados[store] ?? []) os.put(item);
        }
      } catch (erro) {
        // exceção síncrona não cancela a transação sozinha: sem o abort, o clear() já enfileirado apagaria tudo
        transacao.abort();
        await fim.catch(() => {});
        throw new Error(`Backup com defeito (${erro?.message ?? erro}): nada foi alterado.`);
      }
      await fim;
    },
    async limparTudo() {
      const transacao = db.transaction(STORES, 'readwrite');
      for (const store of STORES) transacao.objectStore(store).clear();
      await concluir(transacao);
    },
    fechar: () => db.close(),
  };
}

/** Apaga um banco de TESTE. Recusa o banco real. */
export function apagarBanco(nome) {
  if (!nome || nome === NOME_BANCO) throw new Error('Proteção: o banco real não pode ser apagado por aqui.');
  return promessa(indexedDB.deleteDatabase(nome));
}
