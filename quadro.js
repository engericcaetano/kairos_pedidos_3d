/* Quadro simples: post-its em colunas. É outra forma de ver e mexer nos MESMOS pedidos.
   Ligar ou desligar vale só para o aparelho de cada um. */
(function (App) {
  'use strict';
  const { S, A, V, esc, $, $$, toast } = App;
  const CORES = [['amarelo', 'Amarelo'], ['rosa', 'Rosa'], ['azul', 'Azul'], ['verde', 'Verde']];
  const COLS = [['fila', 'Para fazer'], ['imprimindo', 'Imprimindo'], ['pintura', 'Pintura'], ['embalagem', 'Embalar'], ['pronto', 'Pronto']];
  const cor = (it) => (CORES.some((c) => c[0] === it.nota) ? it.nota : 'amarelo');
  // inclinação fixa por post-it, para não "pular" a cada atualização
  const giro = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 997; return ((h % 5) - 2) * 0.35; };

  try { S.simples = localStorage.getItem('k3d.simples') === '1'; } catch (e) { S.simples = false; }

  App.modoSimples = (liga) => {
    S.simples = !!liga;
    try { localStorage.setItem('k3d.simples', liga ? '1' : '0'); } catch (e) { /* ignora */ }
    S.busca = ''; $('#busca').value = '';
    App.closeDlg();
    fechaVolta();
    App.rota();
  };
  // troca em Ajustes: continua em Ajustes, já com a cara da versão escolhida
  A.modoSimples = (el) => { const v = el.dataset.v === '1'; if (v === !!S.simples) return; App.modoSimples(v); toast(v ? 'Versão post-its ativada' : 'Versão completa ativada'); };

  // ---------- post-its ----------
  function prazoTxt(o) {
    const d = K.dueInfo(o.prazo);
    return d ? '<span class="nt-d ' + d.nivel + '">' + esc(d.texto) + '</span>' : '';
  }
  function nota(o, it) {
    const ids = 'data-oid="' + o.id + '" data-iid="' + it.id + '"', c = K.contador(it);
    const b = (e, t, p) => '<button class="nt-b' + (p ? ' p' : '') + '" data-a="mover" data-e="' + e + '" ' + ids + '>' + t + '</button>';
    const conta = it.etapa !== 'fila' && it.etapa !== 'pronto' && c.alvo > 1
      ? '<div class="nt-c"><button data-a="contar" data-d="-1" ' + ids + ' aria-label="Menos uma">−</button><span><b>' + c.feito + '</b> de ' + c.alvo + '</span><button data-a="contar" data-d="1" ' + ids + ' aria-label="Mais uma">+</button></div>' : '';
    const acao = { fila: b('imprimindo', 'Começar', 1), imprimindo: b('embalagem', 'Embalar', 1) + b('pintura', 'Pintar'), pintura: b('embalagem', 'Embalar', 1), embalagem: b('pronto', 'Pronto', 1) }[it.etapa] || '<span class="nt-e">Esperando o resto do pedido</span>';
    return '<article class="nota ' + cor(it) + '" draggable="true" ' + ids + ' style="--g:' + giro(it.id) + 'deg">' +
      '<button class="nt-t" data-a="abrir" data-oid="' + o.id + '" title="Abrir pedido"><span class="nt-n">' + esc(o.clienteNome) + '</span><span class="nt-p">' + (it.qtd > 1 ? it.qtd + ' ' : '') + esc(it.peca) + '</span>' + (it.obs || o.obs ? '<span class="nt-o">' + esc(it.obs || o.obs) + '</span>' : '') + '</button>' +
      prazoTxt(o) + conta + '<div class="nt-a">' + acao + '</div></article>';
  }
  function notaPronta(o) {
    const its = K.itens(o), um = its.length === 1 ? ' draggable="true" data-iid="' + its[0].id + '"' : '';
    return '<article class="nota ' + cor(its[0]) + '" data-oid="' + o.id + '"' + um + ' style="--g:' + giro(o.id) + 'deg"><button class="nt-t" data-a="abrir" data-oid="' + o.id + '" title="Abrir pedido"><span class="nt-n">' + esc(o.clienteNome) + '</span>' +
      its.map((i) => '<span class="nt-p">' + (i.qtd > 1 ? i.qtd + ' ' : '') + esc(i.peca) + '</span>').join('') + '</button>' + prazoTxt(o) +
      '<div class="nt-a"><button class="nt-b p" data-a="enviar" data-oid="' + o.id + '">Entregue</button></div></article>';
  }

  V.quadro = () => {
    const g = { fila: [], imprimindo: [], pintura: [], embalagem: [], pronto: [] };
    App.orders().filter((o) => !o.enviadoEm && App.casaBusca(o)).sort((a, b) => ((a.prazo || '9999') < (b.prazo || '9999') ? -1 : (a.prazo || '9999') > (b.prazo || '9999') ? 1 : (a.codigo || 0) - (b.codigo || 0))).forEach((o) => {
      if (K.orderStatus(o) === 'pronto') g.pronto.unshift(notaPronta(o));
      else K.itens(o).forEach((it) => (g[it.etapa] || g.fila).push(nota(o, it)));
    });
    const vazio = { fila: S.busca ? 'Nada encontrado' : 'Nenhum pedido esperando', imprimindo: 'Nada na impressora', pintura: 'Nada para pintar', embalagem: 'Nada para embalar', pronto: 'Nada para entregar' };
    return '<div class="abas" role="group" aria-label="Ir para a coluna">' + COLS.map(([k, n]) => '<button data-a="irCol" data-k="' + k + '" aria-pressed="' + ((S.qcol || 'fila') === k) + '">' + n + ' <em>' + g[k].length + '</em></button>').join('') + '</div>' +
      '<div class="quadro" id="quadro">' + COLS.map(([k, n]) => '<section class="qc" data-e="' + k + '" aria-label="' + n + '"><h2>' + n + ' <em>' + g[k].length + '</em></h2><div class="qn">' + (g[k].join('') || '<p class="qv">' + vazio[k] + '</p>') + (k === 'fila' ? '<button class="qm" data-a="notaNova">Novo post-it</button>' : '') + '</div></section>').join('') + '</div>';
  };

  // A tela é redesenhada a cada mudança: guarda e devolve a posição de cada coluna.
  App.quadroPos = () => { const q = $('#quadro'); return q ? { x: q.scrollLeft, y: $$('.qn').map((c) => c.scrollTop) } : null; };
  App.quadroVolta = (p) => {
    const q = $('#quadro'); if (!q) return;
    if (p) { q.scrollLeft = p.x; $$('.qn').forEach((c, i) => { c.scrollTop = p.y[i] || 0; }); }
    q.addEventListener('scroll', () => {
      const cs = $$('.qc'), m = q.scrollLeft + q.clientWidth / 2, c = cs.find((x) => x.offsetLeft - q.offsetLeft + x.offsetWidth > m) || cs[cs.length - 1];
      if (c.dataset.e === S.qcol) return;
      S.qcol = c.dataset.e;
      $$('.abas button').forEach((b) => { const on = b.dataset.k === S.qcol; b.setAttribute('aria-pressed', on); if (on) b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.offsetLeft - 40; });
    }, { passive: true });
  };
  A.irCol = (el) => { const q = $('#quadro'), c = $('.qc[data-e="' + el.dataset.k + '"]'); q.scrollTo({ left: c.offsetLeft - q.offsetLeft - 14, behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

  // ---------- mover, contar e desfazer ----------
  let volta = null, tv;
  const fechaVolta = () => { volta = null; $('#desf').hidden = true; };
  function mostraVolta(txt, v) {
    volta = v; clearTimeout(tv);
    $('#desf').innerHTML = '<span>' + esc(txt) + '</span><button type="button" data-a="desfazer">Desfazer</button>';
    $('#desf').hidden = false;
    tv = setTimeout(fechaVolta, 6000);
  }
  App.moverNota = (oid, iid, e) => {
    const o = Store.orders.get(oid), it = o && o.itens[iid];
    if (!it || it.etapa === e) return;
    const antes = K.clone(it);
    App.mutItem(oid, iid, (x) => K.setEtapa(x, e), true);
    mostraVolta(o.clienteNome + ' foi para ' + COLS.find((c) => c[0] === e)[1], { oid, iid, antes });
  };
  A.mover = (el) => App.moverNota(el.dataset.oid, el.dataset.iid, el.dataset.e);
  A.contar = (el) => {
    const o = Store.orders.get(el.dataset.oid), antes = o && K.clone(o.itens[el.dataset.iid]);
    App.bump(el.dataset.oid, el.dataset.iid, +el.dataset.d);
    const d = Store.orders.get(el.dataset.oid).itens[el.dataset.iid];
    if (antes && d.etapa !== antes.etapa) mostraVolta(o.clienteNome + ' foi para ' + COLS.find((c) => c[0] === d.etapa)[1], { oid: o.id, iid: d.id, antes });
  };
  window.addEventListener('hashchange', () => fechaVolta());
  A.desfazer = () => {
    if (volta) App.mutItem(volta.oid, volta.iid, () => K.clone(volta.antes), true);
    fechaVolta();
  };

  // ---------- post-it novo ----------
  const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return K.isoDia(d); };
  // pre: dados vindos da calculadora (peça, quantidade, filamento, gramas, valor)
  let extra = null;
  A.notaNova = (el, e, pre) => {
    fechaVolta();
    extra = pre ? pre.item : null;
    App.openDlg('<form class="nova amarelo" id="nova" autocomplete="off"><div class="nv-h"><h2>Novo post-it</h2><button type="button" class="nt-b" data-a="fechar">Fechar</button></div>' +
      '<label>Para quem?<input id="n-cli" list="n-clis" placeholder="Nome do cliente"></label><datalist id="n-clis">' + App.clientes().map((c) => '<option value="' + esc(c.nome) + '">').join('') + '</datalist>' +
      '<div class="nv-2"><label>Quantas?<input id="n-qtd" type="number" min="1" inputmode="numeric" value="1"></label><label>O que é?<input id="n-peca" placeholder="Ex.: chaveiro azul"></label></div>' +
      '<div class="nv-l">Para quando?</div><div class="nv-p"><button type="button" data-a="notaDia" data-v="' + dia(0) + '">Hoje</button><button type="button" data-a="notaDia" data-v="' + dia(1) + '">Amanhã</button><button type="button" data-a="notaDia" data-v="' + dia(7) + '">Em 7 dias</button><input id="n-prazo" type="date" aria-label="Outra data"></div>' +
      '<div class="nv-2 v"><label>Valor (R$)<input id="n-valor" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Opcional"></label><label>Anotação<input id="n-obs" placeholder="Opcional"></label></div>' +
      '<div class="nv-f"><div class="nv-c" role="group" aria-label="Cor do post-it">' + CORES.map(([k, n], i) => '<button type="button" class="' + k + '" data-a="notaCor" data-k="' + k + '" aria-pressed="' + !i + '" aria-label="' + n + '" title="' + n + '"></button>').join('') + '</div><button class="nt-b p" type="submit">Colar</button></div></form>', { type: 'form' });
    if (pre) { $('#n-qtd').value = pre.item.qtd; $('#n-peca').value = pre.item.peca; $('#n-valor').value = pre.valor || ''; }
    $('#n-cli').focus();
  };
  const completo = App.novoPedidoCom;
  App.novoPedidoCom = (item, valor) => (S.simples ? A.notaNova(null, null, { item, valor }) : completo(item, valor));
  A.notaCor = (el) => { $('#nova').className = 'nova ' + el.dataset.k; $$('.nv-c button').forEach((b) => b.setAttribute('aria-pressed', b === el)); };
  const marcaDia = () => $$('.nv-p button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === $('#n-prazo').value));
  A.notaDia = (el) => { const i = $('#n-prazo'); i.value = i.value === el.dataset.v ? '' : el.dataset.v; marcaDia(); };
  document.addEventListener('input', (e) => { if (e.target.id === 'n-prazo') marcaDia(); });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'nova') return;
    e.preventDefault();
    const cliente = $('#n-cli').value.trim(), pc = $('#n-peca').value.trim();
    if (!cliente) { toast('Escreva para quem é'); $('#n-cli').focus(); return; }
    if (!pc) { toast('Escreva o que é a peça'); $('#n-peca').focus(); return; }
    App.criarPedido({ cliente, prazo: $('#n-prazo').value, valor: K.num($('#n-valor').value), itens: [Object.assign({}, extra || {}, { peca: pc, qtd: Math.max(1, Math.round(K.num($('#n-qtd').value, 1))), obs: $('#n-obs').value.trim(), nota: e.target.className.split(' ')[1] })] });
    App.closeDlg();
    toast('Post-it colado em Para fazer');
    S.qcol = 'fila';
    if (S.view !== 'quadro') { location.hash = '#quadro'; App.rota(); } else App.render();
    const q = $('#quadro'); if (q) q.scrollLeft = 0;
  });
})(window.App);
