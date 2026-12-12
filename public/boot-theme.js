// 켤 때 화면 색: 본 코드가 뜨기 전에 지난번 테마 색으로 맞춘다 (어두운 테마에서 베이지가 번쩍이지 않게)
(function () {
  try {
    var t = localStorage.getItem('jalsalja_theme');
    var c = { warm: '#F6F3EE', clean: '#F2F4F6', dark: '#0B0C0F' }[t];
    if (!c) return;
    document.documentElement.setAttribute('data-boot-theme', t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', c);
  } catch (e) { /* 저장소를 못 쓰면 기본 색 */ }
})();
