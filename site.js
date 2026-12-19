/* محرك الموقع المشترك — بيقرا بيانات السحابة (من cloud.js) ويرسم كل حاجة على الصفحة */
(function () {
  'use strict';
  var CFG = window.SITE_CFG || {};
  var KEY = CFG.key;
  var BASE = window.SITE_DATA || {};
  var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var AR = ['\u0660', '\u0661', '\u0662', '\u0663', '\u0664', '\u0665', '\u0666', '\u0667', '\u0668', '\u0669'];

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function fmt(n) {
    var v = Number(n || 0);
    return (Math.round(v * 100) / 100).toLocaleString('en-US');
  }
  function money(n) { return fmt(n); }

  /* ---------- البيانات ---------- */
  function load() {
    var d = clone(BASE);
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return d;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return d;
      d.settings = Object.assign({}, d.settings || {}, s.settings || {});
      ['cats', 'items', 'shipping', 'offers'].forEach(function (k) { if (Array.isArray(s[k])) d[k] = s[k]; });
      d.texts = Object.assign({}, d.texts || {}, s.texts || {});
      d.images = Object.assign({}, d.images || {}, s.images || {});
      if (s.meta) d.meta = Object.assign({}, d.meta || {}, s.meta);
    } catch (e) {}
    return d;
  }
  var D = load();
  function items() { return (D.items || []).filter(function (i) { return !i.hidden; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); }
  function byId(id) { return (D.items || []).filter(function (i) { return i.id === id; })[0]; }

  /* ---------- نصوص وصور ---------- */
  function applyTexts() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) {
      var v = D.texts && D.texts[el.getAttribute('data-t')];
      if (typeof v === 'string' && v !== '') el.innerHTML = nl2br(v);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-img]'), function (el) {
      var v = D.images && D.images[el.getAttribute('data-img')];
      if (v) { el.removeAttribute('srcset'); el.setAttribute('src', v); }
    });
    var s = D.settings || {};
    Array.prototype.forEach.call(document.querySelectorAll('[data-brand]'), function (el) { if (s.name) el.textContent = s.name; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-f]'), function (el) {
      var k = el.getAttribute('data-f');
      if (s[k]) {
        if (el.tagName === 'A' && (k === 'phone')) { el.setAttribute('href', 'tel:' + String(s[k]).replace(/[^\d+]/g, '')); }
        if (el.tagName === 'A' && k === 'instagram') { el.setAttribute('href', s[k].indexOf('http') === 0 ? s[k] : 'https://instagram.com/' + String(s[k]).replace(/^@/, '')); }
        if (el.tagName === 'A' && k === 'facebook') { el.setAttribute('href', s[k].indexOf('http') === 0 ? s[k] : 'https://facebook.com/' + String(s[k]).replace(/^@/, '')); }
        el.textContent = s[k];
      }
    });
    if (D.meta) {
      if (D.meta.title) document.title = D.meta.title;
      var md = document.querySelector('meta[name="description"]');
      if (md && D.meta.description) md.setAttribute('content', D.meta.description);
    }
    Array.prototype.forEach.call(document.querySelectorAll('a[href*="wa.me/"]'), function (a) {
      if (s.whatsapp) a.setAttribute('href', a.getAttribute('href').replace(/wa\.me\/\d*/, 'wa.me/' + String(s.whatsapp).replace(/\D/g, '')));
    });
  }

  /* ---------- الكروت ---------- */
  var ADD = CFG.addLabel || 'أضف للسلة';
  function cardHTML(it) {
    var img = it.img ? '<img src="' + esc(it.img) + '" alt="' + esc(it.name) + '" loading="lazy" decoding="async">' : '<span class="pnoimg"></span>';
    var badge = it.badge ? '<span class="pbadge">' + esc(it.badge) + '</span>' : '';
    var old = it.oldPrice ? '<s class="pold">' + money(it.oldPrice) + '</s>' : '';
    var price = (it.price === null || it.price === undefined || it.price === '') ? (it.priceNote || '') : money(it.price) + ' <small>' + (it.unit || (D.settings && D.settings.cur) || 'ج.م') + '</small>';
    return '<article class="pcard reveal" data-pid="' + esc(it.id) + '">' +
      '<div class="pcard-img">' + img + badge + '</div>' +
      '<div class="pcard-b"><h3 class="pname">' + esc(it.name) + '</h3>' +
      (it.meta ? '<p class="pmeta">' + nl2br(it.meta) + '</p>' : '') +
      '<div class="prow"><span class="pprice">' + old + price + '</span>' +
      '<button class="padd" type="button" data-add="' + esc(it.id) + '">' + esc(it.cta || ADD) + '</button></div></div></article>';
  }
  function priceHTML(it) {
    if (it.price === null || it.price === undefined || it.price === '') return esc(it.priceNote || '');
    return money(it.price) + ' <small>' + (it.unit || (D.settings && D.settings.cur) || 'ج.م') + '</small>';
  }
  function menuHTML(it) {
    var note = it.badge ? '<i class="mtag">' + esc(it.badge) + '</i>' : '';
    return '<div class="mrow reveal" data-pid="' + esc(it.id) + '">' +
      '<div class="mtext"><b class="pname">' + esc(it.name) + note + '</b>' +
      (it.meta ? '<span class="pmeta">' + nl2br(it.meta) + '</span>' : '') + '</div>' +
      '<span class="mlead"></span><span class="mprice">' + priceHTML(it) + '</span></div>';
  }
  function renderGrids(filter) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-grid]'), function (g) {
      var cat = g.getAttribute('data-cat') || filter || 'all';
      var lim = Number(g.getAttribute('data-limit') || 0);
      var list = items().filter(function (i) { return cat === 'all' || !cat || i.cat === cat; });
      if (lim) list = list.slice(0, lim);
      var fn = CFG.gridStyle === 'menu' ? menuHTML : cardHTML;
      g.innerHTML = list.length ? list.map(fn).join('') : '<p class="gempty">' + esc(CFG.emptyText || 'مفيش حاجة هنا دلوقتي.') + '</p>';
      revealScan(g);
    });
  }
  function renderFilters() {
    var bars = document.querySelectorAll('[data-filters]');
    Array.prototype.forEach.call(bars, function (bar) {
      var cats = (D.cats || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      var all = '<button class="chip on" type="button" data-filter="all">' + esc(CFG.allLabel || 'الكل') + '</button>';
      bar.innerHTML = all + cats.map(function (c) {
        return '<button class="chip" type="button" data-filter="' + esc(c.id) + '">' + esc(c.name) + '</button>';
      }).join('');
      bar.onclick = function (e) {
        var b = e.target.closest('[data-filter]'); if (!b) return;
        Array.prototype.forEach.call(bar.querySelectorAll('.chip'), function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        renderGrids(b.getAttribute('data-filter'));
      };
    });
  }

  /* ---------- السلة ---------- */
  var CK = 'cart.' + KEY;
  function cartGet() { try { var a = JSON.parse(localStorage.getItem(CK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function cartSet(c) { try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) {} renderCart(); badge(); }
  function cartAdd(id, q) {
    var it = byId(id); if (!it) return;
    var c = cartGet(), f = c.filter(function (x) { return x.id === id; })[0];
    if (f) f.q += (q || 1); else c.push({ id: id, q: q || 1 });
    cartSet(c);
    tip('اتضاف: ' + it.name);
    var b = document.querySelector('.cartbtn'); if (b) { b.classList.add('pulse'); setTimeout(function () { b.classList.remove('pulse'); }, 500); }
  }
  function cartTotal() {
    return cartGet().reduce(function (s, x) { var it = byId(x.id); return s + (it ? Number(it.price || 0) * x.q : 0); }, 0);
  }
  function badge() {
    var b = document.querySelector('.cartbtn .cnt'); if (!b) return;
    var n = cartGet().reduce(function (s, x) { return s + x.q; }, 0);
    b.textContent = n;
    b.parentNode.setAttribute('data-n', n);
  }
  var tipT;
  function tip(m) {
    var t = document.getElementById('tip');
    if (!t) { t = document.createElement('div'); t.id = 'tip'; t.className = 'tip'; document.body.appendChild(t); }
    t.textContent = m; t.classList.add('on');
    clearTimeout(tipT); tipT = setTimeout(function () { t.classList.remove('on'); }, 1900);
  }
  function renderCart() {
    var list = document.getElementById('dlist'); if (!list) return;
    var c = cartGet();
    if (!c.length) {
      list.innerHTML = '<p class="dempty">السلة فاضية. اختار من اللي تحت.</p>';
    } else {
      list.innerHTML = c.map(function (x) {
        var it = byId(x.id); if (!it) return '';
        return '<div class="ditem"><img src="' + esc(it.img || '') + '" alt=""><div><h4>' + esc(it.name) + '</h4>' +
          '<div class="dm">' + money(it.price) + ' × ' + x.q + ' = <b>' + money(Number(it.price || 0) * x.q) + '</b></div></div>' +
          '<div class="qty"><button type="button" data-q="-" data-id="' + esc(x.id) + '" aria-label="أقل">−</button>' +
          '<span>' + x.q + '</span><button type="button" data-q="+" data-id="' + esc(x.id) + '" aria-label="أكتر">+</button></div></div>';
      }).join('');
    }
    var sub = cartTotal();
    var sel = document.getElementById('dzone');
    var fee = sel ? Number((D.shipping || []).filter(function (z) { return z.id === sel.value; })[0] ? (D.shipping || []).filter(function (z) { return z.id === sel.value; })[0].price : 0) : 0;
    var st = document.getElementById('dsub'), ft = document.getElementById('dfee'), tt = document.getElementById('dtotal');
    if (st) st.textContent = money(sub) + ' ج.م';
    if (ft) ft.textContent = fee ? money(fee) + ' ج.م' : 'مجانًا';
    if (tt) tt.textContent = money(sub + fee) + ' ج.م';
    var btn = document.getElementById('dorder'); if (btn) btn.disabled = !c.length;
  }
  function buildCart() {
    var wa = String((D.settings || {}).whatsapp || '').replace(/\D/g, '');
    var name = (document.getElementById('dname') || {}).value || '';
    var phone = (document.getElementById('dphone') || {}).value || '';
    var addr = (document.getElementById('daddr') || {}).value || '';
    var notes = (document.getElementById('dnotes') || {}).value || '';
    var zoneEl = document.getElementById('dzone');
    var zone = zoneEl ? (D.shipping || []).filter(function (z) { return z.id === zoneEl.value; })[0] : null;
    var err = document.getElementById('derr');
    if (!cartGet().length) { if (err) err.textContent = 'السلة فاضية.'; return; }
    if (name.trim().length < 2) { if (err) err.textContent = 'اكتب اسمك.'; return; }
    if (phone.replace(/\D/g, '').length < 10) { if (err) err.textContent = 'اكتب رقم موبايل صح.'; return; }
    if (err) err.textContent = '';
    var lines = ['طلب جديد من ' + ((D.settings || {}).name || '') + ':'];
    cartGet().forEach(function (x) {
      var it = byId(x.id); if (!it) return;
      lines.push('• ' + it.name + ' × ' + x.q + ' = ' + money(Number(it.price || 0) * x.q) + ' ج.م');
    });
    var fee = zone ? Number(zone.price || 0) : 0;
    lines.push('');
    lines.push('الإجمالي: ' + money(cartTotal() + fee) + ' ج.م');
    if (zone) lines.push('التوصيل: ' + zone.name + (fee ? ' — ' + money(fee) + ' ج.م' : ' — مجانًا'));
    lines.push('الاسم: ' + name);
    lines.push('الموبايل: ' + phone);
    if (addr.trim()) lines.push('العنوان: ' + addr);
    if (notes.trim()) lines.push('ملاحظات: ' + notes);
    var url = 'https://wa.me/' + wa + '?text=' + encodeURIComponent(lines.join('\n'));
    var w = window.open(url, '_blank');
    var ok = document.getElementById('dsent');
    if (ok) ok.classList.add('on');
    if (!w) location.href = url;
  }
  function mountCart() {
    if (CFG.mode !== 'cart') return;
    var btn = document.createElement('button');
    btn.className = 'cartbtn'; btn.type = 'button';
    btn.innerHTML = '<span class="cico" aria-hidden="true">🛍</span><span>' + esc(CFG.cartLabel || 'السلة') + '</span><span class="cnt">0</span>';
    document.body.appendChild(btn);
    var zones = (D.shipping || []).map(function (z) {
      return '<option value="' + esc(z.id) + '">' + esc(z.name) + ' — ' + (Number(z.price) ? money(z.price) + ' ج.م' : 'مجانًا') + '</option>';
    }).join('');
    var d = document.createElement('div');
    d.className = 'drawer'; d.id = 'drawer';
    d.innerHTML = '<div class="drawer-bg" data-dclose></div><div class="drawer-panel">' +
      '<div class="drawer-hd"><b>' + esc(CFG.cartTitle || 'سلة الطلب') + '</b><button class="drawer-x" type="button" data-dclose aria-label="قفل">×</button></div>' +
      '<div class="drawer-bd"><div id="dlist"></div>' +
      '<div class="field2">' + (zones ? '<label for="dzone">التوصيل</label><select id="dzone">' + zones + '</select>' : '') + '</div>' +
      '<div class="two2"><div class="field2"><label for="dname">الاسم</label><input id="dname" autocomplete="name" placeholder="اسمك"></div>' +
      '<div class="field2"><label for="dphone">الموبايل</label><input id="dphone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx"></div></div>' +
      '<div class="field2"><label for="daddr">العنوان</label><input id="daddr" placeholder="الشارع والمنطقة"></div>' +
      '<div class="field2"><label for="dnotes">ملاحظات (اختياري)</label><textarea id="dnotes" rows="2" placeholder="حاجة تحب تقولها؟"></textarea></div>' +
      '<p class="errline" id="derr"></p></div>' +
      '<div class="drawer-ft">' +
      '<div class="dsum"><span>المجموع</span><span id="dsub">0 ج.م</span></div>' +
      '<div class="dsum"><span>التوصيل</span><span id="dfee">مجانًا</span></div>' +
      '<div class="dsum"><span>الإجمالي</span><span id="dtotal">0 ج.م</span></div>' +
      '<button class="paybtn" id="dorder" type="button">' + esc(CFG.orderLabel || 'أكد الطلب على واتساب') + '</button>' +
      '<p class="dnote" id="dsent" hidden>الطلب اتكتب في واتساب. لو مفتحش، افتح الرقم ' + esc((D.settings || {}).phone || '') + ' وابعته.</p>' +
      '</div></div>';
    document.body.appendChild(d);
    btn.onclick = function () { d.classList.add('on'); renderCart(); };
    d.onclick = function (e) {
      if (e.target.hasAttribute('data-dclose')) { d.classList.remove('on'); return; }
      var q = e.target.closest('[data-q]');
      if (q) {
        var id = q.getAttribute('data-id'), c = cartGet(), f = c.filter(function (x) { return x.id === id; })[0];
        if (f) { f.q += q.getAttribute('data-q') === '+' ? 1 : -1; if (f.q <= 0) c = c.filter(function (x) { return x.id !== id; }); }
        cartSet(c);
      }
    };
    var z = document.getElementById('dzone'); if (z) z.onchange = renderCart;
    document.getElementById('dorder').onclick = buildCart;
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-add]');
      if (a) { cartAdd(a.getAttribute('data-add')); }
    });
    renderCart(); badge();
  }

  /* ---------- الحجز (عيادة) ---------- */
  function mountBooking() {
    var f = document.querySelector('[data-booking]');
    if (!f) return;
    var s = D.settings || {};
    var svc = f.querySelector('[name="service"]');
    if (svc) {
      svc.innerHTML = '<option value="">اختار الخدمة</option>' + items().map(function (i) {
        return '<option value="' + esc(i.name) + '">' + esc(i.name) + (i.price ? ' — ' + money(i.price) + ' ج.م' : '') + '</option>';
      }).join('');
    }
    var doc = f.querySelector('[name="doctor"]');
    if (doc && s.doctors) {
      doc.innerHTML = '<option value="">أي دكتور متاح</option>' + String(s.doctors).split('|').map(function (x) {
        return '<option value="' + esc(x.trim()) + '">' + esc(x.trim()) + '</option>';
      }).join('');
    }
    var slotWrap = f.querySelector('[data-slots]');
    if (slotWrap) {
      var slots = String(s.slots || '11:00,12:00,13:00,16:00,17:00,18:00,19:00').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      slotWrap.innerHTML = slots.map(function (t) {
        return '<label class="slot"><input type="radio" name="slot" value="' + esc(t) + '"><span>' + esc(t) + '</span></label>';
      }).join('');
    }
    var d = f.querySelector('[name="date"]');
    if (d && !d.value) { var t = new Date(); d.min = t.toISOString().slice(0, 10); }
    f.onsubmit = function (e) {
      e.preventDefault();
      var g = function (n) { var el = f.querySelector('[name="' + n + '"]'); return el ? String(el.value || '').trim() : ''; };
      var err = f.querySelector('.errline');
      var name = g('name'), phone = g('phone').replace(/\D/g, ''), service = g('service'), date = g('date'), slot = g('slot');
      if (name.length < 2) { err.textContent = 'اكتب اسمك.'; return; }
      if (phone.length < 10) { err.textContent = 'اكتب رقم موبايل صح.'; return; }
      if (!service) { err.textContent = 'اختار الخدمة.'; return; }
      if (!date) { err.textContent = 'اختار اليوم.'; return; }
      if (!slot) { err.textContent = 'اختار الميعاد.'; return; }
      err.textContent = '';
      var lines = ['حجز موعد — ' + (s.name || ''), 'الاسم: ' + name, 'الموبايل: ' + phone, 'الخدمة: ' + service];
      if (g('doctor')) lines.push('الدكتور: ' + g('doctor'));
      lines.push('اليوم: ' + date, 'الميعاد: ' + slot);
      if (g('notes')) lines.push('ملاحظات: ' + g('notes'));
      var url = 'https://wa.me/' + String(s.whatsapp || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(lines.join('\n'));
      var w = window.open(url, '_blank');
      var ok = f.querySelector('.sent'); if (ok) { ok.classList.add('on'); }
      if (!w) location.href = url;
    };
  }

  /* ---------- الحجز بالليلة (بيت) ---------- */
  function mountStay() {
    var f = document.querySelector('[data-stay]');
    if (!f) return;
    var s = D.settings || {};
    var rate = Number(s.nightPrice || 0), minN = Number(s.minNights || 1), clean = Number(s.cleanFee || 0);
    var ci = f.querySelector('[name="checkin"]'), nights = f.querySelector('[name="nights"]'), guests = f.querySelector('[name="guests"]');
    var out = f.querySelector('[data-total]');
    var t = new Date(); if (ci) ci.min = t.toISOString().slice(0, 10);
    if (nights) { nights.min = minN; if (!nights.value || Number(nights.value) < minN) nights.value = minN; }
    function calc() {
      var n = Math.max(minN, Number(nights && nights.value) || minN);
      var sub = n * rate, tot = sub + clean;
      var html = '<div class="trow"><span>' + money(rate) + ' ج.م × ' + n + ' ليالٍ</span><b>' + money(sub) + ' ج.م</b></div>';
      if (clean) html += '<div class="trow"><span>تنضيف</span><b>' + money(clean) + ' ج.م</b></div>';
      html += '<div class="trow tot"><span>الإجمالي</span><b>' + money(tot) + ' ج.م</b></div>';
      if (out) out.innerHTML = html;
      return tot;
    }
    if (nights) nights.oninput = calc;
    calc();
    f.onsubmit = function (e) {
      e.preventDefault();
      var g = function (n) { var el = f.querySelector('[name="' + n + '"]'); return el ? String(el.value || '').trim() : ''; };
      var err = f.querySelector('.errline');
      var name = g('name'), phone = g('phone').replace(/\D/g, ''), date = g('checkin');
      if (name.length < 2) { err.textContent = 'اكتب اسمك.'; return; }
      if (phone.length < 10) { err.textContent = 'اكتب رقم موبايل صح.'; return; }
      if (!date) { err.textContent = 'اختار تاريخ الوصول.'; return; }
      err.textContent = '';
      var n = Math.max(minN, Number(g('nights')) || minN);
      var lines = ['طلب حجز — ' + (s.name || ''), 'الاسم: ' + name, 'الموبايل: ' + phone,
        'الوصول: ' + date, 'عدد الليالي: ' + n, 'عدد الأفراد: ' + (g('guests') || '')];
      if (g('notes')) lines.push('ملاحظات: ' + g('notes'));
      lines.push('الإجمالي المتوقع: ' + money(calc()) + ' ج.م');
      var url = 'https://wa.me/' + String(s.whatsapp || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(lines.join('\n'));
      var w = window.open(url, '_blank');
      var ok = f.querySelector('.sent'); if (ok) ok.classList.add('on');
      if (!w) location.href = url;
    };
  }

  /* ---------- حركة ---------- */
  var io = null;
  function revealScan(root) {
    var els = (root || document).querySelectorAll('.reveal:not(.in)');
    if (REDUCE || !('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(els, function (el) { el.classList.add('in'); });
      return;
    }
    if (!io) {
      io = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    }
    Array.prototype.forEach.call(els, function (el) { io.observe(el); });
  }
  function counters() {
    var els = document.querySelectorAll('[data-count]');
    if (!els.length) return;
    var run = function (el) {
      var to = Number(el.getAttribute('data-count')) || 0, suf = el.getAttribute('data-suffix') || '', t0 = 0;
      var fin = money(to) + suf;
      if (REDUCE) { el.textContent = fin; return; }
      var dur = 1100, done = false;
      function step(ts) {
        if (done) return;
        if (!t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = money(to * e) + suf;
        if (p < 1) requestAnimationFrame(step); else done = true;
      }
      requestAnimationFrame(step);
      setTimeout(function () { done = true; el.textContent = fin; }, dur + 350);
    };
    if (!('IntersectionObserver' in window)) { Array.prototype.forEach.call(els, run); return; }
    var o = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { run(e.target); o.unobserve(e.target); } });
    }, { threshold: 0.4 });
    Array.prototype.forEach.call(els, function (el) { o.observe(el); });
  }
  function parallax() {
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
    if (!els.length || REDUCE) return;
    var ticking = false;
    function upd() {
      var vh = window.innerHeight;
      els.forEach(function (el) {
        var sp = Number(el.getAttribute('data-parallax')) || 0.1;
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var off = (r.top + r.height / 2 - vh / 2) * -sp;
        el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)';
      });
      ticking = false;
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    upd();
  }
  function header() {
    var h = document.querySelector('[data-hdr]');
    if (h) {
      var onScroll = function () { h.classList.toggle('scrolled', window.scrollY > 18); };
      window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    }
    var t = document.querySelector('[data-nav-toggle]'), n = document.querySelector('[data-nav]');
    if (t && n) {
      t.onclick = function () {
        n.classList.toggle('open'); t.classList.toggle('open');
        document.body.classList.toggle('nav-open', n.classList.contains('open'));
        t.setAttribute('aria-expanded', n.classList.contains('open') ? 'true' : 'false');
      };
      n.addEventListener('click', function (e) { if (e.target.tagName === 'A') { n.classList.remove('open'); t.classList.remove('open'); document.body.classList.remove('nav-open'); } });
    }
  }
  function year() { Array.prototype.forEach.call(document.querySelectorAll('[data-year]'), function (el) { el.textContent = new Date().getFullYear(); }); }


  /* ---------- استفسار ---------- */
  function mountInquiry() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-inquiry]'), function (f) {
      var s = D.settings || {};
      f.onsubmit = function (e) {
        e.preventDefault();
        var g = function (n) { var el = f.querySelector('[name="' + n + '"]'); return el ? String(el.value || '').trim() : ''; };
        var err = f.querySelector('.errline');
        var name = g('name'), phone = g('phone').replace(/\D/g, ''), msg = g('message');
        if (name.length < 2) { if (err) err.textContent = 'اكتب اسمك.'; return; }
        if (phone.length < 10) { if (err) err.textContent = 'اكتب رقم موبايل صح.'; return; }
        if (err) err.textContent = '';
        var lines = ['رسالة من موقع ' + (s.name || ''), 'الاسم: ' + name, 'الموبايل: ' + phone];
        if (msg) lines.push('الرسالة: ' + msg);
        var url = 'https://wa.me/' + String(s.whatsapp || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(lines.join('\n'));
        var w = window.open(url, '_blank');
        var ok = f.querySelector('.sent'); if (ok) ok.classList.add('on');
        if (!w) location.href = url;
      };
    });
  }


  /* ---------- حجز ترابيزة ---------- */
  function mountReserve() {
    var f = document.querySelector('[data-reserve]');
    if (!f) return;
    var s = D.settings || {};
    var t = f.querySelector('[name="date"]');
    if (t && !t.value) t.min = new Date().toISOString().slice(0, 10);
    var sel = f.querySelector('[name="time"]');
    if (sel && !sel.options.length) {
      var slots = String(s.slots || '13:00,14:00,15:00,19:00,20:00,21:00,22:00').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      sel.innerHTML = '<option value="">اختار الوقت</option>' + slots.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('');
    }
    f.onsubmit = function (e) {
      e.preventDefault();
      var g = function (n) { var el = f.querySelector('[name="' + n + '"]'); return el ? String(el.value || '').trim() : ''; };
      var err = f.querySelector('.errline');
      var name = g('name'), phone = g('phone').replace(/\D/g, ''), date = g('date'), time = g('time'), guests = g('guests');
      if (name.length < 2) { if (err) err.textContent = 'اكتب اسمك.'; return; }
      if (phone.length < 10) { if (err) err.textContent = 'اكتب رقم موبايل صح.'; return; }
      if (!date) { if (err) err.textContent = 'اختار اليوم.'; return; }
      if (!time) { if (err) err.textContent = 'اختار الوقت.'; return; }
      if (err) err.textContent = '';
      var lines = ['حجز ترابيزة — ' + (s.name || ''), 'الاسم: ' + name, 'الموبايل: ' + phone,
        'اليوم: ' + date, 'الوقت: ' + time, 'عدد الأفراد: ' + (guests || '2')];
      if (g('notes')) lines.push('ملاحظات: ' + g('notes'));
      var url = 'https://wa.me/' + String(s.whatsapp || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(lines.join('\n'));
      var w = window.open(url, '_blank');
      var ok = f.querySelector('.sent'); if (ok) ok.classList.add('on');
      if (!w) location.href = url;
    };
  }

  function apply() {
    applyTexts();
    renderFilters();
    renderGrids();
    revealScan();
    counters();
    parallax();
    header();
    year();
    mountCart();
    mountBooking();
    mountStay();
    mountInquiry();
    mountReserve();
    /* شبكة أمان: أي حاجة في الشاشة تبان حتى لو الأنيميشن ما اشتغلتش */
    function forceVisible() {
      Array.prototype.forEach.call(document.querySelectorAll('.reveal:not(.in)'), function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('in');
      });
    }
    setTimeout(forceVisible, 1600);
    window.addEventListener('hashchange', function () { setTimeout(forceVisible, 260); });
    document.documentElement.classList.add('js-ready');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();

  window.Site = { data: D, money: money, render: apply, add: cartAdd };
})();
