if (window.top !== window.self) { try { window.top.location = window.self.location; } catch (e) { document.documentElement.textContent = ''; } throw new Error('frame'); }
/* Дашборд SBG v2 (09.12.2026). Страница ничего не считает и ничего не хранит, кроме токена входа: все цифры и готовые строки
   приходят с сервера цифр, и что кому отдать, решает сервер. Вывод только через textContent. */
(function () {
  'use strict';
  var D = null, R = null;
  var S = { sect: 'ov', grain: 'week', dir: null, cmon: null, pmon: null, dgrain: 'week', sel: null, mmon: null, jdir: '', site: null };
  var ROLE = { owner: 'Полная панель: продукты, менеджеры, входы', boss: 'Руководитель: цифры по продуктам и журнал задач', mertech: 'Mertech: цифры направления и журнал задач' };
  var RNAME = { owner: 'полная панель', boss: 'руководитель', mertech: 'только Mertech' };
  var SVG = 'http://www.w3.org/2000/svg', nb = ' ';
  var $ = function (id) { return document.getElementById(id); };
  // Единственный адрес, куда ходит страница: сервер цифр (Apps Script). Пароль и токен — только в теле запроса, не в ссылке.
  var EXEC = 'https://script.google.com/macros/s/AKfycbzr1MgGitY9xM32ObS8BLFiTDtWoeWmhpp3FPrUvXEN7e5PtP55F7yPwIRoEzexghgl/exec';
  function api(body, done) {
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 30000);
    fetch(EXEC, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                  credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'follow', signal: ctl ? ctl.signal : undefined })
      .then(function (x) { return x.ok ? x.json() : null; })
      .then(function (r) { clearTimeout(tm); if (r === null) fail(); else done(r); })
      .catch(function () { clearTimeout(tm); fail(); });
  }
  var store = { get: function () { try { return localStorage.getItem('sbgdash'); } catch (e) { return null; } },
                set: function (v) { try { if (v) localStorage.setItem('sbgdash', v); else localStorage.removeItem('sbgdash'); } catch (e) {} } };
  var MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  var MONG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  /* ---------- мелочи ---------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, nb); }
  function ok(n) { return n !== null && n !== undefined && isFinite(n); }
  function usd(n) { if (!ok(n)) return '—'; var p = n.toFixed(2).split('.'); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, nb) + ',' + p[1] + nb + '$'; }
  function usd0(n) { return ok(n) ? num(n) + nb + '$' : '—'; }
  function usd1(n) { return ok(n) ? (n >= 100 ? num(n) : n.toFixed(1).replace('.', ',')) + nb + '$' : '—'; }
  function dm(s) { return s.slice(8, 10) + '.' + s.slice(5, 7); }
  function dmy(s) { return s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4); }
  function mname(k, cap) { var m = MON[+k.slice(5, 7) - 1]; return cap ? m.charAt(0).toUpperCase() + m.slice(1) : m; }
  function addDays(s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function tabs(items, cur, on, cls) {
    var box = el('div', 'tabs' + (cls ? ' ' + cls : ''));
    items.forEach(function (it) {
      var b = el('button', '', it[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(it[0] === cur));
      b.addEventListener('click', function () { on(it[0]); }); box.appendChild(b);
    });
    return box;
  }
  function card(title) { var c = el('div', 'card'); if (title) c.appendChild(el('h3', '', title)); return c; }
  function table(head, rows, cls) {
    var w = el('div', 'scroll'), t = el('table', cls || ''), th = el('thead'), tr = el('tr'), tb = el('tbody');
    head.forEach(function (h) { tr.appendChild(el('th', '', h)); });
    rows.forEach(function (r) {
      var x = el('tr', r.cls || '');
      (r.cells || r).forEach(function (c) { var td = el('td'); if (c && c.nodeType) td.appendChild(c); else td.textContent = c; x.appendChild(td); });
      if (r.on) { x.className += ' pick'; x.addEventListener('click', r.on); }
      tb.appendChild(x);
    });
    add(th, tr); add(t, th, tb); add(w, t); return w;
  }
  function note(text) { return el('p', 'note', text); }
  function notes(title, items) { var d = el('div', 'note'), ul = el('ul'); d.textContent = title; items.forEach(function (t) { ul.appendChild(el('li', '', t)); }); return add(d, ul); }
  function missing(what) { return add(card(), el('p', 'empty', what + ' сегодня утром не обновился. Цифры появятся после следующего обновления; если нет — напишите Разработке.')); }
  function set(k, v) { S[k] = v; draw(); }
  function dirTabs() { return D.dirs.length > 1 ? tabs(D.dirs.map(function (d) { return [d, d]; }), S.dir, function (v) { S.sel = null; set('dir', v); }) : null; }

  /* ---------- Обзор ---------- */
  function delta(a, b, neutral) {
    if (!ok(b)) return el('i', '', 'нет сравнения');
    if (!b) return el('i', '', a ? 'было 0' : '—');
    var p = Math.round((a - b) * 100 / b), i = el('i', neutral || !p ? '' : p > 0 ? 'up' : 'down');
    i.textContent = (p > 0 ? '↑' + nb : p < 0 ? '↓' + nb : '') + Math.abs(p) + nb + '%';
    return i;
  }
  function met(val, name, d, cls) { return add(el('div', 'met' + (cls ? ' ' + cls : '')), el('b', '', val), el('span', '', name), d); }
  function spark(a, label) {
    var w = 200, h = 34, mx = Math.max.apply(null, a) || 1, s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'polyline'), c = document.createElementNS(SVG, 'circle');
    var pts = a.map(function (v, i) { return [4 + i * (w - 8) / (a.length - 1), h - 4 - v * (h - 8) / mx]; });
    s.setAttribute('viewBox', '0 0 ' + w + ' ' + h); s.setAttribute('role', 'img'); s.setAttribute('aria-label', (label || 'Заявки по неделям') + ': ' + a.join(', '));
    p.setAttribute('points', pts.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ')); p.setAttribute('class', 'sl');
    var l = pts[pts.length - 1]; c.setAttribute('cx', l[0]); c.setAttribute('cy', l[1]); c.setAttribute('r', '3.5'); c.setAttribute('class', 'sd');
    return add(s, p, c);
  }
  function span(p) { return dm(p[0]) + '–' + dm(p[1]); }
  function vOv(v) {
    if (!D.ov || !D.periods) { add(v, missing('Обзор')); return; }
    var P = D.periods, mk = P.month.cur[1];
    add(v, tabs([['week', '7' + nb + 'дней: ' + span(P.week.cur)], ['month', mname(mk, true) + ', 1–' + (+mk.slice(8, 10))]], S.grain, function (x) { set('grain', x); }));
    var al = card('Где просели и что делать'), list = D.alerts || [];
    if (!list.length) add(al, el('p', 'empty', 'По правилам мониторинга просадок сейчас нет.'));
    else {
      var ul = el('ul', 'alerts');
      list.slice(0, 5).forEach(function (a) { add(ul, add(el('li'), el('div', 'dot ' + a.lvl), add(el('div'), el('b', '', a.text), el('span', '', 'Что делать: ' + a.todo)))); });
      add(al, ul);
      if (list.length > 5) add(al, el('p', 'more', 'Показаны 5 самых важных строк из ' + list.length + '. Остальное видно по ярлыкам на карточках и в разделе «Реклама → продажи».'));
    }
    add(v, al);
    var g = el('div', 'grid' + (D.dirs.length === 1 ? ' one' : ''));
    D.dirs.forEach(function (d) {
      var o = D.ov[d]; if (!o) return;
      var x = o[S.grain], a = x.cur, b = x.prev, c = el('div', 'dir'), m = el('div', 'mets');
      add(c, add(el('div', 'hd'), el('b', '', d), el('span', 'tag ' + o.st[0], o.st[1])));
      add(m, met(usd0(a[0]), 'расход', delta(a[0], b[0], true)), met(num(a[1]), 'заявки', delta(a[1], b[1])), met(num(a[2]), 'квалы', delta(a[2], b[2])),
        met(num(a[3]), 'сделки', delta(a[3], b[3])), ok(a[4]) ? met(num(a[4]), 'продажи', delta(a[4], b[4])) : met('нет данных', 'продажи', null, 'none'));
      add(c, m, add(el('div', 'spark'), el('span', '', 'заявки, 8' + nb + 'недель'), spark(o.spark)));
      g.appendChild(c);
    });
    var cmp = S.grain === 'week' ? 'с' + nb + 'предыдущими 7' + nb + 'днями (' + span(P.week.prev) + ')' : 'с' + nb + 'теми же числами прошлого месяца (' + span(P.month.prev) + ')';
    add(v, g, notes('Как читать:', [
      'Стрелка — сравнение ' + cmp + '. Отрезки одной длины, сегодняшний день не входит: он ещё идёт.',
      'Квалы и сделки по свежим заявкам ещё добавятся: менеджер ставит итог не в день заявки. Поэтому у последних дней они всегда ниже.',
      'Сделки — сколько заявок этого периода уже стали сделкой в Битриксе.',
      'Продажи: источника данных пока нет, поэтому числа не показаны. Это не значит, что продаж ноль.',
      'Строки «где просели» считает скрипт по порогам из правил бота ОП, без нейросети.',
      D.dirs.length > 1 ? 'Каждое направление считается отдельно, общей суммы нет.' : null].filter(Boolean)));
  }

  /* ---------- Реклама → продажи ---------- */
  function vChain(v) {
    add(v, dirTabs());
    var rows = D.chain && D.chain[S.dir];
    if (!rows || !rows.length || !D.steps) { add(v, missing('Раздел «Реклама → продажи»')); return; }
    if (!S.cmon || !rows.some(function (r) { return r.period === S.cmon; })) S.cmon = rows[rows.length - 1].period;
    add(v, tabs(rows.map(function (r) { return [r.period, mname(r.period, true) + (r.open ? ', по' + nb + dm(D.through) : '')]; }), S.cmon, function (x) { set('cmon', x); }, 'small'));
    var r = rows.filter(function (x) { return x.period === S.cmon; })[0], st = r.steps, base = st[1] || 1;
    var c = card(S.dir + ' · ' + mname(r.period) + nb + r.period.slice(0, 4)), ul = el('ul', 'chain');
    st.forEach(function (n, i) {
      var li = el('li', (i === r.weak ? 'weak' : '') + (n === null ? ' none' : '')), bar = el('div', 'bar' + (i === 0 ? ' hide' : '')), val = el('div', 'val');
      if (i > 0 && n !== null) { var f = el('i'); f.style.width = Math.min(100, Math.round(n * 100 / base)) + '%'; bar.appendChild(f); }
      add(val, el('b', '', n === null ? 'нет данных' : i === 0 ? usd0(n) : num(n)));
      if (i === 1 && n) val.appendChild(el('span', '', usd1(st[0] / n) + ' за заявку'));
      else if (i > 1 && n !== null && st[i - 1]) val.appendChild(el('span', '', (i === r.weak ? 'рвётся здесь · ' : '') + Math.round(n * 100 / st[i - 1]) + nb + '% от шага выше' + (i === 4 && n ? ' · ' + usd1(st[0] / n) + ' за квал' : '')));
      else if (i === r.weak) val.appendChild(el('span', '', 'рвётся здесь'));
      add(ul, add(li, el('div', 'nm', D.steps[i]), bar, val));
    });
    add(c, ul, add(el('div', 'why' + (r.weak < 0 ? ' calm' : '')), el('b', '', r.weak < 0 ? 'Где рвётся' : 'Где рвётся: ' + D.steps[r.weak].toLowerCase().replace('кп,', 'КП,')), el('span', 'txt', r.why)));
    add(v, c, notes('Как читать:', [
      'Каждый шаг — те же заявки месяца, дошедшие до этой стадии в Битриксе. Заявка стоит в том месяце, когда пришла.',
      '«С итогом звонка» — менеджер поставил по заявке любой итог. «Дозвонились» — итог не «нет ответа».',
      '«КП, демо или встреча» — сделка ушла дальше первой стадии воронки и не закрыта отказом.',
      'Подсвечен шаг, где цепочка рвётся: шаг обнулился, сделки заведены и стоят, или доля от шага выше упала на треть и больше против прошлого месяца.',
      'Продажа: в Битриксе продажи из рекламы пока не отмечаются, поэтому «нет данных», а не ноль.']));
  }

  /* ---------- Товары по месяцам ---------- */
  function cplOf(c) { return c && c[1] ? c[0] / c[1] : null; }
  function vProd(v) {
    add(v, dirTabs());
    var P = D.prod && D.prod[S.dir];
    if (!P) { add(v, missing('Раздел «Товары по месяцам»')); return; }
    if (!P.rows.length) { add(v, add(card(), el('p', 'empty', 'По этому направлению рекламы с ' + mname(P.months[0] || D.through) + ' не было.'))); return; }
    var ts = 0, tl = 0;
    P.rows.forEach(function (r) { Object.keys(r[1]).forEach(function (k) { if (r[1][k][1]) { ts += r[1][k][0]; tl += r[1][k][1]; } }); });
    var avg = tl ? ts / tl : null;
    function tone(c) { var p = cplOf(c); return !ok(p) || !ok(avg) ? '' : p <= avg / 1.5 ? 'good' : p >= avg * 1.5 ? 'poor' : ''; }
    function sub(c) { return c[2] ? 'реклама на звонок' : c[1] ? num(c[1]) + nb + 'заяв. · ' + usd1(c[0] / c[1]) : 'заявок нет'; }
    var rows = P.rows.map(function (r) {
      return [r[0]].concat(P.months.map(function (m) {
        var c = r[1][m];
        if (!c) return el('span', 'cell h0', '—');
        return add(el('span', 'cell ' + ({ good: 'h1', poor: 'h3' }[tone(c)] || '') + (!c[1] && !c[2] ? ' h3' : '')), el('b', '', usd0(c[0])), el('span', '', sub(c)));
      }));
    });
    var c = card(S.dir + ': что было в рекламе и что это дало'), lg = el('div', 'legend');
    add(lg, add(el('span'), el('i', 'c-good'), document.createTextNode('заявка в 1,5 раза дешевле средней')), add(el('span'), el('i', 'c-poor'), document.createTextNode('в 1,5 раза дороже или заявок нет')), el('span', '', '— не было в рекламе'));
    var wide = add(el('div', 'wide'), table(['Товар или модуль'].concat(P.months.map(function (m) { return mname(m, true); })), rows, 'mx'));
    // телефон: один месяц, переключатель сверху, итог за месяц снизу
    if (!S.pmon || P.months.indexOf(S.pmon) < 0) S.pmon = P.months[P.months.length - 1];
    var nar = el('div', 'narrow'), ul = el('ul', 'rank'), ms = 0, ml = 0;
    add(nar, tabs(P.months.map(function (m) { return [m, mname(m).slice(0, 3)]; }), S.pmon, function (x) { set('pmon', x); }, 'small'));
    P.rows.forEach(function (r) {
      var q = r[1][S.pmon];
      if (q) { ms += q[0]; ml += q[1]; }
      add(ul, add(el('li', q ? (!q[1] && !q[2] ? 'poor' : tone(q)) : 'off'), add(el('div', 't'), el('b', '', r[0]), el('span', '', q ? sub(q) : 'не было в рекламе')), add(el('div', 'v'), el('b', '', q ? usd0(q[0]) : '—'))));
    });
    add(ul, add(el('li', 'sum'), add(el('div', 't'), el('b', '', 'Итого за ' + mname(S.pmon)), el('span', '', ms ? (ml ? num(ml) + nb + 'заяв. · ' + usd1(ms / ml) + ' за заявку' : 'заявок в форме нет') : 'рекламы не было')), add(el('div', 'v'), el('b', '', ms ? usd0(ms) : '—'))));
    add(nar, ul);
    add(v, add(c, wide, nar, lg), notes('Как читать:', [
      'В ячейке: расход, заявки из формы Meta и цена заявки. Данные кабинета по ' + dmy(P.until) + '.',
      'Товар или модуль определяется по названию кампании, группы и объявления в кабинете. Если в названии товара нет, расход попадает в строку «общий оффер».',
      'Средняя цена заявки направления за весь период — ' + usd1(avg) + '. С ней сравнивается каждая ячейка.',
      '«Реклама на звонок» — цель кампании была звонок, а не форма: заявок в форме у неё не бывает, это не провал.',
      'Заявки здесь — по кабинету Meta. В Битрикс часть из них могла не дойти или прийти позже, поэтому с разделом «Реклама → продажи» числа могут расходиться на единицы.']));
  }

  /* ---------- Динамика: дни, недели, месяцы ---------- */
  function plabel(k, long) {
    if (S.dgrain === 'month') return mname(k) + nb + k.slice(0, 4);
    if (S.dgrain === 'week') { var e = addDays(k, 6); if (e > D.through) e = D.through; return dm(k) + '–' + dm(e) + (long ? '.' + k.slice(0, 4) : ''); }
    return dm(k) + (long ? '.' + k.slice(0, 4) : '');
  }
  function kpi(val, name, cls) { return add(el('div', 'kpi' + (cls ? ' ' + cls : '')), el('b', '', val), el('span', '', name)); }
  function chart(rs, wpx) {
    var box = el('div', 'chart');
    if (!rs.length) { box.appendChild(el('p', 'empty', 'За этот период заявок и расхода нет.')); return box; }
    var W = Math.max(wpx || 600, 280), H = W < 500 ? 190 : 220, pad = 26, max = Math.max.apply(null, rs.map(function (r) { return r[2]; }).concat([1]));
    var svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Заявки и квалы по периодам');
    var step = (W - 8) / rs.length, bw = Math.max(Math.min(46, step * .68), 3), every = Math.ceil(rs.length / (W < 500 ? 6 : 12)), showVal = step >= 22;
    function rect(x, y, w, h, cls) { var r = document.createElementNS(SVG, 'rect'); r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', Math.max(h, 0)); r.setAttribute('rx', 3); r.setAttribute('class', cls); return r; }
    function text(x, y, s, cls) { var t = document.createElementNS(SVG, 'text'); t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('text-anchor', 'middle'); t.setAttribute('class', cls); t.textContent = s; return t; }
    rs.forEach(function (r, i) {
      var x = 4 + i * step + (step - bw) / 2, h = (H - pad * 2) * r[2] / max, hq = (H - pad * 2) * r[3] / max, cx = x + bw / 2;
      svg.appendChild(rect(x, H - pad - h, bw, h, r[0] === S.sel ? 'b1 on' : 'b1'));
      svg.appendChild(rect(x, H - pad - hq, bw, hq, 'b2'));
      if (r[2] && (showVal || r[0] === S.sel)) svg.appendChild(text(cx, H - pad - h - 6, r[2], 'tv'));
      if (i % every === 0 || i === rs.length - 1) svg.appendChild(text(cx, H - 6, S.dgrain === 'month' ? mname(r[0]) : dm(r[0]), 'tl'));
    });
    box.appendChild(svg);
    return box;
  }
  function vDyn(v) {
    add(v, dirTabs(), tabs([['day', 'По дням'], ['week', 'По неделям'], ['month', 'По месяцам']], S.dgrain, function (g) { S.sel = null; set('dgrain', g); }, 'small'));
    var rs = (D[S.dgrain][S.dir] || []).slice();
    if (!S.sel || !rs.some(function (r) { return r[0] === S.sel; })) S.sel = rs.length ? rs[rs.length - 1][0] : null;
    var r = rs.filter(function (x) { return x[0] === S.sel; })[0];
    add(v, add(el('div', 'period'), el('h2', '', r ? S.dir + ', ' + plabel(r[0], true) : S.dir + ': данных нет'), el('span', '', 'Другой период — нажмите строку в' + nb + 'таблице ниже')));
    if (r) {
      var off = S.dgrain === 'day' && D.off && D.off[r[0]], k = el('div', 'kpis');
      add(k, kpi(usd(r[1]), 'расход на рекламу'), kpi(num(r[2]), 'заявок'), kpi(r[2] ? usd(r[1] / r[2]) : '—', 'цена заявки'), kpi(num(r[3]), 'квалов'),
        kpi(r[3] ? usd(r[1] / r[3]) : '—', 'цена квала'), kpi(num(r[4]), 'обработано менеджерами'), kpi(num(r[5]), off ? 'без итога, день нерабочий' : 'без итога', r[5] && !off ? 'warn' : ''), kpi('нет данных', 'продажи', 'none'));
      add(v, k);
    }
    var lg = add(el('div', 'legend'), add(el('span'), el('i', 'c-b1'), document.createTextNode('заявки')), add(el('span'), el('i', 'c-b2'), document.createTextNode('из' + nb + 'них квалы')));
    add(v, add(card('Заявки ' + { day: 'по дням', week: 'по неделям', month: 'по месяцам' }[S.dgrain]), chart(rs, Math.min(1048, document.documentElement.clientWidth - 62)), lg));
    add(v, add(card(), table(['Период', 'Расход', 'Заявки', 'Цена заявки', 'Квалы', 'Цена квала', 'Обработано', 'Без итога'], rs.slice().reverse().map(function (x) {
      var o = S.dgrain === 'day' && D.off && D.off[x[0]], first = el('span', '', plabel(x[0]));
      if (o) first.appendChild(el('small', 'off', o));
      return { cls: x[0] === S.sel ? 'on' : o ? 'offday' : '', on: function () { set('sel', x[0]); },
               cells: [first, usd(x[1]), num(x[2]), x[2] ? usd(x[1] / x[2]) : '—', num(x[3]), x[3] ? usd(x[1] / x[3]) : '—', num(x[4]), num(x[5])] };
    }))));
    add(v, notes('Как читать:', [
      'Заявка — обращение из' + nb + 'рекламы, попавшее в' + nb + 'Битрикс. Квал — заявка, которую менеджер после разговора отметил как подходящую.',
      'Обработано — менеджер поставил по' + nb + 'заявке итог. Без итога — заявка пока никем не' + nb + 'разобрана.',
      'Выходные и праздники в' + nb + 'таблице по' + nb + 'дням помечены. Заявка, пришедшая в' + nb + 'такой день, ждёт итога до следующего рабочего дня, и это не' + nb + 'недоработка менеджера.',
      'Заявки стоят в том периоде, когда пришли. Квал по вчерашней заявке, поставленный сегодня, прибавится ко вчерашнему дню.',
      'Расход — в долларах, по рекламному кабинету. Неделя — с понедельника по воскресенье. Сегодняшний день не показан: он ещё идёт.']));
  }

  /* ---------- Сайт и контекст ---------- */
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; return num(n) + nb + (a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b >= 2 && b <= 4 ? f[1] : f[2]); }
  function per100(n, v) { return v ? (n * 100 / v).toFixed(1).replace('.', ',') : '—'; }
  function vSite(v) {
    var L = D.site || [], P = D.periods;
    if (!L.length || !P) { add(v, missing('Раздел «Сайт и контекст»')); return; }
    if (!L.some(function (x) { return x.site === S.site; })) S.site = L[0].site;
    if (L.length > 1) add(v, tabs(L.map(function (x) { return [x.site, x.site]; }), S.site, function (x) { set('site', x); }));
    var r = L.filter(function (x) { return x.site === S.site; })[0], mk = P.month.cur[1], w = r.wait || [];
    if (!r.week && !r.ads) {
      add(v, add(card(r.site), el('p', 'empty', 'Цифр по этому сайту пока нет: доступ для дашборда ещё не открыт. Как только его дадут, раздел заполнится сам.')));
      if (w.length) add(v, notes('Чего ждём:', w));
      return;
    }
    add(v, tabs([['week', '7' + nb + 'дней: ' + span(P.week.cur)], ['month', mname(mk, true) + ', 1–' + (+mk.slice(8, 10))]], S.grain, function (x) { set('grain', x); }, L.length > 1 ? 'small' : ''));
    var cmp = S.grain === 'week' ? 'с' + nb + 'предыдущими 7' + nb + 'днями (' + span(P.week.prev) + ')' : 'с' + nb + 'теми же числами прошлого месяца (' + span(P.month.prev) + ')';
    if (r.week) {
      var a = r[S.grain].cur, b = r[S.grain].prev, c = el('div', 'dir'), m = el('div', 'mets m3');
      add(c, add(el('div', 'hd'), el('b', '', r.site), el('span', 'tag', 'Яндекс Метрика')));
      add(m, met(num(a[0]), 'визиты на сайт', delta(a[0], b[0])), met(num(a[1]), 'заявки с сайта', delta(a[1], b[1])),
        met(per100(a[1], a[0]), 'заявок на 100' + nb + 'визитов', a[0] && b[0] ? delta(a[1] / a[0], b[1] / b[0]) : el('i', '', 'нет сравнения')));
      add(c, m, add(el('div', 'spark'), el('span', '', 'визиты, 4' + nb + 'недели'), spark(r.days.map(function (x) { return x[1]; }), 'Визиты по дням')));
      add(v, c);
      var sc = card('Откуда пришли люди и кто из них оставил заявку'), ul = el('ul', 'rank');
      a[2].forEach(function (x) {
        add(ul, add(el('li', !x[2] ? 'off' : ''), add(el('div', 't'), el('b', '', x[0] === 'не определён' ? 'Источник не определён' : x[0]), el('span', '', plural(x[1], ['визит', 'визита', 'визитов']) + ' · ' + (x[1] * 100 / (a[0] || 1) < 1 ? 'меньше 1' : Math.round(x[1] * 100 / (a[0] || 1))) + nb + '% всех')),
          add(el('div', 'v'), el('b', '', x[2] ? plural(x[2], ['заявка', 'заявки', 'заявок']) : 'заявок нет'))));
      });
      if (!a[2].length) add(sc, el('p', 'empty', 'За этот отрезок визитов не было.')); else add(sc, ul);
      add(v, sc);
    }
    if (r.ads) {
      var g = r.ads[S.grain].cur, h = r.ads[S.grain].prev, cur = nb + r.ads.currency, ac = el('div', 'dir'), am = el('div', 'mets');
      function money(n) { return (n >= 100 ? num(n) : n.toFixed(2).replace('.', ',')) + cur; }
      add(ac, add(el('div', 'hd'), el('b', '', 'Контекстная реклама'), el('span', 'tag', 'Google Ads')));
      add(am, met(money(g[0]), 'расход', delta(g[0], h[0], true)), met(num(g[1]), 'показы', delta(g[1], h[1])), met(num(g[2]), 'клики', delta(g[2], h[2])),
        met(g[2] ? money(g[0] / g[2]) : '—', 'цена клика', g[2] && h[2] ? delta(g[0] / g[2], h[0] / h[2], true) : el('i', '', 'нет сравнения')),
        met(String(g[3]).replace('.', ','), 'конверсии', delta(g[3], h[3])));
      add(ac, am); add(v, ac);
      var cc = card('Кампании Google Ads'), cl = el('ul', 'rank');
      g[4].forEach(function (x) {
        add(cl, add(el('li'), add(el('div', 't'), el('b', '', x[0]), el('span', '', plural(x[2], ['клик', 'клика', 'кликов']) + ' · конверсий: ' + String(x[3]).replace('.', ','))), add(el('div', 'v'), el('b', '', money(x[1])))));
      });
      if (!g[4].length) add(cc, el('p', 'empty', 'За этот отрезок реклама в Google Ads не шла.')); else add(cc, cl);
      add(v, cc);
    }
    add(v, notes('Как читать:', [
      'Стрелка — сравнение ' + cmp + '. Сегодняшний день не входит: он ещё идёт.',
      r.week ? 'Визит — один заход на сайт. Один человек за период может зайти несколько раз.' : null,
      r.week ? 'Заявка с сайта — отправленная форма (цель «' + r.lead_goal + '» в Метрике). Это заявки именно с сайта; заявки из форм Meta считаются в других разделах.' : null,
      r.week ? 'Источник — откуда человек пришёл в этот раз: по рекламе, из поиска, набрал адрес сам. «Переходы по рекламе» — вся платная реклама, которая ведёт на сайт.' : null,
      r.ads ? 'Google Ads — расход, показы и клики из рекламного кабинета. Конверсии — действия, которые кабинет сам засчитал рекламе.' : null,
      r.dir === 'SBG' ? 'Сайт ' + r.site + ' общий для Logus, R-Keeper и Set Retail, по продуктам он здесь не делится.' : null].filter(Boolean)));
    if (w.length) add(v, notes('Ещё не подключено, появится здесь же:', w));
  }

  /* ---------- Менеджеры (только владелец; сервер другим этот блок не отдаёт) ---------- */
  function vMgr(v) {
    var O = R.owner || {}, ms = O.managers || [], months = [];
    ms.forEach(function (m) { if (months.indexOf(m.period) < 0) months.push(m.period); });
    months.sort();
    if (!months.length) { add(v, add(card(), el('p', 'empty', 'Данных по менеджерам пока нет: появятся после утреннего обновления.'))); return; }
    if (!S.mmon || months.indexOf(S.mmon) < 0) S.mmon = months[months.length - 1];
    var mon = S.mmon;
    add(v, tabs(months.map(function (k) { return [k, mname(k, true) + nb + k.slice(0, 4)]; }), mon, function (k) { set('mmon', k); }, 'small'));
    var ab = (O.absences || []).filter(function (x) { return x.from.slice(0, 7) <= mon && x.to.slice(0, 7) >= mon; });
    var mEnd = addDays(addDays(mon + '-28', 4).slice(0, 8) + '01', -1);
    function days(x) { var a = x.from.slice(0, 10) < mon + '-01' ? mon + '-01' : x.from.slice(0, 10), b = x.to.slice(0, 10) > mEnd ? mEnd : x.to.slice(0, 10);
      return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5) + 1; }
    function absDays(name) { var n = 0; ab.forEach(function (x) { if (x.who === name) n += days(x); }); return n; }
    add(v, add(card('Заявки из рекламы по менеджерам'), table(['Менеджер', 'Заявок', 'С итогом', 'Квалов', 'Без итога', 'Без итога дольше 2' + nb + 'дней', 'Первый ответ, часов', 'Ответ за час', 'Отсутствовал'],
      ms.filter(function (m) { return m.period === mon; }).sort(function (a, b) { return b.leads - a.leads; }).map(function (m) {
        return [m.name, num(m.leads), num(m.with_result), num(m.qual), num(m.no_result), num(m.no_result_old), ok(m.speed_h) ? String(m.speed_h).replace('.', ',') : '—', m.speed_n ? m.in_60 + ' из ' + m.speed_n : '—', absDays(m.name) ? absDays(m.name) + nb + 'дн.' : '—'];
      }))));
    var al = el('ul', 'list');
    ab.slice().sort(function (a, b) { return a.from < b.from ? -1 : 1; }).forEach(function (x) {
      var f = x.from.slice(0, 10), t = x.to.slice(0, 10);
      add(al, add(el('li'), el('b', '', x.who + (x.what ? ' — ' + x.what : '')), el('span', '', f === t ? dm(f) + nb + x.from.slice(11, 16) + '–' + x.to.slice(11, 16) : dm(f) + '–' + dm(t))));
    });
    if (!ab.length) al.appendChild(el('li', '', 'В этом месяце отсутствий не записано.'));
    add(v, add(card('Отсутствия за месяц: отпуск, больничный, пауза'), al));
    var fr = (O.foreign || []).filter(function (x) { return x.period === mon; }), fc = card('Чужие перемещения: кто двигал не свои заявки и сделки');
    if (fr.length) add(fc, table(['Кто двигал', 'Чьи', 'Заявок', 'Сделок', 'Из них пока хозяин отсутствовал', 'Последний раз'], fr.map(function (x) { return [x.who, x.whose, num(x.leads), num(x.deals), num(x.away), dm(x.last)]; })));
    else add(fc, el('p', 'empty', O.foreign ? 'В этом месяце чужих перемещений не найдено.' : 'Данные появятся после утреннего обновления.'));
    add(v, fc, notes('Как читать:', [
      'Раздел виден только владельцу. Сначала смотрите отсутствия, потом цифры: «без итога» и долгий ответ у человека, которого не было на месте, — не его недоработка.',
      'Заявки стоят в месяце, когда пришли. Первый ответ — половина заявок получила итог быстрее этого времени; считаются рабочие часы, дни отсутствия менеджера не учитываются.',
      '«Ответ за час» — сколько заявок из посчитанных получили первый итог за 60' + nb + 'рабочих минут.',
      'Чужое перемещение — стадию последним поменял не ответственный. Бот и Анвар не в счёт. Битрикс помнит только последнее перемещение, поэтому настоящих случаев может быть больше. Перемещение, пока хозяин отсутствовал, обычно означает замену, а не нарушение.']));
  }

  /* ---------- Журнал задач ---------- */
  function jitem(title, meta, due, res) {
    var li = add(el('li'), el('b', '', title), el('span', 'meta', meta));
    if (due) li.appendChild(add(el('span', 'meta', 'Срок: '), el('span', 'due', due)));
    if (res) li.appendChild(el('span', 'res', res));
    return li;
  }
  function vJrn(v) {
    var J = R.journal;
    if (!J) { add(v, add(card(), el('p', 'empty', 'Журнал появится после утреннего обновления.'))); return; }
    if ((J.dirs || []).length) add(v, tabs([['', 'Все']].concat(J.dirs.map(function (d) { return [d, d]; })), S.jdir, function (d) { set('jdir', d); }, 'small'));
    function fit(r) { return !S.jdir || String(r.dir).indexOf(S.jdir) >= 0; }
    var w = J.work.filter(fit), d = J.done.filter(fit), wl = el('ul', 'jl'), dl = el('ul', 'jl');
    w.forEach(function (r) { wl.appendChild(jitem(r.task, r.dir + ' · ' + r.who, r.due && r.due !== '—' ? r.due : '', r.state)); });
    d.forEach(function (r) { dl.appendChild(jitem(r.task, dmy(r.date) + ' · ' + r.dir + ' · ' + r.who, '', r.result)); });
    if (!w.length) wl.appendChild(add(el('li'), el('span', 'empty', 'Сейчас задач в работе нет.')));
    if (!d.length) dl.appendChild(add(el('li'), el('span', 'empty', 'Закрытых задач пока нет.')));
    add(v, add(card('В работе: ' + w.length), wl), add(card('Закрыто: ' + d.length), dl),
      note('Здесь только крупные задачи: что строим, запускаем и закрываем. Мелкие правки в журнал не попадают. «Команда» — отделы под руководством Руслана.' + (J.updated ? ' Журнал обновлён ' + dmy(J.updated) + '.' : '')));
  }

  /* ---------- Доступ (только владелец) ---------- */
  function when(iso) { var d = new Date(new Date(iso).getTime() + 5 * 3600e3).toISOString(); return d.slice(8, 10) + '.' + d.slice(5, 7) + nb + d.slice(11, 16); }
  function vLog(v) {
    var pl = el('ul', 'list'), ll = el('ul', 'list');
    (R.people || []).forEach(function (x) { add(pl, add(el('li'), el('b', '', x.name), el('span', '', RNAME[x.role] || x.role))); });
    (R.log || []).slice().reverse().forEach(function (x) { add(ll, add(el('li'), el('b', '', x.name), el('span', '', when(x.at)))); });
    add(v, add(card('Кто имеет доступ'), pl), add(card('Последние входы по паролю'), ll),
      note('Вход по паролю запоминается на устройстве на 30' + nb + 'дней, поэтому в списке не каждое открытие страницы, а только ввод пароля. Новый пароль или новый профиль — напишите Разработке.'));
  }

  /* ---------- каркас ---------- */
  var SECTS = [['ov', 'Обзор', vOv, 'Что с расходом, заявками и квалами и где нужно вмешаться.'],
    ['chain', 'Реклама → продажи', vChain, 'Путь заявки от рекламы до продажи и место, где он рвётся.'],
    ['prod', 'Товары по месяцам', vProd, 'Какие товары и модули были в рекламе в каком месяце и что они дали.'],
    ['dyn', 'Динамика', vDyn, 'Расход, заявки и квалы по дням, неделям и месяцам.'],
    ['site', 'Сайт и контекст', vSite, 'Сколько людей пришло на сайт, откуда и сколько из них оставили заявку.'],
    ['mgr', 'Менеджеры', vMgr, 'Работа отдела продаж по заявкам из рекламы.'],
    ['jrn', 'Журнал задач', vJrn, 'Что команда делает сейчас и что уже сделано.'],
    ['log', 'Доступ', vLog, 'Кто может открыть дашборд и кто входил.']];
  function sects() { var own = R.user.role === 'owner'; return SECTS.filter(function (s) { return (own || (s[0] !== 'mgr' && s[0] !== 'log')) && (s[0] !== 'site' || (D.site && D.site.length)); }); }
  function draw() {
    var list = sects(), n = $('nav'), v = $('view');
    if (!list.some(function (s) { return s[0] === S.sect; })) S.sect = 'ov';
    if (D.dirs.indexOf(S.dir) < 0) S.dir = D.dirs[0];
    n.textContent = ''; v.textContent = '';
    list.forEach(function (s) {
      var b = el('button', '', s[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(s[0] === S.sect));
      b.addEventListener('click', function () { set('sect', s[0]); window.scrollTo(0, 0); }); n.appendChild(b);
    });
    var cur = list.filter(function (s) { return s[0] === S.sect; })[0];
    $('title').textContent = cur[1];
    $('sub').textContent = cur[3] + ' Данные по ' + dmy(D.through) + ' включительно, обновляются каждое утро.';
    cur[2](v);
    if (D.skipped && D.skipped.length && R.user.role === 'owner') add(v, note('Сегодня утром не собрано: ' + D.skipped.join('; ') + '.'));
  }
  function show(r) {
    R = r;
    if (!r.data) { $('login').classList.remove('hide'); $('msg').textContent = 'Вход выполнен, но цифры ещё не загружены. Они появятся после утреннего обновления.'; return; }
    D = r.data;
    $('ava').textContent = String(R.user.name || '?').slice(0, 1).toUpperCase();
    $('pname').textContent = R.user.name; $('prole').textContent = ROLE[R.user.role] || '';
    $('pupd').textContent = 'Цифры по ' + dm(D.through) + ' включительно';
    $('login').classList.add('hide'); $('app').classList.remove('hide');
    draw();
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
  $('out').addEventListener('click', function () { store.set(null); D = null; R = null; S.sect = 'ov'; S.dir = null; $('prof').classList.add('hide'); ask(''); });
  $('ava').addEventListener('click', function (e) { e.stopPropagation(); var h = $('prof').classList.toggle('hide'); $('ava').setAttribute('aria-expanded', String(!h)); });
  document.addEventListener('click', function (e) { if (!$('prof').contains(e.target)) { $('prof').classList.add('hide'); $('ava').setAttribute('aria-expanded', 'false'); } });
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (D && S.sect === 'dyn') draw(); }, 150); });

  var t = store.get();
  if (!t) ask('');
  else api({ api: 'data', token: t }, function (r) {
    if (r && r.ok) show(r); else { store.set(null); ask('Вход устарел. Введите пароль ещё раз.'); }
  });
})();
