/* ============================================================
   달려라카트 — friends.js
   친구 목록(localStorage) + 방 코드 없는 초대 / 열린 방 목록

   통신은 게임 방(Net)과 별개의 Paho 클라이언트로 처리한다.
     · dallyeora-kart/lobby          — 열린 방 목록 (방장이 3초마다 알림)
     · dallyeora-kart/invite/{닉네임} — 개인 초대 / 초대 거절 응답
   닉네임은 MQTT 토픽 안전 문자로 변환(keyOf)해서 쓴다.
   ============================================================ */
const Social = (function () {
  'use strict';

  const HOST = 'broker.emqx.io';
  const PORT = 8084;
  const BASE = 'dallyeora-kart/';
  const LOBBY = BASE + 'lobby';
  const INVITE = BASE + 'invite/';

  const K_NICK = 'f1racing.nickname.v1';
  const K_FRIENDS = 'f1racing.friends.v1';
  const K_RECENT = 'f1racing.recent.v1';
  const MAX_FRIENDS = 30;
  const MAX_RECENT = 10;
  const ROOM_TTL = 9000;       // 방장이 3초마다 알리므로 9초 넘으면 사라진 방
  const INVITE_TTL = 60000;    // 초대 유효 시간
  const BANNER_TTL = 45000;    // 배너 자동 닫힘

  let client = null;
  let connected = false;
  let connecting = false;
  let retry = 0;
  let nick = '';
  let friends = [];
  let recent = [];
  let myRoom = null;
  const rooms = new Map();       // code -> {code, host, players, max, kind, laps, ts}
  let pending = null;            // 받은 초대
  const declines = {};           // 친구닉 -> ts (초대 거절 표시)
  let onJoinRoom = null;
  let bannerT = null, renderT = null, tickT = null;

  const dom = {};

  /* ---------------- 저장소 ---------------- */
  function load(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function save(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { }
  }
  function readPB() {
    try { return JSON.parse(localStorage.getItem('f1racing.pb.v1')) || {}; } catch (e) { return {}; }
  }

  function keyOf(n) {
    return encodeURIComponent(String(n == null ? '' : n).trim().toLowerCase());
  }
  function trackName(id) {
    return (typeof Track !== 'undefined' && Track.shortOf) ? Track.shortOf(id) : '그랑프리';
  }
  function clean(n) {
    return String(n == null ? '' : n).replace(/[\/+#\u0000]/g, '').trim().slice(0, 10);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function toast(msg, ms) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('on'), ms || 1900);
  }

  /* ---------------- 닉네임 ---------------- */
  function getNick() { return nick; }

  function setNick(v, opts) {
    const n = clean(v);
    if (n === nick) return;
    const prevKey = keyOf(nick);
    nick = n;
    save(K_NICK, nick);
    const pb = readPB();
    if (pb.nick !== nick) { pb.nick = nick; save('f1racing.pb.v1', pb); }
    if (dom.nick && dom.nick.value !== v) dom.nick.value = v;
    if (prevKey && prevKey !== keyOf(nick) && connected) unsubscribe(INVITE + prevKey);
    subscribeInvite();
    renderFriends();
    renderRooms();
    if (!(opts && opts.silent)) updateLine();
  }

  function nicknameReady() {
    return !!nick;
  }

  /* ---------------- MQTT ---------------- */
  function updateLine() {
    if (!dom.line) return;
    let txt, cls;
    if (!nick) { txt = '닉네임을 정하면 친구 초대를 받을 수 있어요'; cls = 'wait'; }
    else if (connected) { txt = '친구 연결됨 · ' + nick + ' 닉네임으로 초대받는 중'; cls = 'ok'; }
    else if (connecting) { txt = '친구 서버 연결 중…'; cls = 'wait'; }
    else { txt = '친구 서버에 연결하지 못했어요 (방 코드 입장은 정상)'; cls = 'bad'; }
    dom.line.className = 'social-line ' + cls;
    dom.line.textContent = txt;
  }

  function publish(topic, obj) {
    if (!client || !connected) return false;
    try {
      const m = new Paho.MQTT.Message(JSON.stringify(obj));
      m.destinationName = topic;
      m.qos = 0;
      client.send(m);
      return true;
    } catch (e) { return false; }
  }

  function subscribe(topic) {
    if (!client || !connected) return;
    try { client.subscribe(topic, { qos: 0 }); } catch (e) { }
  }
  function unsubscribe(topic) {
    if (!client || !connected) return;
    try { client.unsubscribe(topic); } catch (e) { }
  }
  function subscribeInvite() {
    if (!nick) return;
    subscribe(INVITE + keyOf(nick));
  }

  function connect() {
    if (typeof Paho === 'undefined' || connecting || connected) return;
    connecting = true;
    updateLine();
    try {
      client = new Paho.MQTT.Client(HOST, PORT, 'kart_soc_' + Math.random().toString(36).slice(2, 10));
    } catch (e) {
      connecting = false; updateLine(); return;
    }
    client.onMessageArrived = onMessage;
    client.onConnectionLost = () => {
      connected = false;
      connecting = false;
      updateLine();
      if (retry < 6) {
        retry++;
        setTimeout(() => { if (!connected) connect(); }, 1200 * retry);
      }
    };
    try {
      client.connect({
        useSSL: true, timeout: 8, keepAliveInterval: 30, cleanSession: true,
        onSuccess: () => {
          connecting = false; connected = true; retry = 0;
          subscribe(LOBBY);
          subscribeInvite();
          updateLine();
          renderRooms();
          if (myRoom) announceRoom(myRoom);
        },
        onFailure: () => {
          connecting = false; connected = false;
          updateLine();
          if (retry < 6) {
            retry++;
            setTimeout(() => { if (!connected) connect(); }, 1500 * retry);
          }
        }
      });
    } catch (e) {
      connecting = false; updateLine();
    }
  }

  function onMessage(m) {
    const topic = m.destinationName || '';
    let d = null;
    try { d = JSON.parse(m.payloadString); } catch (e) { return; }
    if (!d || typeof d !== 'object') return;

    if (topic === LOBBY) {
      if (d.t === 'room' && /^\d{4}$/.test(String(d.code || ''))) {
        const code = String(d.code);
        if (myRoom && code === myRoom.code) { rooms.delete(code); return; }
        rooms.set(code, {
          code: code,
          host: clean(d.host || d.name || 'RACER') || 'RACER',
          players: +d.players || 1,
          max: +d.max || 8,
          kind: d.kind === 'item' ? 'item' : 'speed',
          laps: +d.laps || 3,
          track: (typeof Track !== 'undefined' && Track.defOf(d.track)) ? d.track : 'gp',
          ts: Date.now()
        });
        scheduleRooms();
      } else if (d.t === 'room-close' && d.code) {
        rooms.delete(String(d.code));
        scheduleRooms();
      }
      return;
    }

    if (topic.indexOf(INVITE) === 0) {
      if (!nick || topic !== INVITE + keyOf(nick)) return;   // 남의 개인 토픽은 무시
      if (d.t === 'invite') {
        if (!/^\d{4}$/.test(String(d.code || ''))) return;
        const from = clean(d.hostNick || d.from || '');
        if (!from || keyOf(from) === keyOf(nick)) return;
        showInvite({ code: String(d.code), from: from, kind: d.kind === 'item' ? 'item' : 'speed', laps: +d.laps || 3, track: d.track || 'gp', at: Date.now() });
      } else if (d.t === 'decline') {
        const who = clean(d.nick || '');
        if (!who) return;
        declines[keyOf(who)] = Date.now();
        toast(who + '님이 초대를 거절했습니다', 2600);
        renderLobbyFriends();
      }
      return;
    }
  }

  /* ---------------- 초대 배너 ---------------- */
  function showInvite(inv) {
    pending = inv;
    if (!dom.banner) return;
    dom.ibFrom.textContent = inv.from;
    dom.ibMeta.textContent = '방 ' + inv.code + ' · ' + trackName(inv.track) + ' · ' +
      (inv.kind === 'item' ? '아이템전' : '스피드전') + ' · ' + inv.laps + '랩';
    dom.banner.classList.remove('hidden');
    dom.banner.classList.remove('in');
    void dom.banner.offsetWidth;
    dom.banner.classList.add('in');
    clearTimeout(bannerT);
    bannerT = setTimeout(hideBanner, BANNER_TTL);
    try { if (window.GameAudio && GameAudio.pickup) GameAudio.pickup(); } catch (e) { }
  }

  function hideBanner() {
    clearTimeout(bannerT);
    if (dom.banner) {
      dom.banner.classList.remove('in');
      dom.banner.classList.add('hidden');
    }
  }

  function acceptInvite() {
    if (!pending) return;
    const inv = pending;
    pending = null;
    hideBanner();
    notePlayer(inv.from);
    if (onJoinRoom) onJoinRoom(inv.code, inv.from);
  }

  function declineInvite() {
    if (!pending) return;
    const inv = pending;
    pending = null;
    hideBanner();
    publish(INVITE + keyOf(inv.from), {
      t: 'decline', code: inv.code, nick: nick || 'RACER', ts: Date.now()
    });
    toast(inv.from + '님의 초대를 거절했어요', 2200);
  }

  /* ---------------- 방 목록 ---------------- */
  function scheduleRooms() {
    if (renderT) return;
    renderT = setTimeout(() => { renderT = null; renderRooms(); }, 120);
  }

  function liveRooms() {
    const now = Date.now();
    const list = [];
    rooms.forEach(r => {
      if (now - r.ts > ROOM_TTL) { rooms.delete(r.code); return; }
      if (r.code === (myRoom && myRoom.code)) return;
      list.push(r);
    });
    list.sort((a, b) => (isFriend(b.host) - isFriend(a.host)) || (b.players - a.players) || (b.ts - a.ts));
    return list;
  }

  let lastRoomSig = '';

  function renderRooms() {
    if (!dom.roomList) return;
    const list = liveRooms();
    if (dom.roomCount) dom.roomCount.textContent = list.length ? list.length + '개' : '없음';
    const sig = list.slice(0, 8).map(r => r.code + '|' + r.host + '|' + r.players + '|' + r.kind + '|' + r.laps + '|' + r.track).join(',') + '#' + list.length;
    if (sig === lastRoomSig) return;      // 바뀐 게 없으면 목록을 다시 그리지 않는다(누르던 항목이 사라지지 않도록)
    lastRoomSig = sig;
    if (!list.length) {
      dom.roomList.innerHTML = '<li class="empty">지금 열린 방이 없어요. 친구에게 초대를 받거나 방을 만들어 보세요.</li>';
      return;
    }
    let html = '';
    list.slice(0, 8).forEach(r => {
      const fr = isFriend(r.host);
      html += '<li class="room' + (fr ? ' fr' : '') + '" data-code="' + r.code + '">' +
        '<span class="rk">' + (fr ? '👥' : '🌐') + '</span>' +
        '<span class="rn"><b>' + esc(r.host) + '</b><em>' + r.code + ' · ' + r.players + '/' + r.max +
        ' · ' + trackName(r.track) + ' · ' + (r.kind === 'item' ? '아이템' : '스피드') + ' ' + r.laps + '랩</em></span>' +
        '<span class="rj">' + (fr ? '친구 방' : '공개 방') + ' ›</span></li>';
    });
    dom.roomList.innerHTML = html;
  }

  /* ---------------- 친구 / 최근 상대 ---------------- */
  function isFriend(name) {
    const k = keyOf(name);
    return !!k && friends.some(f => keyOf(f.name) === k);
  }

  function addFriend(name, silent) {
    const n = clean(name);
    if (!n) { if (!silent) toast('친구 닉네임을 입력해 주세요'); return false; }
    if (keyOf(n) === keyOf(nick)) { if (!silent) toast('내 닉네임은 친구로 추가할 수 없어요'); return false; }
    if (isFriend(n)) { if (!silent) toast(n + '님은 이미 친구예요'); return false; }
    if (friends.length >= MAX_FRIENDS) { if (!silent) toast('친구는 ' + MAX_FRIENDS + '명까지 저장할 수 있어요'); return false; }
    friends.unshift({ name: n, at: Date.now() });
    save(K_FRIENDS, friends);
    renderFriends(); renderRooms(); renderRecent();
    if (!silent) toast(n + '님을 친구로 추가했어요');
    return true;
  }

  function removeFriend(name) {
    const k = keyOf(name);
    friends = friends.filter(f => keyOf(f.name) !== k);
    save(K_FRIENDS, friends);
    renderFriends(); renderRooms(); renderRecent();
    toast(name + '님을 친구에서 삭제했어요');
  }

  function notePlayer(name) {
    const n = clean(name);
    if (!n || keyOf(n) === keyOf(nick)) return;
    if (recent.length && keyOf(recent[0].name) === keyOf(n)) { recent[0].at = Date.now(); return; }
    const k = keyOf(n);
    recent = recent.filter(r => keyOf(r.name) !== k);
    recent.unshift({ name: n, at: Date.now() });
    if (recent.length > MAX_RECENT) recent = recent.slice(0, MAX_RECENT);
    save(K_RECENT, recent);
    renderRecent();
  }

  function renderFriends() {
    if (!dom.friendList) return;
    if (dom.friendCount) dom.friendCount.textContent = friends.length ? friends.length + '명' : '0명';
    if (!friends.length) {
      dom.friendList.innerHTML = '<li class="empty">아직 친구가 없어요. 아래에 친구 닉네임을 적거나, 같이 달린 상대를 추가해 보세요.</li>';
      renderLobbyFriends();
      return;
    }
    let html = '';
    friends.forEach(f => {
      html += '<li data-name="' + esc(f.name) + '">' +
        '<span class="fd">👤</span><span class="fn">' + esc(f.name) + '</span>' +
        '<button class="fdel" data-del="' + esc(f.name) + '">삭제</button></li>';
    });
    dom.friendList.innerHTML = html;
    renderLobbyFriends();
  }

  function renderRecent() {
    if (!dom.recentList) return;
    const items = recent.filter(r => !isFriend(r.name)).slice(0, 6);
    if (dom.recentWrap) dom.recentWrap.classList.toggle('hidden', !items.length);
    if (!items.length) { dom.recentList.innerHTML = ''; return; }
    let html = '';
    items.forEach(r => {
      html += '<button class="recent-chip" data-add="' + esc(r.name) + '">+ ' + esc(r.name) + '</button>';
    });
    dom.recentList.innerHTML = html;
  }

  /* ---------------- 대기실 친구 초대 ---------------- */
  function renderLobbyFriends() {
    if (!dom.lobbyFriends) return;
    if (!friends.length) {
      dom.lobbyFriends.innerHTML = '<li class="empty">친구가 없어요. 시작 화면의 온라인 멀티에서 친구를 추가해 주세요.</li>';
      return;
    }
    const now = Date.now();
    let html = '';
    friends.forEach(f => {
      const dec = declines[keyOf(f.name)];
      const rejected = dec && now - dec < 60000;
      html += '<li data-name="' + esc(f.name) + '">' +
        '<span class="fd">👤</span><span class="fn">' + esc(f.name) + '</span>' +
        (rejected ? '<span class="fst bad">거절함</span>' : '') +
        '<button class="finv" data-inv="' + esc(f.name) + '">초대하기</button></li>';
    });
    dom.lobbyFriends.innerHTML = html;
  }

  function inviteFriend(name) {
    if (!myRoom) { toast('먼저 방을 만들어 주세요'); return; }
    if (!nick) { toast('닉네임을 먼저 정해 주세요'); return; }
    const k = keyOf(name);
    if (k === keyOf(nick)) return;
    if (!connected) { toast('친구 서버에 연결 중이에요. 잠시 뒤 다시 눌러 주세요'); return; }
    const ok = publish(INVITE + k, {
      t: 'invite', code: myRoom.code, hostNick: nick,
      kind: myRoom.kind, laps: myRoom.laps, track: myRoom.track, ts: Date.now()
    });
    if (ok) {
      delete declines[k];
      toast(name + '님에게 초대를 보냈어요', 2400);
      renderLobbyFriends();
    } else {
      toast('초대를 보내지 못했어요');
    }
  }

  /* ---------------- 방 알림 ---------------- */
  function announceRoom(info) {
    if (!info || !info.code) return;
    myRoom = {
      code: String(info.code),
      kind: info.kind === 'item' ? 'item' : 'speed',
      laps: +info.laps || 3,
      track: (typeof Track !== 'undefined' && Track.defOf(info.track)) ? info.track : 'gp'
    };
    rooms.delete(myRoom.code);
    if (nick && connected) {
      publish(LOBBY, {
        t: 'room', code: myRoom.code, host: nick, name: nick,
        players: +info.players || 1, max: +info.max || 8,
        kind: myRoom.kind, laps: myRoom.laps, track: myRoom.track, ts: Date.now()
      });
    }
  }

  function closeRoom() {
    if (myRoom && connected && nick) {
      publish(LOBBY, { t: 'room-close', code: myRoom.code, host: nick, ts: Date.now() });
    }
    myRoom = null;
    renderRooms();
  }

  /* ---------------- 초기화 ---------------- */
  function init(opts) {
    dom.nick = document.getElementById('nickInput');
    dom.line = document.getElementById('socialLine');
    dom.friendList = document.getElementById('friendList');
    dom.friendCount = document.getElementById('friendCount');
    dom.friendInput = document.getElementById('friendInput');
    dom.btnAddFriend = document.getElementById('btnAddFriend');
    dom.recentList = document.getElementById('recentList');
    dom.recentWrap = document.getElementById('recentWrap');
    dom.roomList = document.getElementById('roomList');
    dom.roomCount = document.getElementById('roomCount');
    dom.lobbyFriends = document.getElementById('lobbyFriends');
    dom.btnInvite = document.getElementById('btnInvite');
    dom.invitePanel = document.getElementById('invitePanel');
    dom.banner = document.getElementById('inviteBanner');
    dom.ibFrom = document.getElementById('ibFrom');
    dom.ibMeta = document.getElementById('ibMeta');
    dom.ibJoin = document.getElementById('ibJoin');
    dom.ibDecline = document.getElementById('ibDecline');
    dom.ibClose = document.getElementById('ibClose');

    onJoinRoom = (opts && opts.onJoinRoom) || null;

    friends = Array.isArray(load(K_FRIENDS, [])) ? load(K_FRIENDS, []) : [];
    recent = Array.isArray(load(K_RECENT, [])) ? load(K_RECENT, []) : [];
    friends = friends.filter(f => f && f.name).map(f => ({ name: clean(f.name), at: +f.at || Date.now() })).filter(f => f.name);
    recent = recent.filter(r => r && r.name).map(r => ({ name: clean(r.name), at: +r.at || Date.now() })).filter(r => r.name);

    nick = clean(load(K_NICK, '') || readPB().nick || '');
    if (dom.nick) dom.nick.value = nick;
    if (nick) { const pb = readPB(); if (pb.nick !== nick) { pb.nick = nick; save('f1racing.pb.v1', pb); } }

    /* 이벤트 */
    if (dom.nick) {
      let t = null;
      dom.nick.addEventListener('input', () => {
        clearTimeout(t);
        const v = dom.nick.value;
        t = setTimeout(() => setNick(v), 450);
      });
      dom.nick.addEventListener('change', () => setNick(dom.nick.value));
      dom.nick.addEventListener('blur', () => setNick(dom.nick.value));
    }
    if (dom.btnAddFriend) {
      dom.btnAddFriend.addEventListener('click', () => {
        if (addFriend(dom.friendInput.value)) dom.friendInput.value = '';
      });
    }
    if (dom.friendInput) {
      dom.friendInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') { if (addFriend(dom.friendInput.value)) dom.friendInput.value = ''; }
      });
    }
    if (dom.friendList) {
      dom.friendList.addEventListener('click', e => {
        const b = e.target.closest('[data-del]');
        if (b) removeFriend(b.dataset.del);
      });
    }
    if (dom.recentList) {
      dom.recentList.addEventListener('click', e => {
        const b = e.target.closest('[data-add]');
        if (b) addFriend(b.dataset.add);
      });
    }
    if (dom.roomList) {
      dom.roomList.addEventListener('click', e => {
        const li = e.target.closest('li.room');
        if (!li) return;
        if (onJoinRoom) onJoinRoom(li.dataset.code, '');
      });
    }
    if (dom.btnInvite && dom.invitePanel) {
      dom.btnInvite.addEventListener('click', () => {
        const open = dom.invitePanel.classList.toggle('hidden');
        dom.btnInvite.classList.toggle('on', !open);
        if (!open) renderLobbyFriends();
      });
    }
    if (dom.lobbyFriends) {
      dom.lobbyFriends.addEventListener('click', e => {
        const b = e.target.closest('[data-inv]');
        if (b) inviteFriend(b.dataset.inv);
      });
    }
    if (dom.ibJoin) dom.ibJoin.addEventListener('click', acceptInvite);
    if (dom.ibDecline) dom.ibDecline.addEventListener('click', declineInvite);
    if (dom.ibClose) dom.ibClose.addEventListener('click', hideBanner);

    renderFriends();
    renderRecent();
    renderRooms();
    updateLine();

    connect();
    if (tickT) clearInterval(tickT);
    tickT = setInterval(() => {
      const before = rooms.size;
      renderRooms();
      if (!connected && !connecting) connect();
    }, 4000);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !connected && !connecting) connect();
    });
  }

  return {
    init: init,
    get nick() { return nick; },
    setNick: setNick,
    nicknameReady: nicknameReady,
    addFriend: addFriend,
    removeFriend: removeFriend,
    isFriend: isFriend,
    notePlayer: notePlayer,
    inviteFriend: inviteFriend,
    renderLobbyFriends: renderLobbyFriends,
    announceRoom: announceRoom,
    closeRoom: closeRoom,
    get connected() { return connected; },
    get friends() { return friends.slice(); },
    get rooms() { return liveRooms(); },
    get pendingInvite() { return pending; },
    showInvite: showInvite,
    acceptInvite: acceptInvite,
    declineInvite: declineInvite,
    keyOf: keyOf
  };
})();
