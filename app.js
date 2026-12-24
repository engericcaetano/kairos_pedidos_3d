/* Núcleo da tela: estado, utilitários, acesso aos dados. Tudo em window.App. */
(function (g) {
  'use strict';
  const App = { S: { view: 'painel', stage: 'imprimindo', pedFiltro: 'abertos', mes: '', prodModo: 'prazo', prodEtapa: 'todas', prodOrdem: 'prazo', abertos: {}, fechados: {}, busca: '', dragging: false, dlg: null }, A: {}, C: {}, V: {} };

  App.$ = (s, r) => (r || document).querySelector(s);
  App.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
  App.esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const I = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  App.ICON = {
    painel: I('<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>'),
    producao: I('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/><path d="m3 17.5 9 5 9-5" opacity=".5"/>'),
    pedidos: I('<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'),
    entregas: I('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>'),
    clientes: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c2 .6 3.3 2.3 3.6 5.2"/>'),
    estoque: I('<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'),
    ajustes: I('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
    quadro: I('<path d="M4 4h7v7H4zM13 4h7v10h-4l-3-3zM4 13h7v7H4z"/>'),
    calculadora: I('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01"/>'),
    caixa: I('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="12" cy="14.5" r="1.8"/>'),
    mais: I('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>')
  };
  App.LOGO =
    '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="var(--ac)"/><circle cx="16" cy="16" r="10.5" fill="none" stroke="var(--acx)" stroke-opacity=".45" stroke-width="1.4"/><circle cx="16" cy="16" r="7.6" fill="none" stroke="var(--acx)" stroke-opacity=".7" stroke-width="1.4"/><circle cx="16" cy="16" r="4" fill="var(--acx)"/></svg>';
  // Carretel visto de frente. "volta" = progresso da impressão; "rolo" = quanto filamento sobra no rolo.
  const base = '<circle cx="50" cy="50" r="48" class="sp-aba"/>';
  const cubo = '<circle cx="50" cy="50" r="17" class="sp-cubo"/><circle cx="50" cy="50" r="6" class="sp-furo"/>';
  const fios = [23, 28, 33, 38].map((r) => '<circle cx="50" cy="50" r="' + r + '" class="sp-fio"/>').join('');
  App.volta = (hex, pct) => {
    const c = 2 * Math.PI * 31, p = Math.max(0, Math.min(1, pct || 0));
    return '<svg class="spool" viewBox="0 0 100 100" aria-hidden="true">' + base + '<circle cx="50" cy="50" r="31" class="sp-trilho"/>' +
      (p ? '<circle cx="50" cy="50" r="31" fill="none" stroke-width="26" stroke="' + App.esc(hex || 'var(--aci)') + '" stroke-dasharray="' + (c * p).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 50 50)"/>' : '') + fios + cubo + '</svg>';
  };
  App.rolo = (hex, pct) => {
    const p = Math.max(0, Math.min(1, pct || 0));
    return '<svg class="spool" viewBox="0 0 100 100" aria-hidden="true">' + base + '<circle cx="50" cy="50" r="' + (17 + 27 * p).toFixed(1) + '" fill="' + App.esc(hex || '#888') + '"/>' + [23, 28, 33, 38].filter((r) => r < 17 + 27 * p).map((r) => '<circle cx="50" cy="50" r="' + r + '" class="sp-fio"/>').join('') + cubo + '</svg>';
  };

  // ----- dados -----
  App.cfg = () => {
    const c = Store.config.get('main') || {};
    return { loja: c.loja || 'Kairos 3D', impressoras: c.impressoras || [], msgs: Object.assign({}, K.MSGS, c.msgs || {}) };
  };
  App.saveCfg = (patch) => Store.config.commit('main', Object.assign({}, Store.config.get('main') || {}, patch));
  App.orders = () => Store.orders.list();
  App.clientes = () => Store.clientes.list();
  App.fils = () => Store.filamentos.list();
  App.fone = (o) => (Store.clientes.get(o.clienteId) || {}).fone || '';
  App.filNome = (f) => [f.material, f.nome].filter(Boolean).join(' ') + (f.marca ? ' ' + f.marca : '');
  App.recebido = (o) => Store.caixa.list().filter((m) => m.tipo === 'entrada' && m.pedidoId === o.id).reduce((s, m) => s + K.num(m.valor), 0);
  App.pagStatus = (o) => {
    const v = K.num(o.valor), r = App.recebido(o);
    if (!(v > 0)) return null;
    if (r >= v - 0.005) return { k: 'pago', txt: 'Pago', cls: 'ok', falta: 0 };
    if (r <= 0) return { k: 'aberto', txt: 'A receber', cls: 'warn', falta: v };
    const pct = Math.round((r / v) * 100);
    return { k: 'parcial', txt: pct === 50 ? 'Metade paga' : 'Pago ' + pct + '%', cls: 'warn', falta: Math.round((v - r) * 100) / 100 };
  };
  App.pagTag = (o) => { const s = App.pagStatus(o); return s ? '<span class="tag ' + s.cls + '">' + s.txt + '</span>' : ''; };
  App.lancaEntrada = (o, valor, forma, desc, cat) => {
    const m = { id: K.uid(), tipo: 'entrada', valor: Math.round(valor * 100) / 100, data: K.isoDia(new Date()), forma: forma || 'Pix', categoria: cat || 'Venda', pedidoId: o.id, descricao: desc || 'Pedido ' + K.codigo(o.codigo) + ', ' + o.clienteNome, criadoEm: Date.now() };
    Store.caixa.commit(m.id, m);
    return m;
  };
  App.nextCodigo = () => App.orders().reduce((m, o) => Math.max(m, o.codigo || 0), 0) + 1;

  // Todos os itens de pedidos ainda abertos, com o pedido junto.
  App.itensAbertos = () => {
    const out = [];
    App.orders().forEach((o) => { if (!o.enviadoEm) K.itens(o).forEach((it) => out.push({ o, it })); });
    return out;
  };

  App.casaBusca = (o, extra) => {
    const q = App.S.busca.trim().toLowerCase();
    if (!q) return true;
    const hay = [o.clienteNome, K.codigo(o.codigo), String(o.codigo), K.resumoItens(o), extra || ''].join(' ').toLowerCase();
    return hay.includes(q);
  };

  App.upsertCliente = (nome, fone) => {
    const low = nome.trim().toLowerCase();
    let c = Store.clientes.list().find((x) => (x.nome || '').toLowerCase() === low);
    if (!c) {
      c = { id: K.uid(), nome: nome.trim(), fone: fone || '', criadoEm: Date.now() };
      Store.clientes.commit(c.id, c);
    } else if (fone && fone !== c.fone) {
      c = Object.assign({}, c, { fone });
      Store.clientes.commit(c.id, c);
    }
    return c;
  };

  // Altera um item e grava. fn recebe o item e devolve o item novo.
  // O filamento acompanha as peças impressas, seja pelo +1 ou avançando a etapa direto.
  App.mutItem = (oid, iid, fn, quieto) => {
    const cur = Store.orders.get(oid);
    if (!cur || !cur.itens || !cur.itens[iid]) return null;
    const antes = K.orderStatus(cur);
    const o = K.clone(cur);
    const era = cur.itens[iid];
    const r = fn(o.itens[iid], o);
    if (r) o.itens[iid] = r;
    const novo = o.itens[iid], n = (novo.feito || 0) - (era.feito || 0);
    const fil = n && K.num(novo.gramas) > 0 ? Store.filamentos.get(novo.filamentoId) : null;
    if (fil) Store.filamentos.commit(fil.id, Object.assign({}, fil, { restante: Math.max(0, Math.round((K.num(fil.restante) - n * novo.gramas) * 10) / 10) }));
    Store.orders.commit(oid, o);
    if (!quieto && antes !== 'pronto' && K.orderStatus(o) === 'pronto') App.toast('Pedido ' + K.codigo(o.codigo) + ' pronto para enviar');
    return o;
  };

  App.bump = (oid, iid, d) => {
    const cur = Store.orders.get(oid);
    if (!cur || !cur.itens[iid]) return;
    const it = cur.itens[iid];
    const r = K.bump(it, d);
    App.mutItem(oid, iid, () => r.item);
  };

  // Cria um pedido a partir de dados já limpos. Devolve o pedido gravado.
  App.criarPedido = (dados) => {
    const c = App.upsertCliente(dados.cliente, dados.fone);
    const itens = {};
    (dados.itens || []).forEach((it, i) => { const n = K.novoItem(Object.assign({}, it, { ord: i })); itens[n.id] = n; });
    const o = {
      id: K.uid(), codigo: dados.codigo || App.nextCodigo(), clienteId: c.id, clienteNome: c.nome,
      prazo: dados.prazo || '', valor: K.num(dados.valor), obs: dados.obs || '', rastreio: '',
      itens, criadoEm: Date.now(), enviadoEm: dados.enviadoEm || 0
    };
    if (dados.exemplo) o.exemplo = true;
    Store.orders.commit(o.id, o, dados.delay);
    return o;
  };

  // ----- interface -----
  let toastT;
  App.toast = (t) => {
    const e = App.$('#toast');
    e.textContent = t;
    e.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => e.classList.remove('on'), 2600);
  };
  App.openDlg = (html, info) => {
    const d = App.$('#dlg');
    d.innerHTML = html;
    App.S.dlg = info || null;
    if (!d.open) d.showModal();
  };
  App.closeDlg = () => {
    const d = App.$('#dlg');
    if (d.open) d.close();
    App.S.dlg = null;
  };
  // Botão que pede um segundo clique para confirmar.
  App.arm = (btn, label, fn) => {
    if (btn.dataset.arm) {
      clearTimeout(btn._t);
      btn.dataset.arm = '';
      btn.textContent = btn._o;
      btn.classList.remove('arm');
      fn();
      return;
    }
    btn._o = btn.textContent;
    btn.dataset.arm = '1';
    btn.textContent = label;
    btn.classList.add('arm');
    btn._t = setTimeout(() => { btn.dataset.arm = ''; btn.textContent = btn._o; btn.classList.remove('arm'); }, 3500);
  };
  App.fmtData = (ts) => (ts ? new Date(ts).toLocaleDateString('pt-BR') : '');
  App.dueTag = (prazo) => {
    const d = K.dueInfo(prazo);
    return d ? '<span class="tag ' + (d.nivel === 'ok' ? '' : d.nivel) + '">' + App.esc(d.texto) + '</span>' : '';
  };
  App.dot = (hex) => '<span class="dot" style="background:' + App.esc(hex || '#8a94a6') + '"></span>';
  App.pill = (st) => '<span class="pill ' + st + '">' + K.STATUS_NOME[st] + '</span>';

  g.App = App;
})(window);
