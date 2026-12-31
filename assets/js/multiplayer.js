/* =========================================================================
   REAL-TIME CO-OP MULTIPLAYER ENGINE (WebRTC PeerJS P2P + BroadcastChannel)
   - Works across different PCs/laptops over the internet (no custom server!)
   - Also works instantaneously across two browser tabs on the same PC
   - Synchronizes level seed, shared broken PCs, live 3D avatars (x, y, z, ry, floor),
     and co-op PC solves so teammates can fix the office together!
   ========================================================================= */
window.SD = window.SD || {};

window.SD.Multiplayer = (() => {
  const ROOM_PREFIX = 'sd3d-coop-';

  function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function createHybridRoom(code, isHost) {
    const cleanCode = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || genCode();
    const peerId = 'p-' + Math.random().toString(36).slice(2, 10);
    const hostPeerId = ROOM_PREFIX + cleanCode;

    const stateMap = new Map(); // id -> { peer, sameTab, presence, lastSeen }
    stateMap.set(peerId, { peer: peerId, sameTab: true, presence: {}, lastSeen: Date.now() });

    const listeners = new Set();
    let closed = false;
    let peerObj = null;
    const conns = new Map(); // remotePeerId -> DataConnection (host tracks clients; client tracks host)
    let bc = null;
    let statusText = isHost ? 'Menyiapkan room...' : 'Menghubungkan...';
    let modeLabel = 'Online P2P';

    function emit() {
      if (closed) return;
      for (const fn of listeners) {
        try { fn(); } catch (e) {}
      }
    }

    function mergeRemote(id, patch) {
      if (!id || id === peerId) return;
      const prev = stateMap.get(id) || { peer: id, sameTab: false, presence: {}, lastSeen: Date.now() };
      prev.presence = Object.assign({}, prev.presence, patch);
      prev.lastSeen = Date.now();
      stateMap.set(id, prev);
    }

    function snapshotObj() {
      const out = {};
      for (const [id, entry] of stateMap) out[id] = entry.presence;
      return out;
    }

    function broadcastP2P(msg, exceptId = null) {
      for (const [cid, conn] of conns) {
        if (cid === exceptId || !conn || !conn.open) continue;
        try { conn.send(msg); } catch (e) {}
      }
    }

    function broadcastLocal(msg) {
      if (!bc) return;
      try { bc.postMessage(msg); } catch (e) {}
    }

    function handleIncoming(msg, fromConnId = null) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'hello' && msg.id && msg.id !== peerId) {
        mergeRemote(msg.id, msg.presence || {});
        // Reply with our current presence (or full snapshot if host)
        if (isHost) {
          const snap = { type: 'snapshot', states: snapshotObj() };
          if (fromConnId && conns.has(fromConnId)) {
            try { conns.get(fromConnId).send(snap); } catch (e) {}
          }
          broadcastP2P({ type: 'patch', id: msg.id, patch: msg.presence || {} }, fromConnId);
        }
        broadcastLocal({ type: 'patch', id: peerId, patch: stateMap.get(peerId).presence });
        emit();
      } else if (msg.type === 'snapshot' && msg.states) {
        for (const [id, pres] of Object.entries(msg.states)) {
          if (id !== peerId) mergeRemote(id, pres);
        }
        emit();
      } else if (msg.type === 'patch' && msg.id && msg.id !== peerId) {
        mergeRemote(msg.id, msg.patch || {});
        if (isHost && fromConnId) {
          broadcastP2P(msg, fromConnId);
        }
        emit();
      } else if (msg.type === 'leave' && msg.id && msg.id !== peerId) {
        stateMap.delete(msg.id);
        if (isHost && fromConnId) broadcastP2P(msg, fromConnId);
        emit();
      }
    }

    // 1. Always attach same-origin BroadcastChannel so multi-tab testing works instantly even offline!
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('sd3d-bc-' + cleanCode);
        bc.onmessage = ev => handleIncoming(ev.data, null);
      } catch (e) { bc = null; }
    }

    // Prune stale local BroadcastChannel peers after 12s silence
    const hbTimer = setInterval(() => {
      if (closed) return;
      const myPres = stateMap.get(peerId)?.presence || {};
      broadcastLocal({ type: 'patch', id: peerId, patch: myPres });
      const now = Date.now();
      let changed = false;
      for (const [id, entry] of stateMap) {
        if (!entry.sameTab && !conns.has(id) && now - entry.lastSeen > 12000) {
          stateMap.delete(id);
          changed = true;
        }
      }
      if (changed) emit();
    }, 3500);

    // 2. Attach WebRTC PeerJS P2P connection (cross-PC / cross-network online co-op!)
    const readyPromise = new Promise((resolve, reject) => {
      const hasPeerJS = typeof window.Peer !== 'undefined';
      if (!hasPeerJS) {
        modeLabel = 'Lokal (Multi-Tab)';
        statusText = 'Terhubung (Mode Multi-Tab Lokal)';
        broadcastLocal({ type: 'hello', id: peerId, presence: stateMap.get(peerId).presence });
        resolve();
        return;
      }

      let settled = false;
      const finishOk = () => { if (!settled) { settled = true; resolve(); } };
      const finishFail = err => { if (!settled) { settled = true; reject(err); } };

      // Fallback timer: if PeerJS signaling server is unreachable/offline, degrade cleanly to local mode for host
      const fallbackTimer = setTimeout(() => {
        if (!settled) {
          if (isHost) {
            modeLabel = 'Lokal (Multi-Tab)';
            statusText = 'Room aktif (Lokal)';
            broadcastLocal({ type: 'hello', id: peerId, presence: stateMap.get(peerId).presence });
            finishOk();
          } else {
            // Check if a local tab host already replied via BroadcastChannel
            if (stateMap.size > 1) {
              modeLabel = 'Lokal (Multi-Tab)';
              statusText = 'Terhubung (Lokal)';
              finishOk();
            } else {
              finishFail(new Error('Waktu habis menghubungkan ke room ' + cleanCode));
            }
          }
        }
      }, 6500);

      try {
        peerObj = isHost ? new window.Peer(hostPeerId, { debug: 0 }) : new window.Peer(undefined, { debug: 0 });
      } catch (e) {
        clearTimeout(fallbackTimer);
        modeLabel = 'Lokal (Multi-Tab)';
        statusText = 'Room aktif (Lokal)';
        broadcastLocal({ type: 'hello', id: peerId, presence: stateMap.get(peerId).presence });
        finishOk();
        return;
      }

      peerObj.on('open', () => {
        if (isHost) {
          clearTimeout(fallbackTimer);
          modeLabel = 'Online P2P';
          statusText = 'Room aktif - Bagikan kode ke teman';
          broadcastLocal({ type: 'hello', id: peerId, presence: stateMap.get(peerId).presence });
          finishOk();
          emit();
        } else {
          // Client connects to Host Peer ID
          broadcastLocal({ type: 'hello', id: peerId, presence: stateMap.get(peerId).presence });
          const conn = peerObj.connect(hostPeerId, { reliable: true });
          conn.on('open', () => {
            clearTimeout(fallbackTimer);
            conns.set(hostPeerId, conn);
            modeLabel = 'Online P2P';
            statusText = 'Terhubung ke Host';
            try { conn.send({ type: 'hello', id: peerId, presence: stateMap.get(peerId).presence }); } catch (e) {}
            finishOk();
            emit();
          });
          conn.on('data', data => handleIncoming(data, hostPeerId));
          conn.on('close', () => {
            conns.delete(hostPeerId);
            statusText = 'Host terputus';
            emit();
          });
          conn.on('error', () => {
            if (!settled && stateMap.size > 1) {
              clearTimeout(fallbackTimer);
              modeLabel = 'Lokal (Multi-Tab)';
              statusText = 'Terhubung (Lokal)';
              finishOk();
            }
          });
        }
      });

      if (isHost) {
        peerObj.on('connection', conn => {
          const cid = conn.peer;
          conn.on('open', () => {
            conns.set(cid, conn);
            try { conn.send({ type: 'snapshot', states: snapshotObj() }); } catch (e) {}
          });
          conn.on('data', data => handleIncoming(data, cid));
          conn.on('close', () => {
            conns.delete(cid);
            // Remove any peer mapped to this connection
            emit();
          });
        });
      }

      peerObj.on('error', err => {
        if (!settled) {
          clearTimeout(fallbackTimer);
          if (err && err.type === 'unavailable-id' && isHost) {
            finishFail(new Error('Kode room ' + cleanCode + ' sudah dipakai. Gunakan kode lain atau klik Gabung.'));
          } else if (err && err.type === 'peer-unavailable' && !isHost) {
            if (stateMap.size > 1) {
              modeLabel = 'Lokal (Multi-Tab)';
              statusText = 'Terhubung (Lokal)';
              finishOk();
            } else {
              finishFail(new Error('Room ' + cleanCode + ' tidak ditemukan. Pastikan Host sudah membuat room.'));
            }
          } else if (isHost) {
            modeLabel = 'Lokal (Multi-Tab)';
            statusText = 'Room aktif (Lokal)';
            broadcastLocal({ type: 'hello', id: peerId, presence: stateMap.get(peerId).presence });
            finishOk();
          } else {
            finishFail(new Error('Gagal terhubung ke room ' + cleanCode));
          }
        }
      });
    });

    const roomApi = {
      name: 'sd-' + cleanCode,
      code: cleanCode,
      isHost,
      get status() { return statusText; },
      get mode() { return modeLabel; },
      peers() {
        return Array.from(stateMap.values());
      },
      async presence(patch) {
        if (closed || !patch) return;
        const me = stateMap.get(peerId);
        me.presence = Object.assign({}, me.presence, patch);
        me.lastSeen = Date.now();
        const msg = { type: 'patch', id: peerId, patch };
        broadcastP2P(msg);
        broadcastLocal(msg);
        emit();
      },
      onPeers(cb) {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
      async leave() {
        if (closed) return;
        closed = true;
        clearInterval(hbTimer);
        const msg = { type: 'leave', id: peerId };
        broadcastP2P(msg);
        broadcastLocal(msg);
        for (const conn of conns.values()) { try { conn.close(); } catch (e) {} }
        conns.clear();
        if (peerObj) { try { peerObj.destroy(); } catch (e) {} peerObj = null; }
        if (bc) { try { bc.close(); } catch (e) {} bc = null; }
        listeners.clear();
      }
    };

    return readyPromise.then(() => roomApi);
  }

  return {
    genCode,
    createRoom: code => createHybridRoom(code || genCode(), true),
    joinRoom: code => createHybridRoom(code, false)
  };
})();
