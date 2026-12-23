/* Calculadora de custo e preço. A conta (K.calcular) é pura; o resto é tela. */
(function (App) {
  'use strict';
  const { S, A, C, V, esc, $, $$, toast } = App;
  const n = (v) => Math.max(0, K.num(typeof v === 'string' ? v.replace(',', '.') : v));
  const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

  // ---------- Taxas de canal. Faixas da Shopee para CNPJ, em vigor desde 01/10/2026. ----------
  const SHOPEE = [
    { de: 0, ate: 8.99, pct: 70, fixo: 0 }, { de: 9, ate: 79.99, pct: 20, fixo: 4.5 }, { de: 80, ate: 99.99, pct: 14, fixo: 16 },
    { de: 100, ate: 199.99, pct: 14, fixo: 20 }, { de: 200, ate: Infinity, pct: 14, fixo: 26 }];
  const faixas = (c) => {
    if (!c.on.canal) return [{ de: 0, ate: Infinity, pct: 0, fixo: 0 }];
    if (c.canal === 'shopee') return SHOPEE;
    if (c.canal === 'ml') return [{ de: 0, ate: 78.99, pct: n(c.mlPct), fixo: n(c.mlFixo) }, { de: 79, ate: Infinity, pct: n(c.mlPct), fixo: n(c.mlFrete) }];
    return [{ de: 0, ate: Infinity, pct: n(c.canalPct), fixo: n(c.canalFixo) }];
  };
  const arred = (p, modo) => {
    const x = r2(p);
    if (modo === '90') { const b = Math.floor(x) + 0.9; return r2(x <= b ? b : b + 1); }
    if (modo === '50') return r2(Math.ceil(x * 2 - 1e-9) / 2);
    if (modo === '1') return Math.ceil(x - 1e-9);
    return Math.ceil(x * 100 - 1e-6) / 100;
  };

  /* p = dados da peça; c = custos da loja. Tudo por peça, menos o que diz "total". */
  K.calcular = (p, c) => {
    const on = c.on, mesa = Math.max(1, Math.round(n(p.mesa)) || 1), qtd = Math.max(1, Math.round(n(p.qtd)) || 1);
    const h = (n(p.h) + n(p.min) / 60) / mesa, g = n(p.g) / mesa, purga = on.purga ? n(p.purga) / mesa : 0;
    const L = [];
    const add = (k, nome, v) => { if (v > 0) L.push({ k, nome, v }); };
    add('material', 'Filamento', g * n(p.kg) / 1000);
    add('purga', 'Purga e suportes', purga * n(p.kg) / 1000);
    if (on.energia) add('energia', 'Energia', n(c.watts) / 1000 * h * n(c.kwh));
    if (on.desgaste) add('desgaste', 'Desgaste da impressora', h * ((n(c.vida) ? n(c.maquina) / n(c.vida) : 0) + n(c.manut)));
    if (on.fixos) add('fixos', 'Custos fixos', n(c.horasMes) ? h * n(c.fixoMes) / n(c.horasMes) : 0);
    const risco = L.reduce((s, x) => s + x.v, 0);
    if (on.falhas) { const f = Math.min(90, n(c.falha)) / 100; add('falhas', 'Reserva para falhas', risco / (1 - f) - risco); }
    if (on.mao) add('mao', 'Mão de obra', (n(p.preparo) / mesa + n(p.acab)) / 60 * n(c.hora));
    if (on.extras) add('extras', 'Materiais extras', n(p.extra));
    if (on.emb) add('emb', 'Embalagem e entrega', n(p.emb) + n(p.frete) / qtd);
    const custo = L.reduce((s, x) => s + x.v, 0);
    const imp = on.imposto ? n(c.imposto) / 100 : 0, lp = n(c.lucro) / 100, fx = faixas(c);
    const taxa = (preco) => { const f = fx.find((x) => preco <= x.ate + 1e-9) || fx[fx.length - 1]; return preco * f.pct / 100 + (preco > 0 ? f.fixo : 0); };
    const conta = (preco) => { const t = taxa(preco), i = preco * imp, l = preco - t - i - custo; return { preco, taxa: t, imposto: i, lucro: l, margem: preco ? l / preco : 0 }; };
    let preco = null;
    if (custo > 0) for (const f of fx) {
      const d = 1 - f.pct / 100 - imp - (c.modo === 'margem' ? lp : 0);
      if (d <= 0.0001) continue;
      const alvo = c.modo === 'margem' ? (custo + f.fixo) / d : (custo * (1 + lp) + f.fixo) / d;
      const x = arred(Math.max(alvo, f.de), on.arred ? c.arred : '');
      if (x <= f.ate) { preco = x; break; }
    }
    if (custo > 0 && preco == null) return { L, custo, qtd, h, g, purga, erro: 'As porcentagens de taxa, imposto e margem somam 100% ou mais. Diminua uma delas para chegar a um preço.' };
    const cheio = conta(preco || 0);
    const atac = on.atacado ? (c.atacado || []).map((a) => ({ q: Math.round(n(a.q)), d: Math.min(95, n(a.d)) })).filter((a) => a.q > 1).sort((a, b) => a.q - b.q).map((a) => Object.assign({ q: a.q, d: a.d }, conta(r2(cheio.preco * (1 - a.d / 100))))) : [];
    const na = atac.filter((a) => qtd >= a.q).pop() || cheio;
    const teste = n(p.teste) > 0 ? conta(n(p.teste)) : null;
    return { L, custo, qtd, h, g, purga, cheio, final: na, atac, teste, desc: na.d || 0, total: r2(na.preco * qtd), lucroTotal: na.lucro * qtd, horas: h * qtd };
  };

  // ---------- Valores iniciais ----------
  const PADRAO = {
    on: { energia: true, desgaste: true, falhas: true, mao: true, purga: false, extras: false, emb: false, fixos: false, imposto: false, canal: false, atacado: false, arred: true },
    watts: 95, kwh: 0.95, maquina: 3000, vida: 5000, manut: 0.2, falha: 5, hora: 20, fixoMes: 150, horasMes: 200, imposto: 0, canal: 'shopee', mlPct: 14, mlFixo: 6.5, mlFrete: 0, canalPct: 5, canalFixo: 0,
    modo: 'markup', lucro: 100, arred: '90', atacado: [{ q: 10, d: 5 }, { q: 50, d: 10 }, { q: 100, d: 15 }]
  };
  const PECA = { nome: '', qtd: 1, filamentoId: '', kg: 100, g: '', h: '', min: '', mesa: 1, preparo: 5, acab: 2, purga: '', extra: '', emb: '', frete: '', teste: '' };
  const cfgSalva = () => (Store.config.get('main') || {}).calc;
  const juntaCfg = (x) => { const c = Object.assign({}, PADRAO, x || {}); c.on = Object.assign({}, PADRAO.on, (x || {}).on || {}); c.atacado = K.clone(c.atacado); return c; };
  const peca = () => S.calcP || (S.calcP = Object.assign({}, PECA));

  // ---------- Ajuda ("?") ----------
  const AJUDA = {
    mesa: ['Peças nesta impressão', 'Quantas peças saem de uma vez na mesa. Copie do fatiador o peso e o tempo da mesa inteira e informe aqui quantas peças são. A calculadora divide sozinha.'],
    peso: ['Peso total', 'É o peso que o Bambu Studio, Orca ou outro fatiador mostra depois de fatiar. Se ele já inclui suportes e purga, não some de novo em “Purga e suportes”.'],
    tempo: ['Tempo de impressão', 'O tempo que o fatiador mostra para a mesa inteira, já com aquecimento e trocas de cor.'],
    kg: ['Preço do filamento', 'Quanto custa 1 kg. Se você cadastrar o preço do rolo no Estoque, o valor entra aqui ao escolher o filamento. Some o frete da compra para ficar exato.'],
    purga: ['Purga e suportes', 'Filamento que vai para o lixo: troca de cor no AMS, torre de purga, suportes e brim. Em peças coloridas pode passar do peso da própria peça. Ligue só se o peso informado acima não inclui isso.'],
    energia: ['Energia', 'Potência média ÷ 1000 × horas × preço do kWh. A Bambu Lab A1 usa em média 95 W com PLA em 220 V. O preço do kWh está na conta de luz: divida o total pago pelos kWh consumidos.'],
    desgaste: ['Desgaste da impressora', 'A impressora perde valor e gasta peças a cada hora ligada. Preço ÷ vida útil dá o valor por hora. Exemplo: R$ 3.000 ÷ 5.000 h = R$ 0,60 por hora. A manutenção cobre bico, correia e mesa.'],
    falhas: ['Reserva para falhas', 'Se 5 de cada 100 impressões dão errado, as 95 boas precisam pagar as perdidas. Entra sobre filamento, energia e desgaste. Se ainda não sabe a sua taxa, comece com 5% a 10% e ajuste com o seu histórico.'],
    mao: ['Mão de obra', 'O seu tempo. Preparo é fatiar, trocar filamento e tirar da mesa, contado por impressão. Acabamento é limpar, lixar, pintar e montar, contado por peça. Use quanto você quer ganhar por hora.'],
    extras: ['Materiais extras', 'O que vai junto com a peça: argola, ímã, parafuso, tinta, cola, LED. Informe o custo por peça.'],
    emb: ['Embalagem e entrega', 'Caixa, saquinho, etiqueta e cartão, por peça. A entrega é o que você paga por pedido e é dividida pela quantidade. Se o cliente paga o frete, deixe zero.'],
    fixos: ['Custos fixos', 'Gastos que existem mesmo sem imprimir: aluguel, internet, assinaturas, contador. O total do mês é dividido pelas horas que você imprime no mês, somando todas as impressoras.'],
    imposto: ['Imposto', 'Porcentagem sobre o preço de venda. O MEI paga um valor fixo por mês: nesse caso deixe desligado e coloque o DAS em “Custos fixos”. Em outros regimes, confirme com o contador.'],
    canal: ['Taxa do canal de venda', 'O que a Shopee, o Mercado Livre ou a maquininha descontam. A taxa sai do preço de venda, por isso não basta somar no custo: a calculadora faz a conta ao contrário para o seu lucro não sumir.'],
    shopee: ['Taxas da Shopee', 'Tabela para loja CNPJ em vigor desde 1º de outubro de 2026. Até R$ 79,99: 20% + R$ 4,50. De R$ 80 a R$ 99,99: 14% + R$ 16. De R$ 100 a R$ 199,99: 14% + R$ 20. A partir de R$ 200: 14% + R$ 26. Abaixo de R$ 9 a taxa fixa é metade do preço. As taxas mudam: confira na Central do Vendedor.'],
    ml: ['Taxas do Mercado Livre', 'Clássico vai de 10% a 14% e Premium de 15% a 19%, conforme a categoria. Abaixo de R$ 79 há um custo por unidade, perto de R$ 6 a R$ 7. A partir de R$ 79 o frete é grátis para o comprador e parte dele é sua: veja o valor no anúncio e informe aqui.'],
    lucro: ['Lucro: markup ou margem', 'Markup é quanto você soma em cima do custo: custo de R$ 10 com 100% dá R$ 20. Margem é quanto do preço sobra para você: 50% de margem em R$ 20 também é R$ 10. São a mesma conta vista de lados diferentes, então 100% de markup equivale a 50% de margem, sem contar taxas.'],
    arred: ['Arredondar o preço', 'Sempre para cima, para não perder lucro. R$ 17,32 vira R$ 17,90, R$ 17,50 ou R$ 18, conforme a opção.'],
    atacado: ['Desconto por quantidade', 'Preço menor para quem leva mais. O desconto sai todo do seu lucro, então confira a coluna de lucro antes de oferecer. Quando a quantidade do pedido atinge a faixa, o desconto já entra no total.'],
    teste: ['E se eu cobrar outro preço?', 'Digite o preço do concorrente ou o que o cliente quer pagar e veja quanto sobra para você.']
  };
  const q = (k) => '<button type="button" class="q" data-a="ajuda" data-k="' + k + '" aria-label="O que é: ' + esc(AJUDA[k][0]) + '">?</button>';
  const fechaAjuda = () => { const b = $('#ajuda'); if (b) b.remove(); $$('.q[aria-expanded]').forEach((x) => x.removeAttribute('aria-expanded')); };
  A.ajuda = (el, e) => {
    if (e) e.preventDefault();
    const aberto = el.getAttribute('aria-expanded');
    fechaAjuda();
    if (aberto) return;
    el.setAttribute('aria-expanded', 'true');
    const [t, x] = AJUDA[el.dataset.k], b = document.createElement('div');
    b.id = 'ajuda'; b.setAttribute('role', 'status');
    b.innerHTML = '<b>' + esc(t) + '</b><p>' + esc(x) + '</p><button type="button" class="btn sm">Entendi</button>';
    b.lastChild.onclick = () => { fechaAjuda(); el.focus(); };
    document.body.appendChild(b);
    const r = el.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, W = document.documentElement.clientWidth, H = window.innerHeight;
    b.style.left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, W - w - 12)) + 'px';
    b.style.top = Math.max(12, r.bottom + 8 + h < H - 12 ? r.bottom + 8 : r.top - h - 8) + 'px';
  };
  document.addEventListener('click', (e) => { if ($('#ajuda') && !e.target.closest('#ajuda,.q')) fechaAjuda(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechaAjuda(); });
  window.addEventListener('scroll', fechaAjuda, { passive: true });
  window.addEventListener('hashchange', fechaAjuda);

  // ---------- Tela ----------
  const cp = (rot, k, onde, o) => {
    o = o || {};
    const v = (onde === 'p' ? peca() : S.calcC)[k];
    return '<label' + (o.w ? ' class="w"' : '') + '><span class="lb">' + rot + (o.q ? q(o.q) : '') + '</span><span class="un">' + (o.pre ? '<i>' + o.pre + '</i>' : '') +
      '<input id="c-' + k + '" data-' + onde + '="' + k + '" type="' + (o.texto ? 'text' : 'number') + '"' + (o.texto ? '' : ' min="0" step="' + (o.step || 'any') + '" inputmode="decimal"') + ' value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(o.ph || (o.texto ? '' : '0')) + '">' + (o.suf ? '<i>' + o.suf + '</i>' : '') + '</span></label>';
  };
  const bloco = (k, nome, campos) =>
    '<section class="op' + (S.calcC.on[k] ? ' on' : '') + '" data-op="' + k + '"><div class="op-h"><label class="sw-t"><input type="checkbox" id="on-' + k + '" data-on="' + k + '"' + (S.calcC.on[k] ? ' checked' : '') + '><span class="tr"></span><span>' + nome + '</span></label>' + q(k) + '<output data-v="' + k + '"></output></div><div class="op-c"><div class="f">' + campos + '</div></div></section>';
  const canalHtml = () => {
    const c = S.calcC;
    const sel = '<label class="w"><span class="lb">Onde vai vender</span><select id="c-canal" data-c="calcCanal">' + [['shopee', 'Shopee (CNPJ)'], ['ml', 'Mercado Livre'], ['outro', 'Cartão, link de pagamento ou outro']].map(([k, t]) => '<option value="' + k + '"' + (c.canal === k ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>';
    if (c.canal === 'shopee') return sel + '<p class="w dica">Tabela de outubro de 2026, aplicada pela faixa de preço.' + q('shopee') + '</p>';
    if (c.canal === 'ml') return sel + cp('Tarifa do anúncio', 'mlPct', 'k', { suf: '%', q: 'ml' }) + cp('Custo por unidade até R$ 78,99', 'mlFixo', 'k', { pre: 'R$' }) + cp('Seu frete a partir de R$ 79', 'mlFrete', 'k', { pre: 'R$', w: 1 });
    return sel + cp('Taxa', 'canalPct', 'k', { suf: '%' }) + cp('Valor fixo por venda', 'canalFixo', 'k', { pre: 'R$' });
  };
  const salvos = () => Store.calculos.list().sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
  const salvosHtml = () => {
    const l = salvos();
    return l.length ? '<section class="panel"><h2>Peças salvas</h2><div class="list">' + l.map((x) => '<div class="li"><span class="grow"><span class="t">' + esc(x.nome) + '</span><br><span class="s">Custo ' + K.money(x.custo) + '</span></span><b>' + K.money(x.preco) + '</b><button class="btn sm" data-a="calcAbrir" data-id="' + x.id + '">Abrir</button><button class="btn sm ghost dng" data-a="calcExcluir" data-id="' + x.id + '">Excluir</button></div>').join('') + '</div></section>' : '';
  };

  const marca = () => JSON.stringify([juntaCfg(cfgSalva()), App.fils().map((f) => [f.id, f.preco, f.nome])]);
  let ultima = '';
  App.calcIgual = () => marca() === ultima;
  V.calculadora = () => {
    S.calcC = juntaCfg(cfgSalva());
    ultima = marca();
    const p = peca(), c = S.calcC, fils = App.fils();
    const at = [0, 1, 2].map((i) => { const a = c.atacado[i] || { q: '', d: '' }; return '<label><span class="lb">A partir de</span><span class="un"><input type="number" min="2" inputmode="numeric" id="c-at' + i + 'q" data-at="' + i + '" data-ak="q" value="' + a.q + '"><i>un</i></span></label><label><span class="lb">Desconto</span><span class="un"><input type="number" min="0" max="95" step="any" inputmode="decimal" id="c-at' + i + 'd" data-at="' + i + '" data-ak="d" value="' + a.d + '"><i>%</i></span></label>'; }).join('');
    return '<div class="head"><div><h1>Calculadora de preço</h1><p>Copie o peso e o tempo do fatiador. Ligue só os custos que você quer contar.</p></div><button class="btn" data-a="calcLimpar">Nova peça</button></div>' +
      '<div id="calc"><div class="calc-e"><section class="panel"><h2>A peça</h2><div class="f">' +
      cp('Nome', 'nome', 'p', { texto: 1, ph: 'Ex.: Chaveiro com logo', w: 1 }) +
      (fils.length ? '<label class="w"><span class="lb">Filamento</span><select id="c-fil" data-c="calcFil"><option value="">Informar o preço à mão</option>' + fils.map((f) => '<option value="' + f.id + '"' + (f.id === p.filamentoId ? ' selected' : '') + '>' + esc(App.filNome(f)) + (n(f.preco) ? '' : ' (sem preço)') + '</option>').join('') + '</select></label>' : '') +
      cp('Preço do kg', 'kg', 'p', { pre: 'R$', q: 'kg' }) + cp('Peso total', 'g', 'p', { suf: 'g', q: 'peso' }) +
      '<div class="tp w"><span class="lb">Tempo de impressão' + q('tempo') + '</span><div><span class="un"><input id="c-h" data-p="h" type="number" min="0" inputmode="numeric" placeholder="0" value="' + esc(p.h) + '" aria-label="Horas"><i>h</i></span><span class="un"><input id="c-min" data-p="min" type="number" min="0" inputmode="numeric" placeholder="0" value="' + esc(p.min) + '" aria-label="Minutos"><i>min</i></span></div></div>' +
      cp('Peças nesta impressão', 'mesa', 'p', { q: 'mesa', suf: 'un' }) + cp('Quantidade do pedido', 'qtd', 'p', { suf: 'un' }) + '</div></section>' +
      '<section class="panel ops"><h2>Custos</h2>' +
      (cfgSalva() ? '' : '<p class="aviso">Os valores já preenchidos são exemplos. Troque pelos seus uma vez: eles ficam salvos para as próximas peças.</p>') +
      bloco('energia', 'Energia', cp('Potência média', 'watts', 'k', { suf: 'W' }) + cp('Preço do kWh', 'kwh', 'k', { pre: 'R$' })) +
      bloco('desgaste', 'Desgaste da impressora', cp('Preço da impressora', 'maquina', 'k', { pre: 'R$' }) + cp('Vida útil', 'vida', 'k', { suf: 'h' }) + cp('Manutenção por hora', 'manut', 'k', { pre: 'R$' })) +
      bloco('falhas', 'Reserva para falhas', cp('Impressões que falham', 'falha', 'k', { suf: '%' })) +
      bloco('mao', 'Mão de obra', cp('Valor da sua hora', 'hora', 'k', { pre: 'R$' }) + cp('Preparo por impressão', 'preparo', 'p', { suf: 'min' }) + cp('Acabamento por peça', 'acab', 'p', { suf: 'min' })) +
      bloco('purga', 'Purga e suportes', cp('Desperdício nesta impressão', 'purga', 'p', { suf: 'g' })) +
      bloco('extras', 'Materiais extras', cp('Custo por peça', 'extra', 'p', { pre: 'R$' })) +
      bloco('emb', 'Embalagem e entrega', cp('Embalagem por peça', 'emb', 'p', { pre: 'R$' }) + cp('Entrega por pedido', 'frete', 'p', { pre: 'R$' })) +
      bloco('fixos', 'Custos fixos', cp('Gasto por mês', 'fixoMes', 'k', { pre: 'R$' }) + cp('Horas impressas por mês', 'horasMes', 'k', { suf: 'h' })) + '</section>' +
      '<section class="panel ops"><h2>Preço de venda</h2><div class="lucro"><span class="lb">Lucro' + q('lucro') + '</span><div class="luc"><div class="chips" role="group" aria-label="Tipo de lucro"><button type="button" class="chip" data-a="calcModo" data-k="markup" aria-pressed="' + (c.modo === 'markup') + '">Sobre o custo</button><button type="button" class="chip" data-a="calcModo" data-k="margem" aria-pressed="' + (c.modo === 'margem') + '">Margem do preço</button></div><span class="un"><input id="c-lucro" data-k="lucro" type="number" min="0" step="any" inputmode="decimal" value="' + esc(c.lucro) + '" aria-label="Porcentagem de lucro"><i>%</i></span></div></div>' +
      bloco('canal', 'Taxa do canal de venda', '<div id="canal" class="f w">' + canalHtml() + '</div>') +
      bloco('imposto', 'Imposto', cp('Sobre o preço', 'imposto', 'k', { suf: '%' })) +
      bloco('atacado', 'Desconto por quantidade', at) +
      bloco('arred', 'Arredondar o preço', '<label class="w"><span class="lb">Terminar em</span><select id="c-arred" data-c="calcArred">' + [['90', ',90'], ['50', ',00 ou ,50'], ['1', 'valor inteiro']].map(([k, t]) => '<option value="' + k + '"' + (c.arred === k ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>') + '</section></div>' +
      '<div class="calc-s"><section class="panel" id="calc-r" aria-live="polite">' + resultado() + '</section><section class="panel"><div class="f">' + cp('E se eu cobrar outro preço?', 'teste', 'p', { pre: 'R$', q: 'teste', w: 1 }) + '</div><div id="calc-t">' + testeHtml() + '</div></section><div id="calc-l">' + salvosHtml() + '</div></div>' +
      '<div class="calc-b" id="calc-b">' + barraHtml() + '</div></div>';
  };

  const COR = { material: '#3f93ad', purga: '#7db9ca', energia: '#d9a93f', desgaste: '#8a94a0', fixos: '#b4bcc2', falhas: '#c9736b', mao: '#7a68a6', extras: '#5f9d78', emb: '#a5825f' };
  const conta = () => K.calcular(peca(), S.calcC);
  const vazio = () => !(n(peca().g) > 0);
  function resultado() {
    if (vazio()) return '<h2>Preço sugerido</h2><p class="mu" style="margin:0">Informe o peso e o tempo da impressão para ver o custo e o preço.</p>';
    const r = conta();
    if (r.erro) return '<h2>Preço sugerido</h2><p class="aviso bad">' + esc(r.erro) + '</p>';
    const f = r.final, c = S.calcC;
    const lin = (nome, v, cor, cls) => '<div class="cl ' + (cls || '') + '"><span>' + (cor ? '<i style="background:' + cor + '"></i>' : '') + nome + '</span><b>' + K.money(v) + '</b></div>';
    const partes = r.L.map((x) => [x.v, COR[x.k]]).concat([[f.taxa, '#5a6468'], [f.imposto, '#3a4246']], f.lucro > 0 ? [[f.lucro, 'var(--ok)']] : []).filter((x) => x[0] > 0);
    const tot = partes.reduce((s, x) => s + x[0], 0);
    const al = [];
    if (f.lucro < 0) al.push('Neste preço você perde ' + K.money(-f.lucro) + ' por peça.');
    if (c.on.canal && c.canal === 'ml' && f.preco >= 79 && !n(c.mlFrete)) al.push('A partir de R$ 79 o Mercado Livre cobra parte do frete de você. Informe esse valor em “Taxa do canal de venda”.');
    if (!r.h) al.push('Sem o tempo de impressão, energia e desgaste ficam zerados.');
    return '<h2>Preço sugerido</h2><div class="pr"><b>' + K.money(f.preco) + '</b><span>por peça' + (r.desc ? ', já com ' + String(r.desc).replace('.', ',') + '% de desconto' : '') + '</span></div>' +
      '<div class="faixa" aria-hidden="true">' + partes.map((x) => '<i style="width:' + (x[0] / tot * 100).toFixed(2) + '%;background:' + x[1] + '"></i>').join('') + '</div>' +
      r.L.map((x) => lin(x.nome, x.v, COR[x.k])).join('') + lin('Custo por peça', r.custo, '', 'tt') +
      (f.taxa > 0 ? lin('Taxa do canal', f.taxa, '#5a6468') : '') + (f.imposto > 0 ? lin('Imposto', f.imposto, '#3a4246') : '') +
      lin('Seu lucro por peça <small>(' + Math.round(f.margem * 100) + '% do preço)</small>', f.lucro, 'var(--ok)', 'tt ' + (f.lucro < 0 ? 'bad' : 'ok')) +
      (r.qtd > 1 ? '<div class="tot"><div><span>Total do pedido, ' + r.qtd + ' un</span><b>' + K.money(r.total) + '</b></div><div><span>Lucro no pedido</span><b>' + K.money(r.lucroTotal) + '</b></div><div><span>Tempo de máquina</span><b>' + K.fmtMin(Math.round(r.horas * 60)) + '</b></div></div>' : '') +
      (r.atac.length ? '<table class="atq"><thead><tr><th>Quantidade</th><th>Preço</th><th>Lucro por peça</th></tr></thead><tbody><tr><td>1 un</td><td>' + K.money(r.cheio.preco) + '</td><td>' + K.money(r.cheio.lucro) + '</td></tr>' + r.atac.map((a) => '<tr' + (a === f ? ' class="on"' : '') + '><td>' + a.q + ' un ou mais</td><td>' + K.money(a.preco) + '</td><td' + (a.lucro < 0 ? ' class="bad"' : '') + '>' + K.money(a.lucro) + '</td></tr>').join('') + '</tbody></table>' : '') +
      al.map((t) => '<p class="aviso' + (f.lucro < 0 ? ' bad' : '') + '">' + t + '</p>').join('') +
      '<div class="acts"><button class="btn pri" data-a="calcPedido">Criar pedido</button><button class="btn" data-a="calcCopiar">Copiar orçamento</button><button class="btn" data-a="calcSalvar">Salvar peça</button></div>';
  }
  function testeHtml() {
    const r = vazio() ? null : conta();
    if (!r || r.erro || !r.teste) return '';
    const t = r.teste;
    return '<p class="tst ' + (t.lucro < 0 ? 'bad' : 'ok') + '">' + (t.lucro < 0 ? 'Prejuízo de ' + K.money(-t.lucro) : 'Sobra ' + K.money(t.lucro)) + ' por peça' + (t.lucro < 0 ? '' : ', ' + Math.round(t.margem * 100) + '% do preço') + '</p>';
  }
  function barraHtml() {
    const r = vazio() ? null : conta();
    if (!r || r.erro) return '<span>Preço sugerido</span><b>–</b>';
    return '<span>Preço por peça<br><b>' + K.money(r.final.preco) + '</b></span><span>Lucro<br><b class="' + (r.final.lucro < 0 ? 'bad' : 'ok') + '">' + K.money(r.final.lucro) + '</b></span><button class="btn sm" type="button" data-a="calcVer">Ver conta</button>';
  }
  const atualiza = () => {
    if (!$('#calc')) return;
    $('#calc-r').innerHTML = resultado(); $('#calc-t').innerHTML = testeHtml(); $('#calc-b').innerHTML = barraHtml();
    const r = vazio() ? null : conta(), v = {};
    if (r) { r.L.forEach((x) => { v[x.k] = x.v; }); if (r.final) { v.canal = r.final.taxa; v.imposto = r.final.imposto; } }
    $$('[data-v]').forEach((o) => { o.textContent = S.calcC.on[o.dataset.v] && v[o.dataset.v] > 0 ? K.money(v[o.dataset.v]) : ''; });
  };
  App.calcAtualiza = atualiza;
  App.calcLista = () => { const l = $('#calc-l'); if (l) l.innerHTML = salvosHtml(); };
  const grava = () => Store.config.commit('main', Object.assign({}, Store.config.get('main') || {}, { calc: K.clone(S.calcC) }), 700);
  const guarda = () => { grava(); ultima = marca(); };

  document.addEventListener('input', (e) => {
    const t = e.target, d = t.dataset || {};
    if (!t.closest || !t.closest('#calc') || t.tagName === 'BUTTON') return;
    if (d.p) peca()[d.p] = t.value;
    else if (d.on) { S.calcC.on[d.on] = t.checked; t.closest('.op').classList.toggle('on', t.checked); guarda(); }
    else if (d.k) { S.calcC[d.k] = t.value; guarda(); }
    else if (d.at) { const i = +d.at; S.calcC.atacado[i] = Object.assign({ q: '', d: '' }, S.calcC.atacado[i], { [d.ak]: t.value }); guarda(); }
    else return;
    atualiza();
  });
  const precoKg = (f) => (n(f.preco) ? r2(n(f.preco) / (n(f.pesoRolo) || 1000) * 1000) : 0);
  C.calcFil = (el) => {
    const f = Store.filamentos.get(el.value); peca().filamentoId = el.value;
    if (f && precoKg(f)) { peca().kg = precoKg(f); $('#c-kg').value = peca().kg; }
    else if (f) toast('Este filamento está sem preço. Informe o kg aqui ou no Estoque.');
    atualiza();
  };
  C.calcCanal = (el) => { S.calcC.canal = el.value; $('#canal').innerHTML = canalHtml(); guarda(); atualiza(); $('#c-canal').focus(); };
  C.calcArred = (el) => { S.calcC.arred = el.value; guarda(); atualiza(); };
  A.calcModo = (el) => {
    const c = S.calcC; if (c.modo === el.dataset.k) return;
    const x = n(c.lucro) / 100;
    c.lucro = c.modo === 'markup' ? Math.round(x / (1 + x) * 1000) / 10 : Math.round(Math.min(x, 0.95) / (1 - Math.min(x, 0.95)) * 1000) / 10;
    c.modo = el.dataset.k; $('#c-lucro').value = c.lucro;
    $$('[data-a=calcModo]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === c.modo));
    guarda(); atualiza();
  };
  const redesenha = () => { S.calcNovo = true; App.render(); };
  A.calcLimpar = () => { const p = peca(); S.calcP = Object.assign({}, PECA, { kg: p.kg, filamentoId: p.filamentoId, preparo: p.preparo, acab: p.acab }); redesenha(); const i = $('#c-nome'); if (i) i.focus(); };
  A.calcVer = () => $('#calc-r').scrollIntoView({ behavior: 'smooth', block: 'start' });
  A.calcSalvar = () => {
    const p = peca(), r = conta(), nome = String(p.nome).trim();
    if (!nome) { toast('Dê um nome à peça para salvar'); $('#c-nome').focus(); return; }
    const ja = salvos().find((x) => x.nome.toLowerCase() === nome.toLowerCase());
    const id = ja ? ja.id : K.uid();
    Store.calculos.commit(id, { nome, peca: Object.assign({}, p, { nome, teste: '' }), custo: r2(r.custo), preco: r.cheio.preco, em: Date.now() });
    App.calcLista(); toast(ja ? 'Peça atualizada' : 'Peça salva');
  };
  A.calcAbrir = (el) => {
    const x = Store.calculos.get(el.dataset.id); if (!x) return;
    S.calcP = Object.assign({}, PECA, x.peca);
    const f = Store.filamentos.get(S.calcP.filamentoId); if (f && precoKg(f)) S.calcP.kg = precoKg(f);
    redesenha(); window.scrollTo(0, 0);
  };
  A.calcExcluir = (el) => App.arm(el, 'Excluir mesmo?', () => { Store.calculos.commit(el.dataset.id, null); App.calcLista(); });
  A.calcCopiar = async () => {
    const p = peca(), r = conta(), nome = String(p.nome).trim() || 'Peça impressa em 3D';
    const t = ['Orçamento ' + App.cfg().loja, '', r.qtd + ' × ' + nome, 'Valor por peça: ' + K.money(r.final.preco)].concat(r.qtd > 1 ? ['Total: ' + K.money(r.total)] : [], ['', 'Orçamento válido por 7 dias.']).join('\n');
    try { await navigator.clipboard.writeText(t); toast('Orçamento copiado. É só colar no WhatsApp.'); } catch (e) { toast('Não foi possível copiar aqui'); }
  };
  A.calcPedido = () => {
    const p = peca(), r = conta(), f = Store.filamentos.get(p.filamentoId);
    App.novoPedidoCom({ peca: String(p.nome).trim() || 'Peça', qtd: r.qtd, min: Math.round(r.h * 60), gramas: Math.round((r.g + r.purga) * 10) / 10, filamentoId: f ? f.id : '', cor: f ? f.hex : '#8a94a6' }, r.total);
  };
})(window.App);
