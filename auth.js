/* Login (e-mail e senha) e ligação com o Firestore. Só é usado na versão fora do Claude. */
(function (g) {
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  // Firestore troca o mapa inteiro em update({a:{b:1}}). Com caminhos "a.b" só o campo muda.
  function flat(p, pre, out) {
    out = out || {}; pre = pre || '';
    for (const k in p) {
      const v = p[k];
      if (isObj(v) && Object.keys(v).length) flat(v, pre + k + '.', out);
      else out[pre + k] = v;
    }
    return out;
  }
  const MSG = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.', 'auth/invalid-email': 'E-mail inválido.',
    'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos.', 'auth/network-request-failed': 'Sem conexão com a internet.',
    'auth/user-disabled': 'Este usuário está desativado.'
  };
  let fs = null;
  const Auth = {
    flat,
    adaptador(loja) {
      const base = 'lojas/' + loja;
      return {
        collection(name) {
          const c = fs.collection(base + '/' + name);
          return {
            onSnapshot: (a, b) => c.onSnapshot(a, b),
            doc(id) {
              const r = c.doc(id);
              return { set: (d) => r.set(d), delete: () => r.delete(), get: () => r.get(), update: (p) => r.update(flat(p)) };
            }
          };
        }
      };
    },
    sair() { g.firebase.auth().signOut().then(() => location.reload()); },
    entrar(cfg) {
      return new Promise((resolve, reject) => {
        try {
          if (!g.firebase.apps.length) g.firebase.initializeApp(cfg);
          fs = g.firebase.firestore();
        } catch (e) { reject(e); return; }
        const auth = g.firebase.auth();
        let box = null;
        const fechar = () => { if (box) { box.remove(); box = null; } };
        const tela = (aviso) => {
          fechar();
          box = document.createElement('div');
          box.id = 'login';
          box.style.cssText = 'position:fixed;inset:0;z-index:99;background:var(--bg);display:grid;place-items:center;padding:20px;font-family:var(--fb)';
          box.innerHTML = '<form style="width:100%;max-width:340px;background:var(--sf);border:1px solid var(--ln);border-radius:12px;padding:24px;display:grid;gap:12px">' +
            '<div style="font:700 26px var(--fd);letter-spacing:.02em">KAIROS <span style="color:var(--ac)">3D</span></div>' +
            '<div style="color:var(--mu);font-size:14px;margin-top:-6px">Gestão de pedidos. Entre para continuar.</div>' +
            '<label style="display:grid;gap:4px;font-size:13px;color:var(--mu)">E-mail<input name="e" type="email" autocomplete="username" required style="font:inherit;padding:10px;border:1px solid var(--ln);border-radius:8px;background:var(--sf2);color:var(--tx)"></label>' +
            '<label style="display:grid;gap:4px;font-size:13px;color:var(--mu)">Senha<input name="s" type="password" autocomplete="current-password" required style="font:inherit;padding:10px;border:1px solid var(--ln);border-radius:8px;background:var(--sf2);color:var(--tx)"></label>' +
            '<div id="login-msg" role="alert" style="min-height:18px;font-size:13px;color:var(--bad)">' + (aviso || '') + '</div>' +
            '<button class="btn pri" type="submit" style="padding:11px">Entrar</button>' +
            '<button class="btn" type="button" id="login-reset">Esqueci a senha</button></form>';
          document.body.appendChild(box);
          const f = box.querySelector('form'), msg = box.querySelector('#login-msg');
          f.e.focus();
          f.addEventListener('submit', (ev) => {
            ev.preventDefault();
            msg.style.color = 'var(--mu)'; msg.textContent = 'Entrando…';
            auth.signInWithEmailAndPassword(f.e.value.trim(), f.s.value).catch((er) => {
              msg.style.color = 'var(--bad)'; msg.textContent = MSG[er.code] || 'Não foi possível entrar (' + (er.code || er.message) + ').';
            });
          });
          box.querySelector('#login-reset').addEventListener('click', () => {
            const em = f.e.value.trim();
            if (!em) { msg.style.color = 'var(--bad)'; msg.textContent = 'Digite o e-mail e toque de novo.'; return; }
            auth.sendPasswordResetEmail(em).then(() => { msg.style.color = 'var(--ok)'; msg.textContent = 'Enviamos um link para redefinir a senha.'; })
              .catch((er) => { msg.style.color = 'var(--bad)'; msg.textContent = MSG[er.code] || 'Não foi possível enviar.'; });
          });
        };
        let primeiro = true;
        auth.onAuthStateChanged((u) => {
          if (u) { fechar(); if (primeiro) { primeiro = false; resolve(u); } }
          else if (primeiro) tela();
        });
      });
    }
  };
  g.Auth = Auth;
  if (typeof module !== 'undefined') module.exports = { flat };
})(typeof window !== 'undefined' ? window : globalThis);
