// Swipe left = hide, right = save. Choices persist in the artifact db (collection "swipes", doc id = card key);
// without db they fall back to this browser's localStorage. Hidden cards stay in the page and can be shown again.
(function () {
  var cards = [].slice.call(document.querySelectorAll('.card[data-k]')), state = {}, showHidden = false, onlySaved = false, db = null, col = null;
  var bar = document.getElementById('swipebar'), LS = 'sole-ticket-swipes';
  function lsGet() { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } }
  function lsSet() { try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {} }
  function persist(k, v) {
    if (col) { var d = col.doc(k); (v ? d.set({ v: v }) : d.delete()).catch(function () {}); } else lsSet();
  }
  function set(k, v) { if (v) state[k] = v; else delete state[k]; persist(k, v); render(); }
  function toast(msg, undo) {
    var old = document.querySelector('.toast'); if (old) old.remove();
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    var s = document.createElement('span'); s.textContent = msg; t.appendChild(s);
    var b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = function () { undo(); t.remove(); }; t.appendChild(b);
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 5000);
  }
  function render() {
    var nh = 0, ns = 0;
    cards.forEach(function (c) {
      var v = state[c.dataset.k];
      if (v === 'hide') nh++; if (v === 'save') ns++;
      c.classList.toggle('saved', v === 'save');
      c.classList.toggle('gone', onlySaved ? v !== 'save' : (v === 'hide' && !showHidden));
      var sv = c.querySelector('.sv'); if (sv) sv.setAttribute('aria-pressed', v === 'save');
    });
    [].forEach.call(document.querySelectorAll('.grid'), function (g) {
      var n = g.querySelectorAll('.card:not(.gone)').length, h = g.previousElementSibling;
      g.hidden = !n; if (h && h.classList.contains('line')) h.hidden = !n;
    });
    [].forEach.call(document.querySelectorAll('section'), function (sec) {
      var all = sec.querySelectorAll('.card[data-k]'); if (!all.length) return;
      var cnt = sec.querySelector('.sh .count'); if (cnt) cnt.textContent = sec.querySelectorAll('.card[data-k]:not(.gone)').length;
    });
    bar.hidden = false; bar.textContent = '';
    var hint = document.createElement('span'); hint.className = 'hint'; hint.textContent = 'Swipe a card left to hide, right to save';
    bar.appendChild(hint);
    function btn(label, pressed, fn) { var b = document.createElement('button'); b.textContent = label; if (pressed !== null) b.setAttribute('aria-pressed', pressed); b.onclick = fn; bar.appendChild(b); }
    if (ns) btn('Saved (' + ns + ')', onlySaved, function () { onlySaved = !onlySaved; render(); });
    if (nh) btn((showHidden ? 'Hide' : 'Show') + ' hidden (' + nh + ')', showHidden, function () { showHidden = !showHidden; render(); });
    if (nh) btn('Restore all', null, function () { cards.forEach(function (c) { if (state[c.dataset.k] === 'hide') set(c.dataset.k, null); }); });
  }
  function act(c, v) {
    var k = c.dataset.k, prev = state[k];
    if (v === 'save' && prev === 'save') v = null;
    set(k, v);
    toast(v === 'hide' ? 'Hidden' : v === 'save' ? 'Saved' : 'Unsaved', function () { set(k, prev || null); });
  }
  cards.forEach(function (c) {
    var st = '<span class="stamp no">NOPE</span><span class="stamp yes">SAVE</span>';
    c.insertAdjacentHTML('afterbegin', st + '<div class="acts"><button class="sv" title="Save" aria-label="Save">♥</button><button class="hd" title="Hide" aria-label="Hide">✕</button></div>');
    c.querySelector('.hd').onclick = function () { act(c, 'hide'); };
    c.querySelector('.sv').onclick = function () { act(c, 'save'); };
    var x0 = null, y0 = 0, dx = 0, locked = false, no = c.querySelector('.stamp.no'), yes = c.querySelector('.stamp.yes');
    c.addEventListener('pointerdown', function (e) {
      if (e.target.closest('a,button') || (e.pointerType === 'mouse' && e.button)) return;
      x0 = e.clientX; y0 = e.clientY; dx = 0; locked = false;
    });
    c.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      dx = e.clientX - x0;
      if (!locked) { if (Math.abs(e.clientY - y0) > 12 && Math.abs(e.clientY - y0) > Math.abs(dx)) { x0 = null; return; } if (Math.abs(dx) < 8) return; locked = true; c.setPointerCapture(e.pointerId); c.classList.add('drag'); }
      c.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 25 + 'deg)';
      var a = Math.min(Math.abs(dx) / 90, 1); no.style.opacity = dx < 0 ? a : 0; yes.style.opacity = dx > 0 ? a : 0;
    });
    function end() {
      if (x0 === null) return; var d = dx, was = locked; x0 = null;
      c.classList.remove('drag'); no.style.opacity = yes.style.opacity = 0;
      if (!was) return;
      c.classList.add('back'); c.style.transform = ''; setTimeout(function () { c.classList.remove('back'); }, 220);
      if (d < -90) act(c, 'hide'); else if (d > 90) act(c, 'save');
    }
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('click', function (e) { if (locked) { e.preventDefault(); e.stopPropagation(); locked = false; } }, true);
  });
  state = lsGet(); render();
  if (window.claude && claude.use) {
    claude.use('db').then(function (d) {
      if (!d) return; db = d; col = d.collection('swipes');
      var local = state; state = {};
      col.onSnapshot(function (snap) {
        state = {}; snap.docs.forEach(function (x) { var v = (x.data() || {}).v; if (v) state[x.id] = v; });
        render();
      }, function () { col = null; state = local; render(); });
    }).catch(function () {});
  }
})();
