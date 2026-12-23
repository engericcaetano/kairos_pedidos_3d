/* Exporta a planilha: abre o modelo, escreve os dados e já deixa os resultados calculados. */
(function (App) {
  'use strict';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const NC = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
  const FOLHAS = ['Resumo', 'Mensal', 'Clientes', 'Peças', 'Pedidos', 'Itens', 'Caixa', 'Estoque'];
  const r2 = (n) => Math.round(n * 100) / 100;
  const colNum = (ref) => ref.replace(/\d/g, '').split('').reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0);
  const letra = (i) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
  // data (Date ou 'AAAA-MM-DD') → número de série do Excel, no dia local
  const serial = (d) => {
    if (!d) return null;
    let y, m, dd;
    if (typeof d === 'string') { [y, m, dd] = d.split('-').map(Number); if (!dd) return null; } else { const x = new Date(d); y = x.getFullYear(); m = x.getMonth() + 1; dd = x.getDate(); }
    return Math.round(Date.UTC(y, m - 1, dd) / 864e5) + 25569;
  };
  const limpa = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

  function carregar(src) {
    return new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => erro(new Error('Não carregou ' + src)); document.head.appendChild(s); });
  }

  // Grava valor numa célula. v = número, texto, null, ou {f: fórmula, v: resultado}. Sem f, mantém a fórmula que já existir.
  function poe(doc, c, v) {
    let f = c.getElementsByTagName('f')[0] || null;
    if (v && typeof v === 'object') { f = doc.createElementNS(NS, 'f'); f.textContent = v.f; v = v.v; }
    while (c.firstChild) c.removeChild(c.firstChild);
    c.removeAttribute('t');
    if (f) c.appendChild(f);
    if (v == null || (v === '' && !f)) return;
    if (typeof v === 'number') { const e = doc.createElementNS(NS, 'v'); e.textContent = String(v); c.appendChild(e); return; }
    if (f) { c.setAttribute('t', 'str'); const e = doc.createElementNS(NS, 'v'); e.textContent = limpa(v); c.appendChild(e); return; }
    c.setAttribute('t', 'inlineStr');
    const is = doc.createElementNS(NS, 'is'), t = doc.createElementNS(NS, 't');
    t.setAttribute('xml:space', 'preserve'); t.textContent = limpa(v); is.appendChild(t); c.appendChild(is);
  }

  function calcular() {
    const cfg = App.cfg(), imps = cfg.impressoras;
    const orders = App.orders().sort((a, b) => (a.codigo || 0) - (b.codigo || 0));
    const caixa = Store.caixa.list().sort((a, b) => ((a.data || '') < (b.data || '') ? -1 : (a.data || '') > (b.data || '') ? 1 : (a.criadoEm || 0) - (b.criadoEm || 0)));
    const hoje = serial(new Date());
    const D = { Pedidos: [], Itens: [], Caixa: [], Clientes: [], 'Peças': [], Estoque: [] };

    let saldo = 0; const recPed = {};
    const cx = caixa.map((m, i) => {
      const o = m.pedidoId ? Store.orders.get(m.pedidoId) : null, ent = m.tipo === 'entrada', v = r2(K.num(m.valor)), L = 5 + i;
      saldo = r2(saldo + (ent ? v : -v));
      if (ent && o) recPed[o.codigo] = r2((recPed[o.codigo] || 0) + v);
      D.Caixa.push([serial(m.data), ent ? 'Entrada' : 'Saída', m.descricao || '', m.categoria || 'Outros', m.forma || '', o ? o.codigo : null, ent ? v : null, ent ? null : v, { f: i ? 'I' + (L - 1) + '+G' + L + '-H' + L : 'G5-H5', v: saldo }]);
      return { d: serial(m.data) || 0, e: ent ? v : 0, s: ent ? 0 : v, cat: m.categoria || 'Outros' };
    });

    const ped = orders.map((o, i) => {
      const L = 5 + i, v = r2(K.num(o.valor)), rec = recPed[o.codigo] || 0, falta = Math.max(0, r2(v - rec));
      const its = K.itens(o), pecas = its.reduce((s, x) => s + K.num(x.qtd), 0), d = serial(o.criadoEm);
      D.Pedidos.push([o.codigo, o.clienteNome, App.fone(o), K.resumoItens(o), pecas, d, serial(o.prazo), serial(o.enviadoEm), K.STATUS_NOME[K.orderStatus(o)], Math.round(K.orderPct(o) * 100) / 100, v,
        { f: 'SUMIFS(Caixa!$G$5:$G$20000,Caixa!$F$5:$F$20000,A' + L + ')', v: rec }, { f: 'MAX(0,ROUND(K' + L + '-L' + L + ',2))', v: falta },
        { f: 'IF(K' + L + '=0,"Sem valor",IF(M' + L + '=0,"Pago",IF(L' + L + '=0,"A receber","Parcial")))', v: !v ? 'Sem valor' : !falta ? 'Pago' : !rec ? 'A receber' : 'Parcial' }, o.rastreio || '', o.obs || '']);
      return { cli: o.clienteNome, d, v, rec, falta, pecas, prazo: serial(o.prazo), env: !!o.enviadoEm };
    });

    const pecas = {};
    orders.forEach((o) => K.itens(o).forEach((x) => {
      const L = 5 + D.Itens.length, f = Store.filamentos.get(x.filamentoId), p = imps.find((q) => q.id === x.impressoraId);
      const q = K.num(x.qtd), min = K.num(x.min), g = K.num(x.gramas), nome = String(x.peca || 'Peça').trim(), fe = x.feito || 0;
      D.Itens.push([o.codigo, o.clienteNome, nome, q, K.etapaNome(x.etapa), fe, Math.round(K.itemPct(x) * 100) / 100, f ? App.filNome(f) : '', p ? p.nome : '', min, g, { f: 'D' + L + '*J' + L + '/60', v: q * min / 60 }, { f: 'D' + L + '*K' + L, v: q * g }, x.obs || '']);
      const k = nome.toLowerCase(), a = pecas[k] || (pecas[k] = { nome, n: 0, q: 0, fe: 0, h: 0, g: 0 });
      a.n++; a.q += q; a.fe += fe; a.h += q * min / 60; a.g += q * g;
    }));
    const totQ = Object.values(pecas).reduce((s, a) => s + a.q, 0);
    Object.values(pecas).sort((a, b) => b.q - a.q).forEach((a, i) => {
      const L = 5 + i, S = (c) => 'SUMIFS(Itens!$' + c + '$5:$' + c + '$20000,Itens!$C$5:$C$20000,A' + L + ')';
      D['Peças'].push([a.nome, { f: 'COUNTIFS(Itens!$C$5:$C$20000,A' + L + ')', v: a.n }, { f: S('D'), v: a.q }, { f: S('F'), v: a.fe }, { f: S('L'), v: a.h }, { f: S('M') + '/1000', v: a.g / 1000 }, { f: 'IFERROR(C' + L + '/SUM(Itens!$D$5:$D$20000),0)', v: totQ ? a.q / totQ : 0 }]);
    });

    const clis = {};
    ped.forEach((p) => { const k = p.cli.toLowerCase(), a = clis[k] || (clis[k] = { nome: p.cli, n: 0, q: 0, v: 0, rec: 0, falta: 0, ult: 0 }); a.n++; a.q += p.pecas; a.v += p.v; a.rec += p.rec; a.falta += p.falta; a.ult = Math.max(a.ult, p.d); });
    const totV = ped.reduce((s, p) => s + p.v, 0);
    const listaCli = Object.values(clis).sort((a, b) => b.v - a.v || b.n - a.n);
    listaCli.forEach((a, i) => {
      const L = 5 + i, S = (c) => 'SUMIFS(Pedidos!$' + c + '$5:$' + c + '$20000,Pedidos!$B$5:$B$20000,A' + L + ')';
      D.Clientes.push([a.nome, { f: 'COUNTIFS(Pedidos!$B$5:$B$20000,A' + L + ')', v: a.n }, { f: S('E'), v: a.q }, { f: S('K'), v: r2(a.v) }, { f: 'IFERROR(D' + L + '/SUM(Pedidos!$K$5:$K$20000),0)', v: totV ? a.v / totV : 0 }, { f: 'IFERROR(D' + L + '/B' + L + ',0)', v: a.v / a.n }, { f: S('L'), v: r2(a.rec) }, { f: S('M'), v: r2(a.falta) }, a.ult]);
    });
    App.fils().sort((a, b) => (a.material + a.nome).localeCompare(b.material + b.nome, 'pt-BR')).forEach((f, i) => {
      const L = 5 + i, rest = Math.round(K.num(f.restante)), peso = K.num(f.pesoRolo), min = K.num(f.minimo);
      D.Estoque.push([f.material || '', f.nome || '', f.marca || '', rest, peso, min, { f: 'IFERROR(D' + L + '/E' + L + ',0)', v: peso ? rest / peso : 0 }, { f: 'IF(D' + L + '<=F' + L + ',"Repor","Em dia")', v: rest <= min ? 'Repor' : 'Em dia' }]);
    });

    // resultados das fórmulas do modelo
    const anoDe = (s) => new Date((s - 25569) * 864e5).getUTCFullYear();
    const anos = [...new Set([new Date().getFullYear()].concat(ped.map((p) => anoDe(p.d)), cx.filter((c) => c.d).map((c) => anoDe(c.d))))].sort();
    const ano = new Date().getFullYear();
    const ini = (y, m) => Math.round(Date.UTC(y, m, 1) / 864e5) + 25569;
    const soma = (l, k, a, b) => r2(l.reduce((s, x) => (x.d >= a && x.d < b ? s + (k ? x[k] : 1) : s), 0));
    const M = {}, R = {};
    let ac = 0, ant = soma(ped, 'v', ini(ano - 1, 11), ini(ano, 0));
    const T = { n: 0, v: 0, va: 0, q: 0, e: 0, s: 0 }, porMes = [];
    for (let i = 0; i < 12; i++) {
      const L = 5 + i, a = ini(ano, i), b = ini(ano, i + 1), fut = a > hoje;
      const n = soma(ped, '', a, b), v = soma(ped, 'v', a, b), va = soma(ped, 'v', ini(ano - 1, i), ini(ano - 1, i + 1)), q = soma(ped, 'pecas', a, b), e = soma(cx, 'e', a, b), s = soma(cx, 's', a, b);
      ac = r2(ac + v); porMes.push(v);
      Object.assign(M, { ['B' + L]: n, ['C' + L]: v, ['D' + L]: fut || !ant ? '' : v / ant - 1, ['E' + L]: ac, ['F' + L]: va, ['G' + L]: fut || !va ? '' : v / va - 1, ['H' + L]: n ? v / n : 0, ['I' + L]: q, ['J' + L]: e, ['K' + L]: s, ['L' + L]: r2(e - s), ['M' + L]: e ? (e - s) / e : '', ['N' + L]: r2(cx.reduce((t, x) => (x.d < b ? t + x.e - x.s : t), 0)) });
      ant = v; T.n += n; T.v += v; T.va += va; T.q += q; T.e += e; T.s += s;
    }
    Object.keys(T).forEach((k) => { T[k] = r2(T[k]); });
    const res = r2(T.e - T.s), marg = T.e ? res / T.e : '', vAno = T.va ? T.v / T.va - 1 : '';
    Object.assign(M, { B17: T.n, C17: T.v, E17: T.v, F17: T.va, G17: vAno, H17: T.n ? T.v / T.n : 0, I17: T.q, J17: T.e, K17: T.s, L17: res, M17: marg, N17: M.N16 });
    const cats = {}, catsAno = {};
    cx.forEach((c) => { if (!c.s) return; cats[c.cat] = (cats[c.cat] || 0) + c.s; if (c.d >= ini(ano, 0) && c.d < ini(ano + 1, 0)) catsAno[c.cat] = (catsAno[c.cat] || 0) + c.s; });
    const lc = Object.keys(cats).sort((a, b) => (catsAno[b] || 0) - (catsAno[a] || 0) || cats[b] - cats[a]).slice(0, 8);
    for (let i = 0; i < 8; i++) { const L = 21 + i, v = r2(catsAno[lc[i]] || 0); if (lc[i]) M['A' + L] = lc[i]; M['C' + L] = lc[i] ? v : 0; M['D' + L] = lc[i] ? (T.s ? v / T.s : 0) : ''; }
    let fa = 0;
    for (let k = 0; k < 4; k++) {
      const L = 21 + k, y = ano - 3 + k, a = ini(y, 0), b = ini(y + 1, 0), v = soma(ped, 'v', a, b), e = soma(cx, 'e', a, b), s = soma(cx, 's', a, b);
      Object.assign(M, { ['G' + L]: y, ['H' + L]: soma(ped, '', a, b), ['I' + L]: v, ['K' + L]: e, ['L' + L]: s, ['M' + L]: r2(e - s) });
      if (k) M['J' + L] = fa ? v / fa - 1 : '';
      fa = v;
    }
    const pc = (x) => Math.round(x * 100) + '%', aberto = ped.filter((p) => p.falta > 0);
    const MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    Object.assign(R, {
      B1: cfg.loja, B2: 'Exportado em ' + new Date().toLocaleDateString('pt-BR') + '. Faturamento é o valor dos pedidos pela data de criação; recebido e saídas vêm do Caixa.', C4: ano,
      B7: T.v, E7: T.e, H7: T.s, K7: res, B8: vAno === '' ? 'sem ano anterior para comparar' : vAno, E8: 'no Caixa, em ' + ano, H8: T.e ? pc(T.s / T.e) + ' do que foi recebido' : '', K8: marg === '' ? '' : 'margem de ' + pc(marg),
      B11: T.n, E11: T.n ? T.v / T.n : 0, H11: r2(aberto.reduce((s, p) => s + p.falta, 0)), K11: saldo, B12: T.q + ' peças', H12: aberto.length + ' pedidos com valor em aberto',
      D14: T.v ? MES[porMes.indexOf(Math.max(...porMes))] : '', G14: listaCli.length ? listaCli[0].nome : '', L14: ped.filter((p) => p.prazo && p.prazo < hoje && !p.env).length
    });
    return { D, M, R, anos };
  }

  // Preenche o cache dos gráficos, para aparecerem também em visualizadores que não recalculam.
  function graficos(doc, val) {
    [...doc.getElementsByTagNameNS(NC, 'f')].forEach((f) => {
      const m = f.textContent.match(/^'?([^'!]+)'?!\$([A-Z]+)\$(\d+):\$[A-Z]+\$(\d+)$/);
      if (!m) return;
      const ref = f.parentNode, num = ref.localName === 'numRef';
      [...ref.childNodes].forEach((n) => { if (n !== f) ref.removeChild(n); });
      const mk = (t, p) => { const e = doc.createElementNS(NC, 'c:' + t); p.appendChild(e); return e; };
      const c = mk(num ? 'numCache' : 'strCache', ref);
      if (num) mk('formatCode', c).textContent = 'General';
      mk('ptCount', c).setAttribute('val', m[4] - m[3] + 1);
      for (let i = +m[3]; i <= +m[4]; i++) { const v = val(m[1], m[2] + i); if (v == null || v === '') continue; const p = mk('pt', c); p.setAttribute('idx', i - m[3]); mk('v', p).textContent = limpa(v); }
    });
  }

  App.gerarPlanilha = async () => {
    if (!window.JSZip) await carregar('jszip.min.js');
    if (!window.K3D_MODELO) await carregar('planilha-modelo.js?v=5');
    const { D, M, R, anos } = calcular();
    const zip = await window.JSZip.loadAsync(window.K3D_MODELO, { base64: true });
    const ps = new DOMParser(), sr = new XMLSerializer();
    const grava = (p, doc) => { let x = sr.serializeToString(doc); if (!x.startsWith('<?xml')) x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + x; zip.file(p, x); };
    for (let i = 0; i < FOLHAS.length; i++) {
      const nome = FOLHAS[i], p = 'xl/worksheets/sheet' + (i + 1) + '.xml';
      const doc = ps.parseFromString((await zip.file(p).async('string')).replace('__ANOS__', anos.join(',')), 'application/xml');
      const sd = doc.getElementsByTagName('sheetData')[0], linhas = [...sd.children];
      const mapa = nome === 'Resumo' ? R : nome === 'Mensal' ? M : null;
      if (mapa) {
        const cel = {}; [...sd.getElementsByTagName('c')].forEach((c) => { cel[c.getAttribute('r')] = c; });
        for (const k in mapa) if (cel[k]) poe(doc, cel[k], mapa[k]); else throw new Error('Célula ' + nome + '!' + k + ' não existe no modelo');
      } else {
        const mod = linhas.find((l) => l.getAttribute('r') === '5');
        const est = {}; [...mod.children].forEach((c) => { est[colNum(c.getAttribute('r')) - 1] = c.getAttribute('s'); });
        D[nome].forEach((lin, j) => {
          const L = 5 + j, row = doc.createElementNS(NS, 'row');
          row.setAttribute('r', L); row.setAttribute('ht', '18'); row.setAttribute('customHeight', '1');
          lin.forEach((v, c) => { const e = doc.createElementNS(NS, 'c'); e.setAttribute('r', letra(c) + L); if (est[c]) e.setAttribute('s', est[c]); poe(doc, e, v); row.appendChild(e); });
          if (j) sd.appendChild(row); else sd.replaceChild(row, mod);
        });
        const dim = doc.getElementsByTagName('dimension')[0];
        if (dim) dim.setAttribute('ref', 'A1:' + letra(Object.keys(est).length - 1) + Math.max(5, 4 + D[nome].length));
      }
      grava(p, doc);
    }
    const MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const val = (f, ref) => {
      if (f === 'Mensal') return /^A([5-9]|1[0-6])$/.test(ref) ? MES[ref.slice(1) - 5] : M[ref];
      const l = D[f] && D[f][ref.replace(/\D/g, '') - 5]; const v = l && l[colNum(ref) - 1];
      return v && typeof v === 'object' ? v.v : v;
    };
    for (const p of Object.keys(zip.files).filter((x) => /^xl\/charts\/chart\d+\.xml$/.test(x))) { const doc = ps.parseFromString(await zip.file(p).async('string'), 'application/xml'); graficos(doc, val); grava(p, doc); }
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };
})(window.App);
