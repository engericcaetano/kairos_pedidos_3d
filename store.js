/* Camada de dados. Fala com o banco compartilhado (db) ou, sem ele, guarda só neste navegador.
   Para trocar por outro backend no futuro (Supabase, Firebase...), só este arquivo muda. */
(function (g) {
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Diferença entre dois documentos, só com o que mudou. Devolve null se algum campo sumiu.
  function diff(a, b) {
    const out = {};
    for (const k in a) if (!(k in b)) return null;
    for (const k in b) {
      const x = a[k], y = b[k];
      if (isObj(x) && isObj(y)) {
        const d = diff(x, y);
        if (d === null) return null;
        if (Object.keys(d).length) out[k] = d;
      } else if (JSON.stringify(x) !== JSON.stringify(y)) out[k] = y;
    }
    return out;
  }

  class Coll {
    constructor(name) {
      this.name = name;
      this.map = new Map();
      this.remote = new Map();
      this.dirty = new Set();
      this.pending = {};
      this.timers = {};
      this.busy = {};
      this.subs = [];
      this.ready = false;
      this.synced = false;
      this.db = null;
    }
    on(fn) { this.subs.push(fn); }
    emit() { this.subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }
    list() { return [...this.map.values()]; }
    get(id) { return this.map.get(id); }

    start(db) {
      this.db = db;
      if (!db) {
        try {
          const raw = JSON.parse(localStorage.getItem('k3d.' + this.name) || '{}');
          for (const id in raw) this.map.set(id, Object.assign({}, raw[id], { id }));
        } catch (e) { /* sem armazenamento */ }
        this.ready = true; this.synced = true; this.emit();
        return;
      }
      this.unsub = db.collection(this.name).onSnapshot(
        (snap) => {
          for (const ch of snap.docChanges()) {
            const id = ch.doc.id;
            if (this.dirty.has(id)) continue;
            if (ch.type === 'removed') { this.map.delete(id); this.remote.delete(id); }
            else {
              const d = ch.doc.data();
              this.map.set(id, Object.assign({}, d, { id }));
              this.remote.set(id, clone(d));
            }
          }
          this.ready = true;
          if (!snap.metadata.fromCache) this.synced = true;
          this.emit();
        },
        (e) => { this.error = e; this.ready = true; this.emit(); }
      );
    }

    saveLocal() {
      try {
        const o = {};
        this.map.forEach((v, k) => { const c = clone(v); delete c.id; o[k] = c; });
        localStorage.setItem('k3d.' + this.name, JSON.stringify(o));
      } catch (e) { /* ignora */ }
    }

    // Grava o documento na tela na hora e manda para o banco logo depois.
    commit(id, data, delay) {
      if (data === null) this.map.delete(id);
      else {
        const c = clone(data); delete c.id;
        this.map.set(id, Object.assign({}, c, { id }));
      }
      this.dirty.add(id);
      this.pending[id] = true;
      this.emit();
      clearTimeout(this.timers[id]);
      this.timers[id] = setTimeout(() => this.flush(id), delay == null ? 300 : delay);
    }

    async flush(id) {
      clearTimeout(this.timers[id]);
      if (this.busy[id]) return;
      this.busy[id] = true;
      let failed = false;
      try {
        do {
          this.pending[id] = false;
          const cur = this.map.get(id);
          if (!this.db) this.saveLocal();
          else {
            const ref = this.db.collection(this.name).doc(id);
            if (!cur) { await ref.delete(); this.remote.delete(id); }
            else {
              const data = clone(cur); delete data.id;
              const old = this.remote.get(id);
              const patch = old ? diff(old, data) : null;
              if (patch === null) await ref.set(data);
              else if (Object.keys(patch).length) {
                try { await ref.update(patch); } catch (e) { await ref.set(data); }
              }
              this.remote.set(id, data);
            }
          }
        } while (this.pending[id]);
      } catch (e) {
        failed = true;
        console.error(e);
        if (g.Store && g.Store.onError) g.Store.onError(e);
      }
      this.busy[id] = false;
      if (this.pending[id]) return;
      this.dirty.delete(id);
      if (this.db) {
        try {
          const s = await this.db.collection(this.name).doc(id).get();
          if (!this.dirty.has(id)) {
            if (s.exists) { const d = s.data(); this.map.set(id, Object.assign({}, d, { id })); this.remote.set(id, clone(d)); }
            else if (failed || !this.map.has(id)) { this.map.delete(id); this.remote.delete(id); }
          }
        } catch (e) { /* o próximo snapshot corrige */ }
      }
      this.emit();
    }

    flushAll() { Object.keys(this.pending).forEach((id) => { if (this.pending[id]) this.flush(id); }); }
  }

  const Store = {
    orders: new Coll('orders'),
    clientes: new Coll('clientes'),
    filamentos: new Coll('filamentos'),
    config: new Coll('config'),
    caixa: new Coll('caixa'),
    calculos: new Coll('calculos'),
    modo: 'conectando',
    onError: null,
    all() { return [this.orders, this.clientes, this.filamentos, this.config, this.caixa, this.calculos]; },
    async init() {
      let db = null;
      const cfg = g.FIREBASE_CONFIG;
      if (cfg && cfg.apiKey && !/COLE/.test(cfg.apiKey) && g.firebase && g.Auth) {
        try {
          const user = await g.Auth.entrar(cfg);
          db = g.Auth.adaptador(g.LOJA_ID || 'kairos');
          this.user = user;
          this.modo = 'firebase';
          this.all().forEach((c) => c.start(db));
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') this.all().forEach((c) => c.flushAll());
          });
          return this.modo;
        } catch (e) { console.error(e); this.erroInicio = e; }
      }
      try {
        if (g.claude && g.claude.use) {
          db = await Promise.race([
            g.claude.use('db'),
            new Promise((r) => setTimeout(() => r(null), 12000))
          ]);
        }
      } catch (e) { db = null; }
      this.modo = db ? 'compartilhado' : 'local';
      this.all().forEach((c) => c.start(db));
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.all().forEach((c) => c.flushAll());
      });
      return this.modo;
    }
  };

  g.Store = Store;
  g.StoreDiff = diff;
  if (typeof module !== 'undefined') module.exports = { Store, diff };
})(typeof window !== 'undefined' ? window : globalThis);
