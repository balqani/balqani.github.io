// Что делал JS темы Material — для разметки Astro (переезд на Astro, PEREEZD.md, шаг 4). На сайте — assets/js/tema.js
// (кладёт tools/sobrat.py), перед reading.js, как у темы её bundle. Разметка — astro/src/, вид — CSS темы на своих
// классах (docs/assets/css/tema.css) и site.css.
//
//   1. Схема. Без выбора читателя — как на устройстве (и меняется вместе с ним); луна / солнце в шапке переключают её
//      вручную, выбор запоминается (localStorage «skhema»; первым её ставит скрипт в <head>, astro/src/layouts/Osnova.astro).
//   2. «Содержание»: читаемый раздел отмечен (toc.follow — --tekushchaya, пройденные — --proydena) и виден в колонке;
//      лист на телефоне закрывается, когда нажат заголовок в нём (переход по якорю закрывает и лист, и поиск).
//   3. Поиск — Pagefind (индекс — sborka/poisk.py, папка pagefind/), вид и поведение — как у поиска темы: лупа или
//      «/», «s», «f» открывают его; выдача по страницам — сама страница и её разделы, «Ещё N на этой странице»;
//      Enter — лучший результат, ↑ ↓ — по результатам, Esc — закрыть; продолжение слова серым (→ принимает);
//      «Поделиться» — ссылка на поиск (?q=…); ?q=… в адресе открывает поиск с этим запросом. Набравший другое
//      написание («салаф», «акида», «ихлас») ищет и написание сайта (ZAMENY — из sborka/poisk.py); «ё»/«е»,
//      апострофы (Му‘авия / Муавия), «й»/«и» и склонения Pagefind понимает сам.
//   4. Найденные слова подсвечены на открытой странице (search.highlight, ?h=… у ссылки из выдачи).
//   5. Подсказки (content.tooltips): у кнопок шапки и у ссылок с title в тексте — подсказки темы вместо подсказок
//      браузера; обрезанный многоточием текст — подсказкой целиком.
//   6. Клавиши, как у темы: «p» или «,» — предыдущая страница, «n» или «.» — следующая.
(function () {
  'use strict';

  // ---- Другие написания (нужны и проверке tools/poisk_proverka.js, без страницы) ----
  // [как пишется на сайте, другое распространённое] — sborka/poisk.py, ZAMENY; вписывает tools/sobrat.py.
  var ZAMENY = [["биткойн", "биткоин"], ["ихляс", "ихлас"], ["саляф", "салаф"], ["акыд", "акид"], ["таухид", "тавхид"], ["мухаммад", "мухаммед"], ["таймия", "таймийя"], ["таймии", "таймийи"], ["таймию", "таймийю"], ["таймией", "таймийей"], ["фетв", "фатв"]];

  /** Запрос и его же с написаниями сайта вместо других: «салаф акида» → [«салаф акида», «саляф акыда»]. */
  function varianty(q) {
    var slova = q.split(/(\s+)/);
    var nabory = [[]];
    slova.forEach(function (w) {
      var formy = [w];
      if (/\S/.test(w)) {
        var m = w.toLowerCase();
        ZAMENY.forEach(function (z) {
          if (m.indexOf(z[1]) >= 0) {
            var f = m.split(z[1]).join(z[0]);
            if (formy.indexOf(f) < 0) formy.push(f);
          }
        });
      }
      var novye = [];
      nabory.forEach(function (n) { formy.forEach(function (f) { if (novye.length < 8) novye.push(n.concat([f])); }); });
      nabory = novye;
    });
    return nabory.map(function (n) { return n.join(''); });
  }

  /** Поиск в Pagefind запроса и его вариантов; страница, найденная не одним вариантом, — один результат: разделы и
   *  найденные места всех вариантов вместе. → [{id, score, data()}] по убыванию score. */
  function iskat(pf, q) {
    return Promise.all(varianty(q).map(function (v) { return pf.search(v); })).then(function (otvety) {
      var po_id = new Map();
      otvety.forEach(function (o) {
        if (!o) return;
        o.results.forEach(function (r) {
          var x = po_id.get(r.id);
          if (!x) po_id.set(r.id, x = { id: r.id, score: r.score, chasti: [] });
          x.score = Math.max(x.score, r.score);
          x.chasti.push(r);
        });
      });
      var vse = Array.from(po_id.values()).sort(function (a, b) { return b.score - a.score; });
      vse.forEach(function (x) {
        x.data = function () {
          return Promise.all(x.chasti.map(function (r) { return r.data(); })).then(soedinit);
        };
      });
      return vse;
    });
  }
  function ves(s) {
    return (s.weighted_locations || []).reduce(function (a, l) { return a + l.balanced_score; }, 0);
  }
  function soedinit(ds) {
    if (ds.length === 1) return ds[0];
    var d = Object.assign({}, ds[0]), mesta = new Set(), po_url = new Map();
    ds.forEach(function (x) {
      (x.locations || []).forEach(function (l) { mesta.add(l); });
      (x.sub_results || []).forEach(function (s) {
        var b = po_url.get(s.url);
        if (!b) { po_url.set(s.url, s); return; }
        var sil = ves(s) > ves(b) ? s : b;
        var wl = new Map();
        b.weighted_locations.concat(s.weighted_locations).forEach(function (l) { wl.set(l.location, l); });
        po_url.set(s.url, Object.assign({}, sil, {
          locations: Array.from(new Set(b.locations.concat(s.locations))).sort(function (p, q) { return p - q; }),
          weighted_locations: Array.from(wl.values())
        }));
      });
    });
    d.locations = Array.from(mesta).sort(function (p, q) { return p - q; });
    d.sub_results = Array.from(po_url.values());
    return d;
  }

  var koren = typeof window !== 'undefined' ? window : globalThis;
  koren.temaPoisk = { varianty: varianty, iskat: iskat, ZAMENY: ZAMENY };
  if (typeof document === 'undefined') return;

  var html = document.documentElement;
  var skript = document.currentScript;
  var SAYT = new URL('../../', skript ? skript.src : location.href);   // assets/js/tema.js → корень сайта
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var flagi = { sod: document.getElementById('sod-flag'), poisk: document.getElementById('poisk-flag') };

  function flag(imya) { return !!(flagi[imya] && flagi[imya].checked); }
  function postavit(imya, da) {                     // как setToggle темы: нажать флажок, если он не такой
    if (flagi[imya] && flagi[imya].checked !== da) flagi[imya].click();
  }

  // ---------------------------------------------------------------- 1. Схема
  (function () {
    var forma = $('[data-skhemy]');
    var m = matchMedia('(prefers-color-scheme: dark)');
    var cvet = document.createElement('meta'); cvet.name = 'theme-color'; document.head.appendChild(cvet);
    var shema = document.createElement('meta'); shema.name = 'color-scheme'; document.head.appendChild(shema);
    if (!forma) return;
    var inputs = $$('input', forma);
    var vybor = function () { try { return localStorage.getItem('skhema'); } catch (e) { return null; } };
    var po_ustroystvu = function () {
      var i = inputs.findIndex(function (x) { return matchMedia(x.getAttribute('data-skhema-media')).matches; });
      return Math.max(0, i);
    };
    var nomer = function () {
      var v = vybor();
      var i = inputs.findIndex(function (x) { return x.getAttribute('data-skhema-imya') === v; });
      return i >= 0 ? i : po_ustroystvu();
    };
    var primenit = function (i) {
      html.setAttribute('data-skhema-smena', '');
      html.setAttribute('data-skhema', inputs[i].getAttribute('data-skhema-imya'));
      inputs[i].checked = true;
      inputs.forEach(function (x, k) {
        var label = x.nextElementSibling;
        if (label instanceof HTMLElement) label.hidden = k !== i;
      });
      var header = $('.shapka');
      if (header) {
        var st = getComputedStyle(header);
        shema.content = st.colorScheme;
        var rgb = st.backgroundColor.match(/\d+/g) || [];
        cvet.content = '#' + rgb.slice(0, 3).map(function (v) { return (+v).toString(16).padStart(2, '0'); }).join('');
      }
      setTimeout(function () { html.removeAttribute('data-skhema-smena'); });
    };
    inputs.forEach(function (x, i) {
      x.addEventListener('change', function () {
        try { localStorage.setItem('skhema', x.getAttribute('data-skhema-imya')); } catch (e) {}
        primenit(i);
      });
    });
    forma.addEventListener('keydown', function (e) {     // Enter или пробел на кнопке — другая схема
      if (e.key !== 'Enter') return;
      var i = (nomer() + 1) % inputs.length;
      inputs[i].click(); inputs[i].focus();
    });
    m.addEventListener('change', function () { if (!vybor()) primenit(po_ustroystvu()); });
    primenit(nomer());
  })();

  // ---------------------------------------------------------------- клавиши (как watchKeyboard темы)
  var klavishi = [];
  function vvod(el, key) {
    if (!el) return false;
    if (el instanceof HTMLInputElement) return el.type === 'radio' ? /^Arrow/.test(key) : true;
    if (el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) return true;
    return el.isContentEditable;
  }
  var nabor = false;
  addEventListener('compositionstart', function () { nabor = true; });
  addEventListener('compositionend', function () { nabor = false; });
  addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || nabor) return;
    var rezhim = flag('poisk') ? 'poisk' : 'vsyo';
    if (rezhim === 'vsyo' && document.activeElement && document.activeElement !== document.body &&
        vvod(document.activeElement, e.key)) return;
    var k = { rezhim: rezhim, key: e.key, vzyat: function () { e.preventDefault(); e.stopPropagation(); } };
    klavishi.forEach(function (f) { f(k); });
  });
  klavishi.push(function (k) {
    if (k.rezhim !== 'vsyo') return;
    var ln;
    if (k.key === 'p' || k.key === ',') ln = $('link[rel=prev]');
    else if (k.key === 'n' || k.key === '.') ln = $('link[rel=next]');
    else if (k.key === 'Enter' && document.activeElement instanceof HTMLLabelElement) document.activeElement.click();
    if (ln) location.href = ln.href;
  });

  // переход по якорю (заголовок в «Содержании», ссылка на раздел): закрыть лист «Содержания» и поиск, как тема
  addEventListener('hashchange', function () {
    setTimeout(function () { postavit('sod', false); postavit('poisk', false); }, 125);
  });

  // ---------------------------------------------------------------- 3. Поиск
  (function () {
    var poisk = $('.poisk');
    var pole = $('.poisk__pole');
    if (!poisk || !pole) return;
    var itog = $('.naydeno__itog', poisk);
    var spisok = $('.naydeno__spisok', poisk);
    var prokrutka = $('.poisk__prokrutka', poisk);
    var podskazka = $('.poisk__podskazka', poisk);
    var podelitsya = $('[data-podelitsya]', poisk);
    var SLOVA = {
      gotov: 'Начните печатать для поиска', net: 'Совпадений не найдено', odin: 'Найдено 1 совпадение',
      mnogo: 'Найдено совпадений: #', eshchyo1: 'Ещё 1 на этой странице', eshchyo: 'Ещё # на этой странице',
      skopirovano: 'Скопировано в буфер'
    };
    var pf = null, zagruzka = null, nomer_zaprosa = 0, posledniy = null, gotovo = [];

    function zagruzit() {                 // Pagefind — при первом открытии поиска
      if (!zagruzka) {
        zagruzka = import(new URL('pagefind/pagefind.js', SAYT).href).then(function (m) {
          return m.options({ baseUrl: SAYT.pathname }).then(function () { return m.init(); }).then(function () {
            pf = m;
            if (!pole.value) itog.textContent = SLOVA.gotov;
            zapros(true);
          });
        }).catch(function (e) { itog.textContent = 'Поиск не загрузился'; console.error(e); });
      }
      return zagruzka;
    }

    // открыть / закрыть
    var zamok = null;
    flagi.poisk.addEventListener('change', function () {
      var da = flagi.poisk.checked;
      spisok.setAttribute('role', da ? 'list' : 'presentation');
      spisok.hidden = !da;
      if (da) zagruzit();
      clearTimeout(zamok);                // телефон: страница под поиском не прокручивается (как у темы)
      zamok = setTimeout(function () {
        if (da && !matchMedia('(min-width: 60em)').matches) {
          if (!document.body.hasAttribute('data-zamok')) {
            document.body.style.top = -scrollY + 'px';
            document.body.setAttribute('data-zamok', '');
          }
        } else if (document.body.hasAttribute('data-zamok')) {
          var y = -parseInt(document.body.style.top, 10);
          document.body.removeAttribute('data-zamok');
          document.body.style.top = '';
          if (y) scrollTo(0, y);
        }
      }, da ? 400 : 100);
    });
    spisok.hidden = true;
    pole.addEventListener('focus', function () {
      // не сразу, как у темы: при нажатии значка лупы флаг сначала ставит сама метка,
      // иначе метка тут же снимет его обратно и поиск на телефоне закроется
      setTimeout(function () { if (document.activeElement === pole) { postavit('poisk', true); zapros(); } }, 1);
    });
    $$('.shapka [for="poisk-flag"]').forEach(function (l) {
      if (!l.closest('.poisk')) l.addEventListener('click', function () { pole.focus(); });   // клавиатура на iOS
    });
    poisk.addEventListener('click', function (e) {
      if (e.target instanceof Element && e.target.closest('a') && !e.target.closest('[data-podelitsya]')) postavit('poisk', false);
    });
    pole.form.addEventListener('submit', function (e) { e.preventDefault(); });
    pole.form.addEventListener('reset', function () {
      setTimeout(function () { pole.focus(); zapros(); });
    });
    pole.addEventListener('keyup', function () { zapros(); });
    pole.addEventListener('input', function () { zapros(); });

    // ?q=… — открыть поиск с этим запросом; при закрытии q из адреса убирается
    var adres = new URL(location.href);
    if (adres.searchParams.has('q')) {
      postavit('poisk', true);
      pole.value = adres.searchParams.get('q');
      pole.focus();
      var ubrat = function () {
        if (flagi.poisk.checked) return;
        flagi.poisk.removeEventListener('change', ubrat);
        var u = new URL(location.href);
        u.searchParams.delete('q');
        history.replaceState({}, '', u.href);
      };
      flagi.poisk.addEventListener('change', ubrat);
    }

    // «Поделиться»: ссылка на эту страницу с запросом; нажатие копирует её
    var okno = $('.okno'), oknoTimer = null;
    function soobshchit(t) {
      if (!okno) return;
      $('.okno__in', okno).textContent = t;
      okno.classList.add('okno--vidno');
      clearTimeout(oknoTimer);
      oknoTimer = setTimeout(function () { okno.classList.remove('okno--vidno'); }, 2000);
    }
    function ssylka_poiska(v) {
      var u = new URL(location.href);
      u.hash = '';
      u.search = 'q=' + v.replace(/\s+/g, '+').replace(/&/g, '%26').replace(/=/g, '%3D');
      return u.href;
    }
    if (podelitsya) podelitsya.addEventListener('click', function (e) {
      e.preventDefault();
      var t = podelitsya.href;
      var gotovo_ = function () { soobshchit(SLOVA.skopirovano); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(gotovo_, function () {});
    });

    // запрос → выдача
    function zapros(zanovo) {
      var v = pole.value;
      if (podelitsya) podelitsya.href = ssylka_poiska(v);
      if (!zanovo && v === posledniy) return;
      posledniy = v;
      if (!pf) return;
      var n = ++nomer_zaprosa;
      if (!v.trim()) {
        spisok.innerHTML = ''; gotovo = [];
        itog.textContent = SLOVA.gotov;
        podskazat();
        return;
      }
      iskat(pf, v).then(function (vse) {
        if (n !== nomer_zaprosa) return;
        itog.textContent = vse.length === 0 ? SLOVA.net : vse.length === 1 ? SLOVA.odin : SLOVA.mnogo.replace('#', vse.length);
        spisok.innerHTML = '';
        gotovo = [];
        prokrutka.scrollTop = 0;
        pokazat(vse, 0, 10, n);
      });
    }

    // как тема: первые 10, дальше по 4, когда выдача прокручена до конца
    var ostatok = null;
    function pokazat(vse, ot, skolko, n) {
      ostatok = null;
      var chast = vse.slice(ot, ot + skolko);
      Promise.all(chast.map(function (r) { return r.data(); })).then(function (dannye) {
        if (n !== nomer_zaprosa) return;
        dannye.forEach(function (d) { gotovo.push(d); spisok.appendChild(punkt(d)); });
        if (ot === 0) podskazat();
        if (ot + skolko < vse.length) {
          ostatok = function () { pokazat(vse, ot + skolko, 4, n); };
          dalshe();
        }
      });
    }
    function dalshe() {
      if (ostatok && prokrutka.scrollTop + prokrutka.clientHeight >= prokrutka.scrollHeight - 16) ostatok();
    }
    prokrutka.addEventListener('scroll', dalshe, { passive: true });

    var KRAYA = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
    function slova_na_meste(d, mesta) {     // найденные слова — для подсветки на странице (?h=)
      var w = d.content.split(/\s+/), out = [];
      (mesta || []).forEach(function (i) {
        var s = (w[i] || '').replace(KRAYA, '');
        if (s && out.length < 10 && out.indexOf(s.toLowerCase()) < 0) out.push(s.toLowerCase());
      });
      return out.join(' ');
    }
    function s_h(url, h) {
      var u = new URL(url, SAYT);
      if (h) u.searchParams.set('h', h);
      return u.href;
    }
    function element(teg, klass, attrs) {
      var el = document.createElement(teg);
      if (klass) el.className = klass;
      for (var k in attrs || {}) el.setAttribute(k, attrs[k]);
      return el;
    }
    function statya(url, zagolovok, uroven, otryvok, ball, glavnaya) {
      var a = element('a', 'naydeno__ssylka', { href: url, tabindex: '-1' });
      var art = element('article', 'naydeno__statya tekst', { 'data-ball': ball.toFixed(2) });
      if (glavnaya) art.appendChild(element('div', 'naydeno__znachok znachok'));
      var h = element(uroven);
      h.textContent = zagolovok;
      art.appendChild(h);
      if (otryvok) { var p = element('p'); p.innerHTML = otryvok; art.appendChild(p); }
      a.appendChild(art);
      return a;
    }
    // одна страница выдачи: сама страница (заголовок, отрывок — если она и есть лучшее совпадение), затем её разделы
    // с лучшим совпадением, остальные — под «Ещё N на этой странице» (renderSearchResultItem темы)
    function punkt(d) {
      var li = element('li', 'naydeno__punkt');
      var nazv = (d.meta && d.meta.title) || d.url;
      var subs = (d.sub_results || []).map(function (s) {
        return { s: s, ball: ves(s), verh: !s.anchor || s.anchor.element === 'h1' || s.url === d.url };
      });
      var verh = subs.find(function (x) { return x.verh; });
      var razdely = subs.filter(function (x) { return !x.verh; }).sort(function (a, b) { return b.ball - a.ball; });
      var porog = Math.max.apply(null, subs.map(function (x) { return x.ball; }).concat([0]));
      var luchshie = razdely.filter(function (x) { return x.ball >= porog; });
      var eshchyo = razdely.filter(function (x) { return x.ball < porog; });
      var verh_luchshiy = !!verh && verh.ball >= porog && luchshie.length === 0;
      li.appendChild(statya(s_h(d.url, slova_na_meste(d, d.locations)), nazv, 'h1',
        verh_luchshiy ? (verh.s.excerpt || d.excerpt) : (subs.length ? '' : d.excerpt), verh ? verh.ball : 0, true));
      luchshie.forEach(function (x) {
        li.appendChild(statya(s_h(x.s.url, slova_na_meste(d, x.s.locations)), x.s.title, 'h2', x.s.excerpt, x.ball));
      });
      if (eshchyo.length) {
        var det = element('details', 'naydeno__eshchyo');
        var sum = element('summary', null, { tabindex: '-1' });
        var div = element('div');
        div.textContent = eshchyo.length === 1 ? SLOVA.eshchyo1 : SLOVA.eshchyo.replace('#', eshchyo.length);
        sum.appendChild(div);
        det.appendChild(sum);
        eshchyo.forEach(function (x) {
          det.appendChild(statya(s_h(x.s.url, slova_na_meste(d, x.s.locations)), x.s.title, 'h2', x.s.excerpt, x.ball));
        });
        det.addEventListener('toggle', function () {     // как у темы: закрытое «Ещё» не уводит выдачу
          if (!det.open && det.offsetTop <= prokrutka.scrollTop) prokrutka.scrollTo({ top: det.offsetTop });
        });
        li.appendChild(det);
      }
      return li;
    }

    // продолжение слова серым — слово из заголовков найденного, которое начинается набранным (search.suggest)
    var RAZDELITEL = /[\s\-«»„“”"()\[\]{}\/]+|[.,;:!?…]+(?=[\s\-«»„“”"()\[\]{}\/]|$)/;
    function podskazat() {
      var v = pole.value;
      var words = v.split(/([\s-]+)/);
      var last = words[words.length - 1];
      var nashli = null;
      if (last) {
        gotovo.some(function (d) {
          var zagolovki = [(d.meta && d.meta.title) || ''].concat((d.sub_results || []).map(function (s) { return s.title; }));
          return zagolovki.some(function (t) {
            return t.toLowerCase().split(RAZDELITEL).some(function (w) {
              if (w.length > last.length && w.indexOf(last) === 0) { nashli = w; return true; }
              return false;
            });
          });
        });
      }
      if (nashli) { words[words.length - 1] = nashli; podskazka.textContent = words.join(''); }
      else podskazka.textContent = '';
    }
    pole.addEventListener('keydown', function () { setTimeout(podskazat); });

    // клавиши в поиске (как у темы)
    klavishi.push(function (k) {
      if (k.rezhim === 'vsyo') {
        if (k.key === 'f' || k.key === 's' || k.key === '/') { pole.focus(); pole.select(); k.vzyat(); }
        return;
      }
      var aktivnyy = document.activeElement;
      switch (k.key) {
        case 'Enter':
          if (aktivnyy === pole) {
            var luchshiy = $('.naydeno__punkt > .naydeno__ssylka', spisok);
            if (luchshiy) luchshiy.click();
            k.vzyat();
          }
          break;
        case 'Escape':
        case 'Tab':
          postavit('poisk', false);
          pole.blur();
          break;
        case 'ArrowUp':
        case 'ArrowDown':
          var els = [pole].concat($$(':not(details) > [href], summary, details[open] [href]', spisok));
          var i = Math.max(0, (Math.max(0, els.indexOf(aktivnyy)) + els.length + (k.key === 'ArrowUp' ? -1 : 1)) % els.length);
          els[i].focus();
          k.vzyat();
          break;
        case 'ArrowRight':
          if (podskazka.innerText.length && pole.selectionStart === pole.value.length) { pole.value = podskazka.innerText; zapros(); }
          break;
        default:
          if (pole !== document.activeElement) pole.focus();
      }
    });
    if (flagi.poisk.checked || pole === document.activeElement) zagruzit();
  })();

  // ---------------------------------------------------------------- после разбора страницы (как document$ темы)
  function potom() {
    sledit();
    podsvetit();
    podskazki();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', potom);
  else potom();

  // ---------------------------------------------------------------- 2. Читаемый раздел в «Содержании» (toc.follow)
  function sledit() {
    var toc = $('.sod nav.oglavlenie--stranicy');
    if (!toc) return;
    var tablica = [];
    $$('.oglavlenie__ssylka', toc).forEach(function (a) {
      var id = decodeURIComponent((a.hash || '').slice(1));
      var t = id && document.getElementById(id);
      if (t) tablica.push({ a: a, t: t });
    });
    if (!tablica.length) return;
    var header = $('.shapka'), main = $('main.glavnoe'), grid = main && main.firstElementChild;
    var mesta = [], popravka = 0;
    function izmerit() {
      popravka = (header ? header.offsetHeight : 0) + 0.8 * (grid ? grid.offsetTop - main.offsetTop : 0);
      mesta = tablica.map(function (x) {
        var t = x.t, y = t.offsetTop;
        while (!y && t.parentElement) { t = t.parentElement; y = t.offsetTop; }
        for (var p = t.offsetParent; p; p = p.offsetParent) y += p.offsetTop;
        return { a: x.a, y: y };
      }).sort(function (a, b) { return a.y - b.y; });
    }
    var tekushchaya = null, tikho = true, tikhoTimer = null;
    function kontejner(el) {
      for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
      }
      return null;
    }
    function obnovit() {
      var y = scrollY;
      var konec = y + innerHeight >= Math.floor(document.body.offsetHeight);
      var proydeno = mesta.filter(function (m) { return konec || m.y - popravka < y; });
      var novaya = proydeno.length ? proydeno[proydeno.length - 1].a : null;
      mesta.forEach(function (m) {
        var da = proydeno.indexOf(m) >= 0;
        m.a.classList.toggle('oglavlenie__ssylka--proydena', da);
        m.a.classList.toggle('oglavlenie__ssylka--tekushchaya', m.a === novaya);
      });
      if (novaya && novaya !== tekushchaya && novaya.offsetHeight) {
        var box = kontejner(novaya);
        if (box) {
          var br = box.getBoundingClientRect(), r = novaya.getBoundingClientRect();
          box.scrollTo({ top: box.scrollTop + (r.top - br.top) - br.height / 2, behavior: tikho ? 'smooth' : 'auto' });
        }
      }
      tekushchaya = novaya;
    }
    izmerit();
    obnovit();
    addEventListener('scroll', function () {
      obnovit();
      tikho = false;
      clearTimeout(tikhoTimer);
      tikhoTimer = setTimeout(function () { tikho = true; }, 250);
    }, { passive: true });
    var vysota = document.body.offsetHeight;
    var po_vysote = function () {
      if (document.body.offsetHeight !== vysota) { vysota = document.body.offsetHeight; izmerit(); obnovit(); }
    };
    if (window.ResizeObserver) new ResizeObserver(po_vysote).observe(document.body);
    addEventListener('resize', function () { izmerit(); obnovit(); });
    addEventListener('load', function () { izmerit(); obnovit(); });
  }

  // ---------------------------------------------------------------- 4. Подсветка найденного (?h=…)
  function podsvetit() {
    var h = new URL(location.href).searchParams.get('h');
    var tekst = $('article.kontent__in');
    if (!h || !tekst) return;
    var terms = h.replace(/[\s*+\-:~^]+/g, ' ').trim().split(' ').filter(Boolean);
    if (!terms.length) return;
    var re = new RegExp('(' + terms.map(function (t) { return t.replace(/[|\\{}()[\]^$+*?.-]/g, '\\$&'); }).join('|') + ')', 'giu');
    var it = document.createNodeIterator(tekst, NodeFilter.SHOW_TEXT), uzly = [];
    for (var n = it.nextNode(); n; n = it.nextNode()) {
      if (n.parentElement && n.parentElement.offsetHeight && (re.lastIndex = 0, re.test(n.textContent))) uzly.push(n);
    }
    uzly.forEach(function (n) {
      var chasti = n.textContent.split(re), frag = document.createDocumentFragment(), mark = null;
      chasti.forEach(function (c, i) {
        if (!c) return;
        if (i % 2) {
          if (mark && mark.nextSibling === null && frag.lastChild === mark) { mark.textContent += c; return; }
          mark = document.createElement('mark');
          mark.setAttribute('data-nayti', '');
          mark.textContent = c;
          frag.appendChild(mark);
        } else if (mark && frag.lastChild === mark && /^\s+$/.test(c) && i + 1 < chasti.length && chasti[i + 1]) {
          mark.textContent += c;                  // соседние найденные через пробел — одной отметкой, как у темы
        } else {
          frag.appendChild(document.createTextNode(c));
        }
      });
      n.parentNode.replaceChild(frag, n);
    });
  }

  // ---------------------------------------------------------------- 5. Подсказки (content.tooltips)
  function podskazki() {
    // кнопки шапки — прежние подсказки темы (md-tooltip): под кнопкой, рядом с ней в разметке
    $$('.shapka [title]').forEach(function (el) {
      var title = el.title;
      if (!title) return;
      var tip = element_('div', 'yarlyk yarlyk--korotkiy', { role: 'tooltip' });
      var inner = element_('div', 'yarlyk__in tekst');
      inner.textContent = title;
      tip.appendChild(inner);
      var shirina = 0;
      var aktiven = false, ubrat = null;
      var pokazat = function (da) {
        if (da === aktiven) return;
        aktiven = da;
        if (da) {
          clearTimeout(ubrat);
          if (!shirina) {               // ширина — при первом показе, когда шрифты уже загружены (у темы — при загрузке
            document.body.appendChild(tip);   // страницы, и до загрузки шрифта подсказка вставала бы не по центру)
            shirina = tip.offsetWidth;
            tip.style.setProperty('--md-tooltip-width', shirina + 'px');
            tip.remove();
          }
          if (!tip.parentNode) el.insertAdjacentElement('afterend', tip);
          el.removeAttribute('title');
          var x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, hh = el.offsetHeight;
          tip.style.setProperty('--md-tooltip-x', (x + w / 2 - shirina / 2) + 'px');
          tip.style.setProperty('--md-tooltip-y', (y + hh + 8) + 'px');
          var op = el.offsetParent;
          var ox = op ? op.getBoundingClientRect().x : 0;
          if (ox) tip.style.setProperty('--md-tooltip-0', -ox + 'px'); else tip.style.removeProperty('--md-tooltip-0');
          requestAnimationFrame(function () { tip.classList.add('yarlyk--viden'); });
        } else {
          tip.classList.remove('yarlyk--viden');
          ubrat = setTimeout(function () { tip.remove(); el.setAttribute('title', title); }, 250);
        }
      };
      el.addEventListener('mouseenter', function () { pokazat(true); });
      el.addEventListener('mouseleave', function () { pokazat(el === document.activeElement); });
      el.addEventListener('focus', function () { pokazat(true); });
      el.addEventListener('blur', function () { pokazat(el.matches(':hover')); });
    });
    // в тексте — новые подсказки темы (tooltip2): ссылки и прочее с title; обрезанный многоточием текст — целиком
    $$('article.kontent__in [title]:not([data-preview])').forEach(podskazka2);
    $$('.obrez').forEach(function (el) {
      if (!el.offsetWidth || el.offsetWidth >= el.scrollWidth) return;
      var host = el.closest('a') || el;
      host.title = el.innerText;
      podskazka2(host);
    });
  }
  function element_(teg, klass, attrs) {
    var el = document.createElement(teg);
    if (klass) el.className = klass;
    for (var k in attrs || {}) el.setAttribute(k, attrs[k]);
    return el;
  }
  var nomer_podskazki = 0;
  function podskazka2(el) {
    var title = el.title;
    if (!title) return;
    var tip = null, show = false, hostHover = false, tipHover = false, timer = null;
    var nado = function () { return hostHover || tipHover || el === document.activeElement; };
    var obnovit = function () {
      var da = nado();
      if (da === show) return;
      clearTimeout(timer);
      if (da) {
        show = true;
        if (!tip) {
          tip = element_('div', 'yarlyk2', { role: 'tooltip', id: 'podskazka-' + (++nomer_podskazki) });
          var inner = element_('div', 'yarlyk2__in tekst');
          inner.textContent = title;
          tip.appendChild(inner);
          el.removeAttribute('title');
          document.body.appendChild(tip);
          tip.addEventListener('mouseenter', function () { tipHover = true; obnovit(); });
          tip.addEventListener('mouseleave', function () { tipHover = false; setTimeout(obnovit, 250); });
        }
        var r = el.getBoundingClientRect();
        tip.style.setProperty('--md-tooltip-host-x', (r.x + scrollX) + 'px');
        tip.style.setProperty('--md-tooltip-host-y', (r.y + scrollY) + 'px');
        tip.style.setProperty('--md-tooltip-x', (r.width / 2) + 'px');
        tip.style.setProperty('--md-tooltip-y', (8 + r.height) + 'px');
        tip.classList.remove('yarlyk2--sverhu');
        tip.classList.add('yarlyk2--snizu');
        tip.style.setProperty('--md-tooltip-width', tip.firstChild.getBoundingClientRect().width + 'px');
        tip.style.setProperty('--md-tooltip-tail', '0px');
        el.setAttribute('aria-describedby', tip.id);
        requestAnimationFrame(function () { if (show && tip) tip.classList.add('yarlyk2--viden'); });
      } else {
        timer = setTimeout(function () {
          show = false;
          if (!tip) return;
          tip.classList.remove('yarlyk2--viden');
          var t = tip; tip = null;
          setTimeout(function () { t.remove(); }, 250);
          el.setAttribute('title', title);
          el.removeAttribute('aria-describedby');
        }, 250);
      }
    };
    el.addEventListener('mouseenter', function () { hostHover = true; obnovit(); });
    el.addEventListener('mouseleave', function () { hostHover = false; obnovit(); });
    el.addEventListener('focus', obnovit);
    el.addEventListener('blur', function () { setTimeout(obnovit); });
  }
})();
