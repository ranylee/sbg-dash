if (window.top !== window.self) { try { window.top.location = window.self.location; } catch (e) { document.documentElement.textContent = ''; } throw new Error('frame'); }
/* Прототип нового вида дашборда SBG (PM #27, 14.12.2026). Данные, вход и сервер — те же, что у боевой страницы:
   страница получает готовый набор с сервера цифр и только складывает дни выбранного периода. Вывод только через textContent. */
(function () {
  'use strict';
  var D = null, R = null;
  var S = { tab: 'home', per: 'week', from: null, to: null, brand: null, dir: null, mgr: '', site: null, cmon: null, pmon: null, allDrops: false };
  // Версия страницы: сборка подставляет номер. Вышла новая — открытая вкладка сама перезагрузится и вернёт раздел, бренд и период.
  var VER = 'd9c92aa6473b', keepY = 0;
  try { var kept = JSON.parse(sessionStorage.getItem('sbgdash.keep') || 'null'); sessionStorage.removeItem('sbgdash.keep');
        if (kept && kept.S) { for (var kk in S) if (kk in kept.S) S[kk] = kept.S[kk]; keepY = +kept.y || 0; } } catch (e) {}
  var ROLE = { owner: 'Полная панель: продукты, менеджеры, входы', boss: 'Руководитель: цифры по продуктам и журнал задач', mertech: 'Mertech: цифры направления и журнал задач', content: 'Контент: сайт и публикации обоих брендов' };
  var RNAME = { owner: 'полная панель', boss: 'руководитель', mertech: 'только Mertech', content: 'сайт и контент' };
  var SVG = 'http://www.w3.org/2000/svg', nb = ' ';
  var $ = function (id) { return document.getElementById(id); };
  var EXEC = 'https://script.google.com/macros/s/AKfycbzr1MgGitY9xM32ObS8BLFiTDtWoeWmhpp3FPrUvXEN7e5PtP55F7yPwIRoEzexghgl/exec';
  // Небо пульта: звёзды расставляются один раз. Стили задаются свойствами, а не атрибутом: так разрешает CSP страницы.
  (function () {
    var box = $('sky'), seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; box && i < 150; i++) {
      var d = document.createElement('i'), big = rnd() < .12;
      d.style.left = rnd() * 100 + '%'; d.style.top = rnd() * 100 + '%'; d.style.opacity = .25 + rnd() * .6;
      if (big) { d.className = 't'; d.style.animationDelay = '-' + (rnd() * 4).toFixed(1) + 's'; }
      box.appendChild(d);
    }
  })();
  function api(body, done, quiet) {
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 30000);
    fetch(EXEC, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                  credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'follow', signal: ctl ? ctl.signal : undefined })
      .then(function (x) { return x.ok ? x.json() : null; })
      .then(function (r) { clearTimeout(tm); if (r === null) { if (!quiet) fail(); } else done(r); })
      .catch(function () { clearTimeout(tm); if (!quiet) fail(); });
  }
  var store = { get: function () { try { return localStorage.getItem('sbgdash'); } catch (e) { return null; } },
                set: function (v) { try { if (v) localStorage.setItem('sbgdash', v); else localStorage.removeItem('sbgdash'); } catch (e) {} } };
  var bstore = { get: function () { try { return localStorage.getItem('sbgdash.brand'); } catch (e) { return null; } },
                 set: function (v) { try { localStorage.setItem('sbgdash.brand', v); } catch (e) {} } };
  var MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  var MONG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  /* ---------- мелочи ---------- */
  // неразрывные пробелы после коротких слов и между числом и тем, что за ним
  function tie(s) { return String(s).replace(/(^|[\s(«\u00a0])([А-Яа-яЁёA-Za-z]{1,2}) /g, '$1$2\u00a0').replace(/(\d) (?=[А-Яа-яЁё$%])/g, '$1\u00a0').replace(/ (?=—)/g, '\u00a0'); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = tie(text); return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function ok(n) { return n !== null && n !== undefined && isFinite(n); }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, nb); }
  function dec(n) { return (Math.round(n * 10) / 10).toFixed(1).replace('.', ',').replace(',0', ''); }
  function usd0(n) { return ok(n) ? num(n) + nb + '$' : '—'; }
  function usd1(n) { return ok(n) ? (n >= 100 ? num(n) : n.toFixed(1).replace('.', ',')) + nb + '$' : '—'; }
  function dm(s) { return s.slice(8, 10) + '.' + s.slice(5, 7); }
  function dmy(s) { return dm(s) + '.' + s.slice(0, 4); }
  function span(p) { return p[0] === p[1] ? dm(p[0]) : dm(p[0]) + '–' + dm(p[1]); }
  function mname(k, cap) { var m = MON[+k.slice(5, 7) - 1]; return cap ? m.charAt(0).toUpperCase() + m.slice(1) : m; }
  function addDays(s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5); }
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; return num(n) + nb + (a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b >= 2 && b <= 4 ? f[1] : f[2]); }
  var QV = ['квал', 'квала', 'квалов'], LD = ['заявка', 'заявки', 'заявок'];
  function set(k, v) { S[k] = v; draw(); }
  function sec(id, title) { var s = el('section'); s.id = id; if (title) s.appendChild(el('h2', '', title)); return s; }
  function card(cls) { return el('div', 'card' + (cls ? ' ' + cls : '')); }

  /* ---------- бренды: Mertech и SBG на экране не смешиваются (PM, 19.12.2026) ---------- */
  function brandOf(d) { return /mertech/i.test(String(d)) ? 'Mertech' : 'SBG'; }
  /* Роль «Контент» получает с сервера только блоки «Сайт» и «Контент»: списка продуктов и дней у неё нет — бренды берём из самих блоков. */
  function norm() { D.dirs = D.dirs || []; D.day = D.day || {}; }
  function lim() { return !D.dirs.length; }
  function brands() { var src = lim() ? (D.site || []).concat(D.content || []).map(function (x) { return x.dir; }) : D.dirs; return ['Mertech', 'SBG'].filter(function (b) { return src.some(function (d) { return brandOf(d) === b; }); }); }
  function bdirs() { return D.dirs.filter(function (d) { return brandOf(d) === S.brand; }); }
  function allKey(b) { return b + ' всего'; }
  function isAll(d) { return D.dirs.indexOf(d) < 0; }
  function dirOpts() { var L = bdirs(); return L.length > 1 ? [allKey(S.brand)].concat(L) : L; }
  function inBrand(x) { return brandOf(x) === S.brand; }
  function nd() { return D.nodir && D.nodir.brand === S.brand ? D.nodir : null; }
  // расход кампаний кабинета без продукта в названии: входит в «SBG всего» отдельной строкой
  function ndSpend(p, which) {
    var N = nd(), rng = p[which]; if (!N || !rng) return null;
    if (p.kind === 'week' || p.kind === 'month') return N[p.kind][which];
    var s = 0; N.day.forEach(function (r) { if (r[0] >= rng[0] && r[0] <= rng[1]) s += r[1]; }); return s;
  }
  // «<бренд> всего» — сумма продуктов одного бренда (плюс расход без продукта); считается на странице из того же набора
  function prep() {
    ['Mertech', 'SBG'].forEach(function (b) {
      var L = D.dirs.filter(function (d) { return brandOf(d) === b; }), K = allKey(b), N = D.nodir && D.nodir.brand === b ? D.nodir : null, map = {};
      if (L.length < 2) return;
      L.forEach(function (d) { (D.day[d] || []).forEach(function (r) { var a = map[r[0]] || (map[r[0]] = [r[0], 0, 0, 0, 0, 0]); for (var i = 1; i < 6; i++) a[i] += r[i]; }); });
      if (N) N.day.forEach(function (r) { var a = map[r[0]] || (map[r[0]] = [r[0], 0, 0, 0, 0, 0]); a[1] += r[1]; });
      D.day[K] = Object.keys(map).sort().map(function (k) { return map[k]; });
      if (!D.ov) return;
      var o = { week: {}, month: {} };
      ['week', 'month'].forEach(function (g) { ['cur', 'prev'].forEach(function (w) {
        var a = [N ? N[g][w] : 0, 0, 0, 0, 0];
        L.forEach(function (d) { var x = D.ov[d] && D.ov[d][g][w]; if (!x) return; for (var i = 0; i < 5; i++) a[i] = ok(a[i]) && ok(x[i]) ? a[i] + x[i] : null; });
        o[g][w] = a;
      }); });
      D.ov[K] = o;
    });
  }
  function pickHint(what) { return add(card(), el('p', 'empty', what + ' считается по' + nb + 'каждому продукту отдельно. Выберите продукт в' + nb + 'фильтре сверху.')); }

  /* ---------- период ---------- */
  function winStart() { var m = D.through; D.dirs.forEach(function (d) { (D.day[d] || []).forEach(function (r) { if (r[0] < m) m = r[0]; }); }); return m; }
  function period() {
    var T = D.through, P = D.periods, k = S.per, cur, prev, name, cmp;
    if (k === 'month') { cur = P.month.cur; prev = P.month.prev; name = mname(T, true) + ', ' + span(cur); cmp = 'к' + nb + 'тем же числам прошлого месяца (' + span(prev) + ')'; }
    else if (k === 'yest') { cur = [T, T]; prev = [addDays(T, -7), addDays(T, -7)]; name = 'вчера, ' + dm(T); cmp = 'к' + nb + 'тому же дню недели неделей раньше (' + dm(prev[0]) + ')'; }
    else if (k === 'pweek') { cur = P.week.prev; prev = [addDays(cur[0], -7), addDays(cur[1], -7)]; name = 'прошлые 7' + nb + 'дней, ' + span(cur); cmp = 'к' + nb + '7' + nb + 'дням до них (' + span(prev) + ')'; }
    else if (k === 'custom' && S.from && S.to && S.from <= S.to) { var n = daysBetween(S.from, S.to) + 1; cur = [S.from, S.to]; prev = [addDays(S.from, -n), addDays(S.from, -1)]; name = span(cur); cmp = 'к' + nb + 'такому же отрезку перед ним (' + span(prev) + ')'; }
    else { k = 'week'; cur = P.week.cur; prev = P.week.prev; name = 'последние 7' + nb + 'дней, ' + span(cur); cmp = 'к' + nb + 'предыдущим 7' + nb + 'дням (' + span(prev) + ')'; }
    var hasPrev = k === 'week' || k === 'month' || prev[0] >= winStart();
    return { kind: k, cur: cur, prev: hasPrev ? prev : null, name: name, cmp: hasPrev ? cmp : 'сравнения нет: дни раньше ' + dm(winStart()) + ' в' + nb + 'наборе не хранятся' };
  }
  function sumDays(dir, a, b) { var s = [0, 0, 0, 0, 0]; (D.day[dir] || []).forEach(function (r) { if (r[0] >= a && r[0] <= b) for (var i = 0; i < 5; i++) s[i] += r[i + 1]; }); return s; }
  // {spend, leads, quals, proc, nores, deals, sales}; deals есть только у готовых отрезков «7 дней» и «месяц»
  function vals(dir, p, which) {
    var rng = p[which]; if (!rng) return null;
    var d = sumDays(dir, rng[0], rng[1]), o = (p.kind === 'week' || p.kind === 'month') && D.ov && D.ov[dir] ? D.ov[dir][p.kind][which] : null;
    var inWin = rng[0] >= winStart();
    return { spend: o ? o[0] : d[0], leads: o ? o[1] : d[1], quals: o ? o[2] : d[2], deals: o ? o[3] : null, proc: inWin ? d[3] : null, nores: inWin ? d[4] : null };
  }
  function div(a, b) { return ok(a) && b ? a / b : null; }
  // стрелка сравнения: mode 'up' — рост хорошо, 'down' — рост плохо, 'flat' — без оценки
  function delta(a, b, mode) {
    if (!ok(a) || !ok(b)) return el('span', 'dl', 'нет сравнения');
    if (!a && !b) return el('span', 'dl', 'как и было: 0');
    if (!b) return el('span', 'dl' + (mode === 'up' ? ' good' : mode === 'down' ? ' bad' : ''), 'было 0');
    var p = Math.round((a - b) * 100 / b);
    if (!p) return el('span', 'dl', 'без изменений');
    var good = mode === 'flat' ? '' : (p > 0) === (mode === 'up') ? ' good' : ' bad';
    return el('span', 'dl' + good, (p > 0 ? '▲ +' : '▼ −') + Math.abs(p) + nb + '%');
  }
  function met(val, name, cap, d, none) { return add(el('div', 'met' + (none ? ' none' : '')), el('b', '', val), el('span', 'nm', name), el('span', 'cap', cap), d); }

  /* ---------- шапка: статусы, период, фильтры ---------- */
  function checks() {
    var now = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), up = D.updated || '', list = [], bad = false;
    list.push(['Обновлено', up ? dm(up) + nb + 'в' + nb + up.slice(11, 16) : 'неизвестно']);
    if (up.slice(0, 10) !== now) bad = true;
    list.push(['Цифры по', dmy(D.through) + ' включительно']);
    if (D.through !== addDays(now, -1)) bad = true;
    if (!lim()) list.push(['Сегодня', D.today && up.slice(0, 10) === now ? 'отдельной строкой, на' + nb + up.slice(11, 16) : 'ещё не собрано']);
    if (D.skipped && D.skipped.length) { bad = true; D.skipped.forEach(function (x) { list.push(['Не собрано', x]); }); } else if (!lim()) list.push(['Сбор', 'всё собрано']);
    sites().forEach(function (s) { (s.wait || []).forEach(function (w) { list.push([s.site, w]); }); });
    return { bad: bad, list: list };
  }
  function sites() { return (D.site || []).filter(function (x) { return inBrand(x.dir || x.site); }); }
  function head() {
    var p = $('pills'), c = checks(), up = D.updated || '';
    p.textContent = '';
    var a = add(el('button', 'pill'), el('i'), document.createTextNode('данные ' + (up ? up.slice(11, 16) : '—')));
    var b = add(el('button', 'pill' + (c.bad ? ' warn' : '')), el('i'), document.createTextNode(c.bad ? 'есть замечания' : 'проверки в' + nb + 'норме'));
    [a, b].forEach(function (x) { x.type = 'button'; x.addEventListener('click', function (e) { e.stopPropagation(); $('prof').classList.add('hide'); $('chk').classList.toggle('hide'); }); });
    add(p, a, b);
    var k = $('chk'), ul = el('ul'); k.textContent = '';
    c.list.forEach(function (x) { add(ul, add(el('li'), el('b', '', x[0]), el('span', '', x[1]))); });
    add(k, el('b', '', c.bad ? 'К цифрам есть замечания' : 'Цифрам можно верить'), el('span', '', 'Набор собирает скрипт каждые 30' + nb + 'минут с' + nb + '07:30 до' + nb + '23:30, без нейросети. Страница подтягивает новое сама.'), ul);
  }
  var perBox = null;
  function controls(p) {
    var c = $('ctl'), rb = el('div', 'ribbon'), B = brands(); c.textContent = '';
    if (B.length > 1) {
      var bs = el('div', 'brand'); bs.setAttribute('role', 'group'); bs.setAttribute('aria-label', 'Бренд');
      B.forEach(function (x) {
        var b = el('button', '', x); b.type = 'button'; b.setAttribute('aria-pressed', String(x === S.brand));
        b.addEventListener('click', function () { if (x === S.brand) return; bstore.set(x); S.dir = null; S.site = null; S.cmon = null; S.pmon = null; S.allDrops = false; set('brand', x); window.scrollTo(0, 0); });
        bs.appendChild(b);
      });
      c.appendChild(bs);
    }
    [['yest', 'Вчера'], ['week', '7' + nb + 'дней'], ['pweek', 'Прошлые 7' + nb + 'дней'], ['month', 'Месяц'], ['custom', 'Свой период']].filter(function (x) { return !lim() || x[0] === 'week' || x[0] === 'month'; }).forEach(function (x) {
      var b = el('button', '', x[1]); b.type = 'button'; b.setAttribute('aria-pressed', String((S.per === x[0]) || (x[0] === 'week' && p.kind === 'week' && S.per !== 'custom')));
      b.addEventListener('click', function () { if (x[0] === 'custom' && !S.from) { S.from = D.periods.week.cur[0]; S.to = D.through; } set('per', x[0]); });
      rb.appendChild(b);
    });
    var pc = S.tab === 'home' && !lim() ? (perBox = el('div', 'per')) : (perBox = null, c);
    pc.appendChild(rb);
    if (S.per === 'custom') {
      var w = el('div', 'custom'), f = el('input'), t = el('input');
      [[f, 'from'], [t, 'to']].forEach(function (x) { x[0].type = 'date'; x[0].min = winStart(); x[0].max = D.through; x[0].value = S[x[1]]; x[0].setAttribute('aria-label', x[1] === 'from' ? 'С какого дня' : 'По какой день');
        x[0].addEventListener('change', function () { if (x[0].value) set(x[1], x[0].value); }); });
      add(pc, add(w, f, document.createTextNode('—'), t));
    }
    add(pc, el('p', 'pline', 'Период: ' + p.name + ', ' + p.cmp + '.'));
    var fl = el('div', 'filters');
    function sel(label, opts, cur, on) {
      var l = el('label'), s = el('select'); l.appendChild(el('span', '', label));
      opts.forEach(function (o) { var e = el('option', '', o[1]); e.value = o[0]; if (o[0] === cur) e.selected = true; s.appendChild(e); });
      s.addEventListener('change', function () { on(s.value); }); return add(l, s);
    }
    var DO = dirOpts();
    if (S.tab === 'site') { var L = sites(); if (L.length > 1) fl.appendChild(sel('Сайт', L.map(function (x) { return [x.site, x.site]; }), S.site, function (v) { set('site', v); })); }
    else if (DO.length > 1) fl.appendChild(sel('Продукт', DO.map(function (d) { return [d, d]; }), S.dir, function (v) { S.cmon = null; S.pmon = null; set('dir', v); }));
    if (S.tab === 'sales' && R.owner && (R.owner.managers || []).length) {
      var names = []; R.owner.managers.forEach(function (m) { if ((!m.brand || m.brand === S.brand) && names.indexOf(m.name) < 0) names.push(m.name); });
      if (S.mgr && names.indexOf(S.mgr) < 0) S.mgr = '';
      fl.appendChild(sel('Менеджер', [['', 'Все']].concat(names.sort().map(function (n) { return [n, n]; })), S.mgr, function (v) { set('mgr', v); }));
    }
    if (fl.children.length) c.appendChild(fl);
  }

  /* ---------- Главная ---------- */
  function planFor(dir) {
    var T = D.through, L = (D.plans || []).filter(function (x) { return x.dir === dir && x.quals > 0 && x.from <= x.to; });
    var now = L.filter(function (x) { return x.from <= T && T <= x.to; })[0];
    var next = L.filter(function (x) { return x.from > T; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; })[0];
    var last = L.filter(function (x) { return x.to < T && x.to.slice(0, 7) === T.slice(0, 7); }).sort(function (a, b) { return a.to > b.to ? -1 : 1; })[0];
    return now || next || last || null;
  }
  function track(fact, target, share, exp, lag) {
    var tr = el('div', 'track' + (lag ? ' lag' : '')), f = el('i'), u = el('u'), pos = Math.round(share * 100);
    f.style.width = Math.min(100, Math.round(fact * 100 / target)) + '%'; if (!fact) f.style.minWidth = '0';
    u.style.left = pos + '%'; u.setAttribute('data-t', 'ровный темп: ' + dec(exp)); if (pos > 75) u.className = 'r'; if (pos < 25) u.className = 'l';
    return share > 0 ? add(tr, f, u) : add(tr, f);
  }
  function verdict(fact, target, exp, left, started) {
    var v = el('p', 'verdict'), gap = Math.abs(exp - fact), need = (target - fact) / (left || 1), dd = ['день', 'дня', 'дней'];
    if (!started) add(v, document.createTextNode('Чтобы выполнить план, нужно ' + dec(need) + nb + 'в' + nb + 'день: в' + nb + 'периоде ' + plural(left, dd) + '.'));
    else if (fact >= target) add(v, el('b', 'good', 'Выполнено'), document.createTextNode(': ' + plural(fact, QV) + ' при цели ' + num(target) + '.'));
    else if (!left) add(v, el('b', 'bad', 'Не хватило ' + dec(target - fact)), document.createTextNode(': период закончился, ' + plural(fact, QV) + ' из ' + num(target) + '.'));
    else if (fact < exp) add(v, el('b', 'bad', 'Отстаём на ' + dec(gap)), document.createTextNode(' от ровного темпа. Чтобы выйти на цель, нужно ' + dec(need) + nb + 'в' + nb + 'день: осталось ' + plural(left, dd) + '.'));
    else add(v, el('b', 'good', 'Опережаем на ' + dec(gap)), document.createTextNode(' ровный темп. До цели ' + plural(target - fact, QV) + ', это ' + dec(need) + nb + 'в' + nb + 'день.'));
    return v;
  }
  function hero(dir) {
    var T = D.through, c = card('hero'), P = planFor(dir);
    if (P) {
      var total = daysBetween(P.from, P.to) + 1, started = T >= P.from, done = !started ? 0 : Math.min(total, daysBetween(P.from, T) + 1), left = total - done;
      var fact = started ? sumDays(dir, P.from, T < P.to ? T : P.to)[2] : 0, exp = P.quals * done / total;
      add(c, el('div', 'lbl', dir + ' · квалы по плану на ' + span([P.from, P.to])),
        add(el('div', 'big'), el('b', '', num(fact)), el('span', '', 'из ' + num(P.quals) + ' — план')),
        track(fact, P.quals, done / total, exp, started && fact < exp), add(el('div', 'scale'), el('span', '', '0'), el('span', '', num(P.quals))));
      if (!started) add(c, el('p', 'verdict', 'Период плана начинается ' + dm(P.from) + ', цифры в' + nb + 'наборе пока по ' + dm(T) + '.'));
      add(c, verdict(fact, P.quals, exp, left, started),
        el('p', 'small', 'В план входят квалы по заявкам, пришедшим ' + span([P.from, P.to]) + '; заявки до ' + dm(P.from) + ' не считаются. Квалы по свежим заявкам ещё добавятся: менеджер ставит итог не в день заявки.'));
      return c;
    }
    var mk = T.slice(0, 7), prevKey = addDays(mk + '-01', -1).slice(0, 7), rows = D.month[dir] || [];
    var f2 = D.ov && D.ov[dir] ? D.ov[dir].month.cur[2] : 0, pr = rows.filter(function (r) { return r[0] === prevKey; })[0], target = pr ? pr[3] : 0;
    var day = +T.slice(8, 10), dim = +addDays(addDays(mk + '-28', 4).slice(0, 8) + '01', -1).slice(8, 10);
    add(c, el('div', 'lbl', dir + ' · квалы за ' + mname(mk) + ', по' + nb + dm(T)));
    var off = (D.budgets || []).filter(function (r) { return r.dir === dir && !r.from && (!r.total || r.to.slice(0, 7) > T.slice(0, 7)); })[0], offT = off && off.term ? (off.total ? 'запуск ' : '') + off.term : '';   // 1в: рекламы в этом месяце нет — без плана и без ориентира
    if (off) {
      add(c, add(el('div', 'big'), el('b', '', num(f2)), el('span', '', offT || 'не в' + nb + 'этом месяце')),
        el('p', 'verdict', 'План на' + nb + 'этот месяц не' + nb + 'назначен' + (offT ? ', ' + offT : '') + '.'),
        el('p', 'small', 'Показан факт: квалы по заявкам с' + nb + '01.' + mk.slice(5, 7) + '. Квалы по свежим заявкам ещё добавятся: менеджер ставит итог не в день заявки.'));
      return c;
    }
    if (!target) {
      add(c, add(el('div', 'big'), el('b', '', num(f2)), el('span', '', 'ориентира нет')),
        el('p', 'verdict', 'В прошлом месяце квалов по этому направлению не было, а план не задан: сравнивать не с чем.'));
      return c;
    }
    var e2 = target * day / dim;
    add(c, add(el('div', 'big'), el('b', '', num(f2)), el('span', '', 'из ' + num(target) + ' — итог ' + MONG[+prevKey.slice(5, 7) - 1])),
      track(f2, target, day / dim, e2, f2 < e2), add(el('div', 'scale'), el('span', '', '0'), el('span', '', num(target))),
      verdict(f2, target, e2, dim - day, true),
      el('p', 'small', 'План по этому направлению не задан, поэтому ориентир — итог прошлого месяца. Квалы по свежим заявкам ещё добавятся: менеджер ставит итог не в день заявки.'));
    return c;
  }
  function drops(list, limit) {
    var c = card();
    if (!list.length) { add(c, el('p', 'empty', 'По правилам мониторинга просадок сейчас нет.')); return c; }
    var ul = el('ul', 'drops'), show = S.allDrops ? list : list.slice(0, limit);
    show.forEach(function (a) { add(ul, add(el('li'), el('i', a.lvl), add(el('div'), el('b', '', a.text), el('span', '', 'Что делать: ' + a.todo)))); });
    c.appendChild(ul);
    if (list.length > limit) { var b = el('button', 'more', S.allDrops ? 'Свернуть' : 'Показать ещё ' + (list.length - limit)); b.type = 'button'; b.addEventListener('click', function () { set('allDrops', !S.allDrops); }); c.appendChild(b); }
    return c;
  }
  function numbers(dir, p, full) {
    var a = vals(dir, p, 'cur'), b = vals(dir, p, 'prev') || {}, g = el('div', 'grid');
    if (!full) add(g, met(usd0(a.spend), 'расход', 'кабинет Meta', delta(a.spend, b.spend, 'flat')));
    add(g,
      met(num(a.leads), 'заявки', 'формы Meta, дошли в' + nb + 'Битрикс', delta(a.leads, b.leads, 'up')),
      met(num(a.quals), 'квалы', 'итог менеджера по заявке', delta(a.quals, b.quals, 'up')),
      full ? null : a.leads ? met(usd1(a.spend / a.leads), 'цена заявки', 'расход ÷ заявки', delta(div(a.spend, a.leads), div(b.spend, b.leads), 'down')) : met('заявок нет', 'цена заявки', 'расход ÷ заявки', null, true),
      a.quals ? met(usd1(a.spend / a.quals), 'цена квала', 'расход ÷ квалы', delta(div(a.spend, a.quals), div(b.spend, b.quals), 'down')) : met('квалов нет', 'цена квала', 'расход ÷ квалы', null, true),
      a.leads ? met(Math.round(a.quals * 100 / a.leads) + nb + '%', 'квалов из заявок', 'квалы ÷ заявки', delta(div(a.quals, a.leads), div(b.quals, b.leads), 'up')) : met('—', 'квалов из заявок', 'квалы ÷ заявки', null, true));
    if (full) add(g,
      ok(a.nores) ? met(num(a.nores), 'без итога', 'заявки, по которым менеджер ещё не отметил результат', delta(a.nores, b.nores, 'down')) : null,
      ok(a.deals) ? met(num(a.deals), 'сделки', 'заявки периода, ставшие сделкой в' + nb + 'Битриксе', delta(a.deals, vals(dir, p, 'prev') ? vals(dir, p, 'prev').deals : null, 'up')) : met('нет данных', 'сделки', 'считаются только за 7' + nb + 'дней и месяц', null, true));
    return g;
  }
  function dirRows(p) {
    var ul = el('ul', 'rows dirs');
    bdirs().forEach(function (d) {
      var a = vals(d, p, 'cur'), b = vals(d, p, 'prev') || {}, st = D.ov && D.ov[d] ? D.ov[d].st : null, bt = el('button', 'row'), t = el('div', 't'), nm = el('b', '', d);
      if (st) nm.appendChild(el('span', 'tag ' + st[0], st[1]));
      add(t, nm, el('span', '', usd0(a.spend) + ' · ' + plural(a.leads, LD) + (a.leads ? ' · ' + usd1(a.spend / a.leads) + ' за заявку' : '')));
      bt.type = 'button'; bt.addEventListener('click', function () { S.cmon = null; S.pmon = null; set('dir', d); window.scrollTo(0, 0); });
      add(ul, add(el('li'), add(bt, t, add(el('div', 'v'), el('b', '', num(a.quals)), el('span', '', 'квалы'), delta(a.quals, b.quals, 'up')))));
    });
    var x = ndSpend(p, 'cur'), y = ndSpend(p, 'prev');
    if (x > 0 || y > 0) add(ul, add(el('li', 'nd'), add(el('div', 't'), el('b', '', 'Без продукта'), el('span', '', 'Кампании кабинета, в' + nb + 'названии которых нет продукта. Заявок в' + nb + 'формах продуктов не' + nb + 'дают.')),
      add(el('div', 'v'), el('b', '', usd1(x)), el('span', '', 'расход'), delta(x, y, 'flat'))));
    return add(card(), ul);
  }
  /* бюджеты месяца по продуктам (задача 1б): план из D.budgets, факт — расход кабинета из того же набора */
  function buds() { return (D.budgets || []).filter(function (r) { return inBrand(r.dir); }); }
  function budgets() {
    var T = D.through, L = buds(), c = card(), ul = el('ul', 'rows bud'), sum = 0, nsum = 0, out = [], w0 = winStart();
    L.forEach(function (r) {
      var known = D.dirs.indexOf(r.dir) >= 0, li = el('li'), t = el('div', 't'), v = el('div', 'v'), nm = el('b', '', r.dir), fact = null, line;
      var started = !!r.from && T >= r.from, same = r.to.slice(0, 7) === T.slice(0, 7);
      var mo = known && same && D.ov && D.ov[r.dir] ? D.ov[r.dir].month.cur[0] : null;
      if (known && started && r.from >= w0) fact = sumDays(r.dir, r.from, T < r.to ? T : r.to)[0];
      if (!r.from) nm.appendChild(el('span', 'tag warn', r.total ? (r.term ? 'старт уточняется' : 'старт не назначен') : r.term || 'не в' + nb + 'этом месяце'));
      else if (!started) nm.appendChild(el('span', 'tag', 'старт ' + dm(r.from)));
      else if (T > r.to) nm.appendChild(el('span', 'tag', 'период закончен'));
      else if (known && D.tlast && !sumDays(r.dir, D.periods.week.cur[0], T)[0] && !(D.today && D.today[r.dir] && D.today[r.dir][0])) nm.appendChild(el('span', 'tag warn', 'реклама на' + nb + 'паузе'));
      else nm.appendChild(el('span', 'tag ok', 'идёт'));
      line = r.from ? span([r.from, r.to]) + ',' + nb + plural(daysBetween(r.from, r.to) + 1, ['день', 'дня', 'дней']) : (r.total && r.term ? r.term.charAt(0).toUpperCase() + r.term.slice(1) : '');
      add(t, nm, line ? el('span', '', line) : null, r.per_day ? el('span', '', usd0(r.per_day) + nb + 'в' + nb + 'день') : null, r.goal ? el('span', 'goal', 'Цель: ' + r.goal) : null);
      if (ok(fact)) { var tr = el('div', 'ln' + (fact > r.budget ? ' over' : '')), f = el('i'); f.style.width = Math.min(100, Math.round(fact * 100 / r.budget)) + '%'; add(t, add(tr, f)); }
      if (ok(mo) && mo > 0 && (!ok(fact) || Math.round(mo) !== Math.round(fact))) add(t, el('span', 'was', 'Расход кабинета с' + nb + '01.' + T.slice(5, 7) + ' по' + nb + dm(T) + nb + '—' + nb + usd0(mo) + (r.from ? ', вместе с' + nb + 'днями до начала плана.' : '.')));
      add(v, el('b', '', r.budget > 0 ? usd0(r.budget) : '—'), el('span', '', !(r.budget > 0) ? 'бюджет не' + nb + 'назначен' : ok(fact) ? 'потрачено ' + usd0(fact) : r.from && !started ? 'расхода по плану ещё нет' : known ? 'план не запущен' : 'расхода нет'));
      if (r.total) { sum += r.budget; nsum++; } else out.push(r.dir);
      add(ul, add(li, t, v));
    });
    if (!L.length) return add(c, el('p', 'empty', 'Бюджеты на месяц в' + nb + 'наборе не заданы.'));
    if (nsum > 1) add(ul, add(el('li', 'sum'), add(el('div', 't'), el('b', '', 'Итого на ' + mname(L[0].to)), el('span', '', plural(nsum, ['продукт', 'продукта', 'продуктов']) + ', разбивка выше' + (out.length ? (out.length > 1 ? '. Без строк «' : '. Без строки «') + out.join('», «') + '»' : ''))), add(el('div', 'v'), el('b', '', usd0(sum)))));
    return add(c, ul);
  }
  /* ---------- Сегодня: пульт по одобренному макету (24.12.2026). Только цифры сервера; чего нет — «нет данных». ---------- */
  var ND = 'нет данных';
  var WDN = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
  var TICON = {
    spend: ['#f5c451', [['circle', { cx: 42, cy: 42, r: 30, 'stroke-dasharray': '3 6', opacity: .6 }], ['path', { d: 'M52 31c-3-5-20-6-20 3 0 10 21 6 21 16 0 9-18 9-22 2M42 22v40' }]], [[42, 12, 4], [69, 55, 3], [17, 58, 3]]],
    leads: ['#7dd3c8', [['circle', { cx: 42, cy: 30, r: 12 }], ['path', { d: 'M18 68c2-17 12-22 24-22s22 5 24 22' }], ['path', { d: 'M31 25 14 16M53 26l19-8', 'stroke-dasharray': '3 5', opacity: .6 }]], [[14, 16, 4], [72, 18, 3], [18, 68, 3], [66, 68, 3]]],
    quals: ['#9fb4ff', [['path', { d: 'm42 12 9 20 21 2-16 15 5 22-19-12-19 12 5-22-16-15 21-2z' }]], [[42, 12, 4], [72, 34, 3], [12, 34, 3], [61, 71, 3], [23, 71, 3]]] };
  function glyph(k) {
    var d = TICON[k], s = document.createElementNS(SVG, 'svg');
    function mk(tag, at, to) { var e = document.createElementNS(SVG, tag); for (var n in at) e.setAttribute(n, at[n]); to.appendChild(e); return e; }
    s.setAttribute('viewBox', '0 0 84 84'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', d[0]); s.setAttribute('stroke-width', '2'); s.setAttribute('aria-hidden', 'true');
    d[1].forEach(function (x) { mk(x[0], x[1], s); });
    var g = mk('g', { fill: d[0], stroke: 'none' }, s);
    d[2].forEach(function (x) { mk('circle', { cx: x[0], cy: x[1], r: x[2] }, g); });
    return s;
  }
  function dlong(s) { return +s.slice(8, 10) + nb + MONG[+s.slice(5, 7) - 1]; }
  function kcard(icon, label, value, note, subs) {
    var c = el('div', 'dc k'), top = el('div');
    add(top, el('span', 'l', label), el('b', 'v' + (value === '—' ? ' none' : ''), value), note ? el('span', 'cmp', note) : null);
    add(c, top, glyph(icon));
    subs.forEach(function (x) { add(c, add(el('div', 'sub'), el('span', '', x[0]), el('b', '', x[1]))); });
    return c;
  }
  function todayCards(dir, live) {
    var a = null, w = { kind: 'week', cur: D.periods.week.cur, prev: D.periods.week.prev }, wk = vals(dir, w, 'cur');
    if (live) {
      a = [0, 0, 0, 0, 0];
      (isAll(dir) ? bdirs() : [dir]).forEach(function (d) { var x = D.today[d]; if (x) for (var i = 0; i < 5; i++) a[i] += x[i]; });
      if (isAll(dir) && nd() && ok(nd().today)) a[0] += nd().today;
    }
    // Реклама стоит: за сегодня и за 7 дней нет ни расхода, ни заявок — вместо ряда нулей одна строка с днём последнего расхода из выгрузки.
    if ((!a || (!a[0] && !a[1])) && !wk.spend && !wk.leads && D.tlast) {
      var last = '';
      (isAll(dir) ? bdirs() : [dir]).forEach(function (d) { if (D.tlast[d] > last) last = D.tlast[d]; });
      if (isAll(dir) && nd() && nd().last > last) last = nd().last;
      if (last) return [add(el('div', 'dc s3 idle'), el('p', 'big', 'Реклама сейчас не' + nb + 'идёт'), el('p', '', 'Последний расход: ' + dlong(last) + '.'))];
    }
    // «Вчера на это время» — снимок сбора сутки назад (tprev). Нет снимка по каждому направлению — строки нет.
    var y = null, P = D.tprev, L = isAll(dir) ? bdirs() : [dir];
    if (a && P && L.every(function (d) { return P[d] && P[d].length === 5; })) {
      y = [0, 0, 0, 0, 0]; L.forEach(function (d) { for (var i = 0; i < 5; i++) y[i] += P[d][i]; });
      if (isAll(dir) && nd()) { if (ok(nd().tprev)) y[0] += nd().tprev; else y = null; }
    }
    var no = a ? '' : 'сегодня ещё не собрано', week = 'За 7 дней по ' + dm(w.cur[1]), was = function (i, f) { return y ? 'вчера на это время: ' + f(y[i]) : no; };
    return [
      kcard('spend', 'Потратили на' + nb + 'рекламу', a ? usd0(a[0]) : '—', was(0, usd0), [[week, usd0(wk.spend)]]),
      kcard('leads', 'Лиды', a ? num(a[1]) : '—', was(1, num), [['Цена лида', a && a[1] ? usd1(a[0] / a[1]) : '—'], ['Без итога звонка', a ? num(a[4]) : '—']]),
      kcard('quals', 'Квалы', a ? num(a[2]) : '—', was(2, num), [['Цена квала', a && a[2] ? usd1(a[0] / a[2]) : '—']])];
  }
  function funnel(dir) {
    var w = D.periods.week, x = vals(dir, { kind: 'week', cur: w.cur, prev: w.prev }, 'cur'), c = el('div', 'dc fn'), box = el('div', 'fun');
    // Показы и «дозвонились» за те же 7 дней (t7). Охват по продуктам не складывается, поэтому показы, а не люди.
    var T = D.t7, L = isAll(dir) ? bdirs() : [dir], imp = null, reached = null;
    if (T && L.every(function (d) { return T[d] && ok(T[d].imp) && ok(T[d].reached); })) {
      imp = 0; reached = 0; L.forEach(function (d) { imp += T[d].imp; reached += T[d].reached; });
      if (isAll(dir) && nd() && ok(nd().imp7)) imp += nd().imp7;
    }
    var h = el('h3', '', 'Воронка до' + nb + 'оплаты'); h.appendChild(el('small', '', 'За 7 дней, ' + span(w.cur) + '.' + (!imp ? '' : ' Показов рекламы: ' + num(imp) + '.')));
    [['Заявка', x.leads], ['Дозвонились', reached], ['Квал', x.quals], ['Сделка', x.deals], ['Оплата', null]].forEach(function (s) {
      var has = ok(s[1]), r = el('div', 'fr' + (has ? '' : ' nd')), t = el('div', 't');
      if (!has && s[0] !== 'Оплата') return;
      if (has && s[1] > 0) { var i = el('i'); i.style.width = Math.max(1, Math.min(100, Math.round(s[1] * 100 / (x.leads || 1)))) + '%'; t.appendChild(i); }
      add(box, add(r, el('span', '', s[0]), t, el('b', '', has ? num(s[1]) : ND)));
    });
    return add(c, h, box);
  }
  // Где теряем: разрыв воронки за текущий месяц, как его посчитал сервер. По нескольким продуктам не складываем.
  function losing(dir) {
    var c = el('div', 'dc lose'), L = [];
    (isAll(dir) ? bdirs() : [dir]).forEach(function (d) { var rows = D.chain && D.chain[d]; if (rows && rows.length && D.steps) L.push([d, rows[rows.length - 1]]); });
    var W = waitRows(dir);
    if (!L.length && !W) return null;
    add(c, el('h3', '', L.length ? 'Где теряем больше всего' : 'Скорость первого ответа'));
    if (L.length) {
      var mon = L[0][1].period, OPEN = ' Месяц ещё идёт: часть заявок в' + nb + 'работе, цифры изменятся.', open = L.some(function (x) { return x[1].open; });
      var why = function (r) { return String(r.why).replace(' Месяц ещё идёт: часть заявок в работе, цифры изменятся.', ''); };
      if (L.length > 1 && L.some(function (x) { return x[1].weak >= 0; })) L = L.filter(function (x) { return x[1].weak >= 0; });
      var step = function (r) { return r.weak < 0 ? 'Явного разрыва нет' : 'Шаг «' + D.steps[r.weak] + '»'; };
      if (L.some(function (x) { return x[1].weak >= 0; })) c.className += ' hot';
      if (L.length === 1) add(c, el('p', 'big', step(L[0][1])), el('p', 'why1', (L[0][0] !== dir ? L[0][0] + '. ' : '') + why(L[0][1])));
      else L.forEach(function (x) { add(c, add(el('div', 'why1'), el('b', '', x[0] + ': ' + step(x[1]).replace('Явного', 'явного').replace('Шаг', 'шаг')), el('span', '', why(x[1])))); });
      add(c, el('p', 'why1', 'Считается за ' + mname(mon) + ', не за 7' + nb + 'дней.' + (open ? OPEN : '')));
    }
    return add(c, W);
  }
  // Ждут дольше нормы и время до первой отметки: приходит только владельцу (R.owner.wait), нормы есть у Mertech и Logus.
  function waitRows(dir) {
    var O = R.owner && R.owner.wait, L = [];
    if (!O) return null;
    (isAll(dir) ? bdirs() : [dir]).forEach(function (d) { if (O[d] && ok(O[d].norm) && ok(O[d].late)) L.push([d, O[d]]); });
    if (L.length !== 1) return null;
    var x = L[0][1], box = el('div', 'norm'), nm = isAll(dir) ? ' ' + L[0][0].replace(' HMS', '') : '';
    if (x.away && !x.late) add(box, add(el('div', 'nfull'), el('span', '', 'Первый ответ' + nm + ', норма ' + x.norm + nb + 'мин'), el('b', 'late', 'Менеджер на' + nb + 'паузе с' + nb + dlong(x.away))));
    else add(box, add(el('div'), el('span', '', 'Ждут дольше нормы' + nm + ', ' + x.norm + nb + 'мин'), el('b', x.late ? 'late' : '', num(x.late))));
    if (ok(x.med)) add(box, add(el('div'), el('span', '', 'До первой отметки менеджера, медиана за 7' + nb + 'дней'), el('b', x.med > x.norm ? 'late' : '', num(x.med) + nb + 'мин')));
    return box;
  }
  // Кто чем занят: только маркетинг и разработка, без сроков и без отдела продаж. Кто не попал в список — не показывается.
  var TEAMS = [['Руслан', /руслан/i], ['Алиса', /алиса/i], ['Разработка', /разработ/i], ['Маркетинг', /маркет|реклам|креатив|контент|аналит|леон|(^|[^a-z])pm([^a-z]|$)/i]];
  function busy() {
    var J = R.journal, c = el('div', 'dc s3'), g = el('div', 'busy'), mine = S.brand === 'Mertech' ? /mertech/i : /sbg|logus|r-keeper|set retail/i;
    add(c, el('h3', '', 'Кто чем занят'));
    if (!J) return null;
    var one = bdirs().length < 2;
    var by = TEAMS.map(function () { return []; });
    (J.work || []).forEach(function (r) {
      if (!mine.test(String(r.dir))) return;
      for (var i = 0; i < TEAMS.length; i++) if (TEAMS[i][1].test(String(r.who))) { by[i].push(r); return; }
    });
    TEAMS.forEach(function (t, i) {
      if (i === 3 && !by[i].length) return;
      var ul = el('ul');
      by[i].slice(0, 4).forEach(function (r) { add(ul, add(el('li'), el('span', '', r.task), one ? null : el('small', '', r.dir))); });
      add(g, add(el('div'), el('h4', '', t[0]), by[i].length ? ul : el('p', 'empty', 'задач в журнале нет'),
        by[i].length > 4 ? el('p', 'empty', 'и ещё ' + (by[i].length - 4) + ', все в разделе «Продажи»') : null));
    });
    return add(c, g);
  }
  function today(dir) {
    var up = D.updated || '', now = new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10), live = !!D.today && up.slice(0, 10) === now;
    var day = new Date(now + 'T00:00:00Z'), s = el('section'), head = el('div', 'head'), grid = el('div', 'dg');
    s.id = 's-today';
    add(head, el('h2', '', 'Сегодня'), el('p', '', WDN[day.getUTCDay()] + ', ' + day.getUTCDate() + nb + MONG[day.getUTCMonth()] + '. ' +
      (live ? 'Данные на' + nb + up.slice(11, 16) + '.' : 'Сегодняшние цифры ещё не собраны.')));
    var cards = todayCards(dir, live), lo = losing(dir), w7 = vals(dir, { kind: 'week', cur: D.periods.week.cur, prev: D.periods.week.prev }, 'cur');
    // Реклама стоит и за 7 дней ни одной заявки — воронка из нулей не нужна; появится заявка — вернётся.
    var fu = cards.length === 1 && !w7.leads ? null : funnel(dir);
    cards.forEach(function (c) { grid.appendChild(c); });
    if (fu) fu.className += lo ? ' s2' : ' s3'; else if (lo) lo.className += ' s3';
    add(grid, fu, lo, busy());
    return add(s, head, grid, el('p', 'note', 'День ещё идёт: цифры за сегодня неполные и в периоды ниже не входят. Обновляется каждые 30 минут.'));
  }
  function vHome(v, p) {
    var al = (D.alerts || []).filter(function (a) { return inBrand(a.dir); }), BL = buds(), many = bdirs().length > 1, all = isAll(S.dir), mT = MONG[+D.through.slice(5, 7) - 1];
    var sDrops = add(sec('s-drops', 'Проседает' + (al.length ? ' · ' + al.length : '')), drops(al, 3));
    var sBud = BL.length ? add(sec('s-bud', 'Бюджет ' + S.brand + ' на ' + mname(BL[0].to) + (many ? ' · план по продуктам' : '')), budgets(), BL.every(function (r) { return r.to.slice(0, 7) > D.through.slice(0, 7); }) ? el('p', 'small', 'До конца ' + mT + ' рекламу по' + nb + 'плану не' + nb + 'запускаем: съёмка и' + nb + 'подготовка. План ' + mT + nb + '—' + nb + '0' + nb + '$, реклама с' + nb + MONG[+BL[0].to.slice(5, 7) - 1] + '.') : null, el('p', 'small', 'План утверждает Руслан. Факт — расход рекламного кабинета Meta за дни плана, по' + nb + dm(D.through) + ' включительно.')) : null;
    add(v, today(S.dir));
    if (all) {
      add(v, add(sec('s-num', S.dir + ' · цифры периода'), numbers(S.dir, p, false)),
        add(sec('s-main', 'Продукты ' + S.brand), dirRows(p), el('p', 'small', '«' + S.dir + '» — сумма этих строк. Нажмите на продукт, чтобы открыть его план и воронку.')),
        sDrops, sBud);
      return [['s-today', 'Сегодня'], ['s-num', 'Цифры'], ['s-main', 'Продукты'], ['s-drops', 'Проседает'], BL.length ? ['s-bud', 'Бюджет'] : null];
    }
    add(v, add(sec('s-main', 'Главный показатель'), hero(S.dir)), sDrops, sBud,
      add(sec('s-num', S.dir + ' · цифры периода'), numbers(S.dir, p, false)),
      many ? add(sec('s-dirs', 'Продукты ' + S.brand), dirRows(p), el('p', 'small', 'Каждый продукт считается отдельно, сумма — в' + nb + '«' + allKey(S.brand) + '». Нажмите на строку, чтобы открыть продукт.')) : null);
    return [['s-today', 'Сегодня'], ['s-main', 'Главное'], ['s-drops', 'Проседает'], BL.length ? ['s-bud', 'Бюджет'] : null, ['s-num', 'Цифры'], many ? ['s-dirs', 'Продукты'] : null];
  }

  /* ---------- Реклама ---------- */
  function daysChart(dir, p) {
    var T = D.through, map = {}, days = [], mx = 1, c = card(), w = el('div', 'bars');
    (D.day[dir] || []).forEach(function (r) { map[r[0]] = r; });
    for (var i = 27; i >= 0; i--) days.push(addDays(T, -i));
    days.forEach(function (d) { if (map[d] && map[d][2] > mx) mx = map[d][2]; });
    days.forEach(function (d) {
      var r = map[d], n = r ? r[2] : 0, q = r ? Math.min(r[3], n) : 0, col = el('div', (d >= p.cur[0] && d <= p.cur[1] ? 'in' : '') + (n ? '' : ' z')), a = el('i'), b = el('i', 'q');
      col.title = dm(d) + ': ' + plural(n, LD) + ', ' + plural(q, QV);
      if (n) { a.style.height = Math.round((n - q) * 100 / mx) + '%'; b.style.height = Math.round(q * 100 / mx) + '%'; add(col, a, q ? b : null); } else col.appendChild(a);
      w.appendChild(col);
    });
    var lg = el('div', 'legend');
    add(lg, add(el('span'), el('i'), document.createTextNode('заявки')), add(el('span'), el('i', 'q'), document.createTextNode('из них квалы')), el('span', '', 'ярче — выбранный период'));
    return add(c, w, add(el('div', 'axis'), el('span', '', dm(days[0])), el('span', '', 'максимум за день: ' + mx), el('span', '', dm(T))), lg);
  }
  function products(dir) {
    var P = D.prod && D.prod[dir], c = card();
    if (!P || !P.rows.length) return add(c, el('p', 'empty', 'По этому направлению рекламы по товарам в' + nb + 'наборе нет.'));
    if (!S.pmon || P.months.indexOf(S.pmon) < 0) S.pmon = P.months[P.months.length - 1];
    var sg = el('div', 'seg'), ul = el('ul', 'rows'), ms = 0, ml = 0;
    P.months.forEach(function (m) { var b = el('button', '', mname(m, true)); b.type = 'button'; b.setAttribute('aria-pressed', String(m === S.pmon)); b.addEventListener('click', function () { set('pmon', m); }); sg.appendChild(b); });
    P.rows.forEach(function (r) {
      var q = r[1][S.pmon];
      if (q) { ms += q[0]; ml += q[1]; }
      add(ul, add(el('li', q ? '' : 'off'), add(el('div', 't'), el('b', '', r[0]), el('span', '', !q ? 'не было в' + nb + 'рекламе' : q[2] ? 'реклама на звонок' : q[1] ? plural(q[1], LD) + ' · ' + usd1(q[0] / q[1]) + ' за заявку' : 'заявок нет')),
        add(el('div', 'v'), el('b', '', q ? usd0(q[0]) : '—'))));
    });
    add(ul, add(el('li', 'sum'), add(el('div', 't'), el('b', '', 'Итого за ' + mname(S.pmon)), el('span', '', ms ? (ml ? plural(ml, LD) + ' · ' + usd1(ms / ml) + ' за заявку' : 'заявок в' + nb + 'форме нет') : 'рекламы не было')), add(el('div', 'v'), el('b', '', ms ? usd0(ms) : '—'))));
    var tb = el('table', 'ptab'), hr = el('tr'); hr.appendChild(el('th', '', 'Товар или модуль'));
    P.months.forEach(function (m) { hr.appendChild(el('th', '', mname(m, true))); }); tb.appendChild(hr);
    P.rows.forEach(function (r) {
      var tr = el('tr'); tr.appendChild(el('td', '', r[0]));
      P.months.forEach(function (m) { var q = r[1][m], td = el('td', q ? '' : 'off'); add(td, el('b', '', q ? usd0(q[0]) : '—'), el('span', '', !q ? 'не было в' + nb + 'рекламе' : q[2] ? 'реклама на звонок' : q[1] ? plural(q[1], LD) + ' · ' + usd1(q[0] / q[1]) : 'заявок нет')); tr.appendChild(td); });
      tb.appendChild(tr);
    });
    return add(c, add(el('div', 'narrow'), sg, ul), add(el('div', 'wide'), tb), el('p', 'small', 'Товар определяется по названию кампании, группы и объявления. Заявки — по кабинету Meta, с Битриксом могут расходиться на единицы. Данные по ' + dmy(P.until) + '.'));
  }
  function vAds(v, p) {
    add(v, add(sec('s-sum', S.dir + ' · итог периода'), numbers(S.dir, p, false)),
      add(sec('s-days', 'Заявки по дням · 4' + nb + 'недели'), daysChart(S.dir, p)),
      add(sec('s-prod', 'Товары и модули по месяцам'), isAll(S.dir) ? pickHint('Реклама по товарам и модулям') : products(S.dir)),
      bdirs().length > 1 ? add(sec('s-dirs', 'Продукты ' + S.brand + ' за период'), dirRows(p)) : null);
    return [['s-sum', 'Итог'], ['s-days', 'По дням'], ['s-prod', 'Товары'], bdirs().length > 1 ? ['s-dirs', 'Продукты'] : null];
  }

  /* ---------- Продажи ---------- */
  function chain(dir) {
    var rows = D.chain && D.chain[dir], c = card();
    if (!rows || !rows.length || !D.steps) return add(c, el('p', 'empty', 'Воронка сегодня утром не собралась.'));
    if (!S.cmon || !rows.some(function (r) { return r.period === S.cmon; })) S.cmon = rows[rows.length - 1].period;
    var sg = el('div', 'seg'), r = rows.filter(function (x) { return x.period === S.cmon; })[0], st = r.steps, base = st[1] || 1, ul = el('ul', 'chain');
    rows.forEach(function (x) { var b = el('button', '', mname(x.period, true) + (x.open ? ', по' + nb + dm(D.through) : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(x.period === S.cmon)); b.addEventListener('click', function () { set('cmon', x.period); }); sg.appendChild(b); });
    st.forEach(function (n, i) {
      if (i === 0) return;
      var li = el('li', (i === r.weak ? 'weak' : '') + (n === null ? ' none' : '')), bar = el('div', 'bar'), f = el('i'), sub = '';
      if (n !== null) { f.style.width = Math.min(100, Math.round(n * 100 / base)) + '%'; bar.appendChild(f); }
      if (i === 1 && n) sub = usd0(st[0]) + ' расхода · ' + usd1(st[0] / n) + ' за заявку';
      else if (i > 1 && n !== null && st[i - 1]) sub = (i === r.weak ? 'рвётся здесь · ' : '') + Math.round(n * 100 / st[i - 1]) + nb + '% от шага выше' + (i === 4 && n ? ' · ' + usd1(st[0] / n) + ' за квал' : '');
      else if (i === r.weak) sub = 'рвётся здесь';
      add(ul, add(li, add(el('div', 'hd'), el('span', '', D.steps[i]), el('b', '', n === null ? 'нет данных' : num(n))), n === null ? null : bar, sub ? el('span', 'sub', sub) : null));
    });
    return add(c, sg, ul, add(el('div', 'why'), el('b', '', r.weak < 0 ? 'Где рвётся: ' : 'Где рвётся — ' + D.steps[r.weak].toLowerCase().replace('кп,', 'КП,') + '. '), document.createTextNode(r.why)));
  }
  function managers() {
    var O = R.owner || {}, split = (O.managers || []).some(function (m) { return m.brand; }), ms = (O.managers || []).filter(function (m) { return !m.brand || m.brand === S.brand; }), months = [], w = el('div', 'mgrs');
    (O.managers || []).forEach(function (m) { if (months.indexOf(m.period) < 0) months.push(m.period); });
    ms.forEach(function (m) { if (months.indexOf(m.period) < 0) months.push(m.period); });
    months.sort(); var mon = months[months.length - 1];
    if (!mon) return add(card(), el('p', 'empty', 'Данных по менеджерам пока нет.'));
    var mEnd = addDays(addDays(mon + '-28', 4).slice(0, 8) + '01', -1), ab = (O.absences || []).filter(function (x) { return x.from.slice(0, 7) <= mon && x.to.slice(0, 7) >= mon; });
    function absDays(name) { var n = 0; ab.forEach(function (x) { if (x.who !== name) return; var a = x.from.slice(0, 10) < mon + '-01' ? mon + '-01' : x.from.slice(0, 10), b = x.to.slice(0, 10) > mEnd ? mEnd : x.to.slice(0, 10); n += daysBetween(a, b) + 1; }); return n; }
    ms.filter(function (m) { return m.period === mon && (!S.mgr || m.name === S.mgr); }).sort(function (a, b) { return b.leads - a.leads; }).forEach(function (m) {
      var c = card(), g = el('div', 'mg'), ad = absDays(m.name);
      function cell(v, n) { return add(el('div'), el('b', '', v), el('span', '', n)); }
      add(g, cell(num(m.leads), 'заявок'), cell(num(m.qual), 'квалов'), cell(num(m.no_result), 'без итога'),
        cell(num(m.no_result_old), 'без итога дольше 2' + nb + 'дней'), cell(ok(m.speed_h) ? String(m.speed_h).replace('.', ',') + nb + 'ч' : '—', 'до первого ответа'), cell(m.speed_n ? m.in_60 + ' из ' + m.speed_n : '—', 'ответ за час'));
      add(w, add(c, add(el('div', 'mgh'), el('b', '', m.name), ad ? el('span', '', 'отсутствовал ' + plural(ad, ['день', 'дня', 'дней'])) : null), g));
    });
    if (!w.children.length) add(w, add(card(), el('p', 'empty', (S.mgr ? 'У этого менеджера заявок ' : 'Заявок ') + S.brand + ' за ' + mname(mon) + ' нет.')));
    add(w, el('p', 'small', 'За ' + mname(mon) + nb + mon.slice(0, 4) + '. ' + (split ? 'Только заявки ' + S.brand + ': бренды не' + nb + 'смешиваются.' : 'Менеджеры показаны по' + nb + 'SBG и' + nb + 'Mertech вместе.') + ' Виден только владельцу. Сначала смотрите отсутствия: «без итога» у человека, которого не было на месте, — не его недоработка.'));
    return w;
  }
  function tasks(dir) {
    var J = R.journal, c = card();
    if (!J) return add(c, el('p', 'empty', 'Журнал появится после утреннего обновления.'));
    var keys = isAll(dir) ? [S.brand].concat(bdirs().map(function (d) { return d.split(' ')[0]; })) : [dir.split(' ')[0]], w = J.work.filter(function (r) { return keys.some(function (k) { return String(r.dir).indexOf(k) >= 0; }); }), ul = el('ul', 'jl');
    w.forEach(function (r) { add(ul, add(el('li'), el('b', '', r.task), el('span', '', r.who + (r.due && r.due !== '—' ? ' · срок: ' + r.due : '')), r.state ? el('span', '', r.state) : null)); });
    if (!w.length) return add(c, el('p', 'empty', 'По этому направлению задач в' + nb + 'работе нет. Всего в' + nb + 'журнале: в' + nb + 'работе ' + J.work.length + ', закрыто ' + J.done.length + '.'));
    return add(c, ul);
  }
  function vSales(v, p) {
    var own = R.user.role === 'owner', key = S.dir, all = isAll(key), al = (D.alerts || []).filter(function (a) { return all ? inBrand(a.dir) : a.dir === key; });
    add(v, add(sec('s-chain', S.dir + ' · от заявки до продажи'), all ? pickHint('Воронка от заявки до продажи') : chain(S.dir)),
      add(sec('s-stuck', 'Где стоит' + (al.length ? ' · ' + al.length : '')), drops(al, 5)),
      add(sec('s-work', S.dir + ' · обработка за период'), numbers(S.dir, p, true)),
      own ? add(sec('s-mgr', 'Менеджеры'), managers()) : null,
      add(sec('s-task', 'Задачи в работе'), tasks(S.dir)));
    return [['s-chain', 'Воронка'], ['s-stuck', 'Где стоит'], ['s-work', 'Обработка'], own ? ['s-mgr', 'Менеджеры'] : null, ['s-task', 'Задачи']];
  }

  /* ---------- Сайт и контент ---------- */
  function vSite(v, p) {
    var L = sites();
    if (!L.length) { add(v, add(sec('s-site'), add(card(), el('p', 'empty', 'Данных по сайту в' + nb + 'наборе пока нет.')))); return [['s-site', 'Сайт']]; }
    if (!L.some(function (x) { return x.site === S.site; })) S.site = L[0].site;
    var r = L.filter(function (x) { return x.site === S.site; })[0], g = p.kind === 'month' ? 'month' : 'week', s1 = sec('s-site', r.site + ' · ' + (g === 'month' ? 'месяц' : '7' + nb + 'дней'));
    if (!r.week) add(s1, add(card(), el('p', 'empty', 'Цифр по этому сайту пока нет: доступ для дашборда ещё не открыт. Как только его дадут, блок заполнится сам.')));
    else {
      var a = r[g].cur, b = r[g].prev, gr = el('div', 'grid');
      add(gr, met(num(a[0]), 'визиты', 'Яндекс Метрика', delta(a[0], b[0], 'up')), met(num(a[1]), 'заявки с сайта', 'цель «' + r.lead_goal + '»', delta(a[1], b[1], 'up')),
        met(a[0] ? (a[1] * 100 / a[0]).toFixed(1).replace('.', ',') : '—', 'заявок на 100' + nb + 'визитов', 'заявки ÷ визиты × 100', delta(div(a[1], a[0]), div(b[1], b[0]), 'up')));
      add(s1, gr);
      if (p.kind !== 'week' && p.kind !== 'month') add(s1, el('p', 'small', 'По сайту в' + nb + 'наборе есть только 7' + nb + 'дней и месяц, поэтому здесь показаны последние 7' + nb + 'дней (' + span(D.periods.week.cur) + ').'));
      var ul = el('ul', 'rows');
      a[2].forEach(function (x) {
        add(ul, add(el('li', x[2] ? '' : 'off'), add(el('div', 't'), el('b', '', x[0] === 'не определён' ? 'Источник не определён' : x[0]), el('span', '', plural(x[1], ['визит', 'визита', 'визитов']) + ' · ' + (x[1] * 100 / (a[0] || 1) < 1 ? 'меньше 1' : Math.round(x[1] * 100 / (a[0] || 1))) + nb + '% всех')),
          add(el('div', 'v'), el('b', '', x[2] ? num(x[2]) : 'нет'), el('span', '', x[2] ? 'заявок' : 'заявок'))));
      });
      add(v, s1, add(sec('s-src', 'Откуда пришли и кто оставил заявку'), add(card(), a[2].length ? ul : el('p', 'empty', 'За этот отрезок визитов не было.'))));
    }
    if (!r.week) v.appendChild(s1);
    var s3 = sec('s-ctx', 'Контекстная реклама · Google Ads'), w = (r.wait || []), wl = el('ul', 'jl');
    if (r.ads) {
      var q = r.ads[g].cur, h = r.ads[g].prev, cur = nb + r.ads.currency, ag = el('div', 'grid');
      var money = function (n) { return (n >= 100 ? num(n) : n.toFixed(2).replace('.', ',')) + cur; };
      add(ag, met(money(q[0]), 'расход', 'кабинет Google Ads', delta(q[0], h[0], 'flat')), met(num(q[2]), 'клики', 'из ' + num(q[1]) + ' показов', delta(q[2], h[2], 'up')),
        met(q[2] ? money(q[0] / q[2]) : '—', 'цена клика', 'расход ÷ клики', delta(div(q[0], q[2]), div(h[0], h[2]), 'down')), met(String(q[3]).replace('.', ','), 'конверсии', 'засчитал сам кабинет', delta(q[3], h[3], 'up')));
      s3.appendChild(ag);
    } else { w.forEach(function (x) { add(wl, add(el('li'), el('b', '', x))); }); add(s3, add(card(), el('p', 'empty', 'Ещё не подключено. Появится здесь же, как только дадут доступ:'), w.length ? wl : null)); wl.style.marginTop = '10px'; }
    add(v, s3);
    return [['s-site', 'Сайт'], r.week ? ['s-src', 'Источники'] : null, ['s-ctx', 'Контекст']];
  }

  /* ---------- Контент: Telegram и Instagram своих каналов (ТЗ PM 21.12.2026) ---------- */
  var WD = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
  var PV = ['просмотр', 'просмотра', 'просмотров'], PST = ['пост', 'поста', 'постов'];
  function postList(title, list, max, metric) {
    if (!list.length) return null;
    var box = el('div'), ul = el('ul', 'rows posts');
    list.forEach(function (x) {
      var a = el('a', '', x[1]), bar = el('span', 'pbar'), fill = el('i');
      a.href = x[4]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      fill.style.width = ok(x[2]) && max ? Math.max(2, Math.round(x[2] * 100 / max)) + '%' : '0';
      add(ul, add(el('li', x[6] ? 'fresh' : ''), add(el('div', 't'), a, el('span', '', dm(x[0]) + ', ' + x[5] + (x[3] ? ', реакций ' + num(x[3]) : '') + (x[6] ? ', ещё набирает' : ''))),
        add(el('div', 'v'), el('b', '', ok(x[2]) ? num(x[2]) : 'нет данных'), el('span', '', metric)), add(bar, fill)));
    });
    return add(box, el('h3', 'lst', title), ul);
  }
  function groupRows(list, name) {
    var ul = el('ul', 'rows'), max = list[0][2] || 1;
    list.forEach(function (x) {
      var bar = el('span', 'pbar'), fill = el('i'); fill.style.width = Math.max(2, Math.round(x[2] * 100 / max)) + '%';
      add(ul, add(el('li', 'posts-g'), add(el('div', 't'), el('b', '', name(x[0])), el('span', '', plural(x[1], PST))), add(el('div', 'v'), el('b', '', num(x[2])), el('span', '', 'в' + nb + 'среднем')), add(bar, fill)));
    });
    return ul;
  }
  function vNet(v, n, key, title, g, gname, tail) {
    var id = 's-' + key, s1 = sec(id, title + ' · ' + gname), out = [[id, title]];
    if (!n || n.wait) {
      add(v, add(s1, add(card(), el('p', 'empty', 'Нет данных: ' + (n ? n.wait : 'площадка в' + nb + 'набор не попала') + '. Цифры появятся здесь сами, как только сбор пройдёт.'))));
      return out;
    }
    var a = n[g].cur, b = n[g].prev, gr = el('div', 'grid'), ds = n.dsubs[g], link = el('a', 'chan', (key === 'ig' ? '@' : 't.me/') + n.name);
    link.href = n.link; link.target = '_blank'; link.rel = 'noopener noreferrer';
    var dsub = ok(ds) ? el('span', 'dl' + (ds > 0 ? ' good' : ds < 0 ? ' bad' : ''), ds ? (ds > 0 ? '▲ +' : '▼ −') + num(Math.abs(ds)) + nb + 'за' + nb + (g === 'month' ? 'месяц' : '7' + nb + 'дней') : 'без изменений')
      : el('span', 'dl', n.since ? 'история с' + nb + dm(n.since) : 'нет сравнения');
    add(gr, met(ok(n.subs) ? num(n.subs) : 'нет данных', 'подписчики', 'на' + nb + dm(n.updated), dsub, !ok(n.subs)),
      met(num(a[0]), 'посты', 'вышло за отрезок', delta(a[0], b[0], 'up')),
      met(ok(a[1]) ? num(a[1]) : 'нет данных', n.metric + ' на' + nb + 'пост', a[1] === null ? (a[4] ? 'посты ещё набирают' : 'постов не было') : 'среднее по' + nb + plural(a[2], ['посту', 'постам', 'постам']) + (a[4] ? ', ещё ' + a[4] + nb + (a[4] === 1 ? 'набирает' : 'набирают') : ''), delta(a[1], b[1], 'up'), !ok(a[1])),
      met(num(a[3]), key === 'ig' ? 'лайки и' + nb + 'комментарии' : 'реакции', 'под постами за отрезок', delta(a[3], b[3], 'up')));
    add(s1, add(el('p', 'chanline'), link, n.stale ? document.createTextNode(' — последний сбор ' + dm(n.stale) + ' не прошёл, цифры от прошлого раза') : null), gr);
    if (n.since && !ok(ds)) add(s1, el('p', 'small', 'Историю подписчиков площадка не отдаёт: дашборд записывает её сам с' + nb + dm(n.since) + '. Изменение за' + nb + (g === 'month' ? 'месяц' : '7' + nb + 'дней') + ' появится, когда накопится отрезок.'));
    v.appendChild(s1);
    var L = n.posts[g], all = L.top.concat(L.low, L.fresh), max = 0, pid = id + 'p', s2 = sec(pid, 'Посты за отрезок'), c2 = card();
    all.forEach(function (x) { if (ok(x[2]) && x[2] > max) max = x[2]; });
    if (!all.length) c2.appendChild(el('p', 'empty', 'За этот отрезок постов не было.'));
    else {
      add(c2, postList('Лучшие', L.top, max, (key === 'ig' ? 'охват' : 'просмотров')), postList('Слабые', L.low, max, (key === 'ig' ? 'охват' : 'просмотров')), postList('Ещё набирают', L.fresh, max, 'пока'));
      if (L.top.length && !L.low.length) c2.appendChild(el('p', 'small', 'Слабые не выделены: для этого нужно больше трёх постов старше 3' + nb + 'дней за отрезок.'));
    }
    add(v, add(s2, c2, el('p', 'small', 'Пост моложе 3' + nb + 'дней ещё набирает ' + n.metric + ' и в' + nb + 'средние не входит. Старые посты успели набрать больше, поэтому свежий отрезок обычно выглядит слабее прошлого.')));
    out.push([pid, 'Посты' + tail]);
    var fid = id + 'f', s3 = sec(fid, 'Что заходит лучше'), since = n.from ? 'с' + nb + dm(n.from) : 'за всё время сбора';
    var two = el('div', 'two');
    if (n.fmt) add(two, add(card(), el('h3', 'lst', 'Формат'), groupRows(n.fmt, function (k) { return k.charAt(0).toUpperCase() + k.slice(1); })));
    else add(two, add(card(), el('h3', 'lst', 'Формат'), el('p', 'empty', 'Мало данных: нужно не меньше 10' + nb + 'постов старше 3' + nb + 'дней, сейчас ' + n.base + '.')));
    if (n.wd) add(two, add(card(), el('h3', 'lst', 'День недели'), groupRows(n.wd, function (k) { return WD[k].charAt(0).toUpperCase() + WD[k].slice(1); })));
    else add(two, add(card(), el('h3', 'lst', 'День недели'), el('p', 'empty', 'Мало данных: нужно не меньше 10' + nb + 'постов старше 3' + nb + 'дней, сейчас ' + n.base + '.')));
    s3.appendChild(two);
    add(v, add(s3, el('p', 'small', 'Считается по' + nb + plural(n.base, ['посту', 'постам', 'постам']) + ' ' + since + ', а' + nb + 'не' + nb + 'за выбранный отрезок. Группы меньше 3' + nb + 'постов не показаны.')));
    out.push([fid, 'Форматы' + tail]);
    return out;
  }
  function vContent(v, p) {
    var r = (D.content || []).filter(function (x) { return inBrand(x.dir); })[0];
    if (!r) { add(v, add(sec('s-tg'), add(card(), el('p', 'empty', 'Данных по контенту в' + nb + 'наборе пока нет.')))); return [['s-tg', 'Контент']]; }
    var g = p.kind === 'month' ? 'month' : 'week', gname = g === 'month' ? 'месяц' : '7' + nb + 'дней';
    var out = vNet(v, r.tg, 'tg', 'Telegram', g, gname, '');
    if (p.kind !== 'week' && p.kind !== 'month') v.firstChild.appendChild(el('p', 'small', 'По контенту в' + nb + 'наборе есть только 7' + nb + 'дней и месяц, поэтому здесь показаны последние 7' + nb + 'дней (' + span(D.periods.week.cur) + ').'));
    return out.concat(vNet(v, r.ig, 'ig', 'Instagram', g, gname, ' IG'));
  }

  /* ---------- каркас ---------- */
  var ICON = { home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10', ads: 'M4 20V10M10 20V4M16 20v-8M22 20H2', sales: 'M3 4h18l-7 8v7l-4-2v-5z', site: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', content: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5' };
  var TABS = [['home', 'Главная', vHome], ['ads', 'Реклама', vAds], ['sales', 'Продажи', vSales], ['site', 'Сайт', vSite], ['content', 'Контент', vContent]];
  function tabs() { return lim() ? TABS.filter(function (t) { return t[0] === 'site' || t[0] === 'content'; }) : TABS; }
  var DEFS = [['Заявка', 'человек оставил контакты в форме рекламы Meta, и бот завёл её в Битрикс. Заявки с сайта считаются отдельно, в разделе «Сайт».'],
    ['Квал', 'заявка, по которой менеджер после разговора поставил итог «целевой»: клиент подходит под продукт.'],
    ['Сделка', 'заявка, которая стала сделкой в воронке Битрикса.'],
    ['Продажи', 'из рекламы в Битриксе пока не отмечаются, поэтому «нет данных», а не ноль.'],
    ['Откуда цифры', 'расход — кабинет Meta, заявки и итоги — таблицы форм и Битрикс, сайт — Яндекс Метрика. Сегодняшний день показан отдельным блоком «Сегодня»: он ещё идёт, поэтому в' + nb + 'периоды и' + nb + 'сравнения не входит.'],
    ['Контент', 'посты своих каналов в' + nb + 'Telegram и' + nb + 'Instagram. Telegram читается с' + nb + 'открытой страницы канала раз в' + nb + 'день. Пост моложе 3' + nb + 'дней ещё набирает просмотры и' + nb + 'в' + nb + 'средние не входит.', 1]];
  function draw() {
    var B = brands(), saved = bstore.get();
    if (B.indexOf(S.brand) < 0) S.brand = B.indexOf(saved) >= 0 ? saved : B[0];
    var DO = dirOpts(); if (DO.indexOf(S.dir) < 0) S.dir = DO[0];
    $('app').className = S.brand === 'Mertech' ? 'b-mertech' : '';
    var p = period(), n = $('nav'), v = $('view'), ch = $('chips'), T = tabs(), cur = T.filter(function (t) { return t[0] === S.tab; })[0] || (lim() ? T[T.length - 1] : T[0]);
    S.tab = cur[0]; mark();
    head(); controls(p);
    n.textContent = ''; v.textContent = ''; ch.textContent = '';
    T.forEach(function (t) {
      var b = el('button'), s = document.createElementNS(SVG, 'svg'), pa = document.createElementNS(SVG, 'path');
      s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); pa.setAttribute('d', ICON[t[0]]); s.appendChild(pa);
      b.type = 'button'; b.setAttribute('aria-pressed', String(t[0] === cur[0])); add(b, s, el('span', '', t[1]));
      b.addEventListener('click', function () { S.allDrops = false; set('tab', t[0]); window.scrollTo(0, 0); }); n.appendChild(b);
    });
    var anchors = cur[2](v, p).filter(Boolean);
    if (perBox) { var st = $('s-today'); v.insertBefore(perBox, st ? st.nextSibling : v.firstChild); }
    anchors.forEach(function (a, i) {
      var b = el('button', i ? '' : 'on', a[1]); b.type = 'button'; b.setAttribute('data-s', a[0]);
      b.addEventListener('click', function () { var t = $(a[0]); if (!t) return; pick = a[0]; pickAt = Date.now(); t.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); spy(); }); ch.appendChild(b);
    });
    var df = $('defs'); df.textContent = '';
    DEFS.filter(function (x) { return !lim() || x[2]; }).forEach(function (x) { add(df, add(el('p'), el('b', '', x[0] + ' — '), document.createTextNode(x[1]))); });
    add(df, el('p', '', lim() ? 'Цифры по ' + dmy(D.through) + ' включительно. Их считает скрипт, без нейросети.' : 'Цифры по ' + dmy(D.through) + ' включительно, обновляются каждые 30' + nb + 'минут с' + nb + '07:30 до' + nb + '23:30. Цифры считает скрипт по правилам бота ОП, без нейросети.'));
    spy();
  }
  function spy() {
    var bs = $('chips').children, best = null;
    for (var i = 0; i < bs.length; i++) { var t = $(bs[i].getAttribute('data-s')); if (t && t.getBoundingClientRect().top < 120) best = bs[i]; }
    // 1д: нижние разделы до верха экрана не докручиваются — держим нажатую кнопку, а в конце страницы без нажатия горит последний раздел
    var se = document.scrollingElement || document.documentElement, atEnd = window.innerHeight + se.scrollTop >= se.scrollHeight - 4, pb = null;
    for (var k = 0; k < bs.length; k++) if (bs[k].getAttribute('data-s') === pick) pb = bs[k];
    if (pb && (Date.now() - pickAt < 1200 || atEnd)) best = pb;
    else { pick = null; if (atEnd && se.scrollTop > 0) best = bs[bs.length - 1]; }
    best = best || bs[0];
    for (var j = 0; j < bs.length; j++) bs[j].className = bs[j] === best ? 'on' : '';
    var box = $('chips'); if (best && box.scrollWidth > box.clientWidth) box.scrollLeft = Math.max(0, best.offsetLeft - (box.clientWidth - best.offsetWidth) / 2);
  }
  var pick = null, pickAt = 0;
  var sp; window.addEventListener('scroll', function () { if (sp) return; sp = setTimeout(function () { sp = null; if (D) spy(); }, 80); }, { passive: true });

  // Посещение: на сервер уходит только название открытой вкладки, не чаще раза в 30 минут на вкладку.
  var seen = {};
  function mark() {
    var tk = store.get(), t = S.tab, now = Date.now();
    if (!tk || !R || document.hidden || now - (seen[t] || 0) < 1800000) return;
    seen[t] = now; api({ api: 'visit', token: tk, tab: t }, function (r) { if (!r || !r.ok) seen[t] = 0; }, true);
  }
  function when(at) { var d = new Date(new Date(at).getTime() + 5 * 3600e3).toISOString(); return d.slice(8, 10) + '.' + d.slice(5, 7) + nb + d.slice(11, 16); }
  function profile() {
    var p = $('prof'); p.textContent = '';
    add(p, el('b', '', R.user.name), el('span', '', ROLE[R.user.role] || ''));
    if (R.user.role === 'owner') {
      var pl = el('ul'), ll = el('ul'), vl = el('ul'), TN = {}; TABS.forEach(function (t) { TN[t[0]] = t[1]; });
      var vf = /^\d{4}-\d\d-\d\d$/.test(R.visFrom || '') ? R.visFrom.slice(8) + '.' + R.visFrom.slice(5, 7) : '';
      var tabsOf = function (a) { return (a || []).map(function (k) { return TN[k] || k; }).join(', '); };
      (R.visits || []).forEach(function (x) {
        var li = el('li', 'vis');
        if (!x.at) { add(vl, add(li, el('b', '', x.name), el('span', '', vf ? 'с' + nb + vf + ' заходов нет' : 'заходов нет'))); return; }
        var bt = add(el('button', 'vrow'), el('b', '', x.name), el('span', '', when(x.at))), box = el('div', 'vdays hide');
        bt.type = 'button'; bt.setAttribute('aria-expanded', 'false');
        add(li, bt, el('span', 'vt', 'Вкладки: ' + tabsOf(x.tabs) + '. За' + nb + '7' + nb + 'дней заходов:' + nb + x.n7), box);
        (x.days || []).forEach(function (q) {
          add(box, add(el('p', 'vday'), el('b', '', q.d.slice(8) + '.' + q.d.slice(5, 7) + ', последний в' + nb + when(q.at).slice(-5)), el('span', '', 'Заходов:' + nb + q.n + '. ' + tabsOf(q.tabs))));
        });
        bt.addEventListener('click', function (e) { e.stopPropagation(); var h = box.classList.toggle('hide'); bt.setAttribute('aria-expanded', String(!h)); });
        add(vl, li);
      });
      (R.people || []).forEach(function (x) { add(pl, add(el('li'), el('b', '', x.name), el('span', '', RNAME[x.role] || x.role))); });
      (R.log || []).slice(-5).reverse().forEach(function (x) { var d = new Date(new Date(x.at).getTime() + 5 * 3600e3).toISOString(); add(ll, add(el('li'), el('b', '', x.name), el('span', '', d.slice(8, 10) + '.' + d.slice(5, 7) + nb + d.slice(11, 16)))); });
      add(p, R.visits ? el('h4', '', 'Посещения') : null, R.visits ? vl : null, el('h4', '', 'Кто имеет доступ'), pl, (R.log || []).length ? el('h4', '', 'Последние входы по паролю') : null, (R.log || []).length ? ll : null);
    }
    var o = el('button', 'out', 'Выйти на этом устройстве'); o.type = 'button';
    o.addEventListener('click', function () { store.set(null); D = null; R = null; seen = {}; S.tab = 'home'; S.dir = null; S.brand = null; p.classList.add('hide'); ask(''); });
    p.appendChild(o);
  }
  function show(r) {
    R = r;
    if (!r.data) { $('login').classList.remove('hide'); $('msg').textContent = 'Вход выполнен, но цифры ещё не загружены. Они появятся после утреннего обновления.'; return; }
    D = r.data; norm(); prep();
    $('ava').textContent = String(R.user.name || '?').slice(0, 1).toUpperCase();
    profile();
    $('login').classList.add('hide'); $('app').classList.remove('hide');
    draw();
    if (keepY) { window.scrollTo(0, keepY); keepY = 0; }
  }
  function ask(text) { $('app').classList.add('hide'); $('login').classList.remove('hide'); $('msg').textContent = text || ''; $('go').disabled = false; $('pw').focus(); }
  function fail() { ask('Нет связи с сервером. Обновите страницу и попробуйте ещё раз.'); }
  function login() {
    var pw = $('pw').value;
    if (!pw) return;
    $('go').disabled = true; $('msg').textContent = '';
    api({ api: 'login', pw: pw }, function (r) {
      $('pw').value = '';
      if (r && r.ok) { store.set(r.token); show(r); $('go').disabled = false; return; }
      ask(r && r.error === 'pause' ? 'Слишком много неверных попыток. Вход закрыт, попробуйте через ' + r.wait + ' мин.' :
          r && r.error === 'off' ? 'Пароль ещё не задан. Напишите Руслану.' : 'Пароль не подошёл.');
    });
  }
  $('go').addEventListener('click', login);
  $('pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });
  $('ava').addEventListener('click', function (e) { e.stopPropagation(); $('chk').classList.add('hide'); var h = $('prof').classList.toggle('hide'); $('ava').setAttribute('aria-expanded', String(!h)); });

  // Новые цифры без перезагрузки: раз в 5 минут и при возврате на вкладку; перерисовка — только если набор обновился.
  function refresh() {
    var tk = store.get();
    if (!tk || !D || document.hidden || $('app').classList.contains('hide')) return;
    var ae = document.activeElement; if (ae && /^(INPUT|SELECT)$/.test(ae.tagName)) return;
    api({ api: 'data', token: tk }, function (r) { if (r && r.ok && r.data && r.data.updated !== D.updated) { var y = window.scrollY; R = r; D = r.data; norm(); prep(); draw(); window.scrollTo(0, y); } }, true);
  }
  function vcheck() {
    if (VER.charAt(0) === '_' || document.hidden) return;
    var ae = document.activeElement; if (ae && /^(INPUT|SELECT)$/.test(ae.tagName)) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' }).then(function (x) { return x.ok ? x.json() : null; }).then(function (j) {
      var v = j && /^[0-9a-f]{6,20}$/.test(j.v || '') ? j.v : null;
      if (!v || v === VER) return;
      try { if (sessionStorage.getItem('sbgdash.tried') === v) return;      // одна попытка на версию: без круга перезагрузок
            sessionStorage.setItem('sbgdash.tried', v);
            if (D) sessionStorage.setItem('sbgdash.keep', JSON.stringify({ S: S, y: window.scrollY })); } catch (e) { return; }
      location.replace(location.pathname + '?v=' + v);
    }).catch(function () {});
  }
  setInterval(function () { refresh(); vcheck(); }, 300000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { refresh(); vcheck(); if (D && !$('app').classList.contains('hide')) mark(); } });

  var t = store.get();
  if (!t) ask('');
  else api({ api: 'data', token: t }, function (r) {
    if (r && r.ok) show(r); else { store.set(null); ask('Вход устарел. Введите пароль ещё раз.'); }
  });
})();
