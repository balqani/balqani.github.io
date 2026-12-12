// Reading helpers: external links open in a new tab, footnotes and word hints open in place, a thin progress bar,
// "continue where you stopped" on a page, «Продолжить» for a book (the chapter read last), «Содержание»,
// reading time, a drop cap and «Наверх».
(function () {
  var doc = document.documentElement;

  // the header: a hairline under it only once the page has moved under it (site.css, «header»; no lines at rest —
  // decision of the user 07.12.2026)
  var header = document.querySelector('.md-header');
  if (header) {
    var lineUnder = function () { header.classList.toggle('is-scrolled', window.scrollY > 2); };
    lineUnder();
    window.addEventListener('scroll', lineUnder, { passive: true });
  }

  // external links -> new tab
  document.querySelectorAll('.md-content a[href^="http"]').forEach(function (a) {
    if (a.hostname !== location.hostname) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
  });

  // Telegram's browser on iPhone and iPad: the page-coloured sheet above the header (.top-fill, site.css)
  // follows the page. Its place comes from the scroll position alone, so a change in the height of the page
  // or of the window cannot move it over the text. Telegram is known by what it adds to the page
  // (TelegramWebviewProxy); iPhone and iPad by -webkit-touch-callout. Anywhere else the sheet is not shown.
  (function () {
    var fill = document.querySelector('.top-fill');
    var ios = window.CSS && CSS.supports && CSS.supports('-webkit-touch-callout', 'none');
    var telegram = 'TelegramWebviewProxy' in window || 'TelegramWebview' in window || /Telegram/i.test(navigator.userAgent);
    if (!fill || !ios || !telegram) return;
    var place = function () { fill.style.transform = 'translateY(' + Math.max(0, window.scrollY) + 'px)'; };
    place();
    doc.classList.add('top-fill-on');
    window.addEventListener('scroll', place, { passive: true });
    window.addEventListener('resize', place, { passive: true });
  })();

  // the old font switch is gone: forget its saved choice
  try { localStorage.removeItem('reading-font'); } catch (e) {}

  // footnotes and word hints: pressing a footnote number shows the footnote next to it instead of jumping
  // to the end of the page; pressing a word with a dotted line under it (a word from «Словарь», marked by
  // sborka/slovar.py) shows its definition in the same small box. The definitions a page needs are in it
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
          // the footnote already stands in the margin (below): pressing the number lights it up there
          if (ref.classList.contains('has-side')) {
            e.preventDefault();
            close();
            ref.dispatchEvent(new CustomEvent('sidenote', { bubbles: true }));
            return;
          }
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

  // Scans and other pictures in the text open over the page (decision of the user 11.12.2026: a scan opened as a
  // page of its own, and the reader had to go back to the text). The build makes every picture of the text a link to
  // the full picture with its size (a.skan, sborka/skany.py); PhotoSwipe 5 (assets/photoswipe-5.4.4/, MIT) shows it,
  // loaded only on pages that have such pictures. It closes with ×, Esc, a press beside the picture, a swipe up or
  // down and the browser's or the phone's «Назад» — the text stays where it was. A double tap, two fingers, a click
  // or the wheel zoom in up to the scan's own size; a swipe or ← → go to the next scan of the page. Without the
  // script (or before it has loaded and if it fails to load) the link opens the picture itself, as before.
  (function () {
    var me = document.currentScript;
    var article = document.querySelector('.md-content article');
    if (!me || !article || !article.querySelector('a.skan')) return;
    var dir = new URL('../photoswipe-5.4.4/', me.src).href;
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = dir + 'photoswipe.css';
    // before site.css, so that the site's own rules for the window («Pictures over the page») win
    var own = document.querySelector('link[rel="stylesheet"][href*="assets/css/site.css"]');
    if (own) own.parentNode.insertBefore(css, own); else document.head.appendChild(css);

    var lb = null, pending = null, failed = false;
    // a press on a picture before the script has loaded: open it as soon as it is there
    var early = function (e) {
      if (lb || failed || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.target.closest) return;
      var a = e.target.closest('a.skan');
      if (!a || !article.contains(a)) return;
      e.preventDefault();
      pending = a;
    };
    document.addEventListener('click', early);

    var start = function () {
      if (!window.PhotoSwipe || !window.PhotoSwipeLightbox) { fail(); return; }
      lb = new window.PhotoSwipeLightbox({
        gallery: article,
        children: 'a.skan',
        pswpModule: window.PhotoSwipe,
        loop: false,
        preload: [1, 1],             // the scans are large: one on each side is enough
        bgOpacity: 1,                // the text does not show through behind the scan
        closeTitle: 'Закрыть (Esc)',
        zoomTitle: 'Увеличить',
        arrowPrevTitle: 'Предыдущая картинка',
        arrowNextTitle: 'Следующая картинка',
        errorMsg: 'Картинка не загрузилась',
        indexIndicatorSep: ' из '
      });
      // «Назад» closes the picture and stays on the page: opening adds a step to the history, closing takes it back
      var step = false;
      lb.on('beforeOpen', function () {
        try { history.pushState({ skan: true }, ''); step = true; } catch (e) {}
      });
      lb.on('close', function () {
        if (step) { step = false; history.back(); }
      });
      window.addEventListener('popstate', function () {
        if (!step) return;
        step = false;
        if (lb.pswp) lb.pswp.close();
      });
      lb.init();
      document.removeEventListener('click', early);
      if (pending) {
        var all = Array.prototype.slice.call(article.querySelectorAll('a.skan'));
        lb.loadAndOpen(Math.max(0, all.indexOf(pending)), { gallery: article });
        pending = null;
      }
    };
    var fail = function () {
      if (failed) return;
      failed = true;
      document.removeEventListener('click', early);
      if (pending) location.href = pending.href;
    };
    var left = 2;
    ['photoswipe.umd.min.js', 'photoswipe-lightbox.umd.min.js'].forEach(function (f) {
      var s = document.createElement('script');
      s.src = dir + f;
      s.async = true;
      s.onload = function () { if (--left === 0) start(); };
      s.onerror = fail;
      document.head.appendChild(s);
    });
  })();

  // Footnotes in the margin. On a wide screen (the same width from which «Содержание» stands on the left) every
  // footnote is written to the right of the text, level with the line that has its number; when two would meet,
  // the lower one moves down. A long footnote shows its first lines and «Дальше ↓», which opens the rest in place
  // (the notes under it move down). Narrower screens: the small box, as before. The list at the end stays.
  (function () {
    var text = document.querySelector('.md-content .md-typeset');
    if (!text) return;
    var refs = Array.prototype.slice.call(text.querySelectorAll('sup a[href^="#fn"]'));
    if (!refs.length) return;
    var GAP = 28, MIN_W = 170, MAX_W = 270;
    var wide = window.matchMedia('(min-width: 76.25em)');
    var wrap = null, sides = [], byRef = new Map(), opened = new Set(), timer = null;
    var lit = function (ref, on) {
      var side = byRef.get(ref);
      ref.classList.toggle('is-lit', on);
      if (side) side.classList.toggle('is-lit', on);
    };
    // tops: level with the line of the number, never over the note above
    var place = function () {
      var bottom = -Infinity;
      sides.forEach(function (o) {
        var top = Math.max(o.line.getBoundingClientRect().top + window.scrollY - 2, bottom + 14);
        o.side.style.top = top + 'px';
        bottom = top + o.side.offsetHeight;
      });
      watch();
    };
    var build = function () {
      if (wrap) { wrap.remove(); wrap = null; }
      byRef.forEach(function (side, ref) { ref.classList.remove('has-side', 'is-lit'); });
      byRef.clear(); sides = [];
      if (!wide.matches) return;
      var left = text.getBoundingClientRect().right + GAP;
      var room = doc.clientWidth - left - 24;
      if (room < MIN_W) return;
      wrap = document.createElement('div');
      wrap.className = 'sidenotes';
      document.body.appendChild(wrap);
      refs.forEach(function (ref) {
        var id = decodeURIComponent(ref.getAttribute('href').slice(1));
        var note = document.getElementById(id);
        if (!note) return;
        var side = document.createElement('aside');
        side.className = 'sidenote';
        var body = document.createElement('div');
        body.className = 'sidenote__body';
        body.innerHTML = note.innerHTML;
        body.querySelectorAll('.kn-fnback').forEach(function (el) { el.remove(); });
        body.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
        var num = document.createElement('span');
        num.className = 'sidenote__num';
        num.textContent = ref.textContent.trim();
        var first = body.querySelector('p') || body;
        first.insertBefore(num, first.firstChild);
        side.appendChild(body);
        side.style.left = (left + window.scrollX) + 'px';
        side.style.width = Math.min(room, MAX_W) + 'px';
        wrap.appendChild(side);
        // long: cut after a few lines, «Дальше ↓» opens the rest
        var lh = parseFloat(getComputedStyle(body).lineHeight) || 16;
        if (body.offsetHeight > lh * 7 || opened.has(id)) {
          side.classList.add('is-long');
          if (opened.has(id)) side.classList.add('is-open');
          var more = document.createElement('button');
          more.type = 'button';
          more.className = 'sidenote__more';
          var label = function () { more.textContent = side.classList.contains('is-open') ? 'Свернуть ↑' : 'Дальше ↓'; };
          label();
          more.onclick = function () {
            var open = side.classList.toggle('is-open');
            if (open) opened.add(id); else opened.delete(id);
            label();
            place();
          };
          side.appendChild(more);
        }
        ref.classList.add('has-side');
        byRef.set(ref, side);
        sides.push({ line: ref.closest('sup') || ref, side: side });
        side.addEventListener('mouseenter', function () { lit(ref, true); });
        side.addEventListener('mouseleave', function () { lit(ref, false); });
      });
      place();
    };
    // «Наверх» (bottom right) steps aside while a note passes under it: on screens 1220–1366 px wide the notes
    // reach the corner where the button stands
    var frame = 0;
    var clash = function () {
      frame = 0;
      var up = document.querySelector('.to-top');
      if (!up) return;
      var hit = false;
      if (sides.length && up.classList.contains('is-shown')) {
        var b = up.getBoundingClientRect();
        hit = sides.some(function (o) {
          var r = o.side.getBoundingClientRect();
          return r.bottom > b.top - 10 && r.top < b.bottom + 10 && r.right > b.left - 10 && r.left < b.right + 10;
        });
      }
      up.classList.toggle('is-under-note', hit);
    };
    var watch = function () { if (!frame) frame = requestAnimationFrame(clash); };
    window.addEventListener('scroll', watch, { passive: true });
    var later = function () { clearTimeout(timer); timer = setTimeout(build, 120); };
    refs.forEach(function (ref) {
      ref.addEventListener('mouseenter', function () { if (byRef.has(ref)) lit(ref, true); });
      ref.addEventListener('mouseleave', function () { if (byRef.has(ref)) lit(ref, false); });
      ref.addEventListener('sidenote', function () {
        lit(ref, true);
        setTimeout(function () { lit(ref, false); }, 1400);
      });
    });
    build();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
    window.addEventListener('resize', later, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(later).observe(text);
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
    var last = get('book-last:' + location.pathname);
    // the book's first page has no row of buttons since 11.12.2026 (decision of the user: «Читать с начала» is gone,
    // the files are a line of the title block): for a reader who has started the book the row is made here,
    // at the end of the title block, with «Продолжить» alone
    var info = document.querySelector('.md-content .kn-book .kn-book-info');
    if (!buttons && info && last && last.url) {
      buttons = document.createElement('p');
      buttons.className = 'kn-buttons';
      info.appendChild(buttons);
    }
    if (buttons) {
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
    // home page: under the book in «Книги» (or the text in «Последнее»), before its line with the volume or the author
    document.querySelectorAll('.md-content .home .home-kniga-title a, .md-content .home .entry-title a').forEach(function (a) {
      var last = get('book-last:' + a.pathname);
      if (!last || !last.url) return;
      var p = document.createElement('p');
      p.className = 'entry-resume';
      var l = document.createElement('a');
      l.href = last.url;
      l.textContent = 'Продолжить: ' + last.title + ' →';
      p.appendChild(l);
      var item = a.closest('article');
      item.insertBefore(p, item.querySelector(':scope > .home-kniga-meta, :scope > .entry-avtor'));
    });
  })();


  // «Книги» on the home page on phones — a row that scrolls sideways (site.css, «phones»; decision of the user
  // 11.12.2026): the sheet next to the one in view fades out towards the edge of the screen, so its cut words read
  // as «there is more», and a small line under the row says which book is in view — «1 из 4». Only while the row
  // does scroll: on a computer the books stand two in a row and the line stays empty (hidden).
  (function () {
    var row = document.querySelector('.md-content .home .home-knigi');
    if (!row || row.children.length < 2) return;
    var cards = Array.prototype.slice.call(row.children);
    var count = document.createElement('p');
    count.className = 'home-schet';
    count.setAttribute('aria-hidden', 'true');
    row.parentNode.insertBefore(count, row.nextSibling);
    var queued = false;
    var update = function () {
      queued = false;
      var max = row.scrollWidth - row.clientWidth;
      var scrolls = max > 2;
      row.classList.toggle('lenta', scrolls);
      if (!scrolls) { count.textContent = ''; return; }
      var atStart = row.scrollLeft < 4, atEnd = row.scrollLeft > max - 4;
      row.classList.toggle('lenta-nachalo', atStart);
      row.classList.toggle('lenta-konets', atEnd);
      // the sheet in view: its left edge is nearest the row's own left padding; at the end of the row — the last one
      var left = row.getBoundingClientRect().left + (parseFloat(getComputedStyle(row).paddingLeft) || 0);
      var shown = 0, best = Infinity;
      cards.forEach(function (c, i) {
        var d = Math.abs(c.getBoundingClientRect().left - left);
        if (d < best) { best = d; shown = i; }
      });
      if (atEnd) shown = cards.length - 1;
      count.textContent = (shown + 1) + ' из ' + cards.length;
    };
    var later = function () { if (!queued) { queued = true; requestAnimationFrame(update); } };
    update();
    row.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later, { passive: true });
  })();

  // «Содержание» (overrides/partials/sod.html): the left-hand column on wide screens, the sheet from below on
  // phones and tablets (it opens with «Содержание» in the header — the theme's drawer toggle #__drawer).
  // - the arrow next to a section of a book opens or folds its chapters;
  // - in the column, the page being read is scrolled into view when the page opens;
  // - when the sheet opens: the heading being read (or the page) is in the middle of it, its chapter unfolded;
  // - the sheet closes with a swipe down on its top; the theme closes it when a heading in it is pressed.
  (function () {
    var sod = document.querySelector('.sod');
    if (!sod) return;
    // what scrolls: in the sheet on phones — the list under the title (.sod-body), in the column — the whole column
    var scroller = function () {
      var b = sod.querySelector('.sod-body');
      return b && /auto|scroll/.test(getComputedStyle(b).overflowY) ? b : sod.querySelector('.md-sidebar__scrollwrap');
    };
    var drawer = document.getElementById('__drawer');
    sod.querySelectorAll('.sod-toggle').forEach(function (b) {
      b.addEventListener('click', function () {
        var open = b.closest('.sod-section').classList.toggle('is-open');
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });
    var center = function (link) {
      var box = scroller();
      if (!box || !link) return;
      var br = box.getBoundingClientRect(), r = link.getBoundingClientRect();
      box.scrollTop += (r.top - br.top) - (box.clientHeight - r.height) / 2;
    };
    var target = function () {
      var heads = sod.querySelectorAll('.md-nav__link--active');
      var heading = heads.length ? heads[heads.length - 1] : null;
      if (heading) {
        var chapter = heading.closest('.toc-folding');
        if (chapter && heading.closest('.md-nav__item') !== chapter && !chapter.classList.contains('toc-open')) {
          chapter.classList.add('toc-open');
          var t = chapter.querySelector(':scope > .toc-toggle');
          if (t) t.setAttribute('aria-expanded', 'true');
        }
        return heading;
      }
      return sod.querySelector('.sod-link.is-current');
    };
    if (getComputedStyle(sod).position !== 'fixed') {
      var current = sod.querySelector('.sod-link.is-current');
      if (current) requestAnimationFrame(function () {
        var box = scroller();
        if (!box) return;
        var br = box.getBoundingClientRect(), r = current.getBoundingClientRect();
        if (r.bottom > br.bottom || r.top < br.top) center(current);
      });
    }
    if (drawer) drawer.addEventListener('change', function () {
      if (drawer.checked) requestAnimationFrame(function () { center(target()); });
    });
    var head = sod.querySelector('.sod-head');
    if (head && drawer) {
      var y0 = null;
      head.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; sod.style.transition = 'none'; }, { passive: true });
      head.addEventListener('touchmove', function (e) {
        if (y0 === null) return;
        var dy = Math.max(0, e.touches[0].clientY - y0);
        sod.style.transform = 'translateY(' + dy + 'px)';
      }, { passive: true });
      head.addEventListener('touchend', function (e) {
        if (y0 === null) return;
        var dy = e.changedTouches[0].clientY - y0;
        y0 = null;
        sod.style.transition = '';
        sod.style.transform = '';
        if (dy > 60) { drawer.checked = false; drawer.dispatchEvent(new Event('change')); }
      });
    }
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

  // the page's headings in «Содержание», with chapters that open (pages with `toc_collapse: true`): the chapter name is an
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

  // Reading in the manner of the Austrian Institute Papers (site.css, end; decision of the user 06.12.2026):
  // reading time and number of words on the path line, a drop cap, and «Наверх». Text pages only: not the
  // home page, a rubric page, a book's contents page or «Словарь».
  var isText = !isHome && !document.querySelector('.md-content :is(.tr-cards, .kn-contents, .slovar)');
  var article = document.querySelector('.md-content article.md-content__inner');
  if (isText && article) {
    var plural = function (n, one, few, many) {
      var d = n % 10, h = n % 100;
      if (d === 1 && h !== 11) return one;
      if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
      return many;
    };
    // a small line above the title (there is no path there any more); the text and its footnotes are counted,
    // without the Arabic originals and what comes after the text; 200 words a minute, as «≈ N мин» in the rubrics.
    // Only where the build left its empty place (sborka/obyom.py, mesto): pages with the full text of a book or
    // a publication, not a book's first page, «О сайте» and the like (decision of the user 08.12.2026).
    var rt = article.querySelector(':scope > p.reading-time');
    if (rt) {
      var copy = article.cloneNode(true);
      copy.querySelectorAll('[lang="ar"], .headerlink, .reading-time, .kn-pager, .kn-after, .dalshe, .feedback, .zaver')
        .forEach(function (el) { el.remove(); });
      var words = (copy.textContent || '').trim().split(/\s+/)
        .filter(function (w) { return /[\p{L}\p{N}]/u.test(w); }).length;
      if (words > 150) {
        var minutes = Math.max(1, Math.round(words / 200));
        var time = minutes < 60 ? minutes + ' мин'
          : Math.floor(minutes / 60) + ' ч' + (minutes % 60 ? ' ' + (minutes % 60) + ' мин' : '');
        rt.textContent = time + ' · ' + words.toLocaleString('ru-RU') + ' ' + plural(words, 'слово', 'слова', 'слов');
        rt.hidden = false;
      }
    }
    // «Наверх»: a round button, after 400 px of reading
    if (longPage) {
      var up = document.createElement('button');
      up.type = 'button';
      up.className = 'to-top';
      up.title = 'Наверх';
      up.setAttribute('aria-label', 'Наверх');
      up.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/></svg>';
      document.body.appendChild(up);
      var upTick = false;
      var upShow = function () { up.classList.toggle('is-shown', window.scrollY > 400); upTick = false; };
      window.addEventListener('scroll', function () {
        if (!upTick) { upTick = true; requestAnimationFrame(upShow); }
      }, { passive: true });
      up.addEventListener('click', function () {
        var smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
      });
      upShow();
    }
  }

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
