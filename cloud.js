/* طبقة السحابة — البيانات بتتحفظ في Supabase وبتظهر لكل الزوار، مش على جهاز واحد */
(function () {
  'use strict';
  var SITE = 'olive';
  var KEY = 'olive.data.v1';
  var SUPA = 'https://synmqwwtpxarffkrhpkz.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN5bm1xd3d0cHhhcmZma3JocGt6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1OTgzNzgsImV4cCI6MjExMzE3NDM3OH0.g0cvCsb8FfA7zJPsgdCg65FKiLKEyB9eb1SM6FUKVHQ';
  var BUCKET = 'product-images';
  var SESS = 'cloud_sess_v1';
  var OWNER_EMAIL = 'owner@rimzo.shop';
  var isAdmin = /admin\.html$/.test(location.pathname);
  var rowUrl = SUPA + '/rest/v1/site_data?site_id=eq.' + encodeURIComponent(SITE) + '&key=eq.' + encodeURIComponent(KEY);

  /* ---------- صفحات الموقع: بنجيب البيانات قبل ما الصفحة ترسم ---------- */
  if (!isAdmin) {
    try {
      var x = new XMLHttpRequest();
      x.open('GET', rowUrl + '&select=value', false);
      x.setRequestHeader('apikey', ANON);
      x.setRequestHeader('Authorization', 'Bearer ' + ANON);
      x.send();
      if (x.status === 200) {
        var rows = JSON.parse(x.responseText || '[]');
        if (rows.length && rows[0].value) {
          var v = rows[0].value;
          localStorage.setItem(KEY, typeof v === 'string' ? v : JSON.stringify(v));
        }
      }
    } catch (e) {}
    return;
  }

  /* ---------- لوحة التحكم ---------- */
  function sess() { try { return JSON.parse(localStorage.getItem(SESS) || 'null'); } catch (e) { return null; } }
  function setSess(j) {
    localStorage.setItem(SESS, JSON.stringify({
      access_token: j.access_token, refresh_token: j.refresh_token,
      expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || ''
    }));
  }
  function token() {
    var s = sess();
    if (!s || !s.access_token) return null;
    if (s.expires_at && Date.now() > s.expires_at - 60000) return null;
    return s.access_token;
  }
  function refresh() {
    var s = sess();
    if (!s || !s.refresh_token) return Promise.reject(new Error('لازم تدخل تاني'));
    return fetch(SUPA + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) { localStorage.removeItem(SESS); throw new Error('لازم تدخل تاني'); }
        setSess(j);
      });
    });
  }
  function withToken(fn) {
    var t = token();
    if (!t) return refresh().then(function () { return fn(token()); });
    return fn(t);
  }

  window.Cloud = {
    hasSession: function () { return !!token(); },
    signIn: function (pw) {
      return fetch(SUPA + '/auth/v1/token?grant_type=password', {
        method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: OWNER_EMAIL, password: pw })
      }).then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok) throw new Error(j.error_description || j.msg || 'كلمة السر غلط');
          setSess(j);
        });
      });
    },
    signOut: function () { localStorage.removeItem(SESS); },
    pull: function () {
      return fetch(rowUrl + '&select=value', { headers: { apikey: ANON, Authorization: 'Bearer ' + ANON } })
        .then(function (r) { return r.json(); })
        .then(function (rows) {
          if (!rows || !rows.length || !rows[0].value) return null;
          var v = rows[0].value;
          return typeof v === 'string' ? JSON.parse(v) : v;
        });
    },
    push: function (data) {
      return withToken(function (t) {
        return fetch(SUPA + '/rest/v1/site_data?on_conflict=site_id,key', {
          method: 'POST',
          headers: {
            apikey: ANON, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=minimal'
          },
          body: JSON.stringify([{ site_id: SITE, key: KEY, value: data, updated_at: new Date().toISOString() }])
        }).then(function (r) {
          if (r.status === 401) return refresh().then(function () { return window.Cloud.push(data); });
          if (!r.ok) return r.text().then(function (tx) { throw new Error(tx.slice(0, 140)); });
          try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
        });
      });
    },
    upload: function (file) {
      return new Promise(function (res, rej) {
        var img = new Image();
        img.onload = function () {
          var w = img.width, h = img.height, s = Math.min(1, 1400 / Math.max(w, h));
          var cv = document.createElement('canvas');
          cv.width = Math.round(w * s); cv.height = Math.round(h * s);
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) {
            if (!b) return rej(new Error('الصورة مش مقروءة'));
            var name = SITE + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.jpg';
            withToken(function (t) {
              return fetch(SUPA + '/storage/v1/object/' + BUCKET + '/' + name, {
                method: 'POST',
                headers: { apikey: ANON, Authorization: 'Bearer ' + t, 'Content-Type': 'image/jpeg', 'x-upsert': 'true' },
                body: b
              }).then(function (r) {
                if (!r.ok) return r.text().then(function (tx) { throw new Error(tx.slice(0, 120)); });
                res(SUPA + '/storage/v1/object/public/' + BUCKET + '/' + name);
              });
            }).catch(rej);
          }, 'image/jpeg', 0.82);
        };
        img.onerror = function () { rej(new Error('الصورة مش مقروءة')); };
        img.src = URL.createObjectURL(file);
      });
    }
  };
})();
