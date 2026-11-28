/*
 * 모바일 터치 패드 — 원작 키보드 입력(KeyboardEvent.code)을 그대로 발생시킨다.
 * 원작 게임 코드는 window의 keydown/keyup을 event.code로 판별하므로,
 * 버튼을 누르면 진짜 키보드를 누른 것과 같은 이벤트를 window로 보낸다.
 *
 *  data-p="solo" : 1인 모드에서 지금 고른 쪽(1P 또는 2P)
 *  data-p="1"    : 항상 1P  (D G R V + Z, 아래+오른쪽 F)
 *  data-p="2"    : 항상 2P  (방향키 + Enter)
 */
(function () {
  var MAP = {
    1: { left: 'KeyD', right: 'KeyG', up: 'KeyR', down: 'KeyV', diag: 'KeyF', hit: 'KeyZ' },
    2: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', diag: null, hit: 'Enter' },
  };

  var side = 1; // 1인 모드에서 조작하는 쪽
  var twoPlayer = false;
  var held = Object.create(null); // code -> true

  function emit(type, code) {
    if (!code) return;
    window.dispatchEvent(
      new KeyboardEvent(type, { code: code, key: '', bubbles: true, cancelable: true })
    );
  }

  function resolvePlayer(el) {
    var p = el.getAttribute('data-p');
    if (p === 'solo') return side;
    return Number(p);
  }

  function codeOf(el) {
    var role = el.getAttribute('data-role');
    return MAP[resolvePlayer(el)][role] || null;
  }

  function releaseAll() {
    for (var code in held) emit('keyup', code);
    held = Object.create(null);
    var btns = document.querySelectorAll('.pad-btn.pressed');
    for (var i = 0; i < btns.length; i++) btns[i].classList.remove('pressed');
  }

  function press(el) {
    var code = codeOf(el);
    if (!code) return;
    el.classList.add('pressed');
    if (!held[code]) {
      held[code] = true;
      emit('keydown', code);
    }
  }

  function release(el) {
    var code = codeOf(el);
    if (!code) return;
    el.classList.remove('pressed');
    if (held[code]) {
      delete held[code];
      emit('keyup', code);
    }
  }

  function bindButton(el) {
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
      press(el);
    });
    var end = function (e) {
      if (e) e.preventDefault();
      release(el);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
    el.addEventListener('mouseleave', function () {
      release(el);
    });
  }

  function setTwoPlayer(on) {
    releaseAll();
    twoPlayer = on;
    if (on) side = 1;
    document.documentElement.classList.toggle('two-player', on);
    var modeBtn = document.getElementById('mode-toggle');
    if (modeBtn) modeBtn.textContent = on ? '1인으로' : '2인 대전';
    var sideBtn = document.getElementById('side-toggle');
    if (sideBtn) sideBtn.textContent = side + 'P';
  }

  function init() {
    var isTouch =
      'ontouchstart' in window ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
      (navigator.msMaxTouchPoints && navigator.msMaxTouchPoints > 0);

    // 터치 기기이거나, 폰 폭의 화면이면 패드를 보여준다
    // (?pad=1 / ?pad=0 으로 강제 지정 가능)
    var narrowScreen = Math.min(window.innerWidth, screen.width || 9999) <= 820;
    var params = new URLSearchParams(location.search);
    var force = params.get('pad');
    var show = force === '1' ? true : force === '0' ? false : !!(isTouch || narrowScreen);
    if (show) document.documentElement.classList.add('show-pad');

    var btns = document.querySelectorAll('.pad-btn[data-role]');
    for (var i = 0; i < btns.length; i++) bindButton(btns[i]);

    // 1P / 2P 전환 (1인 모드)
    var sideBtn = document.getElementById('side-toggle');
    if (sideBtn) {
      sideBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        e.stopPropagation();
        releaseAll();
        side = side === 1 ? 2 : 1;
        sideBtn.textContent = side + 'P';
      });
    }

    // 1인 / 2인 모드
    var modeBtn = document.getElementById('mode-toggle');
    if (modeBtn) {
      modeBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setTwoPlayer(!twoPlayer);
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
