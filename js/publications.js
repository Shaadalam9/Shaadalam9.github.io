// Publication list: type filters and citation boxes (BibTeX, APA, RIS) with copy and download.
(function () {
  // Filter chips: show entries of one type, hide sections that end up empty.
  var chips = document.querySelectorAll('.pub-filter');
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var filter = chip.getAttribute('data-filter');
      chips.forEach(function (c) {
        var on = c === chip;
        c.classList.toggle('active', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      document.querySelectorAll('.pub-group').forEach(function (group) {
        var visible = 0;
        group.querySelectorAll('.publication-entry').forEach(function (entry) {
          var show = filter === 'all' || entry.getAttribute('data-type') === filter;
          entry.hidden = !show;
          if (show) visible++;
        });
        group.hidden = visible === 0;
      });
    });
  });

  // ---- Citation box: BibTeX as written, APA and RIS made from it ----

  // Parse one BibTeX entry: type, key and fields (braced or quoted values, nested braces,
  // tolerant of a missing comma between fields).
  function parseBib(text) {
    var m = /@(\w+)\s*\{\s*([^,\s]*)\s*,/.exec(text);
    if (!m) return null;
    var e = { type: m[1].toLowerCase(), key: m[2], f: {} }, i = m.index + m[0].length, n = text.length;
    while (i < n) {
      var fm = /\s*,?\s*([A-Za-z][\w-]*)\s*=\s*/y;
      fm.lastIndex = i;
      var r = fm.exec(text);
      if (!r) break;
      i = fm.lastIndex;
      var val = '', c = text[i];
      if (c === '{' || c === '"') {
        var close = c === '{' ? '}' : '"', depth = 0, j = i + 1;
        for (; j < n; j++) {
          var ch = text[j];
          if (ch === '\\') { j++; continue; }
          if (ch === '{') depth++;
          else if (ch === '}' && depth > 0) depth--;
          else if (ch === close && depth === 0) break;
        }
        val = text.slice(i + 1, j);
        i = j + 1;
      } else {
        var w = /[^,}\s]*/y; w.lastIndex = i; val = w.exec(text)[0]; i = w.lastIndex;
      }
      e.f[r[1].toLowerCase()] = val;
    }
    return e;
  }

  // LaTeX and HTML markup to plain text.
  function clean(s) {
    if (!s) return '';
    var acc = { "'": '́', '`': '̀', '^': '̂', '"': '̈', '~': '̃', 'c': '̧', 'v': '̌' };
    s = s.replace(/\\([`'^"~cv])\s*\{?\\?([A-Za-z])\}?/g, function (_, a, l) {
      return ((l === 'i' ? 'ı' : l) + acc[a]).normalize('NFC').replace('ı́', 'í');
    });
    s = s.replace(/\\&/g, '&').replace(/\\%/g, '%').replace(/\\_/g, '_').replace(/\\\$/g, '$')
      .replace(/---/g, '—').replace(/--/g, '–').replace(/~/g, ' ').replace(/[{}]/g, '');
    var t = document.createElement('textarea');
    t.innerHTML = s;
    return t.value.replace(/\s+/g, ' ').trim();
  }

  // Split "A and B and C" at top-level "and", keep braced names whole.
  function authors(s) {
    if (!s) return [];
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '{') depth++;
      if (ch === '}') depth--;
      if (depth === 0 && /^\s+and\s+/i.test(s.slice(i)) && /\s/.test(ch)) {
        out.push(cur); cur = ''; i += s.slice(i).match(/^\s+and\s+/i)[0].length - 1; continue;
      }
      cur += ch;
    }
    out.push(cur);
    return out.map(function (a) {
      a = a.trim();
      var parts = a.indexOf(',') >= 0 ? a.split(',') : null, last, first;
      if (parts) { last = parts[0]; first = parts.slice(1).join(','); }
      else { var w = a.split(/\s+/); last = w.pop(); first = w.join(' '); }
      return { last: clean(last), first: clean(first) };
    }).filter(function (a) { return a.last; });
  }

  function initials(first) {
    return first.split(/\s+/).filter(Boolean).map(function (w) {
      if (/^[A-Z]\.$/.test(w)) return w;
      return w.split('-').map(function (p) { return p.charAt(0).toUpperCase() + '.'; }).join('-');
    }).join(' ');
  }

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  // APA 7 reference as HTML (italics for the container or the work itself).
  function toAPA(e) {
    var f = e.f, list = authors(f.author).map(function (a) { return a.last + (a.first ? ', ' + initials(a.first) : ''); });
    var who;
    if (list.length === 0) who = '';
    else if (list.length === 1) who = list[0];
    else if (list.length <= 20) who = list.slice(0, -1).join(', ') + ', & ' + list[list.length - 1];
    else who = list.slice(0, 19).join(', ') + ', … ' + list[list.length - 1];
    var note = clean(f.note), inPress = /accepted/i.test(note);
    var year = inPress ? 'in press' : (clean(f.year) || 'n.d.');
    var title = clean(f.title), doi = clean(f.doi), url = clean(f.url);
    var link = doi ? 'https://doi.org/' + doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : url;
    var pages = clean(f.pages).replace(/-+/g, '–');
    var end = function (s) { return /[.?!]$/.test(s) ? s : s + '.'; };
    var h = esc(who ? end(who) : '') + ' (' + esc(year) + '). ';
    if (e.type === 'article') {
      h += esc(end(title)) + ' <i>' + esc(clean(f.journal)) + '</i>';
      if (f.volume) h += ', <i>' + esc(clean(f.volume)) + '</i>' + (f.number ? '(' + esc(clean(f.number)) + ')' : '');
      if (pages) h += ', ' + esc(pages);
      h += '.';
    } else if (e.type === 'inproceedings' || e.type === 'incollection') {
      h += esc(end(title)) + ' In <i>' + esc(clean(f.booktitle)) + '</i>';
      if (pages) h += ' (' + (/[–]/.test(pages) ? 'pp. ' : 'p. ') + esc(pages) + ')';
      h += '.';
      var pub = clean(f.publisher || f.organization);
      if (pub) h += ' ' + esc(end(pub));
    } else if (/thesis$/.test(e.type)) {
      var kind = e.type === 'phdthesis' ? 'Doctoral dissertation' : "Master's thesis";
      h += '<i>' + esc(title) + '</i> [' + kind + (f.school ? ', ' + esc(clean(f.school)) : '') + '].';
    } else {
      h += '<i>' + esc(title) + '</i>' + (note && !inPress ? ' [' + esc(note) + ']' : '') + '.';
    }
    if (link) h += ' <a href="' + esc(link) + '">' + esc(link) + '</a>';
    return h;
  }

  // RIS record.
  function toRIS(e) {
    var f = e.f, ty = { article: 'JOUR', inproceedings: 'CONF', incollection: 'CHAP', phdthesis: 'THES',
      mastersthesis: 'THES', unpublished: 'UNPB', book: 'BOOK' }[e.type] || 'GEN';
    var L = ['TY  - ' + ty];
    authors(f.author).forEach(function (a) { L.push('AU  - ' + a.last + (a.first ? ', ' + a.first : '')); });
    authors(f.editor).forEach(function (a) { L.push('ED  - ' + a.last + (a.first ? ', ' + a.first : '')); });
    var add = function (tag, v) { v = clean(v); if (v) L.push(tag + '  - ' + v); };
    add('TI', f.title);
    if (e.type === 'article') add('JO', f.journal); else add('T2', f.booktitle);
    add('PY', f.year);
    add('VL', f.volume);
    add('IS', f.number);
    var pg = clean(f.pages).split(/\s*[-–]+\s*/);
    add('SP', pg[0]); if (pg[1]) add('EP', pg[1]);
    add('PB', f.publisher || f.organization || f.school);
    add('CY', f.address);
    add('SN', f.isbn || f.issn);
    add('DO', f.doi);
    add('UR', f.url || (f.doi ? 'https://doi.org/' + clean(f.doi) : ''));
    clean(f.keywords).split(/\s*[,;]\s*/).forEach(function (k) { add('KW', k); });
    add('N1', f.note);
    add('AB', f.abstract);
    L.push('ER  - ');
    return L.join('\n') + '\n';
  }

  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type }));
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  function setupBox(box) {
    var pre = box.querySelector('pre'), apa = box.querySelector('.cite-apa');
    var state = { fmt: 'bibtex', bib: null, entry: null };
    function render() {
      if (state.bib === null) return;
      var showApa = state.fmt === 'apa';
      pre.hidden = showApa; apa.hidden = !showApa;
      if (showApa) apa.innerHTML = state.entry ? toAPA(state.entry) : 'Could not make an APA reference.';
      else pre.textContent = state.fmt === 'ris' ? (state.entry ? toRIS(state.entry) : '') : state.bib;
    }
    function load() {
      if (box.getAttribute('data-loaded')) return;
      box.setAttribute('data-loaded', '1');
      fetch(pre.getAttribute('data-bib-src'))
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(function (text) { state.bib = text.trim(); state.entry = parseBib(state.bib); render(); })
        .catch(function () { pre.textContent = 'Could not load the citation.'; box.removeAttribute('data-loaded'); });
    }
    var collapse = box.closest('.collapse');
    if (collapse.classList.contains('show')) load();
    collapse.addEventListener('show.bs.collapse', load);

    box.querySelectorAll('.cite-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        state.fmt = tab.getAttribute('data-fmt');
        box.querySelectorAll('.cite-tab').forEach(function (t) {
          t.classList.toggle('active', t === tab);
          t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
        });
        render();
      });
    });

    var copy = box.querySelector('.pub-copy');
    copy.addEventListener('click', function () {
      if (state.bib === null) return;
      var done = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 1500); };
      if (state.fmt === 'apa' && window.ClipboardItem) {
        navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([apa.innerHTML], { type: 'text/html' }),
          'text/plain': new Blob([apa.textContent], { type: 'text/plain' })
        })]).then(done);
      } else {
        navigator.clipboard.writeText(state.fmt === 'apa' ? apa.textContent : pre.textContent).then(done);
      }
    });

    box.querySelectorAll('.cite-dl').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var go = function () {
          var key = (state.entry && state.entry.key) || 'citation';
          if (btn.getAttribute('data-fmt') === 'ris') download(key + '.ris', toRIS(state.entry), 'application/x-research-info-systems');
          else download(key + '.bib', state.bib + '\n', 'application/x-bibtex');
        };
        if (state.bib !== null) return go();
        load();
        var wait = setInterval(function () { if (state.bib !== null) { clearInterval(wait); go(); } }, 100);
        setTimeout(function () { clearInterval(wait); }, 5000);
      });
    });
  }

  document.querySelectorAll('.pub-bib').forEach(setupBox);
})();

// "Download all": join the BibTeX of every published entry on the page into one file.
(function () {
  var link = document.querySelector('.pub-bib-all');
  if (!link) return;
  link.addEventListener('click', function (e) {
    e.preventDefault();
    var srcs = [];
    document.querySelectorAll('.publication-entry:not([data-type="in-prep"]) .pub-bib pre').forEach(function (pre) {
      srcs.push(pre.getAttribute('data-bib-src'));
    });
    Promise.all(srcs.map(function (src) {
      return fetch(src).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; });
    })).then(function (texts) {
      var bib = texts.map(function (t) { return t.trim(); }).filter(Boolean).join('\n\n') + '\n';
      var url = URL.createObjectURL(new Blob([bib], { type: 'application/x-bibtex' }));
      var a = document.createElement('a');
      a.href = url;
      a.download = 'alam.bib';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  });
})();
