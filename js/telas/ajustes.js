// Tela "Ajustes": preferências de treino, backup, dados do aparelho e apagar tudo. Dono: agente de telas 1.
// Contrato de tela no topo de site/js/app.js.

import { montarBackup, importarBackup } from '../backup.js';

const INCREMENTOS = [1, 2, 2.5, 5];
const DESCANSOS = [60, 90, 120, 180];

/** "…iPhone OS 18_1 like Mac OS X…" → "iOS 18.1". Fora do iPhone: "não é iPhone". */
export function versaoDoIos(userAgent) {
  const m = /iPhone OS (\d+)[_.](\d+)/.exec(String(userAgent ?? ''));
  return m ? `iOS ${m[1]}.${m[2]}` : 'não é iPhone';
}

function abertoPelaTelaDeInicio() {
  return Boolean(globalThis.navigator?.standalone)
    || Boolean(globalThis.matchMedia?.('(display-mode: standalone)').matches);
}

let fecharModalAberto = null;

export default {
  titulo: 'Ajustes',
  aba: 'ajustes',

  async render(raiz, ctx) {
    const { banco, util } = ctx;
    const { el, icone } = util;
    const querBackup = ctx.rota.consulta.get('backup') === '1';

    const [meta, incremento, descanso, zoeira, ultimoBackup, persistencia] = await Promise.all([
      banco.ajuste('metaAnual', null),
      banco.ajuste('incrementoPadraoKg', 2.5),
      banco.ajuste('descansoPadraoSeg', 90),
      banco.ajuste('zoeiraDescanso', true),
      banco.ajuste('ultimoBackup', null),
      banco.ajuste('persistencia', null),
    ]);

    const salvo = () => ctx.aviso('Salvo', 'ok');
    const linhaInfo = (rotulo, valor) => el('div', { class: 'linha ajustes-info' },
      el('span', { class: 'rotulo' }, rotulo), el('span', { class: 'ajustes-valor' }, valor));

    // ---------- Treino ----------
    const campoMeta = el('input', {
      type: 'text', inputmode: 'numeric', pattern: '[0-9]*', id: 'ajustes-meta', placeholder: 'Sem meta',
      value: Number.isFinite(meta) ? String(meta) : '',
    });
    campoMeta.addEventListener('change', async () => {
      const texto = campoMeta.value.trim();
      if (texto === '') {
        await banco.definirAjuste('metaAnual', null);
        return salvo();
      }
      const n = Number(texto);
      if (!Number.isInteger(n) || n < 1 || n > 999) {
        ctx.aviso('Use um número inteiro de 1 a 999.', 'erro');
        campoMeta.value = Number.isFinite(await banco.ajuste('metaAnual', null)) ? String(await banco.ajuste('metaAnual')) : '';
        return undefined;
      }
      await banco.definirAjuste('metaAnual', n);
      return salvo();
    });

    const grupoDeChips = (valores, atual, rotulo, chave) => {
      let escolhido = atual;
      const botoes = valores.map((v) => el('button', {
        type: 'button', class: 'chip', 'aria-pressed': String(v === escolhido),
        onclick: async () => {
          escolhido = v;
          botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(valores[i] === v)));
          await banco.definirAjuste(chave, v);
          salvo();
        },
      }, rotulo(v)));
      return el('div', { class: 'chips ajustes-chips' }, botoes);
    };

    const secaoTreino = el('section', {},
      el('h2', { class: 'secao' }, 'Treino'),
      el('div', { class: 'cartao' },
        el('label', { class: 'campo', for: 'ajustes-meta' }, el('span', {}, 'Meta de treinos no ano'), campoMeta),
        el('div', { class: 'campo' }, el('span', {}, 'Aumento de carga padrão'),
          grupoDeChips(INCREMENTOS, incremento, (v) => `${util.formatarKg(v)} kg`, 'incrementoPadraoKg')),
        el('div', { class: 'campo' }, el('span', {}, 'Descanso padrão entre séries'),
          grupoDeChips(DESCANSOS, descanso, (v) => `${v} s`, 'descansoPadraoSeg')),
        el('div', { class: 'campo' }, el('span', {}, 'Zoeira no descanso'),
          grupoDeChips([true, false], zoeira !== false, (v) => (v ? 'Ligada' : 'Desligada'), 'zoeiraDescanso'),
          el('p', { class: 'muted ajustes-dica' }, 'Mensagem de brincadeira quando você volta do descanso. Desligada, só some a mensagem.'))));

    // ---------- Backup ----------
    const textoUltimo = el('div', { class: 'muted' });
    const mostrarUltimo = (iso) => {
      textoUltimo.textContent = iso
        ? `Último backup: ${util.formatarDataComDia(util.dataLocal(iso))} às ${util.horaLocal(iso)}`
        : 'Último backup: nenhum ainda';
    };
    mostrarUltimo(ultimoBackup);

    const zonaSalvar = el('div', { class: 'pilha ajustes-salvar' });
    let preparando = false;

    const gravarBackupFeito = async () => {
      const agora = util.agoraIso();
      await banco.definirAjuste('ultimoBackup', agora);
      mostrarUltimo(agora);
    };

    const baixar = (arquivo) => {
      const url = URL.createObjectURL(arquivo);
      const a = el('a', { href: url, download: arquivo.name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    };

    const mostrarBotaoSalvar = (arquivo) => {
      const salvar = el('button', {
        class: 'botao botao-primario botao-largo',
        onclick: async () => {
          let feito = false;
          if (navigator.canShare?.({ files: [arquivo] })) {
            try {
              await navigator.share({ files: [arquivo], title: 'Backup do Treino' });
              feito = true;
            } catch (erro) {
              if (erro?.name === 'AbortError') return; // desistiu: não conta como backup
              baixar(arquivo); // o compartilhamento falhou: cai no download
              feito = true;
            }
          } else {
            baixar(arquivo);
            feito = true;
          }
          if (feito) {
            await gravarBackupFeito();
            ctx.aviso('Backup salvo', 'ok');
            zonaSalvar.replaceChildren(botaoPreparar());
          }
        },
      }, `Salvar backup (${util.tamanhoLegivel(arquivo.size)})`);
      zonaSalvar.replaceChildren(
        salvar,
        el('p', { class: 'muted ajustes-dica' }, 'Escolha "Salvar em Arquivos" ou envie para você mesmo. O iCloud Drive é um bom lugar.'));
    };

    const preparar = async (botao) => {
      if (preparando) return;
      preparando = true;
      if (botao) { botao.disabled = true; botao.textContent = 'Preparando…'; }
      try {
        const { blob, nome } = await montarBackup(banco);
        mostrarBotaoSalvar(new File([blob], nome, { type: 'application/zip' }));
      } catch (erro) {
        console.error(erro);
        ctx.aviso(`Não consegui preparar o backup: ${erro.message}`, 'erro', { duracao: 6000 });
        zonaSalvar.replaceChildren(botaoPreparar());
      } finally {
        preparando = false;
      }
    };

    function botaoPreparar() {
      const b = el('button', { class: 'botao botao-largo', onclick: () => preparar(b) }, 'Preparar backup');
      return b;
    }
    zonaSalvar.append(botaoPreparar());

    const entradaArquivo = el('input', { type: 'file', accept: '.zip,application/zip', class: 'ajustes-arquivo' });
    entradaArquivo.addEventListener('change', async () => {
      const arquivo = entradaArquivo.files?.[0];
      entradaArquivo.value = '';
      if (!arquivo) return;
      try {
        const resumo = await importarBackup(banco, arquivo, {
          confirmar: (r) => ctx.confirmar(
            `Isso troca TODOS os dados deste iPhone pelos do arquivo (${r.treinos} ${r.treinos === 1 ? 'treino' : 'treinos'}, ${r.fotos} ${r.fotos === 1 ? 'foto' : 'fotos'}${r.exportadoEm ? `, de ${util.formatarDataCurta(util.dataLocal(r.exportadoEm))}` : ''}). O que está aqui agora será perdido.`,
            { ok: 'Restaurar', perigo: true }),
        });
        if (!resumo) return;
        // os dados agora são os do arquivo de backup: o lembrete conta a partir de agora
        await banco.definirAjuste('ultimoBackup', util.agoraIso());
        ctx.aviso('Backup restaurado', 'ok');
        ctx.recarregar();
      } catch (erro) {
        console.error(erro);
        ctx.aviso(erro.message, 'erro', { duracao: 6000 });
      }
    });

    const secaoBackup = el('section', { id: 'ajustes-backup' },
      el('h2', { class: 'secao' }, 'Backup'),
      el('div', { class: 'cartao pilha' },
        textoUltimo,
        zonaSalvar,
        el('label', { class: 'botao botao-largo ajustes-restaurar' }, icone('subir', 20), 'Restaurar de um arquivo', entradaArquivo)));

    // ---------- Este aparelho ----------
    const espaco = el('span', { class: 'ajustes-valor' }, '…');
    const contagem = el('span', { class: 'ajustes-valor' }, '…');
    (async () => {
      try {
        const est = await navigator.storage?.estimate?.();
        espaco.textContent = est && Number.isFinite(est.usage) ? util.tamanhoLegivel(est.usage) : 'não disponível';
      } catch { espaco.textContent = 'não disponível'; }
      try {
        const [treinos, nFotos] = await Promise.all([banco.listar('treinos'), banco.contar('fotos')]);
        const n = treinos.filter((t) => t.status === 'finalizado').length;
        contagem.textContent = `${n} ${n === 1 ? 'treino' : 'treinos'} · ${nFotos} ${nFotos === 1 ? 'foto' : 'fotos'}`;
      } catch { contagem.textContent = '–'; }
    })();

    const secaoAparelho = el('section', {},
      el('h2', { class: 'secao' }, 'Este aparelho'),
      el('div', { class: 'cartao pilha' },
        el('div', { class: 'linha ajustes-info' }, el('span', { class: 'rotulo' }, 'Espaço usado'), espaco),
        el('div', { class: 'linha ajustes-info' }, el('span', { class: 'rotulo' }, 'Guardado'), contagem),
        linhaInfo('Guarda garantida pelo navegador', persistencia?.concedida ? 'sim' : 'não'),
        linhaInfo('Aberto pela tela de início', abertoPelaTelaDeInicio() ? 'sim' : 'não'),
        linhaInfo('Sistema', versaoDoIos(navigator.userAgent)),
        linhaInfo('Versão do app', util.VERSAO_APP)));

    const aviso = el('div', { class: 'cartao ajustes-aviso' }, icone('aviso', 22),
      el('p', {}, 'Apagar o ícone do app apaga todos os dados deste iPhone. Faça o backup toda semana.'));

    const creditos = el('button', { class: 'item-lista ajustes-creditos', onclick: () => ctx.navegar('creditos') },
      el('span', {}, 'Créditos das imagens'), icone('seta', 18));

    // ---------- Zona de perigo ----------
    const apagarTudo = async () => {
      const primeira = await ctx.confirmar('Apagar TODOS os treinos, fichas, fotos e ajustes deste iPhone? Não dá para desfazer.', { ok: 'Continuar', perigo: true });
      if (!primeira) return;
      const digitou = await pedirDigitar(
        'Última confirmação. Para apagar tudo de vez, digite APAGAR.', 'APAGAR');
      if (!digitou) return;
      try {
        await banco.limparTudo();
        ctx.aviso('Todos os dados foram apagados', 'ok');
        ctx.navegar('hoje');
      } catch (erro) {
        console.error(erro);
        ctx.aviso(`Não consegui apagar: ${erro.message}`, 'erro', { duracao: 6000 });
      }
    };

    /** Modal com campo de texto: o botão só libera quando a palavra está certa. */
    function pedirDigitar(texto, palavra) {
      return new Promise((resolver) => {
        const fechar = (r) => { fundo.remove(); fecharModalAberto = null; resolver(r); };
        const campo = el('input', { type: 'text', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: false, placeholder: palavra });
        const ok = el('button', { class: 'botao botao-perigo', disabled: true, onclick: () => fechar(true) }, 'Apagar tudo');
        campo.addEventListener('input', () => { ok.disabled = campo.value.trim().toUpperCase() !== palavra; });
        const fundo = el('div', { class: 'fundo-modal', onclick: (e) => { if (e.target === fundo) fechar(false); } },
          el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
            el('p', {}, texto),
            el('div', { class: 'campo' }, campo),
            el('div', { class: 'linha' }, el('button', { class: 'botao', onclick: () => fechar(false) }, 'Cancelar'), ok)));
        fecharModalAberto = () => fundo.remove();
        document.body.append(fundo);
        campo.focus();
      });
    }

    const secaoPerigo = el('section', {},
      el('h2', { class: 'secao' }, 'Zona de perigo'),
      el('button', { class: 'botao botao-perigo botao-largo', onclick: apagarTudo }, icone('lixo', 20), 'Apagar todos os dados'));

    raiz.append(el('div', { class: 'ajustes' },
      el('h1', { class: 'titulo-tela' }, 'Ajustes'),
      secaoTreino, secaoBackup, secaoAparelho,
      el('div', { class: 'ajustes-bloco' }, aviso),
      el('div', { class: 'lista ajustes-bloco' }, creditos),
      secaoPerigo));

    if (querBackup) {
      requestAnimationFrame(() => secaoBackup.scrollIntoView({ block: 'start' }));
      preparar(zonaSalvar.firstElementChild);
    }
  },

  desmontar() {
    fecharModalAberto?.();
    fecharModalAberto = null;
  },
};
