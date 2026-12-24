/* Início do app: menu, rotas, desenho da tela e eventos globais. */
(function (App) {
  'use strict';
  const { S, A, C, V, esc, $, $$ } = App;
  const VIEWS = ['painel', 'producao', 'pedidos', 'entregas', 'calculadora', 'caixa', 'clientes', 'estoque', 'ajustes', 'mais'];
  const SIMPLES = ['quadro', 'caixa', 'calculadora', 'ajustes']; // telas do modo post-it
  const NOMES = { quadro: 'Quadro', painel: 'Painel', producao: 'Produção', pedidos: 'Pedidos', entregas: 'Entregas', calculadora: 'Calculadora', caixa: 'Caixa', clientes: 'Clientes', estoque: 'Estoque', ajustes: 'Ajustes', mais: 'Mais' };
  S.slow = false;
  S.forceReady = false;

  const escuro = window.matchMedia('(prefers-color-scheme:dark)');
  App.CORES = [['petroleo', 'Petróleo'], ['grafite', 'Grafite'], ['cobre', 'Cobre'], ['ameixa', 'Ameixa']];
  App.aplicarTema = () => {
    let t = S.tema || 'auto', c = S.cor || 'petroleo';
    try { t = localStorage.getItem('k3d.tema') || t; c = localStorage.getItem('k3d.cor') || c; } catch (e) { /* ignora */ }
    S.tema = t; S.cor = c;
    const r = document.documentElement;
    r.dataset.theme = t === 'auto' ? (escuro.matches ? 'dark' : 'light') : t;
    r.dataset.cor = c;
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = r.dataset.theme === 'dark' ? '#1c2022' : '#eef0f0';
  };
  escuro.addEventListener('change', () => App.aplicarTema());

  function contagens() {
    const abertos = App.orders().filter((o) => !o.enviadoEm);
    return {
      producao: App.itensAbertos().filter(({ it }) => it.etapa !== 'pronto').length,
      pedidos: abertos.length,
      entregas: abertos.filter((o) => K.orderStatus(o) === 'pronto').length
    };
  }

  function chrome() {
    const cfg = App.cfg();
    document.documentElement.toggleAttribute('data-simples', !!S.simples);
    document.documentElement.dataset.view = S.view || '';
    $('#novo').textContent = S.simples ? 'Novo post-it' : 'Novo pedido';
    const marca = App.LOGO + '<span class="nm">' + esc(cfg.loja) + '</span>';
    $('#brand').innerHTML = marca;
    $('#brandm').innerHTML = marca;
    document.title = cfg.loja + ' Pedidos';
    const n = contagens();
    $('#nav').innerHTML = ['painel', 'producao', 'pedidos', 'entregas', 'calculadora', 'caixa', 'clientes', 'estoque', 'ajustes'].map((k) =>
      '<a href="#' + k + '"' + (S.view === k ? ' aria-current="page"' : '') + '>' + App.ICON[k] + '<span>' + NOMES[k] + '</span>' + (n[k] ? '<span class="n">' + n[k] + '</span>' : '') + '</a>').join('');
    const mobAtivo = ['calculadora', 'caixa', 'clientes', 'estoque', 'ajustes'].includes(S.view) ? 'mais' : S.view;
    $('#navs').innerHTML = S.simples ? SIMPLES.map((k) => '<a href="#' + k + '"' + (S.view === k ? ' aria-current="page"' : '') + '>' + NOMES[k] + '</a>').join('') : '';
    $('#tabbar').innerHTML = (S.simples ? SIMPLES : ['painel', 'producao', 'pedidos', 'entregas', 'mais']).map((k) =>
      '<a href="#' + k + '"' + ((S.simples ? S.view : mobAtivo) === k ? ' aria-current="page"' : '') + '>' + App.ICON[k] + '<span>' + NOMES[k] + '</span></a>').join('');
    const local = Store.modo === 'local';
    $('#sidefoot').innerHTML = '<div class="sync ' + (local ? 'off' : '') + '"><i></i><span>' + (window.SIMULACAO ? 'Simulação' : local ? 'Só neste aparelho' : Store.orders.synced ? 'Sincronizado com a equipe' : 'Conectando…') + '</span></div>' + (Store.user ? '<div class="sync" style="flex-wrap:wrap"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis">' + (Store.user.email || '') + '</span><button class="btn sm" data-a="sair" type="button">Sair</button></div>' : '');
    const b = $('#banner');
    let msg = '';
    if (local && !window.SIMULACAO) msg = 'Modo local: os dados ficam só neste aparelho. Preencha o firebase-config.js para sincronizar com a equipe.';
    else if (!Store.orders.synced && S.slow) msg = 'O banco não respondeu agora. Você vê os últimos dados salvos, que podem estar desatualizados.';
    b.hidden = !msg;
    b.textContent = msg;
  }

  function editando() {
    const a = document.activeElement;
    return a && $('#view').contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName);
  }

  App.render = () => {
    S.again = false;
    chrome();
    const v = $('#view');
    if (!Store.orders.ready && !S.forceReady) {
      v.innerHTML = '<div class="empty"><b>Carregando</b>Buscando seus pedidos…</div>';
      return;
    }
    // a calculadora mantém os campos no lugar; só é redesenhada quando algo de fora mudou
    if (S.view === 'calculadora' && $('#calc') && !S.calcNovo && App.calcIgual()) { App.calcLista(); App.updateDlg(); return; }
    S.calcNovo = false;
    const pos = S.view === 'quadro' ? App.quadroPos() : null;
    v.innerHTML = V[S.view]();
    if (S.view === 'quadro') App.quadroVolta(pos);
    if (S.view === 'calculadora') App.calcAtualiza();
    App.updateDlg();
  };

  let raf = 0, dedo = false;
  function agendar() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (S.dragging || dedo || editando()) { S.again = true; return; }
      App.render();
    });
  }

  function rota() {
    const h = location.hash.replace('#', '');
    S.view = S.simples ? (SIMPLES.includes(h) ? h : 'quadro') : VIEWS.includes(h) ? h : 'painel';
    if (S.view === 'calculadora') S.calcNovo = true;
    App.render();
    window.scrollTo(0, 0);
  }

  App.rota = rota;

  // cliques e mudanças
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (el.tagName !== 'A' && e.target.closest('a[href]')) return;
    const f = A[el.dataset.a];
    if (f) f(el, e);
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-c]');
    if (el && C[el.dataset.c]) C[el.dataset.c](el, e);
  });
  // Com o dedo ou o mouse apertado a tela não é redesenhada, senão o toque se perde.
  const depois = () => { if (S.again && !dedo && !editando()) App.render(); };
  document.addEventListener('focusout', () => setTimeout(depois, 0));
  document.addEventListener('pointerdown', () => { dedo = true; }, true);
  ['pointerup', 'pointercancel'].forEach((k) => document.addEventListener(k, () => setTimeout(() => { dedo = false; depois(); }, 60), true));

  // arrastar entre colunas (notebook)
  document.addEventListener('dragstart', (e) => {
    const c = e.target.closest && e.target.closest('.card[data-iid],.nota[data-iid]');
    if (!c) return;
    S.dragging = true;
    S.drag = { oid: c.dataset.oid, iid: c.dataset.iid };
    c.classList.add('drag');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', c.dataset.iid); } catch (x) { /* ignora */ }
  });
  document.addEventListener('dragend', () => {
    S.dragging = false;
    S.drag = null;
    $$('.drag,.over').forEach((x) => x.classList.remove('drag', 'over'));
    if (S.again) App.render();
  });
  document.addEventListener('dragover', (e) => {
    const col = e.target.closest && e.target.closest('.col[data-e],.qc[data-e]');
    if (col && S.drag) {
      e.preventDefault();
      $$('.over').forEach((x) => { if (x !== col) x.classList.remove('over'); });
      col.classList.add('over');
    }
  });
  document.addEventListener('drop', (e) => {
    const col = e.target.closest && e.target.closest('.col[data-e],.qc[data-e]');
    if (!col || !S.drag) return;
    e.preventDefault();
    const { oid, iid } = S.drag;
    S.drag = null;
    S.dragging = false;
    const o = Store.orders.get(oid);
    if (S.simples) App.moverNota(oid, iid, col.dataset.e);
    else if (o && o.itens[iid] && o.itens[iid].etapa !== col.dataset.e) App.mutItem(oid, iid, (it) => K.setEtapa(it, col.dataset.e));
    App.render();
  });

  // barra de cima
  $('#novo').addEventListener('click', () => (S.simples ? A.notaNova() : A.novo()));
  $('#busca').addEventListener('input', (e) => { S.busca = e.target.value; App.render(); });
  $('#quick').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const p = K.parseQuick(e.target.value);
    if (!p) return;
    const o = App.criarPedido({ cliente: p.cliente, itens: [{ peca: p.peca, qtd: p.qtd }] });
    e.target.value = '';
    App.toast('Pedido ' + K.codigo(o.codigo) + ' criado: ' + p.qtd + ' ' + p.peca);
  });
  $('#dlg').addEventListener('close', () => { S.dlg = null; });
  window.addEventListener('hashchange', rota);

  // recarga de versão sem perder a posição
  const hot = window.claude && window.claude.hot;
  if (hot) {
    if (hot.snapshot) hot.snapshot(() => ({ stage: S.stage, f: S.pedFiltro }));
    if (hot.ready) hot.ready((d) => { if (d && d.stage) S.stage = d.stage; if (d && d.f) S.pedFiltro = d.f; });
  }

  try {
    const sv = JSON.parse(localStorage.getItem('k3d.prod') || '{}');
    if (['prazo', 'lista', 'colunas'].includes(sv.m)) S.prodModo = sv.m;
    if (sv.e) S.prodEtapa = sv.e;
    if (sv.o) S.prodOrdem = sv.o;
  } catch (e) { /* ignora */ }
  Store.onError = () => App.toast('Não foi possível salvar. Confira se você tem permissão de edição.');
  App.aplicarTema();
  Store.all().forEach((c) => c.on(agendar));
  rota();
  Store.init().then(() => {
    rota();
    setTimeout(() => { if (!Store.orders.synced) { S.slow = true; S.forceReady = true; App.render(); } }, 10000);
  });
})(window.App);
