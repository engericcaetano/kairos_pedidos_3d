/* Telas. Cada função devolve o HTML da seção; nada aqui grava dados. */
(function (App) {
  'use strict';
  const { S, esc, dot, pill, dueTag } = App;
  const V = App.V;

  const head = (titulo, sub, extra) =>
    '<div class="head"><div><h1>' + esc(titulo) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (extra || '') + '</div>';

  const empty = (t, s, btn) =>
    '<div class="empty"><b>' + esc(t) + '</b>' + (s ? esc(s) : '') + (btn ? '<div class="acts">' + btn + '</div>' : '') + '</div>';

  const barra = (pct, cor) => '<div class="layers"><i style="--c:' + esc(cor) + ';width:' + Math.round(pct * 100) + '%"></i></div>';

  // ---------- Painel ----------
  V.painel = () => {
    const open = App.orders().filter((o) => !o.enviadoEm);
    if (!App.orders().length && !App.clientes().length) {
      return head('Painel', 'Tudo o que importa do dia, num lugar só.') +
        '<div class="panel">' + empty('Comece pelo primeiro pedido',
          'Toque em “Criar pedido” e informe o cliente, a peça e a quantidade.',
          '<button class="btn pri" data-a="novo">Criar pedido</button> <button class="btn" data-a="importar">Importar backup</button> <button class="btn" data-a="exemplos">Carregar exemplos</button>') + '</div>';
    }
    const its = App.itensAbertos();
    const aImprimir = its.filter(({ it }) => it.etapa === 'fila' || it.etapa === 'imprimindo').reduce((s, { it }) => s + Math.max(0, it.qtd - (it.feito || 0)), 0);
    const mins = open.reduce((s, o) => s + K.minutosRestantes(o), 0);
    const atrasados = open.filter((o) => { const d = K.dueInfo(o.prazo); return d && d.dias < 0; }).length;
    const prontos = open.filter((o) => K.orderStatus(o) === 'pronto').length;
    const aReceber = App.orders().reduce((s, o) => { const p = App.pagStatus(o); return s + (p ? p.falta : 0); }, 0);

    const fig = (n, txt, k, f, cls) => '<button class="fig ' + (cls || '') + '" data-a="ir" data-k="' + k + '"' + (f ? ' data-f="' + f + '"' : '') + '><b>' + n + '</b><span>' + txt + '</span></button>';
    const tiles = '<div class="figs">' +
      fig(open.length, open.length === 1 ? 'pedido aberto' : 'pedidos abertos', 'pedidos', 'abertos') +
      fig(atrasados, atrasados === 1 ? 'atrasado' : 'atrasados', 'pedidos', 'atrasados', atrasados ? 'bad' : '') +
      fig(prontos, prontos === 1 ? 'pronto para enviar' : 'prontos para enviar', 'entregas') +
      fig(aImprimir, 'peças a imprimir', 'producao') +
      fig(K.fmtMin(mins), 'de impressão', 'producao') +
      fig(K.money(aReceber).replace(/,00$/, ''), 'a receber', 'pedidos', 'areceber') + '</div>';

    // prazos apertados
    const apertados = open
      .map((o) => ({ o, d: K.dueInfo(o.prazo) }))
      .filter((x) => x.d && x.d.dias <= 2 && K.orderStatus(x.o) !== 'pronto')
      .sort((a, b) => a.d.dias - b.d.dias);
    const atencao = apertados.length
      ? '<div class="list">' + apertados.map(({ o, d }) =>
          '<button class="li" data-a="abrir" data-oid="' + o.id + '"><span class="mono">' + K.codigo(o.codigo) + '</span><span class="grow"><span class="t">' + esc(o.clienteNome) + '</span><br><span class="s">' + esc(K.resumoItens(o)) + '</span></span>' +
          '<span class="mini" style="width:90px"><span class="bar"><i style="width:' + Math.round(K.orderPct(o) * 100) + '%"></i></span></span>' +
          '<span class="tag ' + (d.nivel === 'ok' ? '' : d.nivel) + '">' + esc(d.texto) + '</span></button>').join('') + '</div>'
      : empty('Nenhum prazo apertado', 'Pedidos com prazo para hoje, amanhã ou atrasados aparecem aqui.');

    // impressoras
    const imps = App.cfg().impressoras;
    const imprimindo = its.filter(({ it }) => it.etapa === 'imprimindo');
    const blocoImp = (nome, lista) => {
      if (!lista.length) return '<div class="maq livre">' + App.volta('', 0) + '<div class="maq-i"><span class="maq-n">' + esc(nome) + '</span><h3>Livre</h3><a href="#producao">Escolher próxima peça</a></div></div>';
      return lista.map(({ o, it }) => {
        const hex = (Store.filamentos.get(it.filamentoId) || {}).hex || it.cor, feito = it.feito || 0;
        const ids = 'data-oid="' + o.id + '" data-iid="' + it.id + '"';
        const resta = K.num(it.min) * Math.max(0, it.qtd - feito);
        return '<div class="maq">' + App.volta(hex, K.clamp(feito / it.qtd, 0, 1)) + '<div class="maq-i"><span class="maq-n">' + esc(nome) + '</span><h3>' + esc(it.peca) + '</h3>' +
          '<button class="lk" data-a="abrir" data-oid="' + o.id + '">' + esc(o.clienteNome) + '</button></div>' +
          '<div class="maq-c"><div class="maq-q"><b>' + feito + '</b> de ' + it.qtd + (resta ? '<small>Faltam ' + K.fmtMin(resta) + '</small>' : '<small>Impressão completa</small>') + '</div>' +
          '<div class="steps"><button class="btn" data-a="bump" data-d="-1" ' + ids + ' aria-label="Menos uma">−1</button><button class="btn" data-a="bump" data-d="1" ' + ids + ' aria-label="Mais uma">+1</button><button class="btn" data-a="bump" data-d="5" ' + ids + '>+5</button></div></div></div>';
      }).join('');
    };
    let impHtml = '';
    if (!imps.length) impHtml = empty('Nenhuma impressora cadastrada', 'Cadastre as suas para saber o que cada uma está imprimindo.', '<a class="btn" href="#ajustes">Cadastrar impressoras</a>');
    else {
      impHtml = imps.map((p) => blocoImp(p.nome, imprimindo.filter(({ it }) => it.impressoraId === p.id))).join('');
      const sem = imprimindo.filter(({ it }) => !imps.find((p) => p.id === it.impressoraId));
      if (sem.length) impHtml += blocoImp('Sem impressora definida', sem);
    }

    // filamento baixo
    const baixos = App.fils().filter((f) => K.num(f.restante) <= K.num(f.minimo));
    const filHtml = baixos.length
      ? '<div class="list">' + baixos.map((f) => '<a class="li" href="#estoque" style="text-decoration:none;color:inherit">' + dot(f.hex) + '<span class="grow"><span class="t">' + esc(App.filNome(f)) + '</span></span><span class="tag bad">' + Math.round(K.num(f.restante)) + ' g</span></a>').join('') + '</div>'
      : empty('Estoque em dia', App.fils().length ? 'Nenhum filamento abaixo do mínimo.' : 'Cadastre seus filamentos em Estoque para receber avisos.');

    // enviado por mês
    const meses = [];
    const hoje = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      meses.push({ k: d.getFullYear() * 12 + d.getMonth(), nome: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), v: 0 });
    }
    App.orders().forEach((o) => {
      if (!o.enviadoEm) return;
      const d = new Date(o.enviadoEm);
      const m = meses.find((x) => x.k === d.getFullYear() * 12 + d.getMonth());
      if (m) m.v += K.num(o.valor);
    });
    const max = Math.max(...meses.map((m) => m.v), 1);
    const total = meses.reduce((s, m) => s + m.v, 0);
    const grafico = total
      ? '<div class="bars">' + meses.map((m) => '<div><em>' + (m.v ? Math.round(m.v).toLocaleString('pt-BR') : '') + '</em><i style="height:' + Math.max(2, (m.v / max) * 82) + '%"></i>' + esc(m.nome) + '</div>').join('') + '</div>'
      : empty('Sem envios ainda', 'O valor dos pedidos enviados aparece aqui, mês a mês.');

    const hj = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return head(hj.charAt(0).toUpperCase() + hj.slice(1)) +
      '<section class="maqs">' + impHtml + '</section>' + tiles +
      '<div class="grid2"><section class="panel"><h2>Prazos e atrasos</h2>' + atencao + '</section>' +
      '<div class="pilha"><section class="panel"><h2>Filamento acabando</h2>' + filHtml + '</section>' +
      '<section class="panel"><h2>Enviado por mês, em reais</h2>' + grafico + '</section></div></div>';
  };

  // ---------- Produção ----------
  function itemCard(o, it) {
    const c = K.contador(it);
    const pct = Math.round((c.feito / c.alvo) * 100);
    const f = Store.filamentos.get(it.filamentoId);
    const cor = f ? f.hex : it.cor;
    const imps = App.cfg().impressoras;
    const p = imps.find((x) => x.id === it.impressoraId);
    const ids = 'data-oid="' + o.id + '" data-iid="' + it.id + '"';
    const falta = it.etapa === 'fila' || it.etapa === 'imprimindo' ? K.num(it.min) * Math.max(0, it.qtd - (it.feito || 0)) : 0;
    const selImp = imps.length && (it.etapa === 'fila' || it.etapa === 'imprimindo')
      ? '<label class="inl">Impressora <select data-c="impressora" ' + ids + ' aria-label="Impressora"><option value="">Escolher</option>' + imps.map((x) => '<option value="' + x.id + '"' + (x.id === it.impressoraId ? ' selected' : '') + '>' + esc(x.nome) + '</option>').join('') + '</select></label>' : '';
    let extra = '';
    if (it.etapa === 'fila') extra = '<div class="acts"><button class="btn pri sm" data-a="etapa" data-e="imprimindo" ' + ids + '>Começar a imprimir</button></div>' + selImp;
    else if (it.etapa === 'imprimindo') {
      if ((it.feito || 0) >= it.qtd) extra = '<div class="ask"><p>Impressão concluída. Para onde vai?</p><div class="acts" style="margin-top:0"><button class="btn pri sm" data-a="etapa" data-e="pintura" ' + ids + '>Enviar para pintura</button><button class="btn sm" data-a="etapa" data-e="embalagem" ' + ids + '>Acabamento e embalagem</button></div></div>';
      else extra = '<div class="acts"><button class="btn sm" data-a="etapa" data-e="tudo" ' + ids + '>Terminei de imprimir</button></div>' + selImp;
    } else if (it.etapa === 'pintura') {
      extra = '<label class="inl">Peças a pintar <input type="number" min="1" max="' + it.qtd + '" value="' + K.alvoPintura(it) + '" data-c="pintar" ' + ids + ' style="width:72px"> de ' + it.qtd + '</label><div class="acts"><button class="btn pri sm" data-a="etapa" data-e="embalagem" ' + ids + '>Pintura concluída</button></div>';
    } else if (it.etapa === 'embalagem') {
      extra = '<div class="acts"><button class="btn pri sm" data-a="etapa" data-e="pronto" ' + ids + '>Embalagem concluída</button></div>';
    }
    return '<article class="card" draggable="true" ' + ids + '>' +
      '<div class="who"><button data-a="abrir" data-oid="' + o.id + '" title="Abrir pedido"><span class="mono">' + K.codigo(o.codigo) + '</span> ' + esc(o.clienteNome) + '</button>' + dueTag(o.prazo) + '</div>' +
      '<h3>' + esc(it.peca) + '</h3>' +
      '<div class="meta"><span>' + it.qtd + ' un</span>' + (f || it.cor ? '<span class="sw">' + dot(cor) + (f ? esc(App.filNome(f)) : '') + '</span>' : '') + (p ? '<span>' + esc(p.nome) + '</span>' : '') + (falta ? '<span>≈ ' + K.fmtMin(falta) + '</span>' : '') + '</div>' +
      barra(c.feito / c.alvo, cor) +
      '<div class="cnt"><div class="num">' + c.feito + '<small> / ' + c.alvo + ' ' + c.rotulo + ', ' + pct + '%</small></div>' +
      '<div class="steps"><button class="btn" data-a="bump" data-d="-1" ' + ids + ' aria-label="Menos uma">−1</button><button class="btn" data-a="bump" data-d="1" ' + ids + ' aria-label="Mais uma">+1</button><button class="btn" data-a="bump" data-d="5" ' + ids + '>+5</button><button class="btn" data-a="bump" data-d="10" ' + ids + '>+10</button></div></div>' +
      (it.obs ? '<div class="meta" style="margin-top:8px">' + esc(it.obs) + '</div>' : '') + extra + '</article>';
  }

  // --- linhas compactas (modos "Por prazo" e "Lista") ---
  const MODOS = [['prazo', 'Por prazo'], ['lista', 'Lista'], ['colunas', 'Colunas']];
  const ETAPAS_FILTRO = K.ETAPAS.filter((e) => e.id !== 'pronto');

  function dueDia(prazo) {
    const d = K.dueInfo(prazo);
    if (!d) return '<span class="tag mu">Sem prazo</span>';
    if (d.dias < 0 || d.dias <= 1) return '<span class="tag ' + d.nivel + '">' + esc(d.texto) + '</span>';
    const [y, m, dd] = prazo.split('-').map(Number);
    const sem = new Date(y, m - 1, dd).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    return '<span class="tag">' + esc(sem) + ' ' + d.fmt + '</span>';
  }

  function itemLinha(o, it) {
    const c = K.contador(it);
    const pct = Math.round((c.feito / c.alvo) * 100);
    const f = Store.filamentos.get(it.filamentoId);
    const cor = f ? f.hex : it.cor;
    const imps = App.cfg().impressoras;
    const p = imps.find((x) => x.id === it.impressoraId);
    const ids = 'data-oid="' + o.id + '" data-iid="' + it.id + '"';
    const falta = it.etapa === 'fila' || it.etapa === 'imprimindo' ? K.num(it.min) * Math.max(0, it.qtd - (it.feito || 0)) : 0;
    let acao = '';
    if (it.etapa === 'fila') acao = '<button class="btn pri sm" data-a="etapa" data-e="imprimindo" ' + ids + '>Começar</button>';
    else if (it.etapa === 'imprimindo') {
      acao = (it.feito || 0) >= it.qtd
        ? '<button class="btn pri sm" data-a="etapa" data-e="pintura" ' + ids + '>Pintar</button><button class="btn sm" data-a="etapa" data-e="embalagem" ' + ids + '>Embalar</button>'
        : '<button class="btn sm" data-a="etapa" data-e="tudo" ' + ids + '>Impressão pronta</button>';
    } else if (it.etapa === 'pintura') acao = '<button class="btn pri sm" data-a="etapa" data-e="embalagem" ' + ids + '>Pintura pronta</button>';
    else if (it.etapa === 'embalagem') acao = '<button class="btn pri sm" data-a="etapa" data-e="pronto" ' + ids + '>Embalagem pronta</button>';
    const aberto = !!S.abertos[it.id];
    let extra = '';
    if (aberto) {
      const selImp = imps.length ? '<label class="inl">Impressora <select data-c="impressora" ' + ids + '><option value="">A definir</option>' + imps.map((x) => '<option value="' + x.id + '"' + (x.id === it.impressoraId ? ' selected' : '') + '>' + esc(x.nome) + '</option>').join('') + '</select></label>' : '';
      const pint = it.etapa === 'pintura' ? '<label class="inl">Peças a pintar <input type="number" min="1" max="' + it.qtd + '" value="' + K.alvoPintura(it) + '" data-c="pintar" ' + ids + ' style="width:70px"> de ' + it.qtd + '</label>' : '';
      const etp = '<label class="inl">Etapa <select data-c="etapaItem" ' + ids + '>' + ETAPAS_FILTRO.concat([{ id: 'pronto', nome: 'Pronto' }]).map((e) => '<option value="' + e.id + '"' + (e.id === it.etapa ? ' selected' : '') + '>' + esc(e.nome) + '</option>').join('') + '</select></label>';
      extra = '<div class="ir-x">' + selImp + pint + etp + '<button class="btn sm" data-a="abrir" data-oid="' + o.id + '">Abrir pedido</button>' + (it.obs ? '<span class="mu" style="flex-basis:100%">' + esc(it.obs) + '</span>' : '') + '</div>';
    }
    return '<div class="ir' + (aberto ? ' open' : '') + '">' +
      '<div class="ir-main"><button class="ir-t" data-a="abrir" data-oid="' + o.id + '" title="Abrir pedido"><span class="mono">' + K.codigo(o.codigo) + '</span> <b>' + esc(o.clienteNome) + '</b></button>' +
      '<div class="ir-p">' + esc(it.peca) + '</div>' +
      '<div class="meta"><span>' + it.qtd + ' un</span>' + (f ? '<span class="sw">' + dot(cor) + esc(App.filNome(f)) + '</span>' : '') + (p ? '<span>' + esc(p.nome) + '</span>' : '') + (falta ? '<span>≈ ' + K.fmtMin(falta) + '</span>' : '') + '</div></div>' +
      '<div class="ir-s"><span class="pill e-' + it.etapa + '">' + esc(it.etapa === 'embalagem' ? 'Embalagem' : K.etapaNome(it.etapa)) + '</span></div>' +
      '<div class="ir-g mini"><span class="bar"><i style="width:' + pct + '%;background:' + esc(cor) + '"></i></span><span style="width:auto;white-space:nowrap">' + c.feito + '/' + c.alvo + '</span></div>' +
      '<div class="ir-d">' + dueDia(o.prazo) + '</div>' +
      '<div class="ir-c steps"><button class="btn sm" data-a="bump" data-d="-1" ' + ids + ' aria-label="Menos uma">−1</button><button class="btn sm" data-a="bump" data-d="1" ' + ids + '>+1</button><button class="btn sm" data-a="bump" data-d="5" ' + ids + '>+5</button><button class="btn sm" data-a="bump" data-d="10" ' + ids + '>+10</button></div>' +
      '<div class="ir-a">' + acao + '<button class="btn sm ghost" data-a="expandir" data-id="' + it.id + '" aria-expanded="' + aberto + '" aria-label="Detalhes">' + (aberto ? '▴' : '▾') + '</button></div>' + extra + '</div>';
  }

  function bucket(o) {
    const d = K.dueInfo(o.prazo);
    if (!d) return ['sem', 'Sem prazo', 9, ''];
    if (d.dias < 0) return ['atr', 'Atrasados', 0, 'bad'];
    if (d.dias === 0) return ['hoje', 'Hoje', 1, 'warn'];
    if (d.dias === 1) return ['amanha', 'Amanhã', 2, 'warn'];
    if (d.dias <= 7) return ['semana', 'Próximos 7 dias', 3, ''];
    if (d.dias <= 30) return ['mes', 'Próximas semanas', 4, ''];
    return ['depois', 'Mais adiante', 5, ''];
  }
  const porPrazo = (a, b) => {
    const da = a.o.prazo || '9999', db = b.o.prazo || '9999';
    return da < db ? -1 : da > db ? 1 : (a.o.codigo || 0) - (b.o.codigo || 0) || (a.it.ord || 0) - (b.it.ord || 0);
  };

  V.producao = () => {
    const base = App.itensAbertos().filter(({ o }) => App.casaBusca(o)).filter(({ it }) => it.etapa !== 'pronto');
    const modo = S.prodModo;
    const seg = '<div class="chips" role="group" aria-label="Modo de visualização">' + MODOS.map(([k, n]) => '<button class="chip" aria-pressed="' + (modo === k) + '" data-a="modo" data-k="' + k + '">' + n + '</button>').join('') + '</div>';
    const titulo = base.length + (base.length === 1 ? ' item' : ' itens') + ' em andamento.';

    if (modo === 'colunas') {
      const etapas = ETAPAS_FILTRO;
      if (!etapas.find((e) => e.id === S.stage)) S.stage = 'imprimindo';
      const msgVazio = { fila: 'Nada esperando.', imprimindo: 'Nada imprimindo agora.', pintura: 'Nenhuma peça na pintura.', embalagem: 'Nada para embalar.' };
      const tabs = '<div class="stagetabs" role="tablist">' + etapas.map((e) => '<button class="chip" role="tab" aria-pressed="' + (S.stage === e.id) + '" data-a="stage" data-e="' + e.id + '">' + esc(e.nome) + ' <em>' + base.filter(({ it }) => it.etapa === e.id).length + '</em></button>').join('') + '</div>';
      const cols = etapas.map((e) => {
        const lista = base.filter(({ it }) => it.etapa === e.id).sort(porPrazo);
        return '<section class="col ' + (S.stage === e.id ? 'on' : '') + '" data-e="' + e.id + '"><h2>' + esc(e.nome) + '<em>' + lista.length + '</em></h2><div class="colbody">' +
          (lista.map(({ o, it }) => itemCard(o, it)).join('') || '<div class="empty">' + msgVazio[e.id] + '</div>') + '</div></section>';
      }).join('');
      return head('Produção', titulo + ' Arraste os cartões entre as colunas no notebook.', seg) + tabs + '<div class="board">' + cols + '</div>';
    }

    // filtro de etapa
    const chipsEtapa = '<div class="chips" style="margin:12px 0">' + [['todas', 'Todas']].concat(ETAPAS_FILTRO.map((e) => [e.id, e.nome])).map(([k, n]) => {
      const cnt = k === 'todas' ? base.length : base.filter(({ it }) => it.etapa === k).length;
      return '<button class="chip" aria-pressed="' + (S.prodEtapa === k) + '" data-a="prodEtapa" data-k="' + k + '">' + esc(n) + ' <em>' + cnt + '</em></button>';
    }).join('') + '</div>';
    const itens = base.filter(({ it }) => S.prodEtapa === 'todas' || it.etapa === S.prodEtapa);
    if (!itens.length) {
      return head('Produção', titulo, seg) + chipsEtapa + '<div class="panel">' + empty(base.length ? 'Nada nesta etapa' : 'Nada em produção', base.length ? 'Escolha outra etapa acima.' : 'Crie um pedido para ele aparecer aqui.', base.length ? '' : '<button class="btn pri" data-a="novo">Novo pedido</button>') + '</div>';
    }

    if (modo === 'lista') {
      const ordens = { prazo: porPrazo, pedido: (a, b) => (a.o.codigo || 0) - (b.o.codigo || 0) || (a.it.ord || 0) - (b.it.ord || 0), cliente: (a, b) => a.o.clienteNome.localeCompare(b.o.clienteNome, 'pt-BR') || porPrazo(a, b), etapa: (a, b) => K.ETAPAS.findIndex((e) => e.id === a.it.etapa) - K.ETAPAS.findIndex((e) => e.id === b.it.etapa) || porPrazo(a, b) };
      const ord = '<label class="inl" style="margin:0">Ordenar por <select data-c="prodOrdem">' + [['prazo', 'Prazo de entrega'], ['pedido', 'Número do pedido'], ['cliente', 'Cliente'], ['etapa', 'Etapa']].map(([k, n]) => '<option value="' + k + '"' + (S.prodOrdem === k ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>';
      return head('Produção', titulo, seg) + '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between">' + chipsEtapa + ord + '</div>' +
        '<div class="irows">' + itens.sort(ordens[S.prodOrdem] || porPrazo).map(({ o, it }) => itemLinha(o, it)).join('') + '</div>';
    }

    // por prazo
    const grupos = {};
    itens.sort(porPrazo).forEach((x) => { const b = bucket(x.o); (grupos[b[0]] = grupos[b[0]] || { b, lista: [] }).lista.push(x); });
    const html = Object.values(grupos).sort((a, b) => a.b[2] - b.b[2]).map((g) => {
      const fechado = !!S.fechados[g.b[0]];
      return '<section class="grp"><button class="grp-h ' + g.b[3] + '" data-a="grupo" data-k="' + g.b[0] + '" aria-expanded="' + !fechado + '"><span>' + (fechado ? '▸' : '▾') + ' ' + esc(g.b[1]) + '</span><em>' + g.lista.length + (g.lista.length === 1 ? ' item' : ' itens') + '</em></button>' +
        (fechado ? '' : '<div class="irows">' + g.lista.map(({ o, it }) => itemLinha(o, it)).join('') + '</div>') + '</section>';
    }).join('');
    return head('Produção', titulo + ' Agrupado pela data de entrega.', seg) + chipsEtapa + html;
  };

  // ---------- Pedidos ----------
  V.pedidos = () => {
    const filtros = [['abertos', 'Abertos'], ['atrasados', 'Atrasados'], ['prontos', 'Prontos'], ['areceber', 'A receber'], ['enviados', 'Enviados'], ['todos', 'Todos']];
    const passa = (o) => {
      const st = K.orderStatus(o);
      if (S.pedFiltro === 'abertos') return st !== 'enviado';
      if (S.pedFiltro === 'atrasados') { const d = K.dueInfo(o.prazo); return st !== 'enviado' && d && d.dias < 0; }
      if (S.pedFiltro === 'prontos') return st === 'pronto';
      if (S.pedFiltro === 'areceber') { const p = App.pagStatus(o); return !!p && p.falta > 0; }
      if (S.pedFiltro === 'enviados') return st === 'enviado';
      return true;
    };
    const lista = App.orders().filter(passa).filter((o) => App.casaBusca(o)).sort((a, b) => {
      if (S.pedFiltro === 'enviados' || S.pedFiltro === 'todos') return (b.codigo || 0) - (a.codigo || 0);
      const da = a.prazo || '9999', db = b.prazo || '9999';
      return da < db ? -1 : da > db ? 1 : (a.codigo || 0) - (b.codigo || 0);
    });
    const chips = '<div class="chips" style="margin-bottom:12px">' + filtros.map(([k, n]) => '<button class="chip" aria-pressed="' + (S.pedFiltro === k) + '" data-a="filtro" data-k="' + k + '">' + n + '</button>').join('') + '</div>';
    const linhas = lista.map((o) => {
      const st = K.orderStatus(o);
      const pct = Math.round(K.orderPct(o) * 100);
      return '<button class="row" data-a="abrir" data-oid="' + o.id + '"><span class="mono">' + K.codigo(o.codigo) + '</span><span class="cl">' + esc(o.clienteNome) + '</span><span class="it">' + esc(K.resumoItens(o)) + '</span>' +
        '<span class="mini"><span class="bar"><i style="width:' + pct + '%"></i></span><span>' + pct + '%</span></span>' + '<span>' + pill(st) + '</span>' + '<span>' + (st === 'enviado' ? '<span class="tag">' + esc(App.fmtData(o.enviadoEm)) + '</span>' : dueTag(o.prazo)) + '<span class="pg-m"> ' + App.pagTag(o) + '</span></span>' + '<span class="r vl"><span class="mono">' + (o.valor ? K.money(o.valor) : '') + '</span><br>' + App.pagTag(o) + '</span></button>';
    }).join('');
    const tabela = lista.length
      ? '<div class="rows"><div class="row hd"><span>Pedido</span><span>Cliente</span><span>Itens</span><span>Andamento</span><span>Status</span><span>Prazo</span><span class="r vl">Valor</span></div>' + linhas + '</div>'
      : '<div class="panel">' + empty('Nenhum pedido aqui', S.busca ? 'Nada encontrado para a busca.' : 'Mude o filtro ou crie um pedido.', '<button class="btn pri" data-a="novo">Novo pedido</button>') + '</div>';
    return head('Pedidos', lista.length + (lista.length === 1 ? ' pedido' : ' pedidos'), '<button class="btn pri" data-a="novo">Novo pedido</button>') + chips + tabela;
  };

  // ---------- Entregas ----------
  V.entregas = () => {
    const todos = App.orders().filter((o) => App.casaBusca(o));
    const prontos = todos.filter((o) => K.orderStatus(o) === 'pronto').sort((a, b) => (a.prazo || '9999') < (b.prazo || '9999') ? -1 : 1);
    const quase = todos.filter((o) => !o.enviadoEm && K.orderStatus(o) !== 'pronto' && K.itens(o).some((i) => i.etapa === 'pronto'));
    const enviados = todos.filter((o) => o.enviadoEm).sort((a, b) => b.enviadoEm - a.enviadoEm).slice(0, 15);
    const cardPronto = (o) => {
      const fone = App.fone(o);
      const link = K.waLink(fone, K.msg(App.cfg().msgs.pronto, o));
      return '<article class="card"><div class="who"><span class="mono">' + K.codigo(o.codigo) + '</span>' + dueTag(o.prazo) + '</div><h3>' + esc(o.clienteNome) + '</h3><div class="meta">' + esc(K.resumoItens(o)) + '</div>' +
        '<div class="meta" style="margin-top:6px">' + (o.valor ? '<span class="mono">' + K.money(o.valor) + '</span>' + App.pagTag(o) : '') + (fone ? '<span>' + esc(fone) + '</span>' : '<span>Sem WhatsApp cadastrado</span>') + '</div>' +
        '<div class="acts">' + (link ? '<a class="btn sm" href="' + link + '" target="_blank" rel="noopener">Avisar no WhatsApp</a>' : '') + '<button class="btn pri sm" data-a="enviar" data-oid="' + o.id + '">Marcar enviado</button><button class="btn sm ghost" data-a="abrir" data-oid="' + o.id + '">Detalhes</button></div></article>';
    };
    return head('Entregas', 'Pedidos com todos os itens prontos esperam aqui até você enviar.') +
      '<h2 class="sub">Prontos para enviar <em>' + prontos.length + '</em></h2>' +
      (prontos.length ? '<div class="cards" style="margin-bottom:22px">' + prontos.map(cardPronto).join('') + '</div>' : '<div class="panel" style="margin-bottom:22px">' + empty('Nada pronto para enviar', 'Quando o último item de um pedido terminar a embalagem, ele aparece aqui.') + '</div>') +
      (quase.length ? '<h2 class="sub">Faltam itens <em>' + quase.length + '</em></h2><div class="panel" style="margin-bottom:22px"><div class="list">' + quase.map((o) => {
        const its = K.itens(o); const n = its.filter((i) => i.etapa === 'pronto').length;
        return '<button class="li" data-a="abrir" data-oid="' + o.id + '"><span class="mono">' + K.codigo(o.codigo) + '</span><span class="grow"><span class="t">' + esc(o.clienteNome) + '</span></span><span class="tag">' + n + ' de ' + its.length + ' itens prontos</span></button>';
      }).join('') + '</div></div>' : '') +
      '<h2 class="sub">Enviados recentemente</h2><div class="panel">' + (enviados.length ? '<div class="list">' + enviados.map((o) =>
        '<div class="li" style="cursor:default"><span class="mono">' + K.codigo(o.codigo) + '</span><span class="grow"><span class="t">' + esc(o.clienteNome) + '</span><br><span class="s">' + esc(K.resumoItens(o)) + (o.rastreio ? ', ' + esc(o.rastreio) : '') + '</span></span><span class="tag">' + esc(App.fmtData(o.enviadoEm)) + '</span><button class="btn sm ghost" data-a="reabrir" data-oid="' + o.id + '">Reabrir</button></div>').join('') + '</div>' : empty('Nenhum envio registrado')) + '</div>';
  };


  // ---------- Caixa ----------
  V.caixa = () => {
    if (!S.mes) S.mes = K.isoDia(new Date()).slice(0, 7);
    const mes = S.mes;
    const [y, m] = mes.split('-').map(Number);
    const nomeMes0 = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
    const nomeMes = nomeMes0.charAt(0).toUpperCase() + nomeMes0.slice(1);
    const todos = Store.caixa.list().sort((a, b) => ((a.data || '') < (b.data || '') ? -1 : (a.data || '') > (b.data || '') ? 1 : (a.criadoEm || 0) - (b.criadoEm || 0)));
    let acc = 0;
    const comSaldo = todos.map((x) => { acc += x.tipo === 'entrada' ? K.num(x.valor) : -K.num(x.valor); return { x, saldo: acc }; });
    const q = S.busca.trim().toLowerCase();
    const doMes = comSaldo.filter(({ x }) => (x.data || '').startsWith(mes));
    const entradas = doMes.filter(({ x }) => x.tipo === 'entrada').reduce((s, { x }) => s + K.num(x.valor), 0);
    const saidas = doMes.filter(({ x }) => x.tipo !== 'entrada').reduce((s, { x }) => s + K.num(x.valor), 0);
    const ate = comSaldo.filter(({ x }) => (x.data || '').slice(0, 7) <= mes);
    const saldoFim = ate.length ? ate[ate.length - 1].saldo : 0;
    const aReceber = App.orders().reduce((s, o) => s + Math.max(0, K.num(o.valor) - App.recebido(o)), 0);
    const cor = (n) => (n < 0 ? 'var(--bad)' : 'var(--ok)');

    const tiles = '<div class="tiles money">' +
      '<div class="tile ac"><b style="color:var(--ok)">' + K.money(entradas) + '</b><span>entradas no mês</span></div>' +
      '<div class="tile"><b style="color:var(--bad)">' + K.money(saidas) + '</b><span>saídas no mês</span></div>' +
      '<div class="tile"><b style="color:' + cor(entradas - saidas) + '">' + K.money(entradas - saidas) + '</b><span>resultado do mês</span></div>' +
      '<div class="tile"><b style="color:' + cor(saldoFim) + '">' + K.money(saldoFim) + '</b><span>saldo em caixa até o fim do mês</span></div>' +
      '<div class="tile"><b>' + K.money(aReceber) + '</b><span>a receber de pedidos</span></div></div>';

    const lista = doMes.filter(({ x }) => !q || ((x.descricao || '') + ' ' + (x.categoria || '')).toLowerCase().includes(q)).reverse();
    const linhas = lista.map(({ x, saldo }) => {
      const o = x.pedidoId ? Store.orders.get(x.pedidoId) : null;
      const ent = x.tipo === 'entrada';
      const d = (x.data || '').split('-');
      return '<button class="mv" data-a="movEditar" data-id="' + x.id + '"><span class="mono">' + (d[2] || '') + '/' + (d[1] || '') + '</span>' +
        '<span class="desc"><span class="t">' + esc(x.descricao || x.categoria || '') + '</span><span class="s">' + esc([x.categoria, x.forma].filter(Boolean).join(', ')) + (o ? ' <span class="mono">' + K.codigo(o.codigo) + '</span>' : '') + '</span></span>' +
        '<span class="mono val" style="color:' + (ent ? 'var(--ok)' : 'var(--bad)') + '">' + (ent ? '+ ' : '− ') + K.money(x.valor) + '</span>' +
        '<span class="mono mu sal">' + K.money(saldo) + '</span></button>';
    }).join('');
    const tabela = lista.length
      ? '<div class="rows"><div class="mv hd"><span>Data</span><span>Descrição</span><span class="r">Valor</span><span class="r sal">Saldo</span></div>' + linhas + '</div>'
      : '<div class="panel">' + empty('Nenhum lançamento em ' + nomeMes, q ? 'Nada encontrado para a busca.' : 'Registre uma entrada ou uma saída para começar.',
        '<button class="btn pri" data-a="mov" data-t="entrada">Nova entrada</button> <button class="btn" data-a="mov" data-t="saida">Nova saída</button>') + '</div>';

    // saídas por categoria
    const porCat = {};
    doMes.filter(({ x }) => x.tipo !== 'entrada').forEach(({ x }) => { const c = x.categoria || 'Outros'; porCat[c] = (porCat[c] || 0) + K.num(x.valor); });
    const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
    const maxCat = cats.length ? cats[0][1] : 1;
    const painelCat = cats.length
      ? '<section class="panel" style="margin-top:14px"><h2>Saídas por categoria</h2>' + cats.map(([c, v]) =>
        '<div class="mini" style="margin:6px 0"><span style="width:150px;font-size:13px">' + esc(c) + '</span><span class="bar"><i style="width:' + Math.round((v / maxCat) * 100) + '%;background:var(--bad)"></i></span><span style="width:96px" class="mono">' + K.money(v) + '</span></div>').join('') + '</section>' : '';

    const navMes = '<div class="acts" style="margin:0;align-items:center"><button class="btn sm" data-a="mesAnt" aria-label="Mês anterior">‹</button><b style="min-width:150px;text-align:center">' + esc(nomeMes) + '</b><button class="btn sm" data-a="mesProx" aria-label="Próximo mês">›</button><button class="btn sm ghost" data-a="mesHoje">Hoje</button></div>';
    return head('Caixa', 'Livro caixa: tudo o que entrou e saiu.', '<div class="acts" style="margin:0"><button class="btn pri" data-a="mov" data-t="entrada">Nova entrada</button><button class="btn" data-a="mov" data-t="saida">Nova saída</button></div>') +
      '<div style="margin-bottom:12px">' + navMes + '</div>' + tiles + tabela + painelCat;
  };

  // ---------- Clientes ----------
  V.clientes = () => {
    const stats = {};
    App.orders().forEach((o) => { const s = stats[o.clienteId] || (stats[o.clienteId] = { n: 0, v: 0 }); s.n++; s.v += K.num(o.valor); });
    const q = S.busca.trim().toLowerCase();
    const lista = App.clientes().filter((c) => !q || (c.nome + ' ' + (c.fone || '')).toLowerCase().includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const linhas = lista.map((c) => {
      const s = stats[c.id] || { n: 0, v: 0 };
      const link = K.waLink(c.fone, 'Olá, ' + c.nome + '!');
      return '<div class="li" data-a="cliente" data-id="' + c.id + '"><span class="grow"><span class="t">' + esc(c.nome) + '</span><br><span class="s">' + (esc(c.fone) || 'Sem WhatsApp') + '</span></span><span class="tag">' + s.n + (s.n === 1 ? ' pedido' : ' pedidos') + '</span><span class="mono" style="width:110px;text-align:right">' + (s.v ? K.money(s.v) : '') + '</span>' +
        (link ? '<a class="btn sm" href="' + link + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</div>';
    }).join('');
    return head('Clientes', lista.length + ' cadastrados', '<button class="btn pri" data-a="novoCliente">Novo cliente</button>') +
      '<div class="panel">' + (lista.length ? '<div class="list">' + linhas + '</div>' : empty('Nenhum cliente ainda', 'Eles são criados sozinhos quando você registra um pedido.')) + '</div>';
  };

  // ---------- Estoque ----------
  V.estoque = () => {
    const lista = App.fils().sort((a, b) => (a.material + a.nome).localeCompare(b.material + b.nome, 'pt-BR'));
    const cards = lista.map((f) => {
      const peso = K.num(f.pesoRolo, 1000) || 1000;
      const rest = K.num(f.restante);
      const baixo = rest <= K.num(f.minimo);
      return '<article class="card"><div class="who"><span class="sw">' + '<span>' + esc([f.material || 'Filamento', f.marca].filter(Boolean).join(' ')) + '</span></span>' + (baixo ? '<span class="tag bad">Acabando</span>' : '') + '</div>' +
        '<div class="rolo">' + App.rolo(f.hex, rest / peso) + '<div><h3>' + esc(f.nome || 'Sem nome') + '</h3><div class="num">' + Math.round(rest) + '<small> g de ' + Math.round(peso) + ' g</small></div></div></div>' +
        '<div class="acts"><button class="btn sm" data-a="filMenos" data-id="' + f.id + '">−50 g</button><button class="btn sm" data-a="filRolo" data-id="' + f.id + '">Rolo novo</button><button class="btn sm ghost" data-a="filEditar" data-id="' + f.id + '">Editar</button></div></article>';
    }).join('');
    return head('Estoque de filamento', 'O desconto é automático quando o pedido informa gramas por peça.', '<button class="btn pri" data-a="novoFil">Novo filamento</button>') +
      (lista.length ? '<div class="cards">' + cards + '</div>' : '<div class="panel">' + empty('Nenhum filamento cadastrado', 'Cadastre rolos para controlar o estoque e escolher a cor nos pedidos.') + '</div>');
  };

  // ---------- Ajustes ----------
  V.ajustes = () => {
    const c = App.cfg();
    const tema = S.tema || 'auto';
    const temExemplo = App.orders().concat(App.clientes(), App.fils(), Store.caixa.list()).some((x) => x.exemplo);
    const imps = c.impressoras.map((p) => '<div class="li" style="cursor:default"><input value="' + esc(p.nome) + '" data-c="impNome" data-id="' + p.id + '" aria-label="Nome da impressora" style="flex:1"><button class="btn sm dng" data-a="impDel" data-id="' + p.id + '">Remover</button></div>').join('');
    return head('Ajustes') +
      '<div class="grid2">' +
      '<section class="panel"><h2>Loja</h2><label class="f" style="display:block"><label>Nome que aparece no topo<input id="cfg-loja" value="' + esc(c.loja) + '" data-c="loja"></label></label>' +
      '<h2 style="margin-top:20px">Aparência</h2><div class="chips">' + [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, n]) => '<button class="chip" aria-pressed="' + (tema === k) + '" data-a="tema" data-k="' + k + '">' + n + '</button>').join('') + '</div><div class="cores" role="group" aria-label="Cor do sistema">' + App.CORES.map(([k, n]) => '<button data-a="cor" data-k="' + k + '" data-cor="' + k + '" aria-pressed="' + ((S.cor || 'petroleo') === k) + '"><i></i>' + n + '</button>').join('') + '</div>' +
      (document.fullscreenEnabled && !window.matchMedia('(display-mode:fullscreen)').matches ? '<div class="acts"><button class="btn" data-a="telaCheia">Abrir em tela cheia</button></div>' : '') + '</section>' +
      '<section class="panel"><h2>Impressoras</h2><div class="list">' + imps + '</div><div class="acts"><input id="novaImp" placeholder="Ex.: Bambu A1" aria-label="Nova impressora"><button class="btn pri" data-a="impAdd">Adicionar</button></div></section>' +
      '<section class="panel"><h2>Mensagens para o cliente</h2><p class="mu" style="margin-top:0">Use {cliente}, {pedido}, {itens}, {prazo} e {rastreio}.</p><div class="f">' +
      [['novo', 'Pedido recebido'], ['pronto', 'Pedido pronto'], ['enviado', 'Pedido enviado']].map(([k, n]) => '<label class="w">' + n + '<textarea rows="3" data-c="msg" data-k="' + k + '">' + esc(c.msgs[k]) + '</textarea></label>').join('') + '</div></section>' +
      '<section class="panel"><h2>Sócio e acesso</h2><p style="margin-top:0">Cada pessoa entra com o próprio e-mail e senha. Para liberar alguém novo, crie o usuário no Firebase e inclua o e-mail nas regras do banco.</p>' +
      '<h2 style="margin-top:16px">Dados</h2><div class="acts" style="margin-top:0"><button class="btn" data-a="xlsx">Baixar relatório em Excel</button><button class="btn" data-a="backup">Salvar backup (.json)</button><button class="btn" data-a="importar">Restaurar backup</button></div>' +
      '<div class="acts"><button class="btn" data-a="exemplos">Carregar exemplos</button>' + (temExemplo ? '<button class="btn" data-a="semExemplos">Remover exemplos</button>' : '') + '<button class="btn dng" data-a="apagarTudo">Apagar tudo</button></div>' +
      '<p class="mu" style="margin:10px 0 0;font-size:12.5px">O restaurar aceita o backup do painel antigo e os backups deste painel. O botão Apagar tudo não mexe no Caixa.</p></section>' +
      '</div>';
  };

  V.mais = () =>
    head('Mais') + '<nav class="menu">' + [['calculadora', 'Calculadora', 'Custo, preço de venda e lucro da peça'], ['caixa', 'Caixa', 'Entradas, saídas e saldo'], ['clientes', 'Clientes', 'Cadastro, WhatsApp e histórico'], ['estoque', 'Estoque', 'Filamentos e avisos de falta'], ['ajustes', 'Ajustes', 'Aparência, impressoras, mensagens e backup']].map(([k, n, d]) =>
      '<a href="#' + k + '">' + App.ICON[k] + '<span><b>' + n + '</b><small>' + d + '</small></span></a>').join('') + '</nav>' +
      (Store.user ? '<div class="acts" style="margin-top:20px"><button class="btn" data-a="sair">Sair (' + esc(Store.user.email || '') + ')</button></div>' : '');
})(window.App);
