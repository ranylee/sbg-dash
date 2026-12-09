if (window.top !== window.self) { try { window.top.location = window.self.location; } catch (e) { document.documentElement.textContent = ''; } throw new Error('frame'); }
(function () {
  var D = null, R = null, dir = null, grain = 'week', sel = null, sect = 'prod', mmon = null, jdir = '';
  var ROLE = { owner: 'Полная панель: продукты, менеджеры, входы', boss: 'Руководитель: цифры по продуктам и журнал задач' };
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
                set: function (v) { try { v ? localStorage.setItem('sbgdash', v) : localStorage.removeItem('sbgdash'); } catch (e) {} } };
  var MON = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
  var GR = [['day', 'По дням'], ['week', 'По неделям'], ['month', 'По месяцам']];
  var nb = ' ';
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, nb); }
  function usd(n) { if (n === null || n === undefined || !isFinite(n)) return '—'; var p = n.toFixed(2).split('.'); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, nb) + ',' + p[1] + nb + '$'; }
  function dm(s) { return s.slice(8, 10) + '.' + s.slice(5, 7); }
  function addDays(s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function label(k, long) {
    if (grain === 'month') return MON[+k.slice(5, 7) - 1] + nb + k.slice(0, 4);
    if (grain === 'week') { var e = addDays(k, 6); if (e > D.through) e = D.through; return dm(k) + '–' + dm(e) + (long ? '.' + k.slice(0, 4) : ''); }
    return dm(k) + (long ? '.' + k.slice(0, 4) : '');
  }
  function el(tag, attrs, text) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; }
  function rows() { return (D[grain][dir] || []).slice(); }

  function tabs(box, items, cur, on) {
    box.textContent = '';
    items.forEach(function (it) {
      var b = el('button', { type: 'button', 'aria-pressed': String(it[0] === cur) }, it[1]);
      b.onclick = function () { on(it[0]); };
      box.appendChild(b);
    });
  }
  function kpi(val, name, cls) { var d = el('div', { 'class': 'kpi' + (cls ? ' ' + cls : '') }); d.appendChild(el('b', {}, val)); d.appendChild(el('span', {}, name)); return d; }

  function chart(rs) {
    var box = $('chart'); box.textContent = '';
    if (!rs.length) { box.appendChild(el('p', { 'class': 'note' }, 'За этот период заявок и расхода нет.')); return; }
    var W = Math.max(box.clientWidth || 600, 280), H = W < 500 ? 190 : 220, pad = 26, max = Math.max.apply(null, rs.map(function (r) { return r[2]; }).concat([1]));
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Заявки и квалы по периодам');
    var step = (W - 8) / rs.length, bw = Math.max(Math.min(46, step * .68), 3), every = Math.ceil(rs.length / (W < 500 ? 6 : 12)), showVal = step >= 22;
    function rect(x, y, w, h, fill) { var r = document.createElementNS(ns, 'rect'); r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', Math.max(h, 0)); r.setAttribute('rx', 3); r.setAttribute('fill', fill); return r; }
    function text(x, y, s, size, fill) { var t = document.createElementNS(ns, 'text'); t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', size); t.setAttribute('fill', fill); t.textContent = s; return t; }
    rs.forEach(function (r, i) {
      var x = 4 + i * step + (step - bw) / 2, h = (H - pad * 2) * r[2] / max, hq = (H - pad * 2) * r[3] / max, cx = x + bw / 2;
      svg.appendChild(rect(x, H - pad - h, bw, h, r[0] === sel ? '#6fbfb1' : '#8fd0c4'));
      svg.appendChild(rect(x, H - pad - hq, bw, hq, '#0f6e63'));
      if (r[2] && (showVal || r[0] === sel)) svg.appendChild(text(cx, H - pad - h - 6, r[2], 13, '#16202b'));
      if (i % every === 0 || i === rs.length - 1) svg.appendChild(text(cx, H - 6, grain === 'month' ? MON[+r[0].slice(5, 7) - 1] : dm(r[0]), 12, '#5d6b7a'));
    });
    box.appendChild(svg);
  }

  function draw() {
    tabs($('dirs'), D.dirs.map(function (d) { return [d, d]; }), dir, function (d) { dir = d; sel = null; draw(); });
    tabs($('grains'), GR, grain, function (g) { grain = g; sel = null; draw(); });
    var rs = rows();
    if (!sel || !rs.some(function (r) { return r[0] === sel; })) sel = rs.length ? rs[rs.length - 1][0] : null;
    var r = rs.filter(function (x) { return x[0] === sel; })[0];
    $('ptitle').textContent = r ? dir + ', ' + label(r[0], true) : dir + ': данных нет';
    $('ctitle').textContent = 'Заявки ' + { day: 'по дням', week: 'по неделям', month: 'по месяцам' }[grain];
    var k = $('kpis'); k.textContent = '';
    if (r) {
      k.appendChild(kpi(usd(r[1]), 'расход на рекламу'));
      k.appendChild(kpi(num(r[2]), 'заявок'));
      k.appendChild(kpi(r[2] ? usd(r[1] / r[2]) : '—', 'цена заявки'));
      k.appendChild(kpi(num(r[3]), 'квалов'));
      k.appendChild(kpi(r[3] ? usd(r[1] / r[3]) : '—', 'цена квала'));
      k.appendChild(kpi(num(r[4]), 'обработано менеджерами'));
      var offNow = grain === 'day' && D.off && D.off[r[0]];
      k.appendChild(kpi(num(r[5]), offNow ? 'без итога, день нерабочий' : 'без итога', r[5] && !offNow ? 'warn' : ''));
      k.appendChild(kpi('нет данных', 'продажи', 'none'));
    }
    chart(rs);
    var tb = $('rows'); tb.textContent = '';
    rs.slice().reverse().forEach(function (x) {
      var off = grain === 'day' && D.off && D.off[x[0]];
      var tr = el('tr', x[0] === sel ? { 'class': 'on' } : off ? { 'class': 'offday' } : {});
      [label(x[0]), usd(x[1]), num(x[2]), x[2] ? usd(x[1] / x[2]) : '—', num(x[3]), x[3] ? usd(x[1] / x[3]) : '—', num(x[4]), num(x[5])]
        .forEach(function (v) { tr.appendChild(el('td', {}, v)); });
      if (off) tr.firstChild.appendChild(el('small', { 'class': 'off' }, off));
      tr.onclick = function () { sel = x[0]; draw(); };
      tb.appendChild(tr);
    });
  }

  function when(iso) { var d = new Date(new Date(iso).getTime() + 5 * 3600e3).toISOString(); return d.slice(8, 10) + '.' + d.slice(5, 7) + nb + d.slice(11, 16); }
  function drawSect() {
    var own = R.user.role === 'owner';
    var list = own ? [['prod', 'Продукты'], ['jrn', 'Журнал'], ['mgr', 'Менеджеры'], ['log', 'Доступ']] : [['prod', 'Продукты'], ['jrn', 'Журнал']];
    if (!list.some(function (x) { return x[0] === sect; })) sect = 'prod';
    $('sects').classList.remove('hide');
    tabs($('sects'), list, sect, function (x) { sect = x; drawSect(); });
    ['prod', 'jrn', 'mgr', 'log'].forEach(function (x) { $('v-' + x).classList.toggle('hide', x !== sect); });
    if (sect === 'prod') draw();
    if (sect === 'jrn') drawJournal();
    if (sect === 'mgr') {
      var ms = (R.owner && R.owner.managers) || [], months = [];
      ms.forEach(function (m) { if (months.indexOf(m.period) < 0) months.push(m.period); });
      months.sort(); if (!mmon || months.indexOf(mmon) < 0) mmon = months[months.length - 1];
      tabs($('mmonths'), months.map(function (k) { return [k, MON[+k.slice(5, 7) - 1] + nb + k.slice(0, 4)]; }), mmon, function (k) { mmon = k; drawSect(); });
      var ab = ((R.owner && R.owner.absences) || []).filter(function (x) { return x.from.slice(0, 7) <= mmon && x.to.slice(0, 7) >= mmon; });
      var mEnd = addDays(addDays(mmon + '-28', 4).slice(0, 8) + '01', -1);
      var days = function (x) { var a = x.from.slice(0, 10) < mmon + '-01' ? mmon + '-01' : x.from.slice(0, 10), b = x.to.slice(0, 10) > mEnd ? mEnd : x.to.slice(0, 10);
        return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5) + 1; };
      var absDays = function (name) { var n = 0; ab.forEach(function (x) { if (x.who === name) n += days(x); }); return n; };
      var al = $('abs'); al.textContent = '';
      ab.slice().sort(function (a, b) { return a.from < b.from ? -1 : 1; }).forEach(function (x) {
        var li = el('li'), f = x.from.slice(0, 10), t = x.to.slice(0, 10);
        li.appendChild(el('b', {}, x.who + (x.what ? ' — ' + x.what : '')));
        li.appendChild(el('span', {}, f === t ? dm(f) + nb + x.from.slice(11, 16) + '–' + x.to.slice(11, 16) : dm(f) + '–' + dm(t)));
        al.appendChild(li);
      });
      if (!ab.length) al.appendChild(el('li', {}, 'В этом месяце отсутствий не записано.'));
      var tb = $('mrows'); tb.textContent = '';
      ms.filter(function (m) { return m.period === mmon; }).sort(function (a, b) { return b.leads - a.leads; }).forEach(function (m) {
        var tr = el('tr');
        [m.name, num(m.leads), num(m.with_result), num(m.qual), num(m.no_result), num(m.no_result_old), m.speed_h === null || m.speed_h === undefined ? '—' : String(m.speed_h).replace('.', ','), m.speed_n ? m.in_60 + ' из ' + m.speed_n : '—', absDays(m.name) ? absDays(m.name) + ' дн.' : '—']
          .forEach(function (v) { tr.appendChild(el('td', {}, v)); });
        tb.appendChild(tr);
      });
      var fb = $('frows'); fb.textContent = '';
      var fr = ((R.owner && R.owner.foreign) || []).filter(function (x) { return x.period === mmon; });
      fr.forEach(function (x) { var tr = el('tr'); [x.who, x.whose, num(x.leads), num(x.deals), num(x.away), dm(x.last)].forEach(function (v) { tr.appendChild(el('td', {}, v)); }); fb.appendChild(tr); });
      if (!fr.length) { var trf = el('tr'); trf.appendChild(el('td', { colspan: '6' }, R.owner && R.owner.foreign ? 'В этом месяце чужих перемещений не найдено.' : 'Данные появятся после утреннего обновления.')); fb.appendChild(trf); }
      if (!ms.length) { var tr0 = el('tr'); tr0.appendChild(el('td', { colspan: '9' }, 'Данных по менеджерам пока нет: появятся после утреннего обновления.')); tb.appendChild(tr0); }
    }
    if (sect === 'log') {
      var pl = $('people'); pl.textContent = '';
      (R.people || []).forEach(function (x) { var li = el('li'); li.appendChild(el('b', {}, x.name)); li.appendChild(el('span', {}, x.role === 'owner' ? 'полная панель' : 'руководитель')); pl.appendChild(li); });
      var ll = $('logins'); ll.textContent = '';
      (R.log || []).slice().reverse().forEach(function (x) { var li = el('li'); li.appendChild(el('b', {}, x.name)); li.appendChild(el('span', {}, when(x.at))); ll.appendChild(li); });
    }
  }
  function dmy(s) { return s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4); }
  function jitem(title, meta, due, res) {
    var li = el('li'); li.appendChild(el('b', {}, title));
    var m = el('span', { 'class': 'meta' }, meta);
    li.appendChild(m);
    if (due) { var d = el('span', { 'class': 'meta' }, 'Срок: '); d.appendChild(el('span', { 'class': 'due' }, due)); li.appendChild(d); }
    if (res) li.appendChild(el('span', { 'class': 'res' }, res));
    return li;
  }
  function drawJournal() {
    var J = R.journal, wb = $('jwork'), db = $('jdone'); wb.textContent = ''; db.textContent = '';
    var empty = function (box, text) { var li = el('li'); li.appendChild(el('span', { 'class': 'empty' }, text)); box.appendChild(li); };
    if (!J) { $('jdirs').textContent = ''; $('jwt').textContent = 'В работе'; $('jdt').textContent = 'Закрыто'; $('jnote').textContent = '';
      empty(wb, 'Журнал появится после утреннего обновления.'); empty(db, 'Пока пусто.'); return; }
    tabs($('jdirs'), [['', 'Все']].concat((J.dirs || []).map(function (d) { return [d, d]; })), jdir, function (d) { jdir = d; drawJournal(); });
    var fit = function (r) { return !jdir || String(r.dir).indexOf(jdir) >= 0; };
    var w = J.work.filter(fit), d = J.done.filter(fit);
    $('jwt').textContent = 'В работе: ' + w.length; $('jdt').textContent = 'Закрыто: ' + d.length;
    w.forEach(function (r) { wb.appendChild(jitem(r.task, r.dir + ' · ' + r.who, r.due && r.due !== '—' ? r.due : '', r.state)); });
    d.forEach(function (r) { db.appendChild(jitem(r.task, dmy(r.date) + ' · ' + r.dir + ' · ' + r.who, '', r.result)); });
    if (!w.length) empty(wb, 'По этому направлению сейчас задач в работе нет.');
    if (!d.length) empty(db, 'По этому направлению закрытых задач пока нет.');
    $('jnote').textContent = 'Здесь только крупные задачи: что строим, запускаем и закрываем. Мелкие правки в журнал не попадают. «Команда» — отделы под руководством Руслана.' +
      (J.updated ? ' Журнал обновлён ' + dmy(J.updated) + '.' : '');
  }
  function show(r) {
    var data = r.data; R = r;
    if (!data) { $('login').classList.remove('hide'); $('msg').textContent = 'Вход выполнен, но цифры ещё не загружены. Они появятся после утреннего обновления.'; return; }
    D = data; dir = D.dirs[0];
    $('upd').textContent = 'Данные по ' + D.through.slice(8, 10) + '.' + D.through.slice(5, 7) + '.' + D.through.slice(0, 4) + ' включительно. Обновляется каждое утро.';
    $('ava').textContent = String(R.user.name || '?').slice(0, 1).toUpperCase();
    $('pname').textContent = R.user.name; $('prole').textContent = ROLE[R.user.role] || '';
    $('pupd').textContent = 'Цифры по ' + D.through.slice(8, 10) + '.' + D.through.slice(5, 7) + ' включительно';
    $('login').classList.add('hide'); $('app').classList.remove('hide');
    drawSect();
  }
  function ask(text) { $('app').classList.add('hide'); $('login').classList.remove('hide'); $('msg').textContent = text || ''; $('go').disabled = false; $('pw').focus(); }
  function fail() { ask('Нет связи с сервером. Обновите страницу и попробуйте ещё раз.'); }

  $('go').onclick = function () {
    var pw = $('pw').value;
    if (!pw) return;
    $('go').disabled = true; $('msg').textContent = '';
    api({ api: 'login', pw: pw }, function (r) {
      $('pw').value = '';
      if (r && r.ok) { store.set(r.token); show(r); $('go').disabled = false; return; }
      ask(r && r.error === 'pause' ? 'Слишком много неверных попыток. Вход закрыт, попробуйте через ' + r.wait + ' мин.' :
          r && r.error === 'off' ? 'Пароль ещё не задан. Напишите Руслану.' : 'Пароль не подошёл.');
    });
  };
  $('pw').onkeydown = function (e) { if (e.key === 'Enter') $('go').onclick(); };
  $('out').onclick = function () { store.set(null); D = null; R = null; sect = 'prod'; $('prof').classList.add('hide'); ask(''); };
  $('ava').onclick = function (e) { e.stopPropagation(); var h = $('prof').classList.toggle('hide'); $('ava').setAttribute('aria-expanded', String(!h)); };
  document.addEventListener('click', function (e) { if (!$('prof').contains(e.target)) { $('prof').classList.add('hide'); $('ava').setAttribute('aria-expanded', 'false'); } });

  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (D && sect === 'prod') draw(); }, 150); });
  var t = store.get();
  if (!t) ask('');
  else api({ api: 'data', token: t }, function (r) {
    if (r && r.ok) show(r); else { store.set(null); ask('Вход устарел. Введите пароль ещё раз.'); }
  });
})();
