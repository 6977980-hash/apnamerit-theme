/* Apna Merit front-end (vanilla, deferred, no dependencies).
 * Engines (pure, testable in Node): aggregate(), chance(), predict().
 * UI: calculators, predictor, merit-table filter/sort, share, localStorage.
 */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- engines
  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return isFinite(n) ? n : NaN;
  }

  /**
   * Weighted aggregate. formula = {parts:[{key,total,weight,pool?,scale?}], bonus:[{key,part,marks}]}
   * Parts sharing a `pool` are added up first (each multiplied by its `scale`, default 1)
   * and the pool gets the sum of their weights: PU uses (Matric/4 + Inter) / (total/4 + total).
   * values = {o_<key>: obtained, t_<key>: total, b_<key>: true}
   * Returns {aggregate, parts:[{key,label,obtained,total,weight,share}]} or {error}.
   */
  // "ECAT marks" + " marks" would read "ECAT marks marks", "score in %" + " marks" is no better (audit F-24).
  function marksOf(label) { return /marks\s*$|score|%/i.test(label) ? label : label + ' marks'; }

  function aggregate(formula, values) {
    var out = { aggregate: 0, parts: [] };
    var extra = {};
    var pools = {};
    (formula.bonus || []).forEach(function (b) {
      if (values['b_' + b.key]) extra[b.part] = (extra[b.part] || 0) + num(b.marks);
    });
    for (var i = 0; i < formula.parts.length; i++) {
      var p = formula.parts[i];
      var obtained = num(values['o_' + p.key]);
      var total = num(values['t_' + p.key] != null && values['t_' + p.key] !== '' ? values['t_' + p.key] : p.total);
      if (isNaN(obtained)) return { error: 'Enter your ' + marksOf(p.label) + '.', key: p.key };
      if (obtained < 0) return { error: marksOf(p.label) + ' cannot be negative.', key: p.key };
      if (isNaN(total) || total <= 0) return { error: 'Enter the total marks for ' + p.label + '.', key: p.key };
      if (obtained > total) return { error: marksOf(p.label) + ' cannot be more than ' + total + '.', key: p.key };
      // Bonus marks (Hafiz-e-Quran) are added to marks earned and may take a part above its total:
      // PU, UET Taxila and KU divide (marks + additional) by the plain total (audit TL-01).
      var bonus = extra[p.key] || 0;
      var got = obtained + bonus;
      var row = { key: p.key, label: p.label, obtained: got, raw: obtained, bonus: bonus, total: total, weight: num(p.weight), share: (got / total) * num(p.weight) };
      if (p.pool) {
        var sc = p.scale == null ? 1 : num(p.scale);
        var pl = pools[p.pool] || (pools[p.pool] = { w: 0, den: 0, rows: [] });
        pl.w += row.weight;
        pl.den += sc * total;
        row.scaled = sc * got;
        pl.rows.push(row);
      }
      out.parts.push(row);
    }
    Object.keys(pools).forEach(function (k) {
      var pl = pools[k];
      pl.rows.forEach(function (r) { r.share = pl.den > 0 ? pl.w * r.scaled / pl.den : 0; delete r.scaled; });
    });
    out.parts.forEach(function (r) { out.aggregate += r.share; });
    out.aggregate = Math.round(out.aggregate * 10000) / 10000;
    return out;
  }

  /**
   * Reverse calculator (idea 2): marks needed in one part to reach a target aggregate, with the
   * other parts as entered. The aggregate is linear in each part, so two evaluations fix the line.
   * Returns {need, total, pct, max} (need may be < 0 or > total: the caller words that) or {error}.
   */
  function marksNeeded(formula, values, partKey, target) {
    var part = null;
    for (var i = 0; i < formula.parts.length; i++) if (formula.parts[i].key === partKey) part = formula.parts[i];
    if (!part) return { error: 'Unknown part.' };
    var total = num(values['t_' + partKey] != null && values['t_' + partKey] !== '' ? values['t_' + partKey] : part.total);
    if (isNaN(total) || total <= 0) return { error: 'Enter the total marks for ' + part.label + '.', key: partKey };
    var v0 = {}, v1 = {};
    for (var k in values) { v0[k] = values[k]; v1[k] = values[k]; }
    v0['o_' + partKey] = 0; v1['o_' + partKey] = total;
    v0['t_' + partKey] = total; v1['t_' + partKey] = total;
    var a0 = aggregate(formula, v0), a1 = aggregate(formula, v1);
    if (a0.error) return a0;
    if (a1.error) return a1;
    var slope = (a1.aggregate - a0.aggregate) / total;
    if (slope <= 0) return { error: part.label + ' has no weight in this formula.' };
    var need = (target - a0.aggregate) / slope;
    return { need: need, total: total, pct: need / total * 100, max: a1.aggregate, min: a0.aggregate };
  }

  /** Chance label against a reference closing merit with a ± band. */
  function chance(agg, ref, band) {
    if (agg > ref + band) return 'strong';
    if (agg >= ref - band) return 'borderline';
    return 'unlikely';
  }

  /** Merit rows ranked by this formula: `match` / `exclude` patterns on the program name (audit V-04). */
  function formulaRows(rows, f) {
    var m = f.rows && f.rows.match ? new RegExp(f.rows.match) : null, x = f.rows && f.rows.exclude ? new RegExp(f.rows.exclude) : null;
    return (rows || []).filter(function (r) { return (!m || m.test(r.program)) && !(x && x.test(r.program)); });
  }

  /** Rows [{ref,...}] → rows with chance + gap, filtered, best first. */
  function predict(agg, rows, band, filter) {
    filter = filter || {};
    return rows
      .filter(function (r) {
        // A row value may be a list (a university in several provinces): any match counts.
        for (var k in filter) if (filter[k] && (Array.isArray(r[k]) ? r[k].indexOf(filter[k]) < 0 : r[k] !== filter[k])) return false;
        return true;
      })
      .map(function (r) {
        var o = {};
        for (var k in r) o[k] = r[k];
        o.gap = Math.round((agg - r.ref) * 100) / 100;
        o.chance = chance(agg, r.ref, r.band || band); // per-university band (cross-check R-11)
        return o;
      })
      .sort(function (a, b) { return b.ref - a.ref; });
  }

  /**
   * Eligibility floors (audit F-01): floors = [{part,min_pct,label,applies_to,source_url,programs?}],
   * parts = aggregate().parts. Bonus marks never count for eligibility (raw marks / total).
   * Returns the floors the marks fall below, each with the student's own percentage.
   */
  function eligibility(floors, parts) {
    var out = [];
    (floors || []).forEach(function (fl) {
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (p.key !== fl.part) continue;
        var mine = (p.raw == null ? p.obtained : p.raw) / p.total * 100;
        if (mine < num(fl.min_pct)) {
          var o = {};
          for (var k in fl) o[k] = fl[k];
          o.mine = mine;
          o.partLabel = p.label;
          out.push(o);
        }
      }
    });
    return out;
  }

  /** Rows left after failed floors: a floor without `programs` removes every row. */
  function eligibleRows(rows, fails) {
    return rows.filter(function (r) {
      return !fails.some(function (f) { return !f.programs || new RegExp(f.programs).test(r.program); });
    });
  }

  /** Token of a floor in a shared predictor link ("mdcat55"): which minimum was missed, never the marks. */
  function floorToken(fl) { return fl.part + num(fl.min_pct); }

  /** Floors named by a link's `low` value, e.g. "mdcat55,mdcat50"; unknown tokens are ignored. */
  function floorsFromLink(f, low) {
    var t = String(low || '').split(',');
    return (f.elig || []).filter(function (fl) { return t.indexOf(floorToken(fl)) >= 0; }).map(function (fl) {
      var o = {};
      for (var k in fl) o[k] = fl[k];
      o.partLabel = f.parts.filter(function (p) { return p.key === fl.part; }).map(function (p) { return p.label; })[0] || fl.part;
      return o;
    });
  }

  /** A bonus some programs do not add (KU: Hafiz +20 is for BS only, not Pharm-D): {not, agg without it} or null. */
  function withoutBonus(f, values) {
    var out = null;
    (f.bonus || []).forEach(function (b) {
      if (!b.not || !values['b_' + b.key]) return;
      var v2 = {};
      for (var k in values) if (k !== 'b_' + b.key) v2[k] = values[k];
      var r = aggregate(f, v2);
      if (!r.error) out = { not: b.not, agg: r.aggregate };
    });
    return out;
  }

  /**
   * A calculator's saved entry {formula, values, agg} for the predictor: the formula, the minimums its
   * marks miss, and the aggregate without a bonus some programs do not add. null = formula unknown.
   */
  function savedContext(formulas, entry) {
    var f = (formulas || []).filter(function (x) { return x.id === entry.formula; })[0];
    if (!f) return null;
    var r = aggregate(f, entry.values || {});
    return { f: f, fails: r.error ? [] : eligibility(f.elig, r.parts), less: r.error ? null : withoutBonus(f, entry.values) };
  }

  /**
   * "In which list would I have got a seat?" (idea 2026-11-02 #1). cols = [[name, path, [closing per
   * list 1..n or null]]]. Per college: the first list whose closing was <= agg (list 0 = never), the
   * closing in that list (or the last list's), and how far short of the last list. Same rule and order
   * as am_list_when_rows() in inc/colleges.php.
   */
  function listWhen(agg, cols) {
    return cols.map(function (c) {
      var hit = 0, last = null;
      for (var i = 0; i < c[2].length; i++) if (c[2][i] != null && agg >= c[2][i]) { hit = i + 1; break; }
      for (var j = c[2].length - 1; j >= 0; j--) if (c[2][j] != null) { last = c[2][j]; break; }
      return { name: c[0], path: c[1], list: hit, closing: hit ? c[2][hit - 1] : last, short: hit ? 0 : Math.round((last - agg) * 10000) / 10000 };
    }).sort(function (a, b) {
      return ((a.list ? 0 : 1) - (b.list ? 0 : 1)) || (a.list ? a.list - b.list : a.short - b.short) || (b.closing - a.closing);
    });
  }

  /**
   * "Is it worth it?" (idea 2026-11-02 #4): the aggregate with `step` more marks in one part (capped
   * at its total) and the programs (rows with .ref) that the extra marks newly reach.
   * Returns {from, to, total, agg, next, gain, more:[rows]} or {error}.
   */
  function whatIf(formula, values, key, step, rows) {
    var a = aggregate(formula, values);
    if (a.error) return a;
    var v = {}, part = null;
    for (var k in values) v[k] = values[k];
    a.parts.forEach(function (p) { if (p.key === key) part = p; });
    if (!part) return { error: 'Unknown part.' };
    var to = Math.min(part.raw + step, part.total);
    v['o_' + key] = to;
    var b = aggregate(formula, v);
    if (b.error) return b;
    var more = (rows || []).filter(function (r) { return b.aggregate >= r.ref && a.aggregate < r.ref; }).sort(function (x, y) { return y.ref - x.ref; });
    return { from: part.raw, to: to, total: part.total, agg: a.aggregate, next: b.aggregate, gain: Math.round((b.aggregate - a.aggregate) * 10000) / 10000, more: more };
  }

  /**
   * One profile → one formula's values (idea 2026-11-02 #3). map = {part key: profile field, "a|b"
   * = first filled, "zero" = 0}; profile = {o_<field>, t_<field>}. Returns {values} or {missing: field}.
   */
  function profileValues(map, profile) {
    var values = {};
    for (var key in map) {
      if (map[key] === 'zero') { values['o_' + key] = 0; continue; }
      var opts = map[key].split('|'), got = '';
      for (var i = 0; i < opts.length && !got; i++) if (profile['o_' + opts[i]] !== '' && profile['o_' + opts[i]] != null) got = opts[i];
      if (!got) return { missing: opts[0] };
      values['o_' + key] = profile['o_' + got];
      if (profile['t_' + got] !== '' && profile['t_' + got] != null) values['t_' + key] = profile['t_' + got];
    }
    return { values: values };
  }

  var AM = { aggregate: aggregate, formulaRows: formulaRows, chance: chance, predict: predict, eligibility: eligibility, eligibleRows: eligibleRows, floorToken: floorToken, floorsFromLink: floorsFromLink, withoutBonus: withoutBonus, savedContext: savedContext, marksNeeded: marksNeeded, listWhen: listWhen, whatIf: whatIf, profileValues: profileValues };
  root.AM = AM;
  if (typeof module !== 'undefined' && module.exports) module.exports = AM;
  if (typeof document === 'undefined') return;

  // ---------------------------------------------------------------- helpers
  var LABEL = { strong: 'Strong', borderline: 'Borderline', unlikely: 'Unlikely' };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function pct(n) { return n.toFixed(2) + '%'; }
  function data(el, cls) {
    var s = $('script.' + cls, el);
    try { return s ? JSON.parse(s.textContent) : null; } catch (e) { return null; }
  }
  function waLink(text) { return 'https://wa.me/?text=' + encodeURIComponent(text); }
  // Privacy (2026-12-25): marks and aggregates never sit in the address bar, where Analytics and ad
  // tags read them. Shared links carry them after "#"; am_marks_guard() (inc/analytics.php) moves them
  // (and old "?" links) into window.amQ before any tag loads. WhatsApp buttons keep the text in
  // data-am-walink, not in href, for the same reason (outbound-click tracking).
  function waAttr(text) { return 'href="https://wa.me/" data-am-walink="' + esc(waLink(text)) + '"'; }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-am-walink]');
    if (!a) return;
    e.preventDefault();
    var u = a.getAttribute('data-am-walink'), w = window.open(u, '_blank');
    if (w) { try { w.opener = null; } catch (x) { /* cross-origin */ } } else location.href = u;
  });
  // Inputs of a shared link as an object. A damaged %-code is kept as typed instead of stopping the page.
  function getQuery() {
    var qs = {}, dec = function (s) { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; } };
    ('&' + (window.amQ || '') + '&' + location.search.slice(1)).replace(/&([^=&]+)=([^&]*)/g, function (m, k, v) { qs[dec(k)] = dec(v); });
    return qs;
  }
  function withMarks(base, obj) { return withQuery(base, obj).replace('?', '#'); }
  function withQuery(base, obj) {
    var parts = [];
    for (var k in obj) if (obj[k] !== '' && obj[k] != null && obj[k] !== false) parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(obj[k] === true ? '1' : obj[k]));
    return base.replace(/[?#].*$/, '') + (parts.length ? '?' + parts.join('&') : '');
  }
  function setQuery(obj) {
    try { history.replaceState(null, '', withQuery(location.pathname, obj)); } catch (e) { /* file: or sandbox */ }
  }
  // "5 programs Strong, 2 Borderline" for share texts (chance list already computed).
  function chanceSummary(list) {
    var n = { strong: 0, borderline: 0 };
    list.forEach(function (r) { if (n[r.chance] != null) n[r.chance]++; });
    if (!n.strong && !n.borderline) return '';
    return (n.strong ? n.strong + ' program' + (n.strong > 1 ? 's' : '') + ' Strong' : '') + (n.strong && n.borderline ? ', ' : '') + (n.borderline ? n.borderline + ' Borderline' : '');
  }

  function chanceList(list, empty) {
    if (!list.length) return '<p>' + esc(empty) + '</p>';
    var groups = { strong: [], borderline: [], unlikely: [] };
    list.forEach(function (r) { groups[r.chance].push(r); });
    // Programs in order of their best closing merit (MBBS public before MBBS private before BDS), so a
    // Strong list of private colleges does not hide the public ones further down (audit FE).
    var rank = {};
    list.slice().sort(function (a, b) { return b.ref - a.ref; }).forEach(function (r) {
      var k = (r.uni || '') + '|' + r.program;
      if (!(k in rank)) rank[k] = Object.keys(rank).length;
    });
    var college = list.every(function (r) { return r.campus; }) && Object.keys(rank).length <= 4;
    var html = '';
    ['strong', 'borderline', 'unlikely'].forEach(function (g) {
      var rows = groups[g];
      if (!rows.length) return;
      if (college) rows = rows.slice().sort(function (a, b) { return rank[(a.uni || '') + '|' + a.program] - rank[(b.uni || '') + '|' + b.program] || b.ref - a.ref; });
      var max = g === 'unlikely' ? 10 : 50;
      html += '<h3><span class="am-chip am-chip--' + g + '">' + LABEL[g] + '</span> ' + rows.length + ' program' + (rows.length > 1 ? 's' : '') + '</h3>' +
        (rows.length > max ? '<p class="am-muted">Showing the first ' + max + ' of ' + rows.length + ', highest closing merit first. Pick a university, field or province to narrow the list.</p>' : '') + '<ul class="am-plist">';
      rows.slice(0, max).forEach(function (r) {
        var name = (r.uni ? r.uni + ': ' : '') + r.program + (r.campus ? ' (' + r.campus + (r.shift ? ', ' + r.shift : '') + ')' : '');
        var link = r.url ? '<a href="' + esc(r.url) + '">' + esc(name) + '</a>' : esc(name);
        html += '<li>' + link + ' <span class="am-muted">closed at ' + pct(r.ref) + ' (' + r.year + '), you are ' + (r.gap >= 0 ? '+' : '') + r.gap.toFixed(2) + (r.now ? '; ' + esc(r.now[1]) + ' so far: ' + pct(r.now[0]) : '') + (r.agg0 ? '; without Hafiz marks, which it does not add: ' + pct(r.agg0) : '') + '</span></li>';
      });
      html += '</ul>';
    });
    return html;
  }

  // Suggested preference order (idea 3): one university's programs, highest closing merit first,
  // grouped Reach (Unlikely within 2 bands), Match (Borderline) and Safe (Strong); copy as a numbered list.
  var PREF = { unlikely: 'Reach', borderline: 'Match', strong: 'Safe' };
  function prefList(list, band, guideUrl) {
    var unis = {};
    list.forEach(function (r) { unis[r.uni || ''] = true; });
    if (Object.keys(unis).length !== 1 || list.length < 2) return '';
    band = list[0].band || band;
    var rows = list.filter(function (r) { return r.chance !== 'unlikely' || r.gap >= -band * 2; })
      .sort(function (a, b) { return b.ref - a.ref; });
    if (rows.length < 2) return '';
    // College-wise lists (every row has a campus, few programs): one preference list per program,
    // because MBBS public, MBBS private and BDS are separate forms. Otherwise one list of programs.
    var progs = {};
    rows.forEach(function (r) { progs[r.program] = true; });
    var byProg = rows.every(function (r) { return r.campus; }) && Object.keys(progs).length <= 4;
    var groups = byProg ? Object.keys(progs).map(function (pg) { return { label: pg, rows: rows.filter(function (r) { return r.program === pg; }) }; }) : [{ label: '', rows: rows }];
    var name = function (r) { return byProg ? r.campus + (r.shift ? ' (' + r.shift + ')' : '') : r.program + (r.campus ? ' (' + r.campus + (r.shift ? ', ' + r.shift : '') + ')' : ''); };
    var html = '';
    groups.forEach(function (g) {
      if (g.rows.length < 2) return;
      var li = g.rows.map(function (r) {
        return '<li>' + esc(name(r)) + ' <span class="am-chip am-chip--' + r.chance + '">' + PREF[r.chance] + '</span> <span class="am-muted">' + pct(r.ref) + '</span></li>';
      }).join('');
      var text = (g.label ? g.label + '\n' : '') + g.rows.map(function (r, i) { return (i + 1) + '. ' + name(r) + ' (' + PREF[r.chance] + ', closed at ' + pct(r.ref) + ')'; }).join('\n');
      html += (g.label ? '<h3>' + esc(g.label) + '</h3>' : '') + '<ol class="am-pref">' + li + '</ol><p><button type="button" class="am-btn" data-am-copy="' + esc(text) + '">Copy ' + (g.label ? esc(g.label) + ' ' : '') + 'preference list</button></p>';
    });
    if (!html) return '';
    return '<h2>Suggested preference order</h2><p class="am-muted">Highest closing merit first: Reach (within ' + band * 2 + ' points above you), then Match, then Safe. Allotment is merit-cum-preference, so a high first choice never costs you a lower one; rearrange within each group by the college you would rather attend, and never leave out a college you would still accept.' +
      (guideUrl ? ' <a href="' + esc(guideUrl) + '">How to fill the preference list</a>.' : '') + '</p>' + html;
  }

  // What a chance label does not cover (audit V-06), under every chance list.
  var LIMITS = '<p class="am-muted"><strong>Merit comparison only.</strong> It does not check your subjects, minimum marks, domicile, quota or seat category. Read the official admission notice before you apply.</p>';

  // Rows two or more admissions old: the university has published nothing newer for them.
  function oldNote(list, uni, year) {
    var old = list.filter(function (r) { return r.year <= year; });
    if (!old.length) return '';
    var top = Math.max.apply(null, old.map(function (r) { return r.year; }));
    return '<p class="am-muted"><strong>Older figures:</strong> ' + (old.length === list.length ? 'all programs below use ' : old.length + ' of the ' + list.length + ' programs below use ') + top + (old.some(function (r) { return r.year < top; }) ? ' or older' : '') + ' closing merits, the newest we have from ' + esc(uni) + ' for them. Treat them as a rough guide.</p>';
  }

  // Rows that do not add a bonus are compared with the aggregate without it.
  function lessBonus(list, less, rows, band, filter) {
    if (!less || !list.length) return list;
    var no = new RegExp(less.not), hit = function (r) { return no.test(r.program); };
    var l2 = predict(less.agg, rows.filter(hit), band, filter);
    l2.forEach(function (r) { r.agg0 = less.agg; });
    return list.filter(function (r) { return !hit(r); }).concat(l2).sort(function (x, y) { return y.ref - x.ref; });
  }

  // tail: 'none' (no merit rows to list), 'all' (list removed) or 'some' (matching programs removed).
  function eligNotice(fails, tail) {
    return '<div class="am-answer am-elig" role="status">' + fails.map(function (f) {
      return '<p><strong>Below the ' + esc(f.label) + ' of ' + num(f.min_pct) + '%</strong> (' + (f.mine == null ? esc(f.partLabel) : 'your ' + esc(f.partLabel) + ': ' + (Math.floor(f.mine * 100) / 100).toFixed(2) + '%') + ', <a href="' + esc(f.source_url) + '" rel="noopener" target="_blank">source</a>). With these marks you ' + (f.note ? 'do not meet the standard minimum for' : 'are not eligible for') + ' ' + esc(f.applies_to) + ' this year' +
        (tail === 'none' ? '.' : tail === 'all' || !f.programs ? ', so no colleges or programs are listed.' : ', so those programs are left out below.') + (f.note ? ' ' + esc(f.note) : '') + '</p>';
    }).join('') + '</div>';
  }

  // Number fields hold '' for "1,050": badInput says so in most browsers; for the rest remember
  // that something was typed (am-typed) so the message can still name the comma (audit F-24).
  document.addEventListener('input', function (e) {
    var i = e.target;
    if (!i || i.type !== 'number') return;
    if (i.value !== '' || /^delete/.test(e.inputType || '')) i.removeAttribute('data-am-typed');
    else if (e.inputType && /^insert/.test(e.inputType)) i.setAttribute('data-am-typed', '');
  });
  function notNumber(i) { return (i.validity && i.validity.badInput) || (i.value === '' && i.hasAttribute('data-am-typed')); }

  function formValues(scope) {
    var v = {};
    $$('input', scope).forEach(function (i) { v[i.name] = i.type === 'checkbox' ? i.checked : i.value; });
    return v;
  }

  // ---------------------------------------------------------------- calculator
  $$('form[data-am-calc]').forEach(function (form) {
    var cfg = data(form, 'am-calc-data');
    if (!cfg) return;
    var key = 'am:calc:' + form.getAttribute('data-am-calc');
    var out = $('.am-result', form);
    var pick = $('[data-am-formula]', form);

    function current() {
      var id = pick ? pick.value : cfg.formulas[0].id;
      for (var i = 0; i < cfg.formulas.length; i++) if (cfg.formulas[i].id === id) return cfg.formulas[i];
      return cfg.formulas[0];
    }
    function fieldset(f) { return $('fieldset[data-am-fid="' + f.id + '"]', form); }
    function show() {
      $$('fieldset[data-am-fid]', form).forEach(function (fs) {
        var on = fs.getAttribute('data-am-fid') === current().id;
        fs.hidden = !on;
        $$('input', fs).forEach(function (i) { i.disabled = !on; });
      });
    }

    var saved = store.get(key);
    // A shared link (?f=pmdc&o_mdcat=160&t_mdcat=180...) wins over this device's saved marks.
    var q = getQuery(), fromLink = null;
    for (var qk in q) if (/^(o|t|b)_/.test(qk)) { fromLink = { formula: q.f || '', values: {} }; break; }
    if (fromLink) {
      for (qk in q) if (/^(o|t|b)_/.test(qk)) fromLink.values[qk] = qk.charAt(0) === 'b' ? q[qk] === '1' : q[qk];
      if (!fromLink.formula || !cfg.formulas.some(function (f) { return f.id === fromLink.formula; })) fromLink.formula = cfg.formulas[0].id;
      saved = fromLink;
    }
    if (saved) {
      if (pick && saved.formula) pick.value = saved.formula;
      $$('input', form).forEach(function (i) {
        var fs = i.closest('fieldset');
        var v = saved.values && fs && fs.getAttribute('data-am-fid') === saved.formula ? saved.values[i.name] : undefined;
        if (v === undefined) return;
        if (i.type === 'checkbox') i.checked = !!v; else i.value = v;
      });
    }
    show();
    if (pick) pick.addEventListener('change', function () { show(); out.hidden = true; });

    function run(quiet) {
      var f = current();
      var values = formValues(fieldset(f));
      // A number field typed as "1,050" reads as empty: say why instead of "Enter your marks" (F-24).
      var typo = $$('input[type="number"]', fieldset(f)).filter(notNumber)[0];
      var r = typo ? { error: 'Enter numbers only, without commas.', el: typo } : aggregate(f, values);
      if (r.error) {
        if (quiet) return;
        out.hidden = false;
        out.innerHTML = '<p class="am-error" role="alert">' + esc(r.error) + '</p>';
        var bad = r.el || $('[name="o_' + r.key + '"]', fieldset(f));
        if (bad) bad.focus();
        return;
      }
      store.set(key, { formula: f.id, values: values, agg: r.aggregate });
      var agg = r.aggregate;
      // Shareable result: the copied link carries the marks after "#", the WhatsApp text the chances (idea 1).
      var link = { f: f.id };
      for (var vk in values) if (values[vk] !== '' && values[vk] !== false) link[vk] = values[vk];
      var resultUrl = withMarks(cfg.url, link);
      var fails = eligibility(f.elig, r.parts);
      var fRows = formulaRows(cfg.rows, f); // only programs this formula ranks
      var rowsOk = fRows.length ? eligibleRows(fRows, fails) : [];
      var blocked = fails.length && fRows.length && !rowsOk.length;
      var list = blocked || !rowsOk.length ? [] : predict(agg, rowsOk, cfg.band);
      var less = withoutBonus(f, values);
      list = lessBonus(list, less, rowsOk, cfg.band);
      var summary = chanceSummary(list);
      var text = cfg.share.replace('{uni}', cfg.uni).replace('{aggregate}', agg.toFixed(2)).replace('{chances}', summary ? ' (' + summary + ')' : '').replace('{url}', resultUrl);
      var rows = '';
      r.parts.forEach(function (p) {
        rows += '<tr><td>' + esc(p.label) + '</td><td>' + (p.bonus ? p.raw + ' + ' + p.bonus : p.obtained) + ' / ' + p.total + '</td><td>' + p.weight + '%</td><td>' + p.share.toFixed(4) + '</td></tr>';
      });
      var html = '<p class="am-result-main">Your ' + esc(cfg.uni) + ' aggregate is <strong>' + pct(agg) + '</strong></p>' +
        '<div class="am-table-wrap am-fit"><table class="am-table"><caption>How your aggregate adds up</caption><thead><tr><th scope="col">Part</th><th scope="col">Marks</th><th scope="col">Weight</th><th scope="col">Points</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="am-share"><a class="am-btn am-btn--wa" ' + waAttr(text) + '>Share on WhatsApp</a> <button type="button" class="am-btn" data-am-copy="' + esc(text) + '">Copy message</button> <button type="button" class="am-btn" data-am-copy="' + esc(resultUrl) + '">Copy link</button>' +
        ' <button type="button" class="am-btn" data-am-img data-uni="' + esc(cfg.uni) + '" data-agg="' + agg.toFixed(2) + '" data-sum="' + esc(summary) + '">Save as image</button></div>';
      if (fails.length) html += eligNotice(fails, !fRows.length ? 'none' : blocked ? 'all' : 'some');
      if (blocked) {
        // Not eligible anywhere: aggregate and breakdown stay, the "Where can you get in?" list goes.
      } else if (fRows.length) {
        html += '<h2>Where can you get in?</h2><p class="am-muted">Compared with the ' + esc(cfg.uni) + ' newest published final closing merits (open merit, ' + esc(cfg.listName) + '; the year is shown on each row)' + (cfg.nowNote ? '. ' + esc(cfg.nowNote) : '') + '. Borderline = within ±' + cfg.band + ' of the closing aggregate. <a href="' + esc(cfg.meritUrl || '#') + '">Full merit list</a>.</p>' + oldNote(list, cfg.uni, cfg.oldYear) +
          (f.rows ? '<p class="am-muted">' + esc(f.rows.note) + '</p>' : '') + chanceList(list, 'No programs to compare yet.') + LIMITS;
      } else if (f.rows) {
        html += '<div class="am-answer"><p>' + esc(f.rows.note) + (cfg.meritUrl ? ' <a href="' + esc(cfg.meritUrl) + '">' + esc(cfg.uni) + ' merit list</a>.' : '') + '</p></div>';
      } else if (cfg.noRows) {
        html += cfg.noRows;
      }
      if (cfg.predUrl && !blocked && !(f.rows && !fRows.length)) {
        html += '<p><a href="' + esc(cfg.predUrl + '#agg=' + agg.toFixed(2) + (fRows.length ? '&uni=' + encodeURIComponent(cfg.uni) : '') + (f.rows && f.rows.field ? '&field=' + f.rows.field : '') + (fRows.length ? '&f=' + f.id + (fails.length ? '&low=' + fails.map(floorToken).join(',') : '') + (less ? '&agg0=' + less.agg.toFixed(2) : '') : '')) + '">Open this aggregate in the merit predictor</a></p>';
      }
      // Reverse calculator (idea 2): marks needed in one part (default: the test) for a target program.
      if (fRows.length) {
        var solve = f.parts.filter(function (p) { return /test|mdcat|ecat|net|nat|sat/i.test(p.key + ' ' + p.label); })[0] || f.parts[0];
        var targets = fRows.slice().sort(function (a, b) { return b.ref - a.ref; }).map(function (r, i) {
          var nm = r.program + (r.campus ? ' (' + r.campus + (r.shift ? ', ' + r.shift : '') + ')' : '');
          return '<option value="' + i + '">' + esc(nm) + ' — ' + pct(r.ref) + ' (' + r.year + ')</option>';
        }).join('');
        var parts = f.parts.filter(function (p) { return num(p.weight) > 0; }).map(function (p) {
          return '<option value="' + esc(p.key) + '"' + (p.key === solve.key ? ' selected' : '') + '>' + esc(p.label) + '</option>';
        }).join('');
        html += '<h2>Marks needed for a target</h2><p class="am-muted">Pick a program: with your other marks as entered, this is the least you need in one part to reach its newest closing merit.</p>' +
          '<div class="am-target"><div class="am-field"><label for="am-tg-' + esc(form.getAttribute('data-am-calc')) + '">Target program</label><select id="am-tg-' + esc(form.getAttribute('data-am-calc')) + '" data-am-target>' + targets + '</select></div>' +
          '<div class="am-field"><label for="am-tp-' + esc(form.getAttribute('data-am-calc')) + '">Solve for</label><select id="am-tp-' + esc(form.getAttribute('data-am-calc')) + '" data-am-part>' + parts + '</select></div>' +
          '<p class="am-result-main" data-am-need></p></div>';
      }
      // "Is it worth it?" (idea 2026-11-02 #4): what a few more marks in the test or FSc would add.
      var steps = { 1100: 20, 550: 10, 400: 20, 180: 10 }, ifs = '';
      r.parts.forEach(function (p) {
        if (!p.weight || p.raw >= p.total || p.key === 'matric' || /^(matric|ssc|o level)/i.test(p.label)) return;
        var w = whatIf(f, values, p.key, steps[p.total] || Math.max(1, Math.round(p.total * 0.05)), rowsOk);
        if (w.error || w.gain <= 0) return;
        var names = w.more.slice(0, 3).map(function (x) { return esc(x.program + (x.campus ? ' (' + x.campus + ')' : '')); }).join(', ');
        ifs += '<li><strong>+' + (w.to - w.from) + ' marks in ' + esc(p.label) + '</strong> (' + w.from + ' → ' + w.to + ' / ' + w.total + '): ' + pct(w.agg) + ' → <strong>' + pct(w.next) + '</strong> (+' + w.gain.toFixed(2) + ').' +
          (rowsOk.length && !blocked ? (w.more.length ? ' Newly reaches ' + w.more.length + ' program' + (w.more.length > 1 ? 's' : '') + ': ' + names + (w.more.length > 3 ? ' and more' : '') + '.' : ' No new program reaches its closing merit.') : '') + '</li>';
      });
      if (ifs) html += '<h2>Is a retake or improvement worth it?</h2><p class="am-muted">With your other marks as entered, this is what a few more marks in one part would add' + (rowsOk.length && !blocked ? ', against the newest closing merits above' : '') + '. Check that your board or test allows an improvement or a new attempt.</p><ul class="am-whatif">' + ifs + '</ul>';
      out.hidden = false;
      out.innerHTML = html;
      var tgt = $('[data-am-target]', out);
      if (tgt) {
        var needOut = $('[data-am-need]', out), partSel = $('[data-am-part]', out);
        var sorted = fRows.slice().sort(function (a, b) { return b.ref - a.ref; });
        var showNeed = function () {
          var r = sorted[+tgt.value], key = partSel.value, m = marksNeeded(f, values, key, r.ref), lbl = '';
          f.parts.forEach(function (p) { if (p.key === key) lbl = p.label; });
          if (m.error) { needOut.textContent = m.error; return; }
          var whole = m.total >= 50 && m.total === Math.floor(m.total);
          var fmt = function (n) { return whole ? String(Math.max(0, Math.ceil(n - 1e-9))) : Math.max(0, n).toFixed(2); };
          var floor = null;
          (f.elig || []).forEach(function (fl) { if (fl.part === key && (!fl.programs || new RegExp(fl.programs).test(r.program))) floor = floor == null ? num(fl.min_pct) : Math.max(floor, num(fl.min_pct)); });
          var txt;
          if (m.need > m.total) txt = 'Not reachable this way: even full marks in ' + lbl + ' give ' + pct(m.max) + ', below ' + pct(r.ref) + '.';
          else if (m.need <= 0) txt = 'Your other marks alone already reach ' + pct(r.ref) + '.';
          else txt = 'You need at least <strong>' + fmt(m.need) + ' / ' + m.total + '</strong> in ' + esc(lbl) + ' (' + m.pct.toFixed(1) + '%) to reach ' + pct(r.ref) + ', the newest closing merit (' + r.year + ').' +
            (m.need + cfg.band / ((m.max - m.min) / m.total) <= m.total ? ' For a Strong chance (+' + cfg.band + ') about ' + fmt(m.need + cfg.band / ((m.max - m.min) / m.total)) + '.' : ' A Strong margin (+' + cfg.band + ') would need more than full marks.');
          if (floor != null && m.need / m.total * 100 < floor && m.need <= m.total) txt += ' The minimum to apply is ' + floor + '% (' + fmt(floor * m.total / 100) + ' / ' + m.total + ').';
          needOut.innerHTML = txt;
        };
        tgt.addEventListener('change', showNeed);
        partSel.addEventListener('change', showNeed);
        showNeed();
      }
      if (!quiet) out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    form.addEventListener('submit', function (e) { e.preventDefault(); run(false); });
    form.addEventListener('reset', function () {
      out.hidden = true;
      store.set(key, null);
      setTimeout(show, 0);
    });
    if (saved) run(true);
  });

  // ---------------------------------------------------------------- predictor
  $$('form[data-am-predictor]').forEach(function (form) {
    var cfg = data(form, 'am-pred-data');
    if (!cfg) return;
    var out = $('.am-result', form);
    var key = 'am:predictor';
    var saved = store.get(key);
    if (saved) $$('input,select', form).forEach(function (i) { if (saved[i.name] != null) i.value = saved[i.name]; });
    // ?agg=81.5&uni=PU&field=&prov= (from calculators, merit-list pages and shared links) wins over the saved values.
    var qs = getQuery();
    if (qs.agg) {
      form.agg.value = qs.agg;
      if (!(num(form.agg.value) > 0 && num(form.agg.value) <= 100)) form.agg.setAttribute('data-am-badlink', '');
      ['uni', 'field', 'prov', 'sector'].forEach(function (k) { if (form[k]) form[k].value = qs[k] || ''; });
      saved = true;
    }
    // Which formula and which missed minimums an aggregate stands for: kept for that aggregate and
    // university only, from the link or from the last visit (saved-aggregate bypass, 2026-12-25).
    var from = qs.agg ? qs : saved || {};
    var known = from.f ? { agg: num(from.agg), uni: from.uni, f: from.f, low: from.low || '', agg0: from.agg0 || '' } : null;
    // Aggregates saved by the calculators on this device → one-tap buttons.
    var box = $('.am-saved', form);
    var mine = (cfg.saved || []).map(function (s) {
      var v = store.get('am:calc:' + s.id);
      return v && typeof v.agg === 'number' ? { uni: s.uni, agg: v.agg, ctx: savedContext(s.formulas, v), many: s.formulas.length > 1 } : null;
    }).filter(Boolean);
    // {f, fails, less} for the aggregate in the box, or null when it was typed by hand.
    function context(agg, uni) {
      var s = (cfg.saved || []).filter(function (x) { return x.uni === uni; })[0];
      if (!s) return null;
      if (known && known.uni === uni && Math.abs(known.agg - agg) < 0.006) {
        var f = s.formulas.filter(function (x) { return x.id === known.f; })[0];
        var not = f && (f.bonus || []).filter(function (b) { return b.not; })[0];
        if (f) return { f: f, fails: floorsFromLink(f, known.low), less: not && num(known.agg0) > 0 ? { not: not.not, agg: num(known.agg0) } : null };
      }
      var m = mine.filter(function (x) { return x.uni === uni && x.ctx && x.agg.toFixed(2) === agg.toFixed(2); })[0];
      return m ? m.ctx : null;
    }
    var used = null; // the saved aggregate a chip put in the box, named at the top of the result (F-21)
    if (box && mine.length) {
      box.innerHTML = '<p class="am-muted">Or use a saved aggregate:</p>' + mine.map(function (m) {
        return '<button type="button" class="am-btn" data-uni="' + esc(m.uni) + '" data-agg="' + m.agg.toFixed(2) + '">' + esc(m.uni) + ' ' + pct(m.agg) + (m.ctx && m.many ? ' (' + esc(m.ctx.f.label.replace(/[:(].*$/, '').trim()) + ')' : '') + '</button>';
      }).join(' ');
      box.hidden = false;
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-agg]');
        if (!b) return;
        form.agg.value = b.getAttribute('data-agg');
        if (form.uni) form.uni.value = b.getAttribute('data-uni');
        // The saved aggregate brings its own formula: a Field picked for another one would list the wrong programs.
        var c = (known = null, context(num(form.agg.value), b.getAttribute('data-uni')));
        if (form.field) form.field.value = (c && c.f.rows && c.f.rows.field) || '';
        used = { uni: b.getAttribute('data-uni'), agg: form.agg.value };
        run(false);
      });
    }

    function run(quiet) {
      var agg = num(form.agg.value);
      var bad = notNumber(form.agg);
      if (bad || isNaN(agg) || agg <= 0 || agg > 100) {
        if (quiet && !form.agg.hasAttribute('data-am-badlink')) return;
        out.hidden = false;
        out.innerHTML = '<p class="am-error" role="alert">' + (bad ? 'Enter numbers only, without commas.' : 'Enter an aggregate between 0 and 100.') + '</p>';
        if (!quiet) form.agg.focus();
        return;
      }
      if (form.uni && !form.uni.value) {
        // Aggregates of different formulas are not comparable (audit V-04): no labels without a university.
        out.hidden = false;
        out.innerHTML = '<p class="am-error" role="alert">Choose the university whose formula gave you this aggregate.</p><p class="am-muted">Each university has its own formula, so ' + esc(form.agg.value) + '% at one is not ' + esc(form.agg.value) + '% at another. To see every university together, enter your marks once in the <a href="/aggregate-calculator/#all">all-universities aggregate calculator</a>.</p>';
        if (!quiet) form.uni.focus();
        return;
      }
      var filter = { uni: form.uni ? form.uni.value : '', field: form.field ? form.field.value : '', prov: form.prov ? form.prov.value : '', sector: form.sector ? form.sector.value : '' };
      var ctx = context(agg, filter.uni), fails = ctx ? ctx.fails : [];
      var keep = ctx ? { f: ctx.f.id, low: fails.map(floorToken).join(','), agg0: ctx.less ? ctx.less.agg.toFixed(2) : '' } : {};
      store.set(key, { agg: form.agg.value, uni: filter.uni, field: filter.field, prov: filter.prov, sector: filter.sector, f: keep.f, low: keep.low, agg0: keep.agg0 });
      out.hidden = false;
      var head = used && used.agg === form.agg.value && used.uni === filter.uni ? '<p class="am-result-main">Using your saved ' + esc(used.uni) + ' aggregate ' + esc(used.agg) + '%</p>' : '';
      var uniCfg = (cfg.saved || []).filter(function (s) { return s.uni === filter.uni; })[0];
      var calcLink = uniCfg && uniCfg.url ? '<a href="' + esc(uniCfg.url) + '">' + esc(filter.uni) + ' calculator</a>' : 'calculator';
      var rows = cfg.rows.filter(function (r) { return r.uni === filter.uni; });
      // The same rules as the calculator: only programs this formula ranks, minus those whose minimum the marks miss.
      var ranked = ctx ? formulaRows(rows, ctx.f) : rows, rowsOk = eligibleRows(ranked, fails);
      if (ctx && !rowsOk.length) {
        out.innerHTML = head + (fails.length ? eligNotice(fails, ranked.length ? 'all' : 'none') : '') +
          (ranked.length ? '' : '<div class="am-answer"><p><strong>' + esc(ctx.f.label) + '.</strong> ' + esc((ctx.f.rows || {}).note || '') + '</p></div>') + '<p class="am-muted">Change your marks or formula in the ' + calcLink + '.</p>';
        return;
      }
      var list = lessBonus(predict(agg, rowsOk, cfg.band, filter), ctx && ctx.less, rowsOk, cfg.band, filter);
      // Programs of the same university ranked by another formula (PU engineering): out, unless their field is picked.
      var other = ctx ? predict(agg, rows, cfg.band, filter).filter(function (r) { return r.ff && !formulaRows([r], ctx.f).length; }) : list.filter(function (r) { return r.ff && filter.field !== r.ff.field; });
      if (!ctx) list = list.filter(function (r) { return !(r.ff && filter.field !== r.ff.field); });
      var below = list.filter(function (r) { return r.min && agg < r.min; });
      var note = other.length && filter.uni ? '<p class="am-muted"><strong>' + other.length + ' ' + esc(other[0].ff.field) + ' programs left out:</strong> they use another formula (' + esc(other[0].ff.label) + '). Work out that aggregate, then set Field to ' + esc(other[0].ff.field.charAt(0).toUpperCase() + other[0].ff.field.slice(1)) + '.</p>' : '';
      if (fails.length) note = eligNotice(fails, 'some') + note;
      if (!ctx && uniCfg && uniCfg.formulas.length > 1) {
        var as = uniCfg.formulas.filter(function (x) { return filter.field && x.rows && x.rows.field === filter.field; })[0] || uniCfg.formulas[0];
        note = '<p class="am-muted"><strong>Formula assumed:</strong> ' + esc(as.label) + '. An aggregate from another ' + esc(filter.uni) + ' formula, or with marks below a minimum, does not compare with this list: check it in the ' + calcLink + '.</p>' + note;
      }
      if (below.length) {
        list = list.filter(function (r) { return !(r.min && agg < r.min); });
        var ex = below[0];
        note += '<div class="am-answer am-elig" role="status"><p><strong>' + below.length + ' program' + (below.length > 1 ? 's' : '') + ' left out:</strong> an aggregate under ' + pct(ex.min) + ' cannot meet the ' + esc(ex.uni) + ' eligibility minimums (' + esc(ex.minNote) + ') for ' + esc(ex.program) + (below.length > 1 ? ' (and ' + (below.length - 1) + ' more with their own minimums)' : '') + '. Check your marks in that university\'s calculator.</p></div>';
      }
      // Shareable result: the inputs go into the copied link and the WhatsApp text (idea 1).
      var link = { agg: agg.toFixed(2), uni: filter.uni, field: filter.field, prov: filter.prov, sector: filter.sector, f: keep.f, low: keep.low, agg0: keep.agg0 };
      var resultUrl = withMarks(location.origin + location.pathname, link);
      var summary = chanceSummary(list);
      var text = (cfg.share || 'Mera aggregate {aggregate}% hai{chances}. Apna check karo: {url}').replace('{uni}', filter.uni || '').replace('{aggregate}', agg.toFixed(2))
        .replace('{chances}', summary ? ': ' + summary + (filter.uni ? ' (' + filter.uni + ')' : '') : '').replace('{url}', resultUrl);
      var share = list.length ? '<div class="am-share"><a class="am-btn am-btn--wa" ' + waAttr(text) + '>Share on WhatsApp</a> <button type="button" class="am-btn" data-am-copy="' + esc(text) + '">Copy message</button> <button type="button" class="am-btn" data-am-copy="' + esc(resultUrl) + '">Copy link</button></div>' : '';
      // Official public fee line for universities that store one (UHS), when their public seats are listed.
      var feeNote = '';
      Object.keys(cfg.fees || {}).forEach(function (u) {
        if (list.some(function (r) { return r.uni === u && r.sector === 'Public'; })) {
          feeNote += '<p class="am-muted"><strong>Fee:</strong> ' + esc(cfg.fees[u].text) + ' <a href="' + esc(cfg.fees[u].url) + '" rel="noopener" target="_blank">Official prospectus</a></p>';
        }
      });
      out.innerHTML = head + note + '<h2>Your merit chances' + (filter.uni ? ' at ' + esc(filter.uni) : '') + '</h2>' + ((cfg.nowNote || {})[filter.uni] ? '<p class="am-muted">' + esc(cfg.nowNote[filter.uni]) + '.</p>' : '') + oldNote(list, filter.uni, cfg.oldYear) + chanceList(list, below.length ? 'No other programs match these filters.' : 'No programs match these filters yet.') + (list.length ? LIMITS : '') + feeNote + prefList(list, cfg.band, cfg.prefUrl) + share;
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); run(false); });
    if (saved) run(true);
  });

  // ---------------------------------------------------------------- scrollable tables
  // A table wider than the screen scrolls inside its wrapper: make that region keyboard-reachable.
  $$('.am-table-wrap').forEach(function (w) {
    if (w.scrollWidth <= w.clientWidth) return;
    var cap = $('caption', w);
    w.tabIndex = 0;
    w.setAttribute('role', 'region');
    w.setAttribute('aria-label', cap ? cap.textContent : 'Table');
  });

  // ---------------------------------------------------------------- merit table
  $$('[data-am-table]').forEach(function (box) {
    var table = $('table', box);
    var tbody = table.tBodies[0];
    var count = $('.am-count', box);
    var selects = $$('[data-am-filter]', box);
    // Big lists keep the full table in <template class="am-more"> until it is needed (audit CI-04).
    var more = $('template.am-more', box);
    function expand() {
      if (!more) return;
      tbody.appendChild(document.importNode(more.content, true));
      more.parentNode.removeChild(more);
      more = null;
      Array.prototype.slice.call(tbody.rows)
        .sort(function (a, b) { return a.getAttribute('data-i') - b.getAttribute('data-i'); })
        .forEach(function (r) { tbody.appendChild(r); });
    }

    var qbox = $('[data-am-q]', box), q = '';
    function apply() {
      var shown = 0;
      q = qbox ? qbox.value.trim().toLowerCase() : '';
      $$('tr', tbody).forEach(function (tr) {
        var on = selects.every(function (s) { return !s.value || tr.getAttribute('data-' + s.getAttribute('data-am-filter')) === s.value; }) &&
          (!q || tr.textContent.toLowerCase().indexOf(q) >= 0);
        tr.classList.toggle('am-off', !on);
        if (on) shown++;
      });
      if (count) count.textContent = 'Showing ' + shown + ' of ' + (more ? +more.getAttribute('data-rows') : tbody.rows.length) + ' rows.';
      waSummary();
    }
    // "Copy for WhatsApp" (Tier 2 idea 8): the first 10 rows on screen as a forwardable text block,
    // rebuilt on every filter change, with the page link (the official source is on every row there).
    var wa = $('[data-am-wa]', box);
    function waSummary() {
      if (!wa) return;
      var cap = $('caption', table), lines = [], n = 0;
      $$('tr', tbody).forEach(function (tr) {
        if (n >= 10 || tr.classList.contains('am-off')) return;
        var th = tr.cells[0], camp = $('.am-camp', tr) || $('.am-mcamp', tr);
        var c = camp ? (camp.firstChild ? camp.firstChild.textContent : camp.textContent).trim() : '';
        lines.push((++n) + '. ' + th.firstChild.textContent.trim() + (c ? ' (' + c + ')' : '') + ': ' + tr.cells[1].textContent.trim());
      });
      var text = '*' + (cap ? cap.textContent.trim() : document.title) + '*\n' + lines.join('\n') +
        '\nOfficial source har row ke saath: ' + location.origin + location.pathname + '\n(Apna Merit)';
      $('[data-am-copy]', wa).setAttribute('data-am-copy', text);
      $('a', wa).href = waLink(text);
      wa.hidden = !n;
    }
    selects.forEach(function (s) { s.addEventListener('change', function () { expand(); apply(); }); });
    // Text search (audit TL-05): searches the rows the other filters leave, so set List or Year to All for every row.
    if (qbox) qbox.addEventListener('input', function () { expand(); apply(); });
    apply();

    $$('[data-am-sort]', table).forEach(function (btn) {
      btn.addEventListener('click', function () {
        expand();
        apply();
        var col = +btn.getAttribute('data-am-sort');
        var isNum = btn.hasAttribute('data-num');
        var th = btn.parentNode;
        var dir = th.getAttribute('aria-sort') === 'descending' ? 1 : -1;
        if (!isNum && !th.getAttribute('aria-sort')) dir = 1;
        $$('th[aria-sort]', table).forEach(function (h) { h.removeAttribute('aria-sort'); });
        th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
        var rows = Array.prototype.slice.call(tbody.rows);
        rows.sort(function (a, b) {
          var x = a.cells[col], y = b.cells[col];
          if (isNum) {
            var nx = parseFloat(x.getAttribute('data-v')), ny = parseFloat(y.getAttribute('data-v'));
            if (isNaN(nx)) return 1;
            if (isNaN(ny)) return -1;
            return (nx - ny) * dir;
          }
          return x.textContent.localeCompare(y.textContent) * dir;
        });
        rows.forEach(function (r) { tbody.appendChild(r); });
      });
    });
  });

  // ---------------------------------------------------------------- embed builder
  $$('[data-am-embed]').forEach(function (box) {
    var cfg = data(box, 'am-embed-data');
    if (!cfg) return;
    var pick = $('select', box), code = $('textarea', box), copy = $('[data-am-copy]', box), prev = $('.am-embed-preview', box);
    var origin = location.origin;
    function snippet(slug) {
      var t = cfg[slug], id = 'am-embed-' + slug;
      return '<iframe id="' + id + '" src="' + t.src + '" title="' + t.label + '" style="width:100%;max-width:640px;height:720px;border:1px solid #dfe3e1;border-radius:8px" loading="lazy"></iframe>\n' +
        '<p style="font-size:14px"><a href="' + t.page + '">' + t.label + '</a> by Apna Merit</p>\n' +
        '<script>addEventListener("message",function(e){if(e.origin==="' + origin + '"&&e.data&&e.data.amEmbed==="' + slug + '"){document.getElementById("' + id + '").style.height=e.data.h+"px"}})</' + 'script>';
    }
    function update() {
      code.value = snippet(pick.value);
      copy.setAttribute('data-am-copy', code.value);
      prev.hidden = true;
      prev.innerHTML = '';
    }
    pick.addEventListener('change', update);
    $('[data-am-preview]', box).addEventListener('click', function () {
      var t = cfg[pick.value];
      prev.innerHTML = '<iframe src="' + esc(t.src) + '" title="' + esc(t.label) + '" style="width:100%;height:720px;border:1px solid #dfe3e1;border-radius:8px"></iframe>';
      prev.hidden = false;
    });
    addEventListener('message', function (e) {
      var f = $('iframe', prev);
      if (f && e.origin === origin && e.data && e.data.amEmbed === pick.value) f.style.height = e.data.h + 'px';
    });
  });

  // ---------------------------------------------------------------- embedded widget: report height to the parent page
  var embedId = document.body && document.body.getAttribute('data-am-embed-id');
  if (embedId && window.parent !== window) {
    var lastH = 0;
    var report = function () {
      var h = Math.ceil(document.documentElement.scrollHeight);
      if (Math.abs(h - lastH) > 2) { lastH = h; window.parent.postMessage({ amEmbed: embedId, h: h }, '*'); }
    };
    if (window.ResizeObserver) new ResizeObserver(report).observe(document.body);
    addEventListener('load', report);
    report();
  }

  // ---------------------------------------------------------------- submit a merit list (mailto, nothing stored)
  $$('form[data-am-submit]').forEach(function (form) {
    var out = $('.am-result', form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var uni = form.uni.value.trim(), url = form.url.value.trim();
      if (!uni || !/^https?:\/\/\S+\.\S+/.test(url)) {
        out.hidden = false;
        out.innerHTML = '<p class="am-error" role="alert">Enter the university and the official link (starting with https://).</p>';
        (uni ? form.url : form.uni).focus();
        return;
      }
      var subject = 'Merit list: ' + uni + ' ' + form.year.value + ' (' + form.list.value + ')';
      var body = 'University: ' + uni + '\nList: ' + form.list.value + '\nYear: ' + form.year.value + '\nOfficial link: ' + url + '\n\n' + form.note.value;
      location.href = 'mailto:' + form.getAttribute('data-am-submit') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      out.hidden = false;
      var to = form.getAttribute('data-am-submit');
      out.innerHTML = '<p>Your email app should open now. If nothing happens (no mail app on this phone), copy the message and send it from Gmail or any app to <a href="mailto:' + esc(to) + '">' + esc(to) + '</a>. Shukriya!</p>' +
        '<p><button type="button" class="am-btn" data-am-copy="' + esc('To: ' + to + '\nSubject: ' + subject + '\n\n' + body) + '">Copy message</button> <button type="button" class="am-btn" data-am-copy="' + esc(to) + '">Copy email address</button></p>';
    });
  });

  // ---------------------------------------------------------------- eligibility check (G-01)
  $$('form[data-am-elig]').forEach(function (form) {
    var cfg = data(form, 'am-elig-data'), out = $('.am-result', form);
    if (!cfg) return;
    // Start from the marks typed into this university's calculator, if any.
    var saved = store.get('am:calc:' + cfg.calc);
    if (saved && saved.values) $$('input', form).forEach(function (i) { if (saved.values[i.name]) i.value = saved.values[i.name]; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var parts = [], bad = null;
      $$('input[name^="o_"]', form).forEach(function (i) {
        var k = i.name.slice(2), t = num(form['t_' + k].value), o = num(i.value);
        var label = i.closest('.am-field').querySelector('label').textContent;
        if (bad) return;
        if (notNumber(i)) bad = [i, 'Enter numbers only, without commas.'];
        else if (isNaN(o) || i.value === '') bad = [i, 'Enter your ' + label + '.'];
        else if (o < 0) bad = [i, label + ' cannot be negative.']; // audit TL-03
        else if (!(t > 0) || o > t) bad = [i, label + ' cannot be more than the total.'];
        else parts.push({ key: k, label: label.replace(/ marks$/, ''), obtained: o, total: t });
      });
      out.hidden = false;
      if (bad) { out.innerHTML = '<p class="am-error" role="alert">' + esc(bad[1]) + '</p>'; bad[0].focus(); return; }
      var fails = eligibility(cfg.floors, parts), ok = 0;
      var html = cfg.programs.map(function (prog) {
        var mine = fails.filter(function (f) { return !f.programs || new RegExp(f.programs).test(prog); });
        if (!mine.length) { ok++; return '<p><strong>' + esc(prog) + ': eligible.</strong> Your marks meet every ' + esc(cfg.uni) + ' minimum for ' + esc(prog) + '.</p>'; }
        return '<p><strong>' + esc(prog) + ': not eligible.</strong> ' + mine.map(function (f) {
          return 'Your ' + esc(f.partLabel) + ' is ' + (Math.floor(f.mine * 100) / 100).toFixed(2) + '%, below the ' + esc(f.label) + ' of ' + num(f.min_pct) + '% (<a href="' + esc(f.source_url) + '" rel="noopener" target="_blank">source</a>).';
        }).join(' ') + '</p>';
      }).join('');
      out.innerHTML = '<div class="am-answer' + (ok ? '' : ' am-elig') + '" role="status">' + html + '</div>' +
        (ok && cfg.calcUrl ? '<p>Next: <a href="' + esc(cfg.calcUrl) + '">work out your aggregate</a> and see which colleges it reached last year.</p>' : '');
    });
    form.addEventListener('reset', function () { out.hidden = true; });
  });

  // ---------------------------------------------------------------- season schedule: next step
  $$('[data-am-season]').forEach(function (box) {
    var today = new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10); // Asia/Karachi
    var next = null;
    $$('td[data-am-date]', box).forEach(function (td) {
      var d = td.getAttribute('data-am-date');
      if (d < today) td.className = 'am-past';
      else if (!next || d < next.getAttribute('data-am-date')) next = td;
    });
    var p = box.nextElementSibling;
    if (next && p && p.hasAttribute('data-am-next')) {
      // Countdown to the step's start (a running window counts as "now"); the step's guide = what to do now.
      var start = next.getAttribute('data-am-start') || next.getAttribute('data-am-date');
      var days = Math.round((Date.parse(start) - Date.parse(today)) / 86400000);
      var when = days <= 0 ? 'now, until ' + esc(next.textContent) : days === 1 ? 'tomorrow' : 'in ' + days + ' days';
      var guide = next.getAttribute('data-am-guide');
      p.innerHTML = '<strong>Next official step:</strong> ' + esc(next.getAttribute('data-am-step')) + ', ' + esc(next.textContent) + ' (' + when + ').' +
        (guide ? ' What to do now: <a href="' + esc(guide) + '">' + esc(next.getAttribute('data-am-guide-label')) + '</a>.' : '') + ' Past dates are greyed out.';
      p.hidden = false;
    }
  });

  // ---------------------------------------------------------------- list-day box: gone two days after its date
  $$('[data-am-live]').forEach(function (box) {
    var d = Date.parse(box.getAttribute('data-am-live'));
    if (d && Date.now() > d + 2 * 86400000) box.hidden = true;
  });

  // ---------------------------------------------------------------- home: next official step (audit FE)
  $$('[data-am-steps]').forEach(function (p) {
    var steps = [], span = $('span', p);
    try { steps = JSON.parse(p.getAttribute('data-am-steps')) || []; } catch (e) { /* keep the server line */ }
    if (!steps.length) return;
    var today = new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10); // Asia/Karachi
    var next = null;
    for (var i = 0; i < steps.length; i++) if (steps[i].e >= today) { next = steps[i]; break; }
    if (!next || !span) { p.hidden = true; return; }
    var days = Math.round((Date.parse(next.s) - Date.parse(today)) / 86400000);
    var when = days <= 0 ? (next.m ? 'today' : 'now') : days === 1 ? 'tomorrow' : 'in ' + days + ' days';
    span.innerHTML = esc(next.t) + ', ' + esc(next.w) + ' (' + (next.m ? 'first date ' : '') + when + ').' + (next.g ? ' <a href="' + esc(next.g) + '">What to do now</a>' : '');
  });

  // ---------------------------------------------------------------- percentage calculator
  $$('form[data-am-percent]').forEach(function (form) {
    var run = function () {
      $$('[data-am-pc]', form).forEach(function (o) {
        var k = o.getAttribute('data-am-pc');
        var ob = parseFloat(form['o_' + k].value), t = parseFloat(form['t_' + k].value);
        o.textContent = ob >= 0 && t > 0 && ob <= t ? (Math.round(ob / t * 10000) / 100).toFixed(2) + '%' : (ob > t ? 'Marks are more than the total' : '');
      });
    };
    form.addEventListener('input', run);
    form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
  });

  // ---------------------------------------------------------------- IBCC equivalence
  $$('form[data-am-ibcc]').forEach(function (form) {
    var cfg = data(form, 'am-ibcc-data'), out = $('.am-result', form);
    if (!cfg) return;
    var level = function () { return form.level.value; };
    form.level.addEventListener('change', function () {
      $$('.am-ib-row', form).forEach(function (r) { r.hidden = level() === 'o' ? !r.hasAttribute('data-o') : !r.hasAttribute('data-a'); });
      out.hidden = true;
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var astar = Math.min(100, Math.max(90, parseFloat(form.astar.value) || 90)), sum = 0, n = 0, missing = 0;
      $$('.am-ib-row', form).forEach(function (r) {
        if (r.hidden) return;
        var g = $('select', r).value;
        if (!g) { missing++; return; }
        sum += (g === 'A*' || g === '9') ? astar : cfg.grades[g]; n++;
      });
      out.hidden = false;
      if (!n || missing) { out.innerHTML = '<p class="am-error" role="alert">Choose a grade for every subject.</p>'; return; }
      var p = sum / n;
      out.innerHTML = '<p class="am-result-main">Equivalent percentage: <strong>' + p.toFixed(2) + '%</strong></p><p>' + sum.toFixed(0) + ' out of ' + (n * 100) + ' marks over ' + n + ' subjects. Use this percentage in place of Matric or FSc in our <a href="/aggregate-calculator/">aggregate calculators</a>. Your IBCC certificate is the final word.</p>';
    });
  });

  // ---------------------------------------------------------------- compare tool (Tier 2 idea 6)
  $$('form[data-am-compare]').forEach(function (form) {
    var raw = data(form, 'am-cmp-data'), out = $('.am-result', form);
    if (!raw || !raw.r) return;
    // Expand the lookup tables: [uni, program, campus, shift, merit page, {year: [closing, list, source]}].
    var dataC = {};
    Object.keys(raw.r).forEach(function (id) {
      var o = raw.r[id], ys = {};
      Object.keys(o[5]).forEach(function (y) { var v = o[5][y]; ys[y] = [v[0], raw.l[v[1]], raw.s[v[2]]]; });
      dataC[id] = [raw.u[o[0]], o[1], o[2], o[3], raw.m[o[4]], ys];
    });
    var label = function (o) { return o[0] + ' · ' + o[1] + (o[2] ? ' · ' + o[2] : '') + (o[3] ? ', ' + o[3] : ''); };
    var byLabel = {}, dl = $('datalist', form);
    Object.keys(dataC).forEach(function (id) {
      byLabel[label(dataC[id]).toLowerCase()] = id;
      if (dl) { var op = document.createElement('option'); op.value = label(dataC[id]); dl.appendChild(op); }
    });
    var find = function (v) { return byLabel[String(v || '').trim().toLowerCase()] || (dataC[v] ? v : ''); };
    function cell(v) {
      return v ? '<strong>' + pct(v[0]) + '</strong><small>' + esc(/\blist$|^(portal|walk-in|pref\.|leftover)/i.test(v[1]) ? v[1] : v[1] + ' list') + ' · <a href="' + esc(v[2]) + '" rel="noopener" target="_blank">official source</a></small>' : '—';
    }
    function draw() {
      var a = find(form.a.value), b = find(form.b.value);
      if (!a || !b) {
        out.innerHTML = '<p class="am-error" role="alert">Pick both from the list: start typing a college, program or university.</p>';
        (a ? form.b : form.a).focus();
        return;
      }
      var A = dataC[a], B = dataC[b], ys = {};
      Object.keys(A[5]).concat(Object.keys(B[5])).forEach(function (y) { ys[y] = true; });
      var rows = Object.keys(ys).sort().reverse().map(function (y) {
        var va = A[5][y], vb = B[5][y], d = va && vb ? va[0] - vb[0] : null;
        return '<tr><th scope="row">' + esc(y) + '</th><td>' + cell(va) + '</td><td>' + cell(vb) + '</td><td>' + (d === null ? '—' : (d > 0 ? '+' : '') + d.toFixed(2)) + '</td></tr>';
      }).join('');
      var name = function (o) { return o[1] + (o[2] ? ' (' + o[2] + ')' : ''); };
      out.innerHTML = '<div class="am-table-wrap am-fit"><table class="am-table"><caption>Closing merit by year: ' + esc(label(A)) + ' vs ' + esc(label(B)) + '</caption><thead><tr><th scope="col">Year</th><th scope="col">' + esc(name(A)) + '</th><th scope="col">' + esc(name(B)) + '</th><th scope="col">Difference</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<p class="am-muted">Full lists: <a href="' + esc(A[4]) + '">' + esc(A[0]) + ' merit list</a>' + (B[4] !== A[4] ? ', <a href="' + esc(B[4]) + '">' + esc(B[0]) + ' merit list</a>' : '') + '. Different universities use different formulas, so compare across universities with care.</p>';
      setQuery({ a: a, b: b });
    }
    var qs = getQuery();
    if (qs.a && dataC[qs.a]) form.a.value = label(dataC[qs.a]);
    if (qs.b && dataC[qs.b]) form.b.value = label(dataC[qs.b]);
    if ((qs.a && dataC[qs.a]) || (qs.b && dataC[qs.b])) draw();
    form.addEventListener('submit', function (e) { e.preventDefault(); draw(); });
    $$('input', form).forEach(function (i) { i.addEventListener('change', function () { if (find(form.a.value) && find(form.b.value)) draw(); }); });
  });

  // ---------------------------------------------------------------- list timeline (idea 2026-11-02 #1)
  $$('form[data-am-listwhen]').forEach(function (form) {
    var d = data(form, 'am-lw-data'), out = $('.am-result', form);
    if (!d || !d.c) return;
    function draw(quiet) {
      var agg = num(form.agg.value);
      if (notNumber(form.agg) || isNaN(agg) || agg <= 0 || agg > 100) {
        if (quiet) return;
        out.innerHTML = '<p class="am-error" role="alert">Enter an aggregate between 0 and 100, numbers only.</p>';
        form.agg.focus();
        return;
      }
      var rows = listWhen(agg, d.c), got = rows.filter(function (r) { return r.list; }).length;
      var ord = function (n) { var v = n % 100; return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'); };
      var tr = rows.map(function (r) {
        var nm = r.path ? '<a href="' + esc(r.path) + '">' + esc(r.name) + '</a>' : esc(r.name);
        return '<tr><th scope="row">' + nm + '</th>' + (r.list ? '<td><strong>' + ord(r.list) + ' list</strong></td><td>' + pct(r.closing) + ' · <a href="' + esc(d.s[r.list - 1]) + '" rel="noopener" target="_blank">uhs.edu.pk</a></td>' : '<td>Not reached</td><td>' + r.short.toFixed(2) + ' short of the last list (' + pct(r.closing) + ')</td>') + '</tr>';
      }).join('');
      out.innerHTML = '<p class="am-result-main">With <strong>' + pct(agg) + '</strong> you would have reached <strong>' + got + ' of ' + rows.length + '</strong> public colleges in the ' + d.y + '-' + String(d.y + 1).slice(2) + ' lists.' + (got ? '' : ' Private MBBS, BDS and NUMS close lower: <a href="/predictor/#agg=' + agg + '&amp;uni=UHS%20Punjab">check them in the predictor</a>.') + '</p>' +
        '<div class="am-table-wrap am-fit"><table class="am-table"><caption>' + esc(d.p + ' ' + d.y + ', open merit: first of ' + d.n + ' UHS selection lists that reached ' + pct(agg)) + '</caption><thead><tr><th scope="col">College</th><th scope="col">First list that reached you</th><th scope="col">Closing in that list</th></tr></thead><tbody>' + tr + '</tbody></table></div>';
      store.set('am:listwhen', form.agg.value);
    }
    var qs = getQuery(), mdcat = store.get('am:calc:uhs');
    // A predictor link for another university (?uni=PU) is not an MDCAT aggregate.
    var start = qs.agg && (!qs.uni || /uhs/i.test(qs.uni)) ? qs.agg : store.get('am:listwhen') || (mdcat && typeof mdcat.agg === 'number' ? mdcat.agg.toFixed(4) : '');
    if (start) { form.agg.value = start; draw(true); }
    form.addEventListener('submit', function (e) { e.preventDefault(); draw(false); });
  });

  // ---------------------------------------------------------------- all universities (idea 2026-11-02 #3)
  $$('form[data-am-profile]').forEach(function (form) {
    var d = data(form, 'am-pf-data'), out = $('.am-result', form);
    if (!d || !d.list) return;
    var saved = store.get('am:profile');
    if (saved) $$('input', form).forEach(function (i) { if (saved[i.name] != null) i.value = saved[i.name]; });
    var fieldLabel = function (k) { var el = $('label[for="am-pf-' + k + '"]', form); return el ? el.textContent : k; };
    function run(quiet) {
      var prof = formValues(form);
      var typo = $$('input[type="number"]', form).filter(notNumber)[0];
      if (typo || prof.o_matric === '' || prof.o_matric == null) {
        if (quiet) return;
        out.hidden = false;
        out.innerHTML = '<p class="am-error" role="alert">' + (typo ? 'Enter numbers only, without commas.' : 'Enter your Matric marks.') + '</p>';
        (typo || form.o_matric).focus();
        return;
      }
      store.set('am:profile', prof);
      var done = 0, tr = d.list.map(function (it) {
        var name = '<a href="' + esc(it.url) + '">' + esc(it.u) + '</a>', cell, next;
        var pv = it.own ? null : profileValues(it.map, prof);
        if (it.own) {
          cell = '—'; next = 'Needs your ' + esc(it.own) + ': <a href="' + esc(it.url) + '">' + esc(it.u) + ' calculator</a>';
        } else if (pv.missing) {
          cell = '—'; next = 'Add your ' + esc(fieldLabel(pv.missing).replace(/ marks$| \(%\)$/, ''));
        } else {
          var r = aggregate(it.f, pv.values);
          if (r.error) { cell = '—'; next = esc(r.error); } else {
            done++;
            var fails = eligibility(it.f.elig, r.parts).filter(function (fl) { return it.map[fl.part] !== 'zero'; });
            cell = '<strong>' + pct(r.aggregate) + '</strong>';
            var gate = (it.f.elig || []).filter(function (fl) { return it.map[fl.part] === 'zero'; })[0];
            next = fails.length ? 'Below the minimum to apply (' + esc(fails[0].partLabel) + ' ' + esc(fails[0].min_pct) + '%)' :
              it.pr ? '<a href="' + esc(d.pred + '#agg=' + r.aggregate.toFixed(2) + '&uni=' + encodeURIComponent(it.u) + (it.f.rows && it.f.rows.field ? '&field=' + it.f.rows.field : '') + '&f=' + it.f.id) + '">See your chances</a>' : '<a href="' + esc(it.url) + '">Open calculator</a>';
            if (gate && !fails.length) next += ' (also needs ' + esc(gate.min_pct) + '% in the ' + esc(it.u) + ' test)';
          }
        }
        return '<tr><th scope="row">' + name + '</th><td>' + esc(it.f.label) + '</td><td>' + cell + '</td><td>' + next + '</td></tr>';
      }).join('');
      out.hidden = false;
      out.innerHTML = '<p class="am-result-main">Aggregates worked out for <strong>' + done + ' of ' + d.list.length + '</strong> university formulas.</p>' +
        '<div class="am-table-wrap"><table class="am-table"><caption>Your aggregate by university, each with its own official formula</caption><thead><tr><th scope="col">University</th><th scope="col">Programs / formula</th><th scope="col">Your aggregate</th><th scope="col">Next step</th></tr></thead><tbody>' + tr + '</tbody></table></div>' +
        '<p class="am-muted">Compare each aggregate only with the closing merit of the same university. Hafiz-e-Quran marks and O/A level routes: use that university\'s calculator.</p>';
      if (!quiet) out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); run(false); });
    form.addEventListener('reset', function () { out.hidden = true; store.set('am:profile', null); });
    if (saved) run(true);
  });

  // ---------------------------------------------------------------- result card image (Tier 2 idea 7)
  // Drawn on a canvas only when asked (no library, no request); shared as a file where the phone
  // allows it (WhatsApp status), downloaded otherwise.
  function resultCard(btn) {
    var c = document.createElement('canvas'), W = 1080, H = 1350;
    c.width = W; c.height = H;
    var g = c.getContext('2d'), green = '#0b6e4f', font = function (w, px) { return w + ' ' + px + 'px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif'; };
    g.fillStyle = green; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.fillRect(60, 60, W - 120, H - 120);
    g.fillStyle = green; g.fillRect(60, 60, W - 120, 16);
    g.textAlign = 'center';
    g.fillStyle = '#555'; g.font = font(600, 46); g.fillText('My ' + btn.getAttribute('data-uni') + ' aggregate', W / 2, 330);
    g.fillStyle = green; g.font = font(800, 200); g.fillText(btn.getAttribute('data-agg') + '%', W / 2, 590);
    var sum = btn.getAttribute('data-sum');
    g.fillStyle = '#1a1a1a'; g.font = font(600, 44);
    if (sum) {
      g.fillText('Compared with official closing merits:', W / 2, 760);
      g.font = font(700, 50); g.fillText(sum, W / 2, 840);
    }
    g.fillStyle = '#555'; g.font = font(400, 36);
    g.fillText('Official formula, official closing merits', W / 2, 990);
    g.fillStyle = green; g.font = font(800, 64); g.fillText('apnamerit.com', W / 2, 1150);
    g.fillStyle = '#555'; g.font = font(400, 34); g.fillText('Apna aggregate check karo', W / 2, 1210);
    c.toBlob(function (blob) {
      if (!blob) return;
      var name = 'apnamerit-' + btn.getAttribute('data-uni').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-aggregate.png';
      var file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).catch(function () {});
        return;
      }
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    }, 'image/png');
  }

  // ---------------------------------------------------------------- documents checklist
  // [am_doc_checklist]: one university at a time, items for the ticked cases only, ticks kept here.
  $$('[data-am-docs]').forEach(function (form) {
    var sel = $('select', form), K = 'am_docs', st = store.get(K) || {};
    var secs = $$('[data-am-docs-uni]'), qs = getQuery();
    var has = function (u) { return secs.some(function (s) { return s.getAttribute('data-am-docs-uni') === u; }); };
    st.t = st.t || {};
    if (qs.uni && has(qs.uni)) sel.value = qs.uni;
    else if (st.u && has(st.u)) sel.value = st.u;
    (st.g || []).forEach(function (g) { var c = $('[data-g="' + g + '"] input', form); if (c) c.checked = true; });
    $$('[data-k]').forEach(function (c) { c.checked = !!st.t[c.getAttribute('data-k')]; });
    function show() {
      var u = sel.value, gs = $$('[data-g] input:checked', form).map(function (c) { return c.value; });
      secs.forEach(function (s) {
        var on = s.getAttribute('data-am-docs-uni') === u, used = (s.getAttribute('data-used') || '').split(' ');
        s.hidden = !on;
        if (!on) return;
        $$('[data-g]', form).forEach(function (l) { l.hidden = used.indexOf(l.getAttribute('data-g')) < 0; });
        var n = 0, done = 0;
        $$('li', s).forEach(function (li) {
          var f = li.getAttribute('data-for');
          li.hidden = !!f && !f.split(' ').some(function (g) { return gs.indexOf(g) >= 0 && used.indexOf(g) >= 0; });
          if (!li.hidden) { n++; if ($('input', li).checked) done++; }
        });
        $$('ul', s).forEach(function (ul) { ul.previousElementSibling.hidden = !$$('li:not([hidden])', ul).length; });
        $('[data-am-docs-count]', s).textContent = done + ' of ' + n + ' ready.';
      });
      st.u = u; st.g = gs; store.set(K, st);
    }
    form.addEventListener('change', show);
    $('.am-docs').addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-k');
      if (!k) return;
      if (e.target.checked) st.t[k] = 1; else delete st.t[k];
      show();
    });
    $('[data-am-docs-print]', form).addEventListener('click', function () {
      var h = document.documentElement;
      h.classList.add('am-pdocs');
      window.addEventListener('afterprint', function () { h.classList.remove('am-pdocs'); }, { once: true });
      window.print();
    });
    $('[data-am-docs-clear]', form).addEventListener('click', function () {
      st.t = {}; $$('[data-k]').forEach(function (c) { c.checked = false; }); show();
    });
    show();
  });

  // ---------------------------------------------------------------- share
  document.addEventListener('click', function (e) {
    var img = e.target.closest('[data-am-img]');
    if (img) { resultCard(img); return; }
    var copy = e.target.closest('[data-am-copy]');
    if (copy) {
      var text = copy.getAttribute('data-am-copy');
      var done = function () { var t = copy.textContent; copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = t; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
      return;
    }
    var share = e.target.closest('[data-am-share]');
    if (share && navigator.share) {
      var box = share.closest('.am-share');
      navigator.share({ title: box.getAttribute('data-title'), url: box.getAttribute('data-url') }).catch(function () {});
    }
  });
  if (navigator.share) $$('[data-am-share]').forEach(function (b) { b.hidden = false; });
})(typeof window !== 'undefined' ? window : globalThis);
