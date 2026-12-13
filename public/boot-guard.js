// 켜다가 멈추는 문제 진단: 본 코드보다 먼저 돈다.
//  1) 켜는 중(처음 15초)에 난 오류는 화면 아래에 글자로 보여 준다 (무엇 때문인지 알 수 있게).
//  2) 켜다가 연달아 두 번 끝까지 못 가면, 세 번째는 안전하게 켠다 (기기 저장 캐시를 끄고 켠다).
//  오류 문구는 이 기기의 최근 오류 기록(jalsalja_errlog)에도 남는다. 서버로는 보내지 않는다.
(function () {
  var BOOT = 'jl-boot', ERR = 'jalsalja_errlog';
  var tries = 0;
  try {
    tries = (Number(localStorage.getItem(BOOT)) || 0) + 1;
    localStorage.setItem(BOOT, String(tries));
  } catch (e) { /* 저장소를 못 쓰면 진단 없이 */ }
  var safe = tries >= 3 || /[?&]safe=1/.test(location.search);
  window.__jlSafe = safe;
  window.__jlBooted = false;

  function clean(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/\d[\d,.]{3,}/g, '#').trim().slice(0, 300) || '알 수 없는 오류';
  }
  function lastErrors() {
    try {
      var v = JSON.parse(localStorage.getItem(ERR) || '[]');
      return Array.isArray(v) ? v.slice(-3).map(function (x) { return x.msg + (x.at ? ' (' + x.at + ')' : ''); }) : [];
    } catch (e) { return []; }
  }

  var box = null, lines = [];
  function paint(title, list) {
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { paint(title, list); }); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'jl-boot-err';
      box.setAttribute('role', 'alert');
      box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483647;max-height:45vh;overflow:auto;'
        + 'background:#1d1f24;color:#fff;border-radius:14px;padding:14px 14px 10px;font:13px/1.5 system-ui,sans-serif;'
        + 'box-shadow:0 8px 30px rgba(0,0,0,.35);word-break:break-all';
      document.body.appendChild(box);
    }
    box.innerHTML = '';
    var h = document.createElement('b');
    h.textContent = title;
    h.style.cssText = 'display:block;margin-bottom:6px;font-size:14px';
    box.appendChild(h);
    list.forEach(function (t) {
      var p = document.createElement('div');
      p.textContent = t;
      p.style.cssText = 'opacity:.85;margin-bottom:4px';
      box.appendChild(p);
    });
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:8px';
    function btn(label, run) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'flex:1;min-height:40px;border:0;border-radius:10px;background:#33363d;color:#fff;font:600 13px system-ui,sans-serif';
      b.addEventListener('click', run);
      row.appendChild(b);
    }
    btn('글자 복사', function () {
      var text = title + '\n' + list.join('\n') + '\n' + navigator.userAgent;
      try { navigator.clipboard.writeText(text); } catch (e) { /* 복사 불가 */ }
    });
    if (!safe) btn('안전하게 다시 켜기', function () { location.href = '/?safe=1'; });
    btn('닫기', function () { box.remove(); box = null; });
    box.appendChild(row);
  }

  function onError(msg) {
    if (window.__jlBooted) return;
    lines.push(clean(msg));
    if (lines.length > 5) lines.shift();
    paint('켜는 중에 오류가 났어요. 이 화면을 캡처해서 보내 주세요', lines);
  }
  window.addEventListener('error', function (e) {
    if (!e || !e.message) return; // 이미지 같은 파일을 못 받은 경우는 넘어간다
    onError(e.message + ' @' + String(e.filename || '').split(/[?#]/)[0].split('/').pop() + ':' + (e.lineno || ''));
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    var m = r && (r.message || r.code) ? (r.code ? r.code + ' ' : '') + (r.message || '') : String(r);
    // 인터넷이 끊겨 생기는 Firebase 오류는 넘어간다
    if (/network|offline|unavailable|failed to fetch/i.test(m)) return;
    onError(m);
  });

  if (safe) {
    var prev = lastErrors();
    paint('지난번에 켜다가 멈춰서 안전하게 켰어요', prev.length ? prev : ['남은 오류 기록이 없어요. 화면이 그리다가 멈춘 것 같아요']);
  }

  // 15초 동안 멈추지 않으면 잘 켜진 것으로 본다
  setTimeout(function () {
    window.__jlBooted = true;
    try { localStorage.removeItem(BOOT); } catch (e) { /* 없음 */ }
  }, 15000);
})();
