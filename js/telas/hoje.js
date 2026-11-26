// Tela "Hoje": o próximo treino, o que está em andamento e o resumo do ano. Dono: agente de telas 1.
// Contrato de tela no topo de site/js/app.js. Esta tela só lê; quem cria o treino é a tela Treino.

export default {
  titulo: 'Hoje',
  aba: 'hoje',
  async render(raiz, ctx) {
    const { banco, regras, util } = ctx;
    const { el, icone } = util;

    const [fichas, treinos, descansoPadrao, metaAnual, ultimoBackup] = await Promise.all([
      banco.listar('fichas'),
      banco.listar('treinos'),
      banco.ajuste('descansoPadraoSeg', 90),
      banco.ajuste('metaAnual', null),
      banco.ajuste('ultimoBackup', null),
    ]);

    const hojeYmd = util.hoje();
    const ano = util.anoLocal(new Date());
    const aberto = treinos
      .filter((t) => t.status === 'aberto')
      .sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio))[0] ?? null;
    const ativas = regras.fichasAtivas(fichas);
    const proxima = regras.proximaFicha(fichas, treinos);
    const ultimo = regras.ultimoTreino(treinos);
    const nFinalizados = regras.finalizados(treinos).length;

    const nomeDaFicha = (f) => `${f.nome} · ${f.titulo}`;

    raiz.append(el('div', { class: 'hoje' },
      el('div', { class: 'subtitulo' }, util.formatarDataLonga(hojeYmd)),
      el('h1', { class: 'titulo-tela' }, 'Hoje'),
    ));
    const tela = raiz.firstElementChild;

    // 2. Treino em andamento
    if (aberto) {
      const dataInicio = util.dataLocal(aberto.inicio);
      const quando = dataInicio === hojeYmd
        ? `começou às ${util.horaLocal(aberto.inicio)}`
        : `começou em ${util.formatarDataCurta(dataInicio)} às ${util.horaLocal(aberto.inicio)}`;
      tela.append(el('section', { class: 'cartao hoje-aberto' },
        el('div', { class: 'rotulo hoje-etiqueta' }, 'Treino em andamento'),
        el('div', { class: 'hoje-nome' }, aberto.fichaNome ?? 'Treino'),
        el('div', { class: 'muted' }, quando),
        el('div', { class: 'linha hoje-botoes' },
          el('button', {
            class: 'botao',
            onclick: async () => {
              const ok = await ctx.confirmar('Descartar o treino em andamento? As séries marcadas nele não vão contar.', { ok: 'Descartar', perigo: true });
              if (!ok) return;
              await banco.salvar('treinos', { ...aberto, status: 'descartado', descartadoEm: util.agoraIso() });
              ctx.aviso('Treino descartado', 'ok');
              ctx.recarregar();
            },
          }, 'Descartar'),
          el('button', { class: 'botao botao-primario', onclick: () => ctx.navegar('treino/' + aberto.id) }, 'Continuar'))));
    }

    // 3 e 4. Próximo treino ou estado vazio
    if (!proxima) {
      tela.append(el('section', { class: 'cartao vazio' },
        icone('fichas', 40),
        el('p', {}, fichas.length ? 'Nenhuma ficha ativa no rodízio.' : 'Você ainda não tem nenhuma ficha.'),
        el('p', { class: 'muted' }, 'Monte a primeira ficha para o app sugerir o treino do dia.'),
        el('button', { class: 'botao botao-primario', onclick: () => ctx.navegar('fichas') }, 'Criar ficha'),
        el('button', { class: 'botao hoje-rotina', onclick: () => ctx.navegar('fichas/rotinas') }, 'Escolher uma rotina pronta')));
    } else {
      const nExercicios = (proxima.itens ?? []).length;
      const minutos = regras.estimativaMinutos(proxima, descansoPadrao);
      const resumo = `${nExercicios} ${nExercicios === 1 ? 'exercício' : 'exercícios'}${minutos ? ` · cerca de ${minutos} min` : ''}`;
      tela.append(el('section', { class: 'cartao cartao-destaque hoje-proximo' },
        el('div', { class: 'rotulo hoje-etiqueta' }, 'Próximo treino'),
        el('div', { class: 'hoje-nome' }, nomeDaFicha(proxima)),
        el('div', { class: 'muted' }, resumo),
        aberto
          ? el('p', { class: 'muted hoje-nota' }, 'Continue ou descarte o treino em andamento para começar outro.')
          : el('button', { class: 'botao botao-primario botao-largo hoje-comecar', onclick: () => ctx.navegar('treino?ficha=' + proxima.id) }, 'Começar treino')));
    }

    // 5. Último treino e treinos no ano
    const rodape = ano === 2026
      ? 'dezembro é teste · zera em 1º/jan'
      : (Number.isFinite(metaAnual) && metaAnual > 0 ? `meta: ${metaAnual}` : '');
    tela.append(el('div', { class: 'grade-2 hoje-numeros' },
      el('div', { class: 'cartao' },
        el('div', { class: 'rotulo' }, 'Último treino'),
        ultimo
          ? [el('div', { class: 'hoje-valor' }, util.formatarDataComDia(ultimo.data)), el('div', { class: 'muted' }, util.textoDiasAtras(ultimo.diasAtras))]
          : el('div', { class: 'hoje-valor muted' }, 'Nenhum ainda')),
      el('div', { class: 'cartao' },
        el('div', { class: 'rotulo' }, `Treinos em ${ano}`),
        el('div', { class: 'numero-grande' }, String(regras.treinosNoAno(treinos, ano))),
        rodape ? el('div', { class: 'muted hoje-pequeno' }, rodape) : null)));

    // 6. Suas fichas
    if (ativas.length) {
      tela.append(
        el('h2', { class: 'secao' }, 'Suas fichas'),
        el('div', { class: 'lista' }, ativas.map((ficha) => {
          const data = regras.ultimaVezDaFicha(treinos, ficha.id);
          const ehProxima = proxima && proxima.id === ficha.id;
          return el('button', { class: 'item-lista', onclick: () => ctx.navegar('fichas/' + ficha.id) },
            el('span', {}, nomeDaFicha(ficha)),
            ehProxima
              ? el('span', { class: 'hoje-proximo-selo' }, 'próximo')
              : el('span', { class: 'muted' }, data ? util.formatarDataCurta(data) : '–'));
        })));
    }

    // 7. Lembrete de backup (só quando já há algo a perder)
    if (regras.precisaBackup(ultimoBackup)) {
      let temDados = nFinalizados > 0;
      if (!temDados) temDados = (await banco.contar('fotos')) > 0;
      if (temDados) {
        const texto = ultimoBackup
          ? `Seu último backup foi ${util.textoDiasAtras(util.diasEntre(util.dataLocal(ultimoBackup), hojeYmd))}`
          : 'Você ainda não fez backup';
        tela.append(el('section', { class: 'cartao hoje-backup' },
          icone('aviso', 20),
          el('span', { class: 'hoje-backup-texto' }, texto),
          el('button', { class: 'botao', onclick: () => ctx.navegar('ajustes?backup=1') }, 'Fazer backup')));
      }
    }
  },
};
