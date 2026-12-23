/* Ações (cliques), formulários e diálogos. */
(function (App) {
  'use strict';
  const { S, A, C, esc, $, $$, toast } = App;

  const opt = (v, t, sel) => '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(t) + '</option>';
  const dlg = (titulo, corpo, rodape, sub) =>
    '<div class="dh"><div><h2>' + titulo + '</h2>' + (sub ? '<div class="mu">' + sub + '</div>' : '') + '</div><button class="btn sm ghost" data-a="fechar" aria-label="Fechar">Fechar</button></div><div class="db">' + corpo + '</div><div class="df">' + rodape + '</div>';

  // ---------- Pedido: ver ----------
  App.orderDlgHtml = (o) => {
    const st = K.orderStatus(o);
    const cli = Store.clientes.get(o.clienteId) || {};
    const msgs = App.cfg().msgs;
    const wa = (k, t) => { const l = K.waLink(cli.fone, K.msg(msgs[k], o)); return l ? '<a class="btn sm" target="_blank" rel="noopener" href="' + l + '">' + t + '</a>' : ''; };
    const imps = App.cfg().impressoras;
    const itens = K.itens(o).map((it) => {
      const f = Store.filamentos.get(it.filamentoId);
      const p = imps.find((x) => x.id === it.impressoraId);
      const c = K.contador(it);
      return '<div class="irow"><div class="meta" style="color:var(--tx);font-size:14px"><b>' + esc(it.peca) + '</b><span>' + it.qtd + ' un</span>' + App.dot(f ? f.hex : it.cor) + (f ? '<span>' + esc(App.filNome(f)) + '</span>' : '') + (p ? '<span>' + esc(p.nome) + '</span>' : '') + '</div>' +
        (it.obs ? '<div class="meta" style="margin-top:4px">' + esc(it.obs) + '</div>' : '') +
        '<div class="mini" style="margin-top:8px"><span class="bar"><i style="width:' + Math.round(K.itemPct(it) * 100) + '%"></i></span><span style="width:auto;white-space:nowrap">' + c.feito + '/' + c.alvo + ' ' + c.rotulo + '</span>' +
        '<select data-c="etapaItem" data-oid="' + o.id + '" data-iid="' + it.id + '" aria-label="Etapa" ' + (o.enviadoEm ? 'disabled' : '') + '>' + K.ETAPAS.map((e) => opt(e.id, e.nome, e.id === it.etapa)).join('') + '</select></div></div>';
    }).join('');
    const corpo =
      '<dl class="kv"><dt>Cliente</dt><dd>' + esc(o.clienteNome) + (cli.fone ? ', ' + esc(cli.fone) : '') + '</dd>' +
      '<dt>Prazo</dt><dd>' + (o.prazo ? esc(K.dueInfo(o.prazo).fmt) + ' ' + App.dueTag(o.prazo) : 'Sem prazo') + '</dd>' +
      '<dt>Valor</dt><dd>' + (o.valor ? K.money(o.valor) : 'Não informado') + '</dd>' +
      (o.valor || App.recebido(o) ? '<dt>Recebido</dt><dd>' + K.money(App.recebido(o)) + (o.valor ? (App.recebido(o) >= K.num(o.valor) ? ' <span class="tag ok">Pago</span>' : ' ' + App.pagTag(o) + ' <span class="tag warn">Falta ' + K.money(K.num(o.valor) - App.recebido(o)) + '</span>') : '') + '</dd>' : '') +
      (o.rastreio ? '<dt>Rastreio</dt><dd>' + esc(o.rastreio) + '</dd>' : '') +
      (o.obs ? '<dt>Observações</dt><dd>' + esc(o.obs) + '</dd>' : '') +
      '<dt>Criado</dt><dd>' + esc(App.fmtData(o.criadoEm)) + (o.enviadoEm ? ', enviado em ' + esc(App.fmtData(o.enviadoEm)) : '') + '</dd></dl>' +
      '<h3 class="sub">Itens</h3>' + (itens || '<div class="empty">Sem itens.</div>') +
      '<h3 class="sub" style="margin-top:14px">Avisar o cliente</h3><div class="acts" style="margin-top:0">' +
      (cli.fone ? wa('novo', 'Pedido recebido') + wa('pronto', 'Pedido pronto') + wa('enviado', 'Pedido enviado') : '<span class="mu">Cadastre o WhatsApp do cliente em Editar para usar as mensagens prontas.</span>') + '</div>';
    const rod =
      '<div class="acts" style="margin:0"><button class="btn dng sm" data-a="excluirPedido" data-oid="' + o.id + '">Excluir</button></div>' +
      '<div class="acts" style="margin:0">' + (K.num(o.valor) > App.recebido(o) ? '<button class="btn sm" data-a="pagar" data-oid="' + o.id + '">Registrar pagamento</button>' : '') + '<button class="btn sm" data-a="copiar" data-oid="' + o.id + '">Copiar resumo</button>' + (o.enviadoEm ? '' : '<button class="btn sm" data-a="editar" data-oid="' + o.id + '">Editar</button>') +
      (st === 'pronto' ? '<button class="btn pri" data-a="enviar" data-oid="' + o.id + '">Marcar enviado</button>' : '') + (o.enviadoEm ? '<button class="btn" data-a="reabrir" data-oid="' + o.id + '">Reabrir</button>' : '') + '</div>';
    return dlg('<span class="mu">' + K.codigo(o.codigo) + '</span> ' + esc(o.clienteNome), corpo, rod, App.pill(st) + ' &nbsp;' + Math.round(K.orderPct(o) * 100) + '% concluído');
  };
  App.updateDlg = () => {
    if (!S.dlg || S.dlg.type !== 'order') return;
    const d = $('#dlg');
    if (!d.open) return;
    const o = Store.orders.get(S.dlg.id);
    if (!o) { App.closeDlg(); return; }
    const box = $('.db', d);
    const top = box ? box.scrollTop : 0;
    d.innerHTML = App.orderDlgHtml(o);
    const nb = $('.db', d);
    if (nb) nb.scrollTop = top;
  };
  A.abrir = (el) => {
    const o = Store.orders.get(el.dataset.oid);
    if (!o) return;
    App.openDlg(App.orderDlgHtml(o), { type: 'order', id: o.id });
  };
  A.fechar = () => App.closeDlg();

  A.copiar = async (el) => {
    const o = Store.orders.get(el.dataset.oid);
    if (!o) return;
    const linhas = ['Pedido ' + K.codigo(o.codigo) + ' – ' + o.clienteNome];
    if (o.prazo) linhas.push('Prazo: ' + K.dueInfo(o.prazo).fmt);
    linhas.push('Itens:');
    K.itens(o).forEach((i) => linhas.push('- ' + i.qtd + ' ' + i.peca + (i.obs ? ' (' + i.obs + ')' : '') + ' [' + K.etapaNome(i.etapa) + ']'));
    if (o.valor) linhas.push('Valor: ' + K.money(o.valor));
    try { await navigator.clipboard.writeText(linhas.join('\n')); toast('Resumo copiado'); } catch (e) { toast('Não foi possível copiar aqui'); }
  };
  A.excluirPedido = (el) => App.arm(el, 'Clique de novo para excluir', () => { Store.orders.commit(el.dataset.oid, null); App.closeDlg(); toast('Pedido excluído'); });

  // ---------- Pedido: formulário ----------
  function itemRow(it) {
    const imps = App.cfg().impressoras;
    const fils = App.fils();
    return '<div class="irow" data-id="' + esc(it.id || '') + '"><button class="btn sm ghost x" type="button" data-a="rmItem">Remover</button><div class="f">' +
      '<label class="w2">Peça<input data-f="peca" value="' + esc(it.peca === 'Peça' && !it.id ? '' : it.peca) + '" placeholder="Ex.: Chaveiro com logo"></label>' +
      '<label>Quantidade<input data-f="qtd" type="number" min="1" inputmode="numeric" value="' + (it.qtd || 1) + '"></label>' +
      '<label>Cor<input data-f="cor" type="color" value="' + esc(it.cor || '#8a94a6') + '"></label>' +
      '<label>Filamento<select data-f="filamentoId"><option value="">Sem estoque</option>' + fils.map((f) => opt(f.id, App.filNome(f), f.id === it.filamentoId)).join('') + '</select></label>' +
      '<label>Impressora<select data-f="impressoraId"><option value="">A definir</option>' + imps.map((p) => opt(p.id, p.nome, p.id === it.impressoraId)).join('') + '</select></label>' +
      '<label>Min. por peça<input data-f="min" type="number" min="0" inputmode="numeric" value="' + (it.min || '') + '"></label>' +
      '<label>Gramas por peça<input data-f="gramas" type="number" min="0" step="0.1" inputmode="decimal" value="' + (it.gramas || '') + '"></label>' +
      '<label class="w">Detalhes da peça (nome gravado, laço, cor)<input data-f="obs" value="' + esc(it.obs || '') + '"></label>' +
      '</div></div>';
  }
  function formHtml(o) {
    const cli = o ? Store.clientes.get(o.clienteId) || {} : {};
    const itens = o ? K.itens(o) : [K.novoItem({ id: '', peca: 'Peça' })];
    const corpo =
      '<datalist id="dl-cli">' + App.clientes().map((c) => '<option value="' + esc(c.nome) + '"></option>').join('') + '</datalist>' +
      '<div class="f">' +
      '<label>Cliente<input id="f-cliente" list="dl-cli" value="' + esc(o ? o.clienteNome : '') + '" autocomplete="off" placeholder="Nome do cliente"></label>' +
      '<label>WhatsApp<input id="f-fone" inputmode="tel" value="' + esc(cli.fone || '') + '" placeholder="11 98888-7777"></label>' +
      '<label>Prazo de entrega<input id="f-prazo" type="date" value="' + esc(o ? o.prazo : '') + '"></label>' +
      '<label>Valor total (R$)<input id="f-valor" type="number" min="0" step="0.01" inputmode="decimal" value="' + (o && o.valor ? o.valor : '') + '"></label>' +
      '<label class="w">Observações do pedido<input id="f-obs" value="' + esc(o ? o.obs : '') + '"></label>' +
      (o ? '<div class="w mu" style="font-size:13px">Pagamento: recebido ' + K.money(App.recebido(o)) + (o.valor ? ' de ' + K.money(o.valor) : '') + '. Para registrar um novo recebimento, use “Registrar pagamento” no pedido.</div>' :
        '<label class="w">Pagamento<select id="f-pag" data-c="pagSel"><option value="0">Nada recebido ainda</option><option value="50">Metade recebida (o restante no fim)</option><option value="100">Pago por inteiro</option></select></label>' +
        '<label>Valor recebido agora (R$)<input id="f-rec" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00"></label>' +
        '<label>Forma de pagamento<select id="f-forma">' + ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Outro'].map((f) => opt(f, f, f === 'Pix')).join('') + '</select></label>') + '</div>' +
      '<h3 class="sub" style="margin-top:16px">Itens do pedido</h3><div id="f-itens">' + itens.map(itemRow).join('') + '</div>' +
      '<button class="btn sm" type="button" data-a="addItem">Adicionar item</button>';
    const rod = '<span class="mu" style="align-self:center">' + (o ? 'Editando ' + K.codigo(o.codigo) : 'Número gerado ao salvar') + '</span><div class="acts" style="margin:0"><button class="btn" data-a="fechar">Cancelar</button><button class="btn pri" data-a="salvarPedido"' + (o ? ' data-oid="' + o.id + '"' : '') + '>Salvar pedido</button></div>';
    return dlg(o ? 'Editar pedido' : 'Novo pedido', corpo, rod);
  }
  const recSugerido = () => {
    const pct = K.num(($('#f-pag') || {}).value);
    const v = K.num(($('#f-valor') || {}).value);
    const r = $('#f-rec');
    if (r) r.value = pct && v ? String(Math.round(v * pct) / 100) : pct ? '' : '';
  };
  C.pagSel = () => recSugerido();
  document.addEventListener('input', (e) => { if (e.target.id === 'f-valor' && $('#f-pag') && $('#f-pag').value !== '0') recSugerido(); });
  A.novo = () => { App.openDlg(formHtml(null), { type: 'form' }); setTimeout(() => { const i = $('#f-cliente'); if (i) i.focus(); }, 50); };
  A.editar = (el) => { const o = Store.orders.get(el.dataset.oid); if (o) App.openDlg(formHtml(o), { type: 'form' }); };
  A.addItem = () => { const box = $('#f-itens'); box.insertAdjacentHTML('beforeend', itemRow(K.novoItem({ id: '', peca: 'Peça' }))); const rows = $$('.irow', box); const inp = $('[data-f="peca"]', rows[rows.length - 1]); if (inp) inp.focus(); };
  A.rmItem = (el) => { if ($$('#f-itens .irow').length <= 1) { toast('O pedido precisa de pelo menos um item'); return; } el.closest('.irow').remove(); };

  A.salvarPedido = (el) => {
    const cliente = $('#f-cliente').value.trim();
    if (!cliente) { toast('Informe o cliente'); $('#f-cliente').focus(); return; }
    const rows = $$('#f-itens .irow').map((r) => {
      const g = (k) => ($('[data-f="' + k + '"]', r) || {}).value;
      return {
        id: r.dataset.id,
        f: {
          peca: (g('peca') || '').trim() || 'Peça', qtd: Math.max(1, Math.round(K.num(g('qtd'), 1))), cor: g('cor'),
          filamentoId: g('filamentoId'), impressoraId: g('impressoraId'), min: K.num(g('min')), gramas: K.num(g('gramas')), obs: (g('obs') || '').trim()
        }
      };
    });
    const fone = $('#f-fone').value.trim();
    const comum = { prazo: $('#f-prazo').value, valor: K.num($('#f-valor').value), obs: $('#f-obs').value.trim() };
    const oid = el.dataset.oid;
    if (!oid) {
      const rec = Math.round(K.num(($('#f-rec') || {}).value) * 100) / 100;
      if (rec > 0 && !(comum.valor > 0)) { toast('Informe o valor total para registrar o pagamento'); $('#f-valor').focus(); return; }
      if (rec > comum.valor + 0.005) { toast('O valor recebido é maior que o total do pedido'); $('#f-rec').focus(); return; }
      const f0 = (row) => { const fil = Store.filamentos.get(row.f.filamentoId); return Object.assign({}, row.f, fil ? { cor: fil.hex } : {}); };
      const o = App.criarPedido(Object.assign({ cliente, fone, itens: rows.map((r) => f0(r)) }, comum));
      if (rec > 0) {
        const inteiro = rec >= comum.valor - 0.005;
        App.lancaEntrada(o, rec, $('#f-forma').value, 'Pedido ' + K.codigo(o.codigo) + ', ' + o.clienteNome + (inteiro ? '' : ' (sinal)'), inteiro ? 'Venda' : 'Sinal ou adiantamento');
      }
      App.closeDlg();
      toast('Pedido ' + K.codigo(o.codigo) + ' criado' + (rec > 0 ? ' e pagamento lançado no Caixa' : ''));
      return;
    }
    const base = K.clone(Store.orders.get(oid));
    const c = App.upsertCliente(cliente, fone);
    Object.assign(base, comum, { clienteId: c.id, clienteNome: c.nome });
    const novos = {};
    rows.forEach((r, i) => {
      const old = base.itens[r.id];
      let it = Object.assign(old ? K.clone(old) : K.novoItem({}), r.f, { ord: i });
      const fil = Store.filamentos.get(it.filamentoId);
      if (fil) it.cor = fil.hex;
      if (old) {
        it.feito = K.clamp(it.feito || 0, 0, it.qtd);
        it.embaladas = K.clamp(it.embaladas || 0, 0, it.qtd);
        it.pintadas = K.clamp(it.pintadas || 0, 0, K.alvoPintura(it));
        if (it.etapa === 'pronto') it = K.setEtapa(it, 'pronto');
        else if (it.etapa !== 'fila' && it.etapa !== 'imprimindo') it.feito = it.qtd;
      }
      novos[it.id] = it;
    });
    base.itens = novos;
    Store.orders.commit(oid, base);
    App.closeDlg();
    toast('Pedido atualizado');
  };

  // ---------- Produção ----------
  A.bump = (el) => App.bump(el.dataset.oid, el.dataset.iid, +el.dataset.d);
  A.etapa = (el) => {
    const e = el.dataset.e;
    App.mutItem(el.dataset.oid, el.dataset.iid, (it) => (e === 'tudo' ? Object.assign({}, it, { feito: it.qtd }) : K.setEtapa(it, e)));
  };
  const salvaModo = () => { try { localStorage.setItem('k3d.prod', JSON.stringify({ m: S.prodModo, e: S.prodEtapa, o: S.prodOrdem })); } catch (e) { /* ignora */ } };
  A.modo = (el) => { S.prodModo = el.dataset.k; salvaModo(); App.render(); };
  A.prodEtapa = (el) => { S.prodEtapa = el.dataset.k; salvaModo(); App.render(); };
  A.expandir = (el) => { const id = el.dataset.id; if (S.abertos[id]) delete S.abertos[id]; else S.abertos[id] = true; App.render(); };
  A.grupo = (el) => { const k = el.dataset.k; if (S.fechados[k]) delete S.fechados[k]; else S.fechados[k] = true; App.render(); };
  C.prodOrdem = (el) => { S.prodOrdem = el.value; salvaModo(); el.blur(); App.render(); };
  A.stage = (el) => { S.stage = el.dataset.e; App.render(); };
  A.filtro = (el) => { S.pedFiltro = el.dataset.k; App.render(); };
  C.impressora = (el) => { App.mutItem(el.dataset.oid, el.dataset.iid, (it) => Object.assign({}, it, { impressoraId: el.value })); el.blur(); };
  C.pintar = (el) => {
    App.mutItem(el.dataset.oid, el.dataset.iid, (it) => {
      const n = Object.assign({}, it, { pintar: K.clamp(Math.round(K.num(el.value, it.qtd)), 1, it.qtd) });
      n.pintadas = Math.min(n.pintadas || 0, n.pintar);
      return n.pintadas >= n.pintar ? K.setEtapa(n, 'embalagem') : n;
    });
    el.blur();
  };
  C.etapaItem = (el) => { App.mutItem(el.dataset.oid, el.dataset.iid, (it) => K.setEtapa(it, el.value)); };

  // ---------- Entregas ----------
  A.enviar = (el) => {
    const o = Store.orders.get(el.dataset.oid);
    if (!o) return;
    const ps = App.pagStatus(o);
    const rest = ps && ps.falta > 0
      ? '<label class="w" style="flex-direction:row;align-items:center;gap:8px;color:var(--tx);font-size:14px"><input type="checkbox" id="f-rest" checked> Receber o restante agora (' + K.money(ps.falta) + ') e lançar no Caixa</label><label>Forma de pagamento<select id="f-forma2">' + ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Outro'].map((f) => opt(f, f, f === 'Pix')).join('') + '</select></label>'
      : '';
    const corpo = '<p style="margin-top:0">Confirme o envio de <b>' + esc(K.resumoItens(o)) + '</b> para ' + esc(o.clienteNome) + '.' + (ps ? ' Pagamento: ' + App.pagTag(o) : '') + '</p><div class="f"><label class="w">Código de rastreio ou observação da entrega (opcional)<input id="f-rastreio" value="' + esc(o.rastreio || '') + '"></label>' + rest + '</div>';
    const rod = '<span></span><div class="acts" style="margin:0"><button class="btn" data-a="fechar">Cancelar</button><button class="btn pri" data-a="confirmarEnvio" data-oid="' + o.id + '">Confirmar envio</button></div>';
    App.openDlg(dlg('Marcar como enviado', corpo, rod, K.codigo(o.codigo)), { type: 'form' });
  };
  A.confirmarEnvio = (el) => {
    const o = Store.orders.get(el.dataset.oid);
    if (!o) return;
    const ps = App.pagStatus(o);
    const quitar = ps && ps.falta > 0 && $('#f-rest') && $('#f-rest').checked;
    if (quitar) App.lancaEntrada(o, ps.falta, $('#f-forma2').value, 'Pedido ' + K.codigo(o.codigo) + ', ' + o.clienteNome + ' (restante)', 'Venda');
    Store.orders.commit(o.id, Object.assign(K.clone(o), { enviadoEm: Date.now(), rastreio: ($('#f-rastreio').value || '').trim() }));
    App.closeDlg();
    toast('Pedido ' + K.codigo(o.codigo) + ' enviado' + (quitar ? ' e restante lançado no Caixa' : (ps && ps.falta > 0 ? '. Ainda falta receber ' + K.money(ps.falta) : '')));
  };
  A.reabrir = (el) => {
    const o = Store.orders.get(el.dataset.oid);
    if (!o) return;
    Store.orders.commit(o.id, Object.assign(K.clone(o), { enviadoEm: 0 }));
    toast('Pedido reaberto');
  };


  // ---------- Caixa ----------
  const CATS = {
    entrada: ['Venda', 'Sinal ou adiantamento', 'Outras entradas'],
    saida: ['Filamento', 'Embalagem', 'Frete', 'Energia', 'Equipamento e peças', 'Ferramentas e tintas', 'Marketing', 'Impostos e taxas', 'Outras saídas']
  };
  const FORMAS = ['Pix', 'Dinheiro', 'Cartão', 'Transferência', 'Outro'];
  const catOpts = (tipo, sel) => CATS[tipo === 'entrada' ? 'entrada' : 'saida'].map((c) => opt(c, c, c === sel)).join('');
  function movForm(m, pre) {
    const v = m || Object.assign({ tipo: 'entrada', valor: '', data: K.isoDia(new Date()), descricao: '', categoria: '', forma: 'Pix', pedidoId: '' }, pre || {});
    const pedidos = App.orders().sort((a, b) => (b.codigo || 0) - (a.codigo || 0));
    const corpo = '<div class="f">' +
      '<label>Tipo<select id="m-tipo" data-c="movTipo"><option value="entrada"' + (v.tipo === 'entrada' ? ' selected' : '') + '>Entrada (dinheiro que entrou)</option><option value="saida"' + (v.tipo !== 'entrada' ? ' selected' : '') + '>Saída (dinheiro que saiu)</option></select></label>' +
      '<label>Data<input id="m-data" type="date" value="' + esc(v.data) + '"></label>' +
      '<label>Valor (R$)<input id="m-valor" type="number" min="0" step="0.01" inputmode="decimal" value="' + (v.valor || '') + '"></label>' +
      '<label>Forma<select id="m-forma">' + FORMAS.map((f) => opt(f, f, f === v.forma)).join('') + '</select></label>' +
      '<label>Categoria<select id="m-cat">' + catOpts(v.tipo, v.categoria) + '</select></label>' +
      '<label id="m-pedido-box"' + (v.tipo === 'entrada' ? '' : ' hidden') + '>Pedido relacionado<select id="m-pedido" data-c="movPedido"><option value="">Sem pedido</option>' + pedidos.map((o) => opt(o.id, K.codigo(o.codigo) + ', ' + o.clienteNome + (o.valor ? ' · ' + K.money(o.valor) : ''), o.id === v.pedidoId)).join('') + '</select></label>' +
      '<label class="w">Descrição<input id="m-desc" value="' + esc(v.descricao) + '" placeholder="Ex.: Rolo PLA preto, Sinal da Maria"></label></div>';
    const rod = (m ? '<button class="btn dng sm" data-a="excluirMov" data-id="' + m.id + '">Excluir</button>' : '<span></span>') + '<div class="acts" style="margin:0"><button class="btn" data-a="fechar">Cancelar</button><button class="btn pri" data-a="salvarMov"' + (m ? ' data-id="' + m.id + '"' : '') + '>Salvar lançamento</button></div>';
    return dlg(m ? 'Editar lançamento' : (v.tipo === 'entrada' ? 'Nova entrada' : 'Nova saída'), corpo, rod);
  }
  A.mov = (el) => { App.openDlg(movForm(null, { tipo: el.dataset.t || 'entrada', pedidoId: el.dataset.oid || '' }), { type: 'form' }); setTimeout(() => { const i = $('#m-valor'); if (i) i.focus(); }, 50); };
  A.movEditar = (el) => { const m = Store.caixa.get(el.dataset.id); if (m) App.openDlg(movForm(m), { type: 'form' }); };
  A.pagar = (el) => {
    const o = Store.orders.get(el.dataset.oid);
    if (!o) return;
    const falta = Math.max(0, Math.round((K.num(o.valor) - App.recebido(o)) * 100) / 100);
    App.openDlg(movForm(null, { tipo: 'entrada', pedidoId: o.id, valor: falta || '', categoria: 'Venda', descricao: 'Pedido ' + K.codigo(o.codigo) + ', ' + o.clienteNome }), { type: 'form' });
  };
  C.movTipo = (el) => {
    $('#m-cat').innerHTML = catOpts(el.value, '');
    $('#m-pedido-box').hidden = el.value !== 'entrada';
    if (el.value !== 'entrada') $('#m-pedido').value = '';
  };
  C.movPedido = (el) => {
    const o = Store.orders.get(el.value);
    if (!o) return;
    if (!$('#m-valor').value) $('#m-valor').value = Math.max(0, Math.round((K.num(o.valor) - App.recebido(o)) * 100) / 100) || '';
    if (!$('#m-desc').value.trim()) $('#m-desc').value = 'Pedido ' + K.codigo(o.codigo) + ', ' + o.clienteNome;
    $('#m-cat').value = 'Venda';
  };
  A.salvarMov = (el) => {
    const valor = Math.round(K.num($('#m-valor').value) * 100) / 100;
    if (!(valor > 0)) { toast('Informe um valor maior que zero'); $('#m-valor').focus(); return; }
    const tipo = $('#m-tipo').value === 'entrada' ? 'entrada' : 'saida';
    const id = el.dataset.id || K.uid();
    const ant = Store.caixa.get(id) || { criadoEm: Date.now() };
    const pedidoId = tipo === 'entrada' ? $('#m-pedido').value : '';
    const o = pedidoId ? Store.orders.get(pedidoId) : null;
    const categoria = $('#m-cat').value;
    Store.caixa.commit(id, Object.assign({}, ant, {
      tipo, valor, data: $('#m-data').value || K.isoDia(new Date()), forma: $('#m-forma').value, categoria, pedidoId,
      descricao: $('#m-desc').value.trim() || (o ? 'Pedido ' + K.codigo(o.codigo) + ', ' + o.clienteNome : categoria)
    }));
    S.mes = ($('#m-data').value || K.isoDia(new Date())).slice(0, 7);
    App.closeDlg();
    toast(tipo === 'entrada' ? 'Entrada registrada' : 'Saída registrada');
    if (S.view === 'caixa') App.render();
  };
  A.excluirMov = (el) => App.arm(el, 'Clique de novo para excluir', () => { Store.caixa.commit(el.dataset.id, null); App.closeDlg(); toast('Lançamento excluído'); });
  const moveMes = (d) => {
    const [y, m] = (S.mes || K.isoDia(new Date()).slice(0, 7)).split('-').map(Number);
    const n = new Date(y, m - 1 + d, 1);
    S.mes = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    App.render();
  };
  A.mesAnt = () => moveMes(-1);
  A.mesProx = () => moveMes(1);
  A.mesHoje = () => { S.mes = K.isoDia(new Date()).slice(0, 7); App.render(); };

  // ---------- Clientes ----------
  function clienteForm(c) {
    const pedidos = c ? App.orders().filter((o) => o.clienteId === c.id).sort((a, b) => (b.codigo || 0) - (a.codigo || 0)) : [];
    const corpo = '<div class="f"><label>Nome<input id="c-nome" value="' + esc(c ? c.nome : '') + '"></label><label>WhatsApp<input id="c-fone" inputmode="tel" value="' + esc(c ? c.fone : '') + '"></label><label class="w">Observações<input id="c-obs" value="' + esc(c ? c.obs || '' : '') + '"></label></div>' +
      (pedidos.length ? '<h3 class="sub" style="margin-top:16px">Pedidos</h3><div class="list">' + pedidos.map((o) => '<button class="li" data-a="abrir" data-oid="' + o.id + '"><span class="mono">' + K.codigo(o.codigo) + '</span><span class="grow"><span class="t">' + esc(K.resumoItens(o)) + '</span></span>' + App.pill(K.orderStatus(o)) + '<span class="mono">' + (o.valor ? K.money(o.valor) : '') + '</span></button>').join('') + '</div>' : '');
    const rod = (c ? '<button class="btn dng sm" data-a="excluirCliente" data-id="' + c.id + '">Excluir</button>' : '<span></span>') + '<div class="acts" style="margin:0"><button class="btn" data-a="fechar">Cancelar</button><button class="btn pri" data-a="salvarCliente"' + (c ? ' data-id="' + c.id + '"' : '') + '>Salvar</button></div>';
    return dlg(c ? esc(c.nome) : 'Novo cliente', corpo, rod);
  }
  A.cliente = (el) => { const c = Store.clientes.get(el.dataset.id); if (c) App.openDlg(clienteForm(c), { type: 'form' }); };
  A.novoCliente = () => App.openDlg(clienteForm(null), { type: 'form' });
  A.salvarCliente = (el) => {
    const nome = $('#c-nome').value.trim();
    if (!nome) { toast('Informe o nome'); return; }
    const id = el.dataset.id || K.uid();
    const ant = Store.clientes.get(id) || { criadoEm: Date.now() };
    Store.clientes.commit(id, Object.assign({}, ant, { nome, fone: $('#c-fone').value.trim(), obs: $('#c-obs').value.trim() }));
    App.orders().filter((o) => o.clienteId === id && o.clienteNome !== nome).forEach((o) => Store.orders.commit(o.id, Object.assign(K.clone(o), { clienteNome: nome })));
    App.closeDlg();
    toast('Cliente salvo');
  };
  A.excluirCliente = (el) => {
    if (App.orders().some((o) => o.clienteId === el.dataset.id)) { toast('Este cliente tem pedidos e não pode ser excluído'); return; }
    App.arm(el, 'Clique de novo para excluir', () => { Store.clientes.commit(el.dataset.id, null); App.closeDlg(); toast('Cliente excluído'); });
  };
  // preenche o WhatsApp quando o nome já existe
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'f-cliente') return;
    const c = App.clientes().find((x) => x.nome.toLowerCase() === e.target.value.trim().toLowerCase());
    const f = $('#f-fone');
    if (c && f && !f.value) f.value = c.fone || '';
  });

  // ---------- Estoque ----------
  function filForm(f) {
    const v = f || { material: 'PLA', marca: '', nome: '', hex: '#ff7a33', pesoRolo: 1000, restante: 1000, minimo: 150 };
    const mats = ['PLA', 'PLA Silk', 'PETG', 'ABS', 'ASA', 'TPU', 'Outro'];
    const corpo = '<div class="f"><label>Material<select id="s-mat">' + mats.map((m) => opt(m, m, m === v.material)).join('') + '</select></label><label>Marca<input id="s-marca" value="' + esc(v.marca) + '"></label>' +
      '<label>Nome da cor<input id="s-nome" value="' + esc(v.nome) + '" placeholder="Ex.: Preto fosco"></label><label>Cor<input id="s-hex" type="color" value="' + esc(v.hex) + '"></label>' +
      '<label>Peso do rolo (g)<input id="s-peso" type="number" min="1" value="' + v.pesoRolo + '"></label><label>Restante (g)<input id="s-rest" type="number" min="0" value="' + Math.round(K.num(v.restante)) + '"></label>' +
      '<label class="w">Avisar quando restar menos de (g)<input id="s-min" type="number" min="0" value="' + v.minimo + '"></label></div>';
    const rod = (f ? '<button class="btn dng sm" data-a="filDel" data-id="' + f.id + '">Excluir</button>' : '<span></span>') + '<div class="acts" style="margin:0"><button class="btn" data-a="fechar">Cancelar</button><button class="btn pri" data-a="salvarFil"' + (f ? ' data-id="' + f.id + '"' : '') + '>Salvar</button></div>';
    return dlg(f ? 'Editar filamento' : 'Novo filamento', corpo, rod);
  }
  A.novoFil = () => App.openDlg(filForm(null), { type: 'form' });
  A.filEditar = (el) => { const f = Store.filamentos.get(el.dataset.id); if (f) App.openDlg(filForm(f), { type: 'form' }); };
  A.salvarFil = (el) => {
    const id = el.dataset.id || K.uid();
    const ant = Store.filamentos.get(id) || {};
    Store.filamentos.commit(id, Object.assign({}, ant, {
      material: $('#s-mat').value, marca: $('#s-marca').value.trim(), nome: $('#s-nome').value.trim(), hex: $('#s-hex').value,
      pesoRolo: K.num($('#s-peso').value, 1000) || 1000, restante: K.num($('#s-rest').value), minimo: K.num($('#s-min').value)
    }));
    App.closeDlg();
    toast('Filamento salvo');
  };
  A.filDel = (el) => App.arm(el, 'Clique de novo para excluir', () => { Store.filamentos.commit(el.dataset.id, null); App.closeDlg(); toast('Filamento excluído'); });
  A.filMenos = (el) => { const f = Store.filamentos.get(el.dataset.id); if (f) Store.filamentos.commit(f.id, Object.assign({}, f, { restante: Math.max(0, K.num(f.restante) - 50) })); };
  A.filRolo = (el) => { const f = Store.filamentos.get(el.dataset.id); if (f) { Store.filamentos.commit(f.id, Object.assign({}, f, { restante: K.num(f.restante) + (K.num(f.pesoRolo, 1000) || 1000) })); toast('Rolo novo somado ao estoque'); } };

  // ---------- Ajustes ----------
  C.loja = (el) => { App.saveCfg({ loja: el.value.trim() || 'Kairos 3D' }); };
  C.msg = (el) => { const c = App.cfg(); App.saveCfg({ msgs: Object.assign({}, c.msgs, { [el.dataset.k]: el.value }) }); };
  C.impNome = (el) => { App.saveCfg({ impressoras: App.cfg().impressoras.map((p) => (p.id === el.dataset.id ? Object.assign({}, p, { nome: el.value.trim() || p.nome }) : p)) }); };
  A.impAdd = () => {
    const i = $('#novaImp');
    const nome = i.value.trim();
    if (!nome) { i.focus(); return; }
    App.saveCfg({ impressoras: App.cfg().impressoras.concat([{ id: K.uid(), nome }]) });
    toast('Impressora adicionada');
  };
  A.impDel = (el) => App.arm(el, 'Clique de novo para remover', () => App.saveCfg({ impressoras: App.cfg().impressoras.filter((p) => p.id !== el.dataset.id) }));
  A.tema = (el) => {
    const k = el.dataset.k;
    S.tema = k;
    try { localStorage.setItem('k3d.tema', k); } catch (e) { /* ignora */ }
    App.aplicarTema();
    App.render();
  };

  // ---------- Arquivos ----------
  async function salvarArquivo(nome, blob) {
    try {
      if (!(window.claude && window.claude.use)) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = nome;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        toast(window.SIMULACAO ? 'Na simulação o arquivo não é baixado' : 'Arquivo salvo em Downloads');
        return;
      }
      const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
      if (!dl) { toast('Download indisponível nesta tela'); return; }
      await dl.save({ filename: nome, data: blob });
      toast('Arquivo salvo');
    } catch (e) { toast('Não foi possível salvar o arquivo'); }
  }
  App.backupObj = () => {
    const lim = (l) => l.map((x) => { const c = K.clone(x); return c; });
    return { app: 'kairos3d', versao: 2, geradoEm: new Date().toISOString(), orders: lim(App.orders()), clientes: lim(App.clientes()), filamentos: lim(App.fils()), caixa: lim(Store.caixa.list()), config: Store.config.get('main') || {} };
  };
  A.backup = () => salvarArquivo('kairos3d-backup-' + K.isoDia(new Date()) + '.json', new Blob([JSON.stringify(App.backupObj(), null, 1)], { type: 'application/json' }));

  A.xlsx = () => {
    if (!window.XLSX) { toast('A biblioteca de planilha ainda está carregando. Tente de novo em instantes.'); return; }
    const X = window.XLSX;
    const imps = App.cfg().impressoras;
    const ped = App.orders().sort((a, b) => (a.codigo || 0) - (b.codigo || 0)).map((o) => ({
      Pedido: K.codigo(o.codigo), Cliente: o.clienteNome, WhatsApp: App.fone(o), Itens: K.resumoItens(o), 'Andamento (%)': Math.round(K.orderPct(o) * 100),
      Status: K.STATUS_NOME[K.orderStatus(o)], Prazo: o.prazo ? K.dueInfo(o.prazo).fmt : '', 'Valor (R$)': K.num(o.valor), 'Criado em': App.fmtData(o.criadoEm), 'Enviado em': App.fmtData(o.enviadoEm), Rastreio: o.rastreio || '', Observações: o.obs || ''
    }));
    const itens = [];
    App.orders().sort((a, b) => (a.codigo || 0) - (b.codigo || 0)).forEach((o) => K.itens(o).forEach((i) => {
      const f = Store.filamentos.get(i.filamentoId); const p = imps.find((x) => x.id === i.impressoraId); const c = K.contador(i);
      itens.push({ Pedido: K.codigo(o.codigo), Cliente: o.clienteNome, Peça: i.peca, Quantidade: i.qtd, Etapa: K.etapaNome(i.etapa), 'Feitas na etapa': c.feito + ' de ' + c.alvo, Filamento: f ? App.filNome(f) : '', Impressora: p ? p.nome : '', 'Min. por peça': K.num(i.min), 'Gramas por peça': K.num(i.gramas), Detalhes: i.obs || '' });
    }));
    const fil = App.fils().map((f) => ({ Material: f.material, Marca: f.marca, Cor: f.nome, 'Restante (g)': Math.round(K.num(f.restante)), 'Peso do rolo (g)': K.num(f.pesoRolo), 'Mínimo (g)': K.num(f.minimo) }));
    let acc = 0;
    const cx = Store.caixa.list().sort((a, b) => ((a.data || '') < (b.data || '') ? -1 : (a.data || '') > (b.data || '') ? 1 : (a.criadoEm || 0) - (b.criadoEm || 0))).map((m) => {
      const ent = m.tipo === 'entrada';
      acc += ent ? K.num(m.valor) : -K.num(m.valor);
      const o = m.pedidoId ? Store.orders.get(m.pedidoId) : null;
      const d = (m.data || '').split('-');
      return { Data: d.length === 3 ? d[2] + '/' + d[1] + '/' + d[0] : '', Tipo: ent ? 'Entrada' : 'Saída', Descrição: m.descricao || '', Categoria: m.categoria || '', Forma: m.forma || '', Pedido: o ? K.codigo(o.codigo) : '', 'Valor (R$)': ent ? K.num(m.valor) : -K.num(m.valor), 'Saldo (R$)': Math.round(acc * 100) / 100 };
    });
    const wb = X.utils.book_new();
    const add = (nome, rows, cols) => { const ws = X.utils.json_to_sheet(rows.length ? rows : [{ Aviso: 'Sem dados' }]); ws['!cols'] = cols.map((w) => ({ wch: w })); X.utils.book_append_sheet(wb, ws, nome); };
    add('Pedidos', ped, [10, 24, 16, 46, 13, 18, 10, 12, 12, 12, 18, 30]);
    add('Itens', itens, [10, 24, 26, 11, 22, 16, 26, 16, 12, 14, 30]);
    add('Caixa', cx, [12, 10, 38, 22, 14, 10, 14, 14]);
    add('Estoque', fil, [12, 16, 20, 14, 16, 12]);
    const buf = X.write(wb, { bookType: 'xlsx', type: 'array' });
    salvarArquivo('kairos3d-pedidos-' + K.isoDia(new Date()) + '.xlsx', new Blob([buf], { type: 'application/octet-stream' }));
  };

  A.importar = () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try { toast(App.importar(JSON.parse(r.result))); } catch (e) { toast('Arquivo inválido'); }
      };
      r.readAsText(f);
    };
    inp.click();
  };
  App.importar = (dados) => {
    let n = 0;
    if (Array.isArray(dados)) {
      dados.forEach((a, i) => {
        const c = K.converterAntigo(a);
        App.criarPedido({ cliente: c.cliente, fone: c.fone, prazo: c.prazo, valor: c.valor, obs: c.obs, itens: Object.values(c.itens), enviadoEm: c.enviado ? Date.now() : 0, delay: i * 150 });
        n++;
      });
      return n + ' pedidos importados do painel antigo';
    }
    if (dados && dados.versao === 2) {
      let d = 0;
      ['clientes', 'filamentos', 'caixa', 'orders'].forEach((nome) => (dados[nome] || []).forEach((x) => { if (x && x.id) { Store[nome].commit(x.id, x, d++ * 150); if (nome === 'orders') n++; } }));
      if (dados.config && Object.keys(dados.config).length) Store.config.commit('main', Object.assign({}, Store.config.get('main') || {}, dados.config), d * 150);
      return n + ' pedidos restaurados';
    }
    throw new Error('formato');
  };

  A.cor = (el) => {
    try { localStorage.setItem('k3d.cor', el.dataset.k); } catch (e) { /* ignora */ }
    S.cor = el.dataset.k;
    App.aplicarTema(); App.render();
  };
  A.telaCheia = () => {
    const d = document;
    if (d.fullscreenElement) d.exitFullscreen();
    else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => toast('Este navegador não permitiu a tela cheia'));
  };
  A.ir = (el) => {
    if (el.dataset.f) S.pedFiltro = el.dataset.f;
    if (location.hash === '#' + el.dataset.k) App.render(); else location.hash = '#' + el.dataset.k;
  };
  A.sair = () => { if (window.Auth) window.Auth.sair(); };
  A.exemplos = () => {
    if (!App.cfg().impressoras.length) App.saveCfg({ impressoras: [{ id: K.uid(), nome: 'Impressora 1' }, { id: K.uid(), nome: 'Impressora 2' }] });
    const imps = App.cfg().impressoras;
    const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return K.isoDia(d); };
    const fs = [
      { id: K.uid(), material: 'PLA', marca: '', nome: 'Preto', hex: '#1f2328', pesoRolo: 1000, restante: 820, minimo: 150, exemplo: true },
      { id: K.uid(), material: 'PLA', marca: '', nome: 'Branco', hex: '#eceff3', pesoRolo: 1000, restante: 120, minimo: 150, exemplo: true },
      { id: K.uid(), material: 'PETG', marca: '', nome: 'Laranja', hex: '#ff7a1a', pesoRolo: 1000, restante: 600, minimo: 150, exemplo: true }
    ];
    fs.forEach((f, i) => Store.filamentos.commit(f.id, f, i * 150));
    const mk = (b, etapa, extra) => { let it = K.novoItem(b); if (etapa !== 'fila' && etapa !== 'imprimindo') it = K.setEtapa(it, etapa); else it.etapa = etapa; return Object.assign(it, extra || {}); };
    const pedidos = [
      { cliente: 'Loja Pixel', fone: '11 98888-7777', prazo: dia(2), valor: 1180, itens: [
        mk({ peca: 'Chaveiro com logo', qtd: 120, feito: 78, cor: fs[0].hex, filamentoId: fs[0].id, impressoraId: imps[0].id, min: 14, gramas: 6 }, 'imprimindo'),
        mk({ peca: 'Display de balcão', qtd: 2, cor: fs[2].hex, filamentoId: fs[2].id, min: 240, gramas: 90 }, 'pintura', { pintar: 2, pintadas: 1 })] },
      { cliente: 'Maria', fone: '', prazo: dia(5), valor: 360, itens: [
        mk({ peca: 'Vaso geométrico', qtd: 4, cor: fs[1].hex, filamentoId: fs[1].id, min: 95, gramas: 70 }, 'fila'),
        mk({ peca: 'Porta-batom personalizado', qtd: 3, obs: 'Nome Ana, laço rosa' }, 'embalagem', { embaladas: 1 })] },
      { cliente: 'Ateliê Bia', fone: '', prazo: dia(-1), valor: 450, itens: [mk({ peca: 'Porta-velas', qtd: 30, cor: fs[1].hex }, 'pronto')] }
    ];
    const pagos = { 'Loja Pixel': 590, 'Ateliê Bia': 450 };
    pedidos.forEach((p) => {
      const o = App.criarPedido(Object.assign({ exemplo: true }, p));
      if (pagos[p.cliente]) { const mv = App.lancaEntrada(o, pagos[p.cliente], 'Pix', null, pagos[p.cliente] >= p.valor ? 'Venda' : 'Sinal ou adiantamento'); Store.caixa.commit(mv.id, Object.assign({}, mv, { exemplo: true }), 300); }
      const c = Store.clientes.get(o.clienteId);
      if (c && !c.exemplo) Store.clientes.commit(c.id, Object.assign({}, c, { exemplo: true }));
    });
    toast('Exemplos carregados. Remova quando quiser em Ajustes.');
    location.hash = '#painel';
  };
  A.semExemplos = () => {
    let d = 0;
    ['orders', 'clientes', 'filamentos', 'caixa'].forEach((nome) => Store[nome].list().filter((x) => x.exemplo).forEach((x) => Store[nome].commit(x.id, null, d++ * 150)));
    toast('Exemplos removidos');
  };
  A.apagarTudo = (el) => App.arm(el, 'Clique de novo: apagar tudo', () => {
    let d = 0;
    ['orders', 'clientes', 'filamentos'].forEach((nome) => Store[nome].list().forEach((x) => Store[nome].commit(x.id, null, d++ * 150)));
    toast('Tudo apagado');
  });
})(window.App);
