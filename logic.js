/* Regras de negócio puras (sem tela, sem banco). Tudo em window.K. */
(function (g) {
  const K = {};

  K.ETAPAS = [
    { id: 'fila', nome: 'Na fila' },
    { id: 'imprimindo', nome: 'Imprimindo' },
    { id: 'pintura', nome: 'Pintura' },
    { id: 'embalagem', nome: 'Acabamento e embalagem' },
    { id: 'pronto', nome: 'Pronto' }
  ];
  K.etapaNome = (id) => (K.ETAPAS.find((e) => e.id === id) || {}).nome || id;

  K.MSGS = {
    novo: 'Olá, {cliente}! Recebemos seu pedido {pedido}: {itens}. Prazo combinado: {prazo}. Qualquer dúvida é só chamar.',
    pronto: 'Olá, {cliente}! Seu pedido {pedido} ({itens}) está pronto. Combinamos a entrega ou a retirada?',
    enviado: 'Olá, {cliente}! Seu pedido {pedido} foi enviado.{rastreio} Obrigado pela compra!'
  };

  K.clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  K.num = (v, d = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };
  K.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  K.clone = (o) => JSON.parse(JSON.stringify(o));

  K.itens = (o) =>
    Object.values((o && o.itens) || {}).sort((a, b) => (a.ord || 0) - (b.ord || 0));

  K.alvoPintura = (it) => {
    const p = K.num(it.pintar, 0);
    return p > 0 ? Math.min(p, it.qtd) : it.qtd;
  };

  K.novoItem = (base) =>
    Object.assign(
      {
        id: K.uid(), ord: 0, peca: 'Peça', qtd: 1, feito: 0, etapa: 'fila',
        pintura: false, pintar: 0, pintadas: 0, embaladas: 0,
        cor: '#8a94a6', filamentoId: '', impressoraId: '', min: 0, gramas: 0, obs: ''
      },
      base || {}
    );

  K.itemPct = (it) => {
    if (it.etapa === 'pronto') return 1;
    const f = [K.clamp((it.feito || 0) / it.qtd, 0, 1)];
    if (it.pintura) f.push(K.clamp((it.pintadas || 0) / K.alvoPintura(it), 0, 1));
    f.push(K.clamp((it.embaladas || 0) / it.qtd, 0, 1));
    return f.reduce((a, b) => a + b, 0) / f.length;
  };

  K.orderPct = (o) => {
    const its = K.itens(o);
    const total = its.reduce((s, i) => s + i.qtd, 0);
    if (!total) return 0;
    return its.reduce((s, i) => s + K.itemPct(i) * i.qtd, 0) / total;
  };

  K.orderStatus = (o) => {
    if (o.enviadoEm) return 'enviado';
    const its = K.itens(o);
    if (!its.length) return 'fila';
    if (its.every((i) => i.etapa === 'pronto')) return 'pronto';
    if (its.some((i) => i.etapa !== 'fila' || i.feito > 0)) return 'producao';
    return 'fila';
  };
  K.STATUS_NOME = { fila: 'Na fila', producao: 'Em produção', pronto: 'Pronto para enviar', enviado: 'Enviado' };

  // Troca a etapa de um item e ajusta os contadores para ficarem coerentes.
  K.setEtapa = (it, e) => {
    const n = Object.assign({}, it);
    const prev = it.etapa;
    n.etapa = e;
    if (e === 'fila') {
      n.feito = 0; n.pintadas = 0; n.embaladas = 0; n.pintura = false;
    } else if (e === 'imprimindo') {
      n.pintadas = 0; n.embaladas = 0; n.pintura = false;
    } else if (e === 'pintura') {
      n.feito = n.qtd; n.pintura = true; n.pintar = K.alvoPintura(it);
      n.pintadas = prev === 'pintura' ? it.pintadas || 0 : 0;
      n.embaladas = 0;
    } else if (e === 'embalagem') {
      n.feito = n.qtd;
      if (prev === 'pintura') n.pintadas = K.alvoPintura(it);
      n.embaladas = prev === 'embalagem' ? it.embaladas || 0 : 0;
    } else if (e === 'pronto') {
      n.feito = n.qtd; n.embaladas = n.qtd;
      if (n.pintura) n.pintadas = K.alvoPintura(it);
    }
    return n;
  };

  // Soma/subtrai peças do contador da etapa atual. Devolve também quantas peças
  // foram impressas de fato (para descontar filamento).
  K.bump = (it, d) => {
    let n = Object.assign({}, it);
    let printed = 0;
    if (it.etapa === 'fila' || it.etapa === 'imprimindo') {
      const f = K.clamp((it.feito || 0) + d, 0, it.qtd);
      printed = f - (it.feito || 0);
      n.feito = f;
      if (f > 0 && it.etapa === 'fila') n.etapa = 'imprimindo';
    } else if (it.etapa === 'pintura') {
      const t = K.alvoPintura(it);
      n.pintadas = K.clamp((it.pintadas || 0) + d, 0, t);
      if (n.pintadas >= t) n = K.setEtapa(n, 'embalagem');
    } else if (it.etapa === 'embalagem') {
      n.embaladas = K.clamp((it.embaladas || 0) + d, 0, it.qtd);
      if (n.embaladas >= it.qtd) n = K.setEtapa(n, 'pronto');
    }
    return { item: n, printed };
  };

  // Número que aparece no contador do cartão: feito, alvo e rótulo.
  K.contador = (it) => {
    if (it.etapa === 'pintura') return { feito: it.pintadas || 0, alvo: K.alvoPintura(it), rotulo: 'pintadas' };
    if (it.etapa === 'embalagem') return { feito: it.embaladas || 0, alvo: it.qtd, rotulo: 'embaladas' };
    if (it.etapa === 'pronto') return { feito: it.qtd, alvo: it.qtd, rotulo: 'prontas' };
    return { feito: it.feito || 0, alvo: it.qtd, rotulo: 'impressas' };
  };

  K.minutosRestantes = (o) =>
    K.itens(o).reduce((s, i) => {
      if (i.etapa === 'fila' || i.etapa === 'imprimindo') return s + Math.max(0, i.qtd - (i.feito || 0)) * K.num(i.min);
      return s;
    }, 0);

  K.parseQuick = (text) => {
    const raw = String(text || '').trim();
    if (!raw) return null;
    const m = raw.match(/^(.*?)\s*\b(\d+)\b\s*(.*)$/);
    if (!m) return { cliente: raw, qtd: 1, peca: 'Peça' };
    return { cliente: m[1].trim() || 'Sem nome', qtd: Math.max(1, +m[2]), peca: m[3].trim() || 'Peça' };
  };

  K.hoje = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  };
  K.isoDia = (d) => {
    const z = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  };
  K.dueInfo = (prazo) => {
    if (!prazo) return null;
    const [y, m, d] = String(prazo).split('-').map(Number);
    if (!y) return null;
    const due = new Date(y, m - 1, d);
    const dias = Math.round((due - K.hoje()) / 864e5);
    const fmt = String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0');
    if (dias < 0) return { dias, texto: 'Atrasado ' + -dias + 'd', nivel: 'bad', fmt };
    if (dias === 0) return { dias, texto: 'Hoje', nivel: 'warn', fmt };
    if (dias === 1) return { dias, texto: 'Amanhã', nivel: 'warn', fmt };
    return { dias, texto: fmt, nivel: 'ok', fmt };
  };

  K.fmtMin = (m) => {
    m = Math.round(m);
    if (m <= 0) return '–';
    const h = Math.floor(m / 60), r = m % 60;
    return h ? h + 'h' + (r ? String(r).padStart(2, '0') : '') : r + ' min';
  };
  K.money = (n) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  K.codigo = (n) => '#' + String(n || 0).padStart(4, '0');

  K.resumoItens = (o) =>
    K.itens(o).map((i) => i.qtd + ' ' + i.peca).join(', ') || 'sem itens';

  K.msg = (tpl, o, extra) => {
    const prazo = K.dueInfo(o.prazo);
    const map = {
      cliente: o.clienteNome || 'cliente',
      pedido: K.codigo(o.codigo),
      itens: K.resumoItens(o),
      prazo: prazo ? prazo.fmt : 'a combinar',
      valor: o.valor ? K.money(o.valor) : '',
      rastreio: o.rastreio ? ' Rastreio: ' + o.rastreio + '.' : ''
    };
    return String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => (k in map ? map[k] : '{' + k + '}'));
  };

  K.waLink = (fone, texto) => {
    let d = String(fone || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.length <= 11) d = '55' + d;
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(texto || '');
  };

  // Converte um pedido do painel antigo (um pedido = uma peça) para o formato novo.
  K.converterAntigo = (a) => {
    const qtd = Math.max(1, K.num(a.total, 1));
    const etapaOk = ['fila', 'imprimindo', 'pintura', 'embalagem', 'pronto'];
    const enviado = a.status === 'enviado';
    const etapa = enviado ? 'pronto' : etapaOk.includes(a.status) ? a.status : 'fila';
    let it = K.novoItem({
      ord: 0, peca: a.peca || 'Peça', qtd, feito: K.clamp(K.num(a.feito), 0, qtd),
      cor: a.cor || '#8a94a6', min: K.num(a.min), obs: ''
    });
    it.etapa = etapa;
    if (etapa === 'pintura') {
      it.feito = qtd; it.pintura = true; it.pintar = Math.max(1, K.num(a.pintar, qtd));
      it.pintadas = K.clamp(K.num(a.pintadas), 0, qtd);
    } else if (etapa === 'embalagem') {
      it.feito = qtd; it.embaladas = K.clamp(K.num(a.embaladas), 0, qtd);
    } else if (etapa === 'pronto') {
      it = K.setEtapa(Object.assign(it, { feito: qtd }), 'pronto');
    }
    return {
      itens: { [it.id]: it },
      cliente: a.cliente || 'Sem nome', fone: a.fone || '', prazo: a.prazo || '',
      valor: a.valor === '' || a.valor == null ? 0 : K.num(a.valor),
      obs: a.obs || '', enviado
    };
  };

  g.K = K;
  if (typeof module !== 'undefined') module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
