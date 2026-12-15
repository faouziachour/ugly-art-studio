const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const racine = document.documentElement.style;
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

const image = src => new Promise((ok, ko) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = ko;
  i.src = src;
});

/* ================= Best sellers ================= */
(() => {
  const piste = $('.piste'), astuce = $('.astuce'), theme = $('meta[name=theme-color]');
  const points = $$('.points button');
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const produits = $$('.produit').map(el => ({
    el, bouton: $('.briquet', el), ctx: $('canvas', el).getContext('2d'),
    fond: rgb(el.dataset.fond), encre: el.dataset.encre, vue: -1, img: null, entree: 0,
  }));
  let centres = [], largeur = 1, actif = -1, visible = true, dernierFond = '';

  const mesurer = () => {
    largeur = produits[0].el.offsetWidth;
    centres = produits.map(p => p.el.offsetLeft - piste.offsetLeft + largeur / 2);
  };

  // Chaque planche contient 25 vues du briquet (5 x 5), de -48° à +48°.
  const dessiner = (p, vue) => {
    if (!p.img || vue === p.vue) return;
    p.vue = vue;
    p.ctx.clearRect(0, 0, 280, 700);
    if (p.el.dataset.photo) {
      const k = Math.min(280 / p.img.width, 700 / p.img.height), w = p.img.width * k, h = p.img.height * k;
      p.ctx.drawImage(p.img, (280 - w) / 2, 700 - h, w, h);
    } else {
      p.ctx.drawImage(p.img, vue % 5 * 280, Math.floor(vue / 5) * 700, 280, 700, 0, 0, 280, 700);
    }
  };

  const allumer = (p, oui) => {
    p.bouton.classList.toggle('allume', oui);
    p.bouton.setAttribute('aria-pressed', oui);
  };

  const activer = i => {
    if (i === actif) return;
    actif = i;
    racine.setProperty('--encre', produits[i].encre);
    points.forEach((b, j) => j === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    produits.forEach((p, j) => {
      p.el.classList.toggle('actif', j === i);
      if (j !== i) allumer(p, false);
    });
  };

  const animer = t => {
    requestAnimationFrame(animer);
    if (!visible || !largeur) return; // largeur nulle : page pas encore affichée
    const milieu = piste.scrollLeft + piste.clientWidth / 2;
    const pos = borne((milieu - centres[0]) / largeur, 0, produits.length - 1);
    const a = Math.floor(pos), b = Math.min(a + 1, produits.length - 1), f = pos - a;
    const fond = `rgb(${produits[a].fond.map((v, i) => Math.round(v + (produits[b].fond[i] - v) * f))})`;
    if (fond !== dernierFond) {
      racine.setProperty('--fond', dernierFond = fond);
      theme.content = fond;
    }
    activer(Math.round(pos));

    produits.forEach((p, i) => {
      const e = borne((centres[i] - milieu) / largeur, -1, 1), loin = Math.abs(e);
      // Balancement saccadé, comme en pâte à modeler animée
      const pas = Math.floor(t / 130) * .13;
      const balance = calme ? 0 : Math.sin(pas * 1.5 + i) * 3.4 * (1 - loin);
      // Arrivée : le briquet fait son entrée en tournant
      const age = p.entree && !calme ? borne((t - p.entree) / 900, 0, 1) : 1;
      const reste = (1 - age) ** 3;
      dessiner(p, borne(Math.round(12 + e * 11 + balance - reste * 22), 0, 24));
      const rebond = Math.sin(age * Math.PI * 3) * (1 - age) * .12, taille = 1 - loin * .2;
      p.bouton.style.transform =
        `translateY(${reste * 60}%) rotate(${e * -6}deg) scale(${taille * (1 - rebond)},${taille * (1 + rebond)})`;
      p.el.style.setProperty('--vu', borne(1 - loin * 1.9, 0, 1).toFixed(2));
    });
  };

  const aller = i => piste.scrollTo({
    left: centres[borne(i, 0, produits.length - 1)] - piste.clientWidth / 2,
    behavior: calme ? 'auto' : 'smooth',
  });

  points.forEach((b, i) => b.addEventListener('click', () => aller(i)));
  $$('.fleche').forEach(b => b.addEventListener('click', () => aller(actif + +b.dataset.pas)));
  piste.addEventListener('keydown', e => {
    const pas = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (pas) { e.preventDefault(); aller(actif + pas); }
  });

  // Glisser à la souris (au doigt, c'est le défilement natif)
  let tire = null, aGlisse = false;
  piste.addEventListener('pointerdown', e => {
    aGlisse = false;
    if (e.pointerType === 'mouse' && e.button === 0) tire = { x: e.clientX, s: piste.scrollLeft, i: actif };
  });
  addEventListener('pointermove', e => {
    if (!tire) return;
    const dx = e.clientX - tire.x;
    if (Math.abs(dx) > 6) { aGlisse = true; piste.classList.add('tire'); }
    if (aGlisse) piste.scrollLeft = tire.s - dx;
  });
  const lacher = e => {
    if (!tire) return;
    const dx = e.clientX - tire.x, depart = tire.i;
    tire = null;
    if (!aGlisse) return;
    aller(Math.abs(dx) > 50 && actif === depart ? depart - Math.sign(dx) : actif);
    setTimeout(() => { if (!tire) piste.classList.remove('tire'); }, calme ? 0 : 600);
  };
  addEventListener('pointerup', lacher);
  addEventListener('pointercancel', lacher);
  piste.addEventListener('dragstart', e => e.preventDefault());
  piste.addEventListener('click', e => {
    if (aGlisse) { e.preventDefault(); e.stopPropagation(); aGlisse = false; }
  }, true);

  produits.forEach((p, i) => {
    p.bouton.addEventListener('click', () => {
      if (i !== actif) return aller(i);
      allumer(p, !p.bouton.classList.contains('allume'));
      navigator.vibrate?.(12);
      astuce.classList.add('vue');
    });
    // Au clavier, ramener le produit au centre quand on l'atteint
    p.el.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && i !== actif) aller(i); });
  });

  const charger = async p => {
    try {
      p.img = await image(p.el.dataset.photo || p.el.dataset.sprite);
      p.entree = performance.now();
    } catch { /* image absente : la fiche reste lisible */ }
  };
  charger(produits[0]).then(() => produits.slice(1).forEach(charger));

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(piste);
  new ResizeObserver(() => {
    mesurer();
    piste.scrollLeft = centres[Math.max(actif, 0)] - piste.clientWidth / 2;
  }).observe(piste);
  mesurer();
  requestAnimationFrame(animer);

  // L'émail coule à mesure qu'on descend
  if (!calme) {
    const couler = () => racine.setProperty('--coule', borne(.25 + scrollY / innerHeight, .25, 1.15).toFixed(3));
    addEventListener('scroll', couler, { passive: true });
    couler();
  }
})();

/* ================= Atelier ================= */
(() => {
  const toile = $('#toile'), ctx = toile.getContext('2d'), etat = $('.etat');
  const T = 720;
  // Centre du « visage » et unité de taille, pour chaque objet
  const VISAGE = {
    briquet: [360, 322, 66], tagine: [360, 420, 96], pot: [360, 425, 116], cendrier: [360, 365, 112], vase: [360, 478, 98],
  };
  // Où chaque élément vient se coller (en unités) ; ensuite, au hasard
  const PLACES = {
    oeil: [[-.62, -.5], [.62, -.5]], blase: [[-.62, -.5], [.62, -.5]],
    nez: [[0, .08]], bouche: [[0, .85]], moustache: [[0, .45]], etoile: [[0, -1.3]],
  };
  const formes = {}, pieces = {};
  let forme = 'tagine', couleur = '#1f4fd0', courante = null, prise = null, animation = 0;
  let collees = [
    { k: 'blase', x: -.6, y: -.45, r: -.08, s: 1 },
    { k: 'oeil', x: .62, y: -.5, r: .1, s: 1.1 },
    { k: 'bouche', x: .05, y: .85, r: -.06, s: 1.1 },
  ];
  const calque = document.createElement('canvas');
  calque.width = calque.height = T;
  const cx = calque.getContext('2d');

  const chargerForme = k => formes[k] ??= Promise.all([
    image(`images/forme-${k}.webp`), image(`images/forme-${k}-email.webp`),
  ]).then(([base, email]) => {
    const f = { base, email, plein: null };
    try { // silhouette, pour savoir si une pièce est tombée à côté
      const m = document.createElement('canvas');
      m.width = m.height = 72;
      const x = m.getContext('2d');
      x.drawImage(base, 0, 0, 72, 72);
      const a = x.getImageData(0, 0, 72, 72).data;
      f.plein = (px, py) => {
        for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) {
          const X = Math.round(px / 10) + u, Y = Math.round(py / 10) + v;
          if (X >= 0 && Y >= 0 && X < 72 && Y < 72 && a[(Y * 72 + X) * 4 + 3] > 100) return true;
        }
        return false;
      };
    } catch { /* page ouverte depuis le disque : lecture des pixels interdite */ }
    return f;
  });

  const boite = c => {
    const [x, y, u] = VISAGE[forme];
    return { x: x + c.x * u, y: y + c.y * u, t: u * 1.5 * c.s };
  };

  function peindre(sortie, t) {
    if (!courante) return false;
    cx.globalCompositeOperation = 'source-over';
    cx.clearRect(0, 0, T, T);
    cx.drawImage(courante.base, 0, 0, T, T);
    cx.globalCompositeOperation = 'multiply';
    cx.fillStyle = couleur;
    cx.fillRect(0, 0, T, T);
    cx.globalCompositeOperation = 'destination-in';
    cx.drawImage(courante.base, 0, 0, T, T);
    cx.globalCompositeOperation = 'source-over';
    cx.drawImage(courante.email, 0, 0, T, T);

    if (sortie === ctx) ctx.clearRect(0, 0, T, T);
    sortie.drawImage(calque, 0, 0);
    let bouge = false;
    for (const c of collees) {
      const img = pieces[c.k];
      if (!img) continue;
      const b = boite(c), age = c.ne && !calme ? Math.max(0, (t - c.ne) / 450) : 1;
      let sx = 1, sy = 1;
      if (age < 1) {
        bouge = true;
        const o = Math.cos(age * 13) * (1 - age) * .45, g = Math.min(1, age * 6);
        sx = g * (1 + o);
        sy = g * (1 - o);
      }
      if (c === prise?.c) sx = sy = prise.jeter ? .6 : 1.15;
      sortie.save();
      sortie.translate(b.x, b.y);
      sortie.rotate(c.r);
      sortie.scale(sx, sy);
      sortie.shadowColor = '#00103866';
      sortie.shadowBlur = 10;
      sortie.shadowOffsetX = 5;
      sortie.shadowOffsetY = 8;
      sortie.drawImage(img, -b.t / 2, -b.t / 2, b.t, b.t);
      sortie.restore();
    }
    return bouge;
  }
  const tour = t => { animation = peindre(ctx, t) ? requestAnimationFrame(tour) : 0; };
  const rafraichir = () => { animation ||= requestAnimationFrame(tour); };

  const choisir = async k => {
    forme = k;
    $$('[data-forme]').forEach(b => b.setAttribute('aria-pressed', b.dataset.forme === k));
    try {
      const f = await chargerForme(k);
      if (forme === k) { courante = f; rafraichir(); }
    } catch {
      delete formes[k];
      etat.textContent = 'L’image n’a pas pu se charger. Vérifiez la connexion et réessayez.';
    }
  };

  $$('[data-forme]').forEach(b => b.addEventListener('click', () => choisir(b.dataset.forme)));
  $$('[data-couleur]').forEach(b => b.addEventListener('click', () => {
    couleur = b.dataset.couleur;
    $$('[data-couleur]').forEach(o => o.setAttribute('aria-pressed', o === b));
    rafraichir();
  }));
  $$('[data-piece]').forEach(b => b.addEventListener('click', () => {
    if (collees.length >= 40) { etat.textContent = 'Là, même pour nous, c’est beaucoup.'; return; }
    const k = b.dataset.piece;
    const libre = PLACES[k].find(([x, y]) => !collees.some(c => Math.hypot(c.x - x, c.y - y) < .25));
    const [x, y] = libre || [(Math.random() - .5) * 1.5, (Math.random() - .5) * 1.8];
    collees.push({ k, x, y, r: (Math.random() - .5) * .4, s: .85 + Math.random() * .35, ne: performance.now() });
    etat.textContent = 'Déplacez-le du doigt, ou glissez-le dans la corbeille.';
    navigator.vibrate?.(8);
    rafraichir();
  }));

  /* Déplacer une pièce : on ne bloque le défilement que si le doigt est dessus */
  const point = e => {
    const r = toile.getBoundingClientRect();
    return [(e.clientX - r.left) * T / r.width, (e.clientY - r.top) * T / r.height];
  };
  const sous = ([x, y]) => {
    for (let i = collees.length - 1; i >= 0; i--) {
      const b = boite(collees[i]);
      if (Math.hypot(b.x - x, b.y - y) < Math.max(b.t * .4, 40)) return collees[i];
    }
  };
  const corbeille = $('.corbeille');
  const surCorbeille = e => {
    const r = corbeille.getBoundingClientRect();
    return e.clientX > r.left - 14 && e.clientX < r.right + 30 && e.clientY > r.top - 30 && e.clientY < r.bottom + 10;
  };
  // Sans glisser (clavier, simple toucher) : la corbeille enlève le dernier élément
  corbeille.addEventListener('click', () => {
    etat.textContent = collees.pop() ? 'Dernier élément enlevé.' : 'Il n’y a plus rien à enlever.';
    rafraichir();
  });
  toile.addEventListener('click', e => { if (!aBouge && surCorbeille(e)) corbeille.click(); });
  let aBouge = false;

  toile.addEventListener('touchstart', e => { if (sous(point(e.touches[0]))) e.preventDefault(); }, { passive: false });
  toile.addEventListener('pointerdown', e => {
    aBouge = false;
    const p = point(e), c = sous(p);
    if (!c || prise) return;
    const b = boite(c);
    prise = { c, dx: b.x - p[0], dy: b.y - p[1], x: c.x, y: c.y, jeter: false };
    collees.push(...collees.splice(collees.indexOf(c), 1));
    toile.setPointerCapture(e.pointerId);
    rafraichir();
  });
  toile.addEventListener('pointermove', e => {
    const p = point(e);
    if (!prise) {
      if (e.pointerType === 'mouse') toile.style.cursor = sous(p) ? 'grab' : '';
      return;
    }
    const [x, y, u] = VISAGE[forme];
    prise.c.x = (p[0] + prise.dx - x) / u;
    prise.c.y = (p[1] + prise.dy - y) / u;
    aBouge = true;
    prise.jeter = surCorbeille(e);
    corbeille.classList.toggle('ouverte', prise.jeter);
    rafraichir();
  });
  const poser = annule => {
    if (!prise) return;
    const { c, x, y, jeter } = prise, b = boite(c);
    prise = null;
    corbeille.classList.remove('ouverte');
    const dedans = courante?.plein ? courante.plein(b.x, b.y) : b.x > 60 && b.x < 660 && b.y > 30 && b.y < 690;
    if (jeter && !annule) {
      collees.splice(collees.indexOf(c), 1);
      etat.textContent = 'À la corbeille !';
      navigator.vibrate?.(12);
    } else {
      if (annule || !dedans) Object.assign(c, { x, y }); // lâché dans le vide : il revient à sa place
      c.ne = performance.now() - 150;
    }
    rafraichir();
  };
  toile.addEventListener('pointerup', () => poser(false));
  toile.addEventListener('pointercancel', () => poser(true));

  $('#garder').addEventListener('click', async () => {
    try {
      const c = document.createElement('canvas');
      c.width = T;
      c.height = 900;
      const x = c.getContext('2d');
      x.fillStyle = '#ffdbe9';
      x.fillRect(0, 0, T, 900);
      peindre(x, Infinity);
      const logo = await image('images/logo.svg');
      x.fillStyle = '#002a82';
      x.fillRect(0, 730, T, 170);
      x.drawImage(logo, 305, 745, 110, 140);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const fichier = new File([blob], 'ma-creation-ugly.png', { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fichier] })) {
        await navigator.share({ files: [fichier] });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = fichier.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        etat.textContent = 'Image enregistrée dans vos téléchargements.';
      }
    } catch (e) {
      if (e.name !== 'AbortError') etat.textContent = 'L’image n’a pas pu être enregistrée. Une capture d’écran fera l’affaire.';
    }
  });

  // On ne charge l'atelier qu'à son approche
  new IntersectionObserver((e, o) => {
    if (!e[0].isIntersecting) return;
    o.disconnect();
    choisir(forme);
    $$('[data-piece]').forEach(async b => {
      const k = b.dataset.piece;
      try { pieces[k] = await image(`images/piece-${k}.webp`); rafraichir(); } catch { /* pièce ignorée */ }
    });
  }, { rootMargin: '800px' }).observe(toile);
})();
