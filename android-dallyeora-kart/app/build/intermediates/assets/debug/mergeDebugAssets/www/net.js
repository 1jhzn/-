/* ============================================================
   F1 RACING — net.js
   4-digit room netcode over the public MQTT broker
   (same transport the other games in this repo use: Paho over wss:8084)
   ============================================================ */
const Net = (function () {
  'use strict';
  const HOST = 'broker.emqx.io';
  const PORT = 8084;
  const NS = 'f1racing_1jhzn/room/';

  let client = null;
  let room = null;
  let myId = null;
  let connected = false;
  let lastErr = null;
  let onMsg = null;
  let onStatus = null;
  let retry = 0;
  let closing = false;

  function status(s, msg) {
    connected = (s === 'ok');
    if (onStatus) onStatus(s, msg || '');
  }

  function clientId() {
    return 'f1_' + Math.random().toString(36).slice(2, 10);
  }

  function connect(code, id) {
    return new Promise((resolve, reject) => {
      if (typeof Paho === 'undefined') { reject(new Error('MQTT 라이브러리를 불러오지 못했어요')); return; }
      close();
      closing = false;
      room = String(code).toUpperCase();
      myId = id;
      client = new Paho.MQTT.Client(HOST, PORT, clientId());
      client.onMessageArrived = function (m) {
        let d = null;
        try { d = JSON.parse(m.payloadString); } catch (e) { return; }
        if (!d || d.from === myId) return;
        if (onMsg) onMsg(d);
      };
      client.onConnectionLost = function (r) {
        if (closing) return;
        status('bad', '연결이 끊겼어요');
        if (retry < 3) {
          retry++;
          setTimeout(() => {
            if (closing || !room) return;
            connect(room, myId).then(() => {
              if (onMsg) onMsg({ t: 'reconnected' });
            }).catch(() => { });
          }, 1500 * retry);
        }
        if (r && r.errorCode !== 0) lastErr = r.errorMessage;
      };
      status('wait', '연결 중…');
      try {
        client.connect({
          useSSL: true,
          timeout: 8,
          keepAliveInterval: 25,
          cleanSession: true,
          onSuccess: function () {
            retry = 0;
            client.subscribe(NS + room, { qos: 0 });
            status('ok', '연결됨');
            resolve(true);
          },
          onFailure: function (e) {
            lastErr = (e && e.errorMessage) || '연결 실패';
            status('bad', '서버에 연결하지 못했어요');
            reject(new Error(lastErr));
          }
        });
      } catch (e) {
        status('bad', '연결 오류');
        reject(e);
      }
    });
  }

  function send(obj) {
    if (!client || !connected || !room) return false;
    obj.from = myId;
    try {
      const m = new Paho.MQTT.Message(JSON.stringify(obj));
      m.destinationName = NS + room;
      m.qos = 0;
      client.send(m);
      return true;
    } catch (e) { return false; }
  }

  function close() {
    closing = true;
    try { if (client && client.isConnected()) client.disconnect(); } catch (e) { }
    client = null; room = null; connected = false; retry = 0;
  }

  return {
    connect, send, close,
    get connected() { return connected; },
    get room() { return room; },
    get id() { return myId; },
    get error() { return lastErr; },
    set onMessage(fn) { onMsg = fn; },
    set onStatus(fn) { onStatus = fn; },
    randomId: function () { return 'p' + Math.random().toString(36).slice(2, 9); }
  };
})();
