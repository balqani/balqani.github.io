// Reading helpers: external links open in a new tab, footnotes and word hints open in place, a thin progress bar,
// "continue where you stopped" on a page, and «Продолжить» for a book (the chapter read last).
(function () {
  var doc = document.documentElement;

  // external links -> new tab
  document.querySelectorAll('.md-content a[href^="http"]').forEach(function (a) {
    if (a.hostname !== location.hostname) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
  });

  // the old font switch is gone: forget its saved choice
  try { localStorage.removeItem('reading-font'); } catch (e) {}

  // footnotes and word hints: pressing a footnote number shows the footnote next to it instead of jumping
  // to the end of the page; pressing a word with a dotted line under it (a word from «Словарь», marked by
  // hooks/podskazki.py) shows its definition in the same small box. The definitions a page needs are in it
  // as data (<script id="slovar-data">).
  (function () {
    var pop = null, openRef = null, words = null;
    var slovar = function () {
      if (words === null) {
        var el = document.getElementById('slovar-data');
        try { words = el ? JSON.parse(el.textContent) : {}; } catch (e) { words = {}; }
      }
      return words;
    };
    var close = function () {
      if (pop) { pop.remove(); pop = null; }
      if (openRef) { openRef.classList.remove('is-open'); openRef.setAttribute('aria-expanded', 'false'); openRef = null; }
    };
    var place = function () {
      if (!pop || !openRef || getComputedStyle(pop).position === 'fixed') return;
      var r = openRef.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, gap = 8;
      var left = Math.min(Math.max(gap, r.left + r.width / 2 - w / 2), doc.clientWidth - w - gap);
      var below = r.bottom + gap + h <= window.innerHeight || r.top - gap - h < 56;
      pop.style.left = (left + window.scrollX) + 'px';
      pop.style.top = ((below ? r.bottom + gap : r.top - gap - h) + window.scrollY) + 'px';
    };
    var show = function (ref, fill, closeLabel) {
      pop = document.createElement('div');
      pop.className = 'fn-pop';
      pop.setAttribute('role', 'note');
      fill(pop);
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'fn-pop__close'; x.setAttribute('aria-label', closeLabel); x.textContent = '×';
      x.onclick = close;
      pop.appendChild(x);
      document.body.appendChild(pop);
      openRef = ref;
      ref.classList.add('is-open');
      ref.setAttribute('aria-expanded', 'true');
      place();
      // phones: the box lies at the bottom of the screen — if it covers the pressed word, the page moves up a little
      if (getComputedStyle(pop).position === 'fixed') {
        var over = ref.getBoundingClientRect().bottom + 12 - (window.innerHeight - pop.offsetHeight);
        if (over > 0) window.scrollBy(0, over);
      }
    };
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t.closest) return;
      if (!t.closest('.fn-pop')) {
        var ref = t.closest('.md-content sup a[href^="#fn"]');
        if (ref) {
          var note = document.getElementById(decodeURIComponent(ref.getAttribute('href').slice(1)));
          if (!note) return;
          e.preventDefault();
          var same = ref === openRef;
          close();
          if (same) return;
          show(ref, function (box) {
            box.innerHTML = note.innerHTML;
            box.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
            var num = document.createElement('span');
            num.className = 'fn-pop__num';
            num.textContent = ref.textContent.trim() + '.';
            var first = box.querySelector('p') || box;
            first.insertBefore(num, first.firstChild);
          }, 'Закрыть сноску');
          return;
        }
        var tip = t.closest('.md-content .tip');
        if (tip) {
          var data = slovar(), slug = tip.getAttribute('data-tip');
          var entry = data.words && data.words[slug];
          if (!entry) return;
          e.preventDefault();
          var sameTip = tip === openRef;
          close();
          if (sameTip) return;
          show(tip, function (box) {
            box.classList.add('fn-pop--tip');
            var p = document.createElement('p');
            p.innerHTML = entry;
            box.appendChild(p);
            var more = document.createElement('p');
            more.className = 'tip-more';
            var a = document.createElement('a');
            a.href = data.url + '#' + slug;
            a.textContent = 'В словаре →';
            more.appendChild(a);
            box.appendChild(more);
          }, 'Закрыть подсказку');
          return;
        }
      }
      if (pop && !t.closest('.fn-pop')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); return; }
      var t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t.classList && t.classList.contains('tip')) { e.preventDefault(); t.click(); }
    });
    window.addEventListener('resize', place, { passive: true });
  })();

  // Link to a section: the icon after a heading points to the section's own address (hooks/prevyu.py),
  // whose link preview shows the section heading; pressing the icon copies that address.
  // Holding it (phone) or right-clicking (computer) gives the usual «copy link» as well.
  // Copying: first at once, inside the press itself, through a hidden selected text field — the way that
  // works in Safari and Telegram's browser on iPhone and in Android's built-in browsers; then also through
  // the newer clipboard interface. The confirmation is shown as soon as one of the two has worked.
  // If neither works, the phone's «Поделиться» menu opens (it has «Скопировать»), where there is one.
  (function () {
    var note = null, timer;
    var tell = function (text) {
      if (note) note.remove();
      clearTimeout(timer);
      note = document.createElement('div');
      note.className = 'resume-note';
      note.setAttribute('role', 'status');
      note.textContent = text;
      document.body.appendChild(note);
      timer = setTimeout(function () { if (note) { note.remove(); note = null; } }, 2500);
    };
    var copyNow = function (text) {
      var t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');                // no keyboard on a phone
      t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;' +
                        'opacity:0;font-size:16px';  // 16px: iPhone does not zoom in
      document.body.appendChild(t);
      var sel = document.getSelection();
      var kept = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
      t.select();
      t.setSelectionRange(0, text.length);           // iPhone: select() alone selects nothing
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      t.blur();
      t.remove();
      if (sel) { sel.removeAllRanges(); if (kept) sel.addRange(kept); }
      return ok;
    };
    var failed = function (url) {
      if (navigator.share) {
        navigator.share({ url: url }).catch(function () {});
      } else {
        tell('Не удалось скопировать — удерживайте значок и скопируйте ссылку из меню');
      }
    };
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.md-typeset a.share-link');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      var url = a.href;
      var clip = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard : null;
      if (copyNow(url)) {
        tell('Ссылка на раздел скопирована');
        if (clip) clip.writeText(url).catch(function () {});
      } else if (clip) {
        clip.writeText(url).then(function () { tell('Ссылка на раздел скопирована'); }, function () { failed(url); });
      } else {
        failed(url);
      }
    });
  })();

  // «Продолжить» for a book: a chapter page remembers itself as the place where the reader stopped;
  // the book's first page and the home page then offer to go on from that chapter.
  (function () {
    var get = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
    var toc = document.querySelector('.md-content nav.kn-pager a.kn-toc-link');
    if (toc) {
      var h1 = document.querySelector('.md-content h1');
      var title = h1 ? (h1.childNodes[0].textContent || h1.textContent).trim() : document.title;
      try { localStorage.setItem('book-last:' + toc.pathname, JSON.stringify({ url: location.pathname, title: title })); } catch (e) {}
    }
    var buttons = document.querySelector('.md-content .kn-buttons');
    if (buttons) {
      var last = get('book-last:' + location.pathname);
      if (last && last.url) {
        var b = document.createElement('a');
        b.className = 'md-button md-button--primary kn-resume';
        b.href = last.url;
        b.textContent = 'Продолжить: ' + last.title;
        var start = buttons.querySelector('.md-button--primary');
        if (start) start.classList.remove('md-button--primary');
        buttons.insertBefore(b, buttons.firstChild);
      }
    }
    document.querySelectorAll('.md-content .home .entry-title').forEach(function (a) {
      var last = get('book-last:' + a.pathname);
      if (!last || !last.url) return;
      var p = document.createElement('p');
      p.className = 'entry-resume';
      var l = document.createElement('a');
      l.href = last.url;
      l.textContent = 'Продолжить: ' + last.title + ' →';
      p.appendChild(l);
      a.parentNode.appendChild(p);
    });
  })();


  // menu (☰): it opens where the reader is. On a page with «На этой странице» — at that list, with the
  // heading being read in the middle of the screen (its chapter unfolded if it was folded); on other pages —
  // at the level of the current text, scrolled so that the text is in the middle (in a long section of the
  // book the current chapter used to be far below the lower edge). The arrow at the top goes one level up,
  // as before. Wide screens show «На этой странице» on the right, not in the menu: there the menu opens at
  // the level of the current text.
  (function () {
    var drawer = document.getElementById('__drawer');
    var primary = document.querySelector('.md-nav--primary');
    if (!drawer || !primary) return;
    var tocToggle = document.getElementById('__toc');
    var tocLabel = tocToggle ? primary.querySelector('label.md-nav__link[for="__toc"]') : null;
    var shown = function (el) { return !!(el && el.getClientRects().length); };
    var scroller = function (el) {
      for (var n = el.parentElement; n && n !== primary; n = n.parentElement) {
        var o = getComputedStyle(n).overflowY;
        if ((o === 'auto' || o === 'scroll') && n.clientHeight) return n;
      }
      return null;
    };
    var center = function (link) {
      var box = scroller(link);
      if (!box) return;
      var br = box.getBoundingClientRect(), r = link.getBoundingClientRect();
      box.scrollTop += (r.top - br.top) - (box.clientHeight - r.height) / 2;
    };
    var actives = function (inToc) {
      return Array.prototype.filter.call(primary.querySelectorAll('.md-nav__link--active'), function (a) {
        return !!a.closest('.md-nav--secondary') === inToc;
      });
    };
    var open = function () {
      var heading = shown(tocLabel) ? actives(true).pop() : null;
      if (heading) {
        tocToggle.checked = true;
        // a heading under a folded chapter: unfold that chapter (the chapter's own link needs nothing)
        var chapter = heading.closest('.toc-folding');
        if (chapter && heading.closest('.md-nav__item') !== chapter && !chapter.classList.contains('toc-open')) {
          chapter.classList.add('toc-open');
          var t = chapter.querySelector(':scope > .toc-toggle');
          if (t) t.setAttribute('aria-expanded', 'true');
        }
        requestAnimationFrame(function () { center(heading); });
        return;
      }
      var page = actives(false).filter(shown).pop();
      if (page) requestAnimationFrame(function () { center(page); });
    };
    drawer.addEventListener('change', function () { if (drawer.checked) open(); });
  })();

  // book contents: the chapters under a section are folded; the arrow (or «Показать все главы») opens them.
  // The section with the chapter read last is open from the start.
  (function () {
    var box = document.querySelector('.md-content .kn-contents');
    if (!box) return;
    var items = [];
    box.querySelectorAll(':scope > ul > li').forEach(function (li) {
      var sub = li.querySelector(':scope > ul');
      if (!sub) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'kn-toggle';
      var name = (li.querySelector(':scope > a') || li).textContent.trim();
      b.setAttribute('aria-label', 'Главы раздела «' + name + '»');
      var set = function (open) { li.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open ? 'true' : 'false'); };
      b.onclick = function () { set(!li.classList.contains('is-open')); sync(); };
      li.insertBefore(b, li.firstChild);
      set(false);
      items.push({ li: li, set: set });
    });
    if (!items.length) return;
    box.classList.add('is-folding');
    var all = document.createElement('p');
    all.className = 'kn-contents-all';
    var ab = document.createElement('button');
    ab.type = 'button';
    all.appendChild(ab);
    box.parentNode.insertBefore(all, box);
    var allOpen = function () { return items.every(function (i) { return i.li.classList.contains('is-open'); }); };
    var sync = function () { ab.textContent = allOpen() ? 'Свернуть главы' : 'Показать все главы'; };
    ab.onclick = function () { var open = !allOpen(); items.forEach(function (i) { i.set(open); }); sync(); };
    var last = null;
    try { last = JSON.parse(localStorage.getItem('book-last:' + location.pathname) || 'null'); } catch (e) {}
    if (last && last.url) items.forEach(function (i) {
      i.li.querySelectorAll('a').forEach(function (a) { if (a.pathname === last.url) i.set(true); });
    });
    sync();
  })();

  // «На этой странице» with chapters that open (pages with `toc_collapse: true`): the chapter name is an
  // ordinary link to the chapter; the arrow to its right (a separate button) shows or hides the names under it.
  if (doc.classList.contains('toc-collapse')) {
    document.querySelectorAll('.md-nav--secondary > .md-nav__list > .md-nav__item').forEach(function (item) {
      var link = item.querySelector(':scope > .md-nav__link');
      if (!link || !item.querySelector(':scope > .md-nav')) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'toc-toggle';
      b.setAttribute('aria-label', 'Подзаголовки главы «' + link.textContent.trim() + '»');
      b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function () {
        var open = item.classList.toggle('toc-open');
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      link.parentNode.insertBefore(b, link.nextSibling);
      item.classList.add('toc-folding');
    });
  }

  var longPage = doc.scrollHeight - window.innerHeight > 600;
  var isHome = !!document.querySelector('.md-content .home');

  // progress bar — in articles only, never on the home page
  if (longPage && !isHome) {
    var bar = document.createElement('div');
    bar.className = 'reading-progress';
    document.body.appendChild(bar);
    var ticking = false;
    var update = function () {
      var max = doc.scrollHeight - window.innerHeight;
      var pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      bar.style.width = Math.min(100, Math.max(0, pct)) + '%';
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  // remember and restore the reading position — in articles only: the home page and the rubric pages
  // (lists of cards) always open at the top, without «Продолжили с места…»
  var isRubric = !!document.querySelector('.md-content .tr-cards');
  if (isHome || isRubric) return;
  var key = 'scroll:' + location.pathname;
  var saveTimer;
  window.addEventListener('scroll', function () {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(key, String(window.scrollY)); } catch (e) {}
    }, 300);
  }, { passive: true });

  var saved = 0;
  try { saved = parseInt(localStorage.getItem(key) || '0', 10); } catch (e) {}
  if (longPage && saved > 300 && !location.hash) {
    requestAnimationFrame(function () {
      window.scrollTo(0, saved);
      var note = document.createElement('div');
      note.className = 'resume-note';
      note.textContent = 'Продолжили с места, где вы остановились.';
      var a = document.createElement('a');
      a.href = '#';
      a.textContent = 'В начало';
      a.onclick = function (e) {
        e.preventDefault();
        window.scrollTo(0, 0);
        try { localStorage.removeItem(key); } catch (e) {}
        note.remove();
      };
      note.appendChild(a);
      document.body.appendChild(note);
      setTimeout(function () { note.remove(); }, 6000);
    });
  }
})();
