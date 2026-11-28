/*
 * 모바일 터치 패드 — 원작 키보드 입력(KeyboardEvent.code)을 그대로 발생시킨다.
 * 원작 게임 코드는 window의 keydown/keyup을 event.code로 판별하므로,
 * 버튼을 누르면 진짜 키보드를 누른 것과 같은 이벤트를 window로 보낸다.
 */
(function () {
  var MAP = {
    // 1P(왼쪽 피카츄): D G R V + Z, 아래+오른쪽 동시는 F
    1: { left: 'KeyD', right: 'KeyG', up: 'KeyR', down: 'KeyV', diag: 'KeyF', hit: 'KeyZ' },
    // 2P(오른쪽 피카츄): 방향키 + Enter
    2: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', diag: null, hit: 'Enter' },
  };

  var side = 1;
  var held = Object.create(null); // code -> true

  function emit(type, code) {
    if (!code) return;
    var ev = new KeyboardEvent(type, {
      code: code,
      key: '',
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(ev);
  }

  function codeOf(role) {
    return MAP[side][role] || null;
  }

  function clearPressedLook(scope) {
    var btns = (scope || document).querySelectorAll('.pad-btn.pressed');
    for (var i = 0; i < btns.length; i++) btns[i].classList.remove('pressed');
  }

  function releaseAll() {
    for (var code in held) emit('keyup', code);
    held = Object.create(null);
    clearPressedLook(document);
  }

  function press(role, el) {
    var code = codeOf(role);
    if (!code) return;
    el.classList.add('pressed');
    if (!held[code]) {
      held[code] = true;
      emit('keydown', code);
    }
  }

  function release(role, el) {
    var code = codeOf(role);
    if (!code) return;
    el.classList.remove('pressed');
    if (held[code]) {
      delete held[code];
      emit('keyup', code);
    }
  }

  function bindButton(el) {
    var role = el.getAttribute('data-role');
    el.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
    el.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (el.setPointerCapture) {
        try {
          el.setPointerCapture(e.pointerId);
        } catch (err) {}
      }
      press(role, el);
    });
    var end = function (e) {
      if (e) e.preventDefault();
      release(role, el);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
    // 마우스(테스트) 대비
    el.addEventListener('mouseleave', function () {
      release(role, el);
    });
  }

  function init() {
    var isTouch =
      'ontouchstart' in window ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
      (navigator.msMaxTouchPoints && navigator.msMaxTouchPoints > 0);

    var params = new URLSearchParams(location.search);
    var force = params.get('pad');
    var show = force === '1' ? true : force === '0' ? false : !!isTouch;
    if (show) document.documentElement.classList.add('show-pad');

    var btns = document.querySelectorAll('.pad-btn[data-role]');
    for (var i = 0; i < btns.length; i++) bindButton(btns[i]);

    // 1P / 2P 전환
    var toggle = document.getElementById('side-toggle');
    if (toggle) {
      toggle.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        e.stopPropagation();
        releaseAll();
        side = side === 1 ? 2 : 1;
        toggle.textContent = side + 'P';
        toggle.setAttribute('aria-label', side + 'P 조작으로 전환 (현재 ' + side + 'P)');
      });
    }

    // 가로 크게 보기 (전체화면 + 화면 회전 고정)
    var rotate = document.getElementById('rotate-btn');
    if (rotate) {
      rotate.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var inFullscreen = document.fullscreenElement || document.webkitFullscreenElement;
        if (inFullscreen) {
          (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
          rotate.textContent = '⤢ 가로로 크게';
        } else {
          var el = document.documentElement;
          var req = el.requestFullscreen || el.webkitRequestFullscreen;
          if (req) {
            var p = req.call(el);
            if (p && p.catch) p.catch(function () {});
          }
          if (screen.orientation && screen.orientation.lock) {
            var q = screen.orientation.lock('landscape');
            if (q && q.catch) q.catch(function () {});
          }
          rotate.textContent = '⤡ 원래대로';
        }
      });
    }

    // 화면을 떠나거나 포커스를 잃으면 눌린 키를 모두 뗀다 (키가 붙어 있는 버그 방지)
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) releaseAll();
    });
    window.addEventListener('pagehide', releaseAll);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
