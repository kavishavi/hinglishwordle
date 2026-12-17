/* Qwizbook auto-post for Hinglish Wordle.
   When today's game is finished (win or lose), the score is posted once to the
   Qwizbook feed (qwizbook.com). Additive only: no game code,
   word lists, numbering, stats or streaks are touched. Past-day (?date=) and
   practice play never post. One display name is asked once and saved in the
   browser; only the name and the score are sent. */
(function () {
  'use strict';
  /* Inside the Qwizbook embed: never navigate the frame. Links (incl.
     shadow-DOM anchors) are turned into a message to the Qwizbook page,
     which moves within itself, so players never leave Qwizbook. */
  var IN_FRAME = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();
  var QUIZ_ID = 'hinglish-wordle';
  var NAV = [
    ['/hinglishwordle', 'hinglish-wordle'],
    ['/wordmatrix', 'word-matrix'],
    ['/kavita-quiz', 'kavita-quiz'],
    ['/ai-quiz', 'ai-quiz'],
    ['/metallurgy-quiz', 'metallurgy-quiz']
  ];
  function tellParent(href) {
    var msg = null, i;
    if (/^https:\/\/(?:qwizbook\.com\/(?:[?#]|$)|kavishavi\.github\.io\/(?:quizbook|qwizbook)(?:[\/?#]|$))/.test(href)) msg = { qb: 1, nav: 'results', id: QUIZ_ID };
    else if (/kavishavi\.github\.io\/quizzes/.test(href)) msg = { qb: 1, nav: 'quizzes' };
    else {
      for (i = 0; i < NAV.length; i++) {
        if (href.indexOf('kavishavi.github.io' + NAV[i][0]) !== -1) { msg = { qb: 1, nav: 'quiz', id: NAV[i][1] }; break; }
      }
    }
    if (msg) { try { window.parent.postMessage(msg, 'https://kavishavi.github.io'); } catch (e) {} }
    return !!msg;
  }
  /* After a post or removal, ask the Qwizbook page to refetch results right away. */
  function tellParentRefresh() {
    try { window.parent.postMessage({ qb: 1, nav: 'refresh', id: QUIZ }, 'https://kavishavi.github.io'); } catch (e) {}
  }
  function guardClick(e) {
    if (!IN_FRAME) return;
    var path = e.composedPath ? e.composedPath() : [];
    for (var i = 0; i < path.length; i++) {
      var n = path[i];
      if (n && n.tagName === 'A' && n.href) {
        var h = String(n.href);
        if (h === '#' || h.slice(-1) === '#') return; /* in-page buttons (Post it, Remove) */
        if (n.target === '_blank') return; /* external links open a new tab */
        e.preventDefault();
        tellParent(h);
        return;
      }
    }
  }
  if (IN_FRAME) {
    document.addEventListener('click', guardClick, true);
    /* The Past-days archive navigates by script (location.href), which the link
       guard cannot catch - hide it inside the embed. */
    var st = document.createElement('style');
    st.textContent = '#arcBtn,#arcPop,#arcNote,a[href*="kavishavi.github.io/quizzes"][style*="position:fixed"]{display:none!important}';
    (document.head || document.documentElement).appendChild(st);
  }
  var SUPA_URL = 'https://ecsntqmhuhrlpmmfhpri.supabase.co';
  var SUPA_KEY = 'sb_publishable_BE-5hN_mSXtjtiSOJi7b4A_UOlwJAsK';
  var QUIZ = 'hinglish-wordle';
  var FEED = 'https://qwizbook.com/';
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('practice') === '1' || q.get('date')) return;
  } catch (e) {}
  function today() { return new Date().toLocaleDateString('en-CA'); }
  /* One shared 'today' for everyone: the Qwizbook day is the India-time date. The game itself still resets at the player's local midnight. */
  function netToday() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); }
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsdel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function token() {
    var t = ls('qb_token');
    if (!t) {
      t = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2);
      lsset('qb_token', t);
    }
    return t;
  }
  function gameState() { try { return JSON.parse(ls('nyt-wordle-state') || 'null'); } catch (e) { return null; } }
  function finishedToday(v) {
    if (!v || (v.gameStatus !== 'WIN' && v.gameStatus !== 'FAIL') || !v.lastCompletedTs) return false;
    return new Date(v.lastCompletedTs).toLocaleDateString('en-CA') === today();
  }
  var EPOCH = new Date(2021, 6, 6);
  function dayNum(ds) { var p = ds.split('-'); return Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - EPOCH) / 864e5) - 266; }
  function buildGrid(v) {
    var rows = v.gameStatus === 'WIN' ? v.rowIndex : 6;
    var out = [];
    for (var r = 0; r < rows && v.evaluations && r < v.evaluations.length; r++) {
      if (!v.evaluations[r]) break;
      var line = '';
      for (var c = 0; c < v.evaluations[r].length; c++) {
        var e = v.evaluations[r][c];
        line += e === 'correct' ? '\u{1F7E9}' : e === 'present' ? '\u{1F7E8}' : '\u2B1B';
      }
      out.push(line);
    }
    return out.join('\n');
  }
  function resultText(v) { return v.gameStatus === 'WIN' ? v.rowIndex + '/6' : 'X/6'; }
  function postKey() { return 'qb_post_' + today(); }
  function removedKey() { return 'qb_removed_' + today(); }
  function posted() {
    try {
      var p = JSON.parse(ls(postKey()) || 'null');
      if (p && p.pending) {
        var t = parseFloat(String(p.pending).split('-')[0]);
        if (Date.now() - t > 60000) return null;
      }
      return p;
    } catch (e) { return null; }
  }


  /* --- In-game feed: never leave the interface --- */
  var feedCache = { ts: 0, rows: null };
  function fetchToday(cb) {
    var now = Date.now();
    if (feedCache.rows && now - feedCache.ts < 15000) { cb(feedCache.rows); return; }
    /* This puzzle's results only: scores group by quiz + puzzle number. */
    fetch(SUPA_URL + '/rest/v1/results?quiz=eq.' + QUIZ + '&puzzle=eq.' + dayNum(today()) + '&order=created_at.asc&select=name,result,grid,puzzle,created_at,device_token', {
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY }
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      feedCache = { ts: Date.now(), rows: rows || [] };
      cb(feedCache.rows);
    }).catch(function () { cb(feedCache.rows || []); });
  }
  function fmtTime(iso) {
    try { return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; }
  }
  function feedItem(row) {
    var mine = row.device_token === token();
    var d = document.createElement('div');
    d.style.cssText = 'padding:8px 4px;border-bottom:1px solid #eef0f2;display:flex;justify-content:space-between;align-items:center;gap:8px;' + (mine ? 'background:#f0f7ee;border-radius:6px;' : '');
    var left = document.createElement('div');
    left.style.cssText = 'flex:1;min-width:0;';
    var nm = document.createElement('div');
    nm.textContent = row.name + (mine ? ' (you)' : '');
    nm.style.cssText = 'font-weight:700;font-size:14px;color:#1a1a2e;';
    var gr = document.createElement('div');
    gr.textContent = row.grid || '';
    gr.style.cssText = 'font-size:11px;line-height:1.25;letter-spacing:1px;white-space:pre-line;word-break:break-all;';
    left.appendChild(nm); left.appendChild(gr);
    var right = document.createElement('div');
    right.style.cssText = 'text-align:right;white-space:pre-line;word-break:break-all;';
    var rs = document.createElement('div');
    rs.textContent = row.result + ' \u00b7 #' + (row.puzzle || dayNum(today()));
    rs.style.cssText = 'font-weight:700;font-size:13px;color:#538d4e;';
    var tm = document.createElement('div');
    tm.textContent = fmtTime(row.created_at);
    tm.style.cssText = 'font-size:11px;color:#9ca3af;';
    right.appendChild(rs); right.appendChild(tm);
    d.appendChild(left); d.appendChild(right);
    return d;
  }
  function feedListInto(box, rows) {
    box.innerHTML = '';
    if (!rows.length) {
      var e = document.createElement('div');
      e.textContent = 'No scores yet today. Finish the game to post yours.';
      e.style.cssText = 'color:#6b7280;font-size:13px;padding:10px 4px;text-align:center;';
      box.appendChild(e);
      return;
    }
    for (var i = 0; i < rows.length; i++) box.appendChild(feedItem(rows[i]));
  }
  function togglePanel(show) {
    var ov = document.getElementById('qbPanel');
    if (show === undefined) show = !ov;
    if (!show) { if (ov) ov.remove(); return; }
    if (ov) return;
    ov = document.createElement('div');
    ov.id = 'qbPanel';
    ov.style.cssText = 'position:fixed;inset:0;z-index:3900;background:rgba(0,0,0,.4);display:flex;align-items:flex-start;justify-content:center;padding:70px 14px 14px;';
    var card = document.createElement('div');
    card.style.cssText = 'background:#fff;border-radius:12px;width:100%;max-width:360px;max-height:70vh;display:flex;flex-direction:column;font:14px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3);overflow:hidden;';
    var head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid #eef0f2;';
    var t = document.createElement('div');
    t.innerHTML = '<b>Qwizbook</b> <span style="color:#6b7280;font-size:12px;">today\'s scores</span>';
    var x = document.createElement('button');
    x.textContent = '\u00d7';
    x.style.cssText = 'background:none;border:none;font-size:22px;cursor:pointer;color:#6b7280;line-height:1;';
    x.onclick = function () { togglePanel(false); };
    head.appendChild(t); head.appendChild(x);
    var body = document.createElement('div');
    body.id = 'qbPanelBody';
    body.style.cssText = 'overflow-y:auto;padding:4px 12px;';
    var foot = document.createElement('div');
    foot.style.cssText = 'padding:10px 14px;border-top:1px solid #eef0f2;text-align:center;';
    var fl = document.createElement('a');
    fl.textContent = 'Open full Qwizbook feed';
    fl.href = FEED;
    fl.target = '_blank';
    fl.style.cssText = 'color:#538d4e;font-size:13px;text-decoration:none;border-bottom:1px dotted #538d4e;';
    foot.appendChild(fl);
    card.appendChild(head); card.appendChild(body); card.appendChild(foot);
    ov.appendChild(card);
    ov.onclick = function (e) { if (e.target === ov) togglePanel(false); };
    document.body.appendChild(ov);
    fetchToday(function (rows) { var b = document.getElementById('qbPanelBody'); if (b) feedListInto(b, rows); });
  }
  function positionFeedButton(b, pill) {
    var r = pill.getBoundingClientRect();
    var left = Math.max(8, Math.round(r.left) - b.offsetWidth - 8);
    b.style.top = Math.round(r.top) + 'px';
    b.style.left = left + 'px';
  }

  function ensureFeedButton() {
    if (IN_FRAME) return;
    if (document.getElementById('qbFeedBtn')) return;
    var pill = document.body.querySelector('a[href*="kavishavi.github.io/quizzes"]');
    if (!pill) return;
    var b = document.createElement('button');
    b.id = 'qbFeedBtn';
    b.type = 'button';
    b.setAttribute('aria-label', 'Qwizbook feed');
    b.textContent = '\u{1F4D6} Qwizbook';
    b.style.cssText = 'position:fixed;z-index:2500;background:#ffffff;color:#1a1a2e;border:1px solid #e2e8f0;border-radius:999px;padding:7px 14px;font:600 13px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.08);';
    b.onclick = function () { togglePanel(); };
    document.body.appendChild(b);
    var place = function () { positionFeedButton(b, pill); };
    place();
    window.addEventListener('resize', place);
    setTimeout(place, 500);
  }
  function renderFeedBox(line) {
    var box = line.parentNode.querySelector('#qbFeedBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'qbFeedBox';
      box.style.cssText = 'margin:12px 0 0;text-align:left;max-height:220px;overflow-y:auto;border-top:1px solid #eef0f2;padding:4px 8px 0;';
      line.insertAdjacentElement('afterend', box);
      var cap = document.createElement('div');
      cap.textContent = 'Today on Qwizbook';
      cap.style.cssText = 'font:700 12px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#6b7280;text-transform:uppercase;letter-spacing:.5px;margin:6px 4px 2px;';
      box.appendChild(cap);
      var list = document.createElement('div');
      list.id = 'qbFeedList';
      box.appendChild(list);
    }
    var listEl = box.querySelector('#qbFeedList');
    fetchToday(function (rows) { feedListInto(listEl, rows); });
  }

  var posting = false;
  var postScheduled = false;
  function post() {
    if (posting) return;
    var name = ls('qb_name');
    if (!name) { askName(); return; }
    var v = gameState();
    if (!finishedToday(v)) return;
    posting = true;
    renderLine();
    var myTok = String(Date.now()) + '-' + Math.random().toString(36).slice(2);
    lsset(postKey(), JSON.stringify({ pending: myTok }));
    fetch(SUPA_URL + '/rest/v1/results', {
      method: 'POST',
      headers: {
        'apikey': SUPA_KEY,
        'Authorization': 'Bearer ' + SUPA_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify({
        quiz: QUIZ, day: netToday(), puzzle: dayNum(today()),
        name: name.slice(0, 30), result: resultText(v), grid: buildGrid(v),
        device_token: token()
      })
    }).then(function (r) {
      if (!r.ok) throw new Error('post failed');
      return r.json();
    }).then(function (rows) {
      posting = false;
      if (rows && rows[0] && rows[0].id) { lsset(postKey(), JSON.stringify({ id: rows[0].id })); feedCache.ts = 0; tellParentRefresh(); }
      renderLine();
    }).catch(function () {
      posting = false;
      try { if (ls(postKey()) === JSON.stringify({ pending: myTok })) lsdel(postKey()); } catch (e) {}
      renderLine();
    });
  }
  function removePost() {
    var p = posted();
    if (!p || !p.id) return;
    fetch(SUPA_URL + '/rest/v1/results?id=eq.' + encodeURIComponent(p.id), {
      method: 'DELETE',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'x-device-token': token() }
    }).then(function () {
      lsdel(postKey());
      lsset(removedKey(), '1');
      feedCache.ts = 0;
      tellParentRefresh();
      renderLine();
    }).catch(function () {});
  }
  function askName() {
    if (document.getElementById('qbNamePop')) return;
    var ov = document.createElement('div');
    ov.id = 'qbNamePop';
    ov.style.cssText = 'position:fixed;inset:0;z-index:4000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px;';
    var card = document.createElement('div');
    card.style.cssText = 'background:#fff;color:#1a1a2e;border-radius:12px;padding:18px;width:100%;max-width:320px;font:15px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3);';
    card.innerHTML =
      '<div style="font-weight:700;font-size:16px;margin-bottom:6px;">Post your score to Qwizbook</div>' +
      '<div style="color:#6b7280;font-size:13px;margin-bottom:10px;">After this, your score posts automatically. Your name and score will be visible to anyone on the public Qwizbook feed. Pick the display name friends will see (asked once):</div>' +
      '<input id="qbNameInput" maxlength="30" placeholder="Your name" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #d3d6da;border-radius:8px;font-size:15px;">' +
      '<div style="display:flex;gap:8px;margin-top:12px;">' +
      '<button id="qbNameSave" type="button" style="flex:1;background:#538d4e;color:#fff;border:none;border-radius:8px;padding:10px;font-weight:700;font-size:15px;cursor:pointer;">Save</button>' +
      '<button id="qbNameSkip" type="button" style="background:none;border:1px solid #d3d6da;border-radius:8px;padding:10px 14px;font-size:14px;color:#6b7280;cursor:pointer;">Not now</button>' +
      '</div>';
    ov.appendChild(card);
    document.body.appendChild(ov);
    var input = document.getElementById('qbNameInput');
    input.focus();
    function save() {
      var v = input.value.trim();
      if (!v) { input.focus(); return; }
      lsset('qb_name', v);
      ov.remove();
      post();
    }
    document.getElementById('qbNameSave').onclick = save;
    input.onkeydown = function (e) { if (e.key === 'Enter') save(); };
    document.getElementById('qbNameSkip').onclick = function () { ov.remove(); lsset(removedKey(), '1'); renderLine(); };
  }
  function statsFooter() {
    var ga = document.querySelector('game-app');
    var st = ga && ga.shadowRoot && ga.shadowRoot.querySelector('game-stats');
    return st && st.shadowRoot && st.shadowRoot.querySelector('.footer');
  }
  function renderLine() {
    var f = statsFooter();
    if (!f) return;
    var v = gameState();
    if (!finishedToday(v)) return;
    var line = f.parentNode.querySelector('#qbLine');
    if (!line) {
      line = document.createElement('div');
      line.id = 'qbLine';
      line.style.cssText = 'text-align:center;margin:10px 0 0;font:600 13px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;';
      var anchor = f;
      while (anchor.nextElementSibling && (anchor.nextElementSibling.id === 'qbLine' || (anchor.nextElementSibling.classList && anchor.nextElementSibling.classList.contains('kv-xlink')))) anchor = anchor.nextElementSibling;
      anchor.insertAdjacentElement('afterend', line);
    }
    var p = posted();
    line.innerHTML = '';
    function link(text, href, onclick) {
      var a = document.createElement('a');
      a.textContent = text;
      a.href = href || '#';
      a.style.cssText = 'color:#538d4e;text-decoration:none;border-bottom:1px dotted #538d4e;cursor:pointer;margin-left:6px;';
      if (onclick) a.onclick = function (e) { e.preventDefault(); e.stopPropagation(); onclick(); };
      return a;
    }
    if (posting) {
      line.appendChild(document.createTextNode('Posting your score to Qwizbook...'));
    } else if (p && p.id) {
      line.appendChild(document.createTextNode('Your score was posted to Qwizbook.'));
      line.appendChild(link('View', FEED));
      line.appendChild(link('Remove', null, removePost));
    } else if (ls(removedKey())) {
      line.appendChild(document.createTextNode('Not posted to Qwizbook.'));
      line.appendChild(link('Post it', null, function () { lsdel(removedKey()); post(); }));
    } else if (ls('qb_name')) {
      line.appendChild(document.createTextNode('Could not post to Qwizbook.'));
      line.appendChild(link('Try again', null, post));
    } else {
      line.appendChild(document.createTextNode('Share your score on the Qwizbook feed.'));
      line.appendChild(link('Post it', null, post));
    }

    renderFeedBox(line);
  }
  function tick() {
    ensureFeedButton();
    var pb = document.getElementById('qbPanelBody');
    if (pb) fetchToday(function (rows) { var b = document.getElementById('qbPanelBody'); if (b) feedListInto(b, rows); });
    var v = gameState();
    if (!finishedToday(v)) return;
    if (!posted() && !ls(removedKey()) && !posting && !postScheduled) {
      postScheduled = true;
      setTimeout(function () { postScheduled = false; if (!posted() && !ls(removedKey())) post(); }, Math.floor(Math.random() * 2000));
    }
    renderLine();
  }
  setInterval(tick, 1000);
  tick();
})();
