// Player-to-player connections. The host's browser is the hub; guests only talk to the host.
// Normally uses PeerJS (WebRTC). With ?local in the address, tabs of one browser connect directly, for testing.
const PREFIX = 'shroomrush-';
const local = new URLSearchParams(location.search).has('local');
export const roomCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.random() * 31 | 0]).join('');

function loadPeer() {
  if (window.Peer) return Promise.resolve();
  return new Promise((done, fail) => {
    const s = document.createElement('script');
    s.src = 'vendor/peerjs.min.js';
    s.onload = done;
    s.onerror = fail;
    document.head.appendChild(s);
  });
}

// h = { message(from, data), join(id), leave(id), closed(reason) }
export async function hostRoom(code, h) {
  if (local) {
    const ch = new BroadcastChannel(PREFIX + code), known = new Set();
    ch.onmessage = ({ data: e }) => {
      if (e.to !== 'host') return;
      if (e.bye) { if (known.delete(e.from)) h.leave(e.from); return; }
      if (!known.has(e.from)) { known.add(e.from); h.join(e.from); }
      if (e.data) h.message(e.from, e.data);
    };
    return { send: (to, data) => ch.postMessage({ to, data }), all: data => known.forEach(to => ch.postMessage({ to, data })), close: () => { known.forEach(to => ch.postMessage({ to, bye: true })); ch.close(); } };
  }
  await loadPeer();
  const peer = new window.Peer(PREFIX + code), links = new Map();
  await new Promise((done, fail) => { peer.on('open', done); peer.on('error', fail); });
  peer.on('connection', c => {
    c.on('open', () => { links.set(c.peer, c); h.join(c.peer); });
    c.on('data', data => h.message(c.peer, data));
    c.on('close', () => { if (links.delete(c.peer)) h.leave(c.peer); });
  });
  peer.on('disconnected', () => peer.reconnect());
  return { send: (to, data) => links.get(to)?.send(data), all: data => links.forEach(c => c.send(data)), close: () => peer.destroy() };
}

export async function joinRoom(code, h) {
  if (local) {
    const ch = new BroadcastChannel(PREFIX + code), me = 'g' + Math.random().toString(36).slice(2, 8);
    ch.onmessage = ({ data: e }) => {
      if (e.to !== me) return;
      if (e.bye) h.closed('The host left the room.');
      else h.message('host', e.data);
    };
    ch.postMessage({ to: 'host', from: me });
    return { id: me, send: data => ch.postMessage({ to: 'host', from: me, data }), close: () => { ch.postMessage({ to: 'host', from: me, bye: true }); ch.close(); } };
  }
  await loadPeer();
  const peer = new window.Peer();
  await new Promise((done, fail) => { peer.on('open', done); peer.on('error', fail); });
  const c = peer.connect(PREFIX + code, { reliable: true });
  await new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('No room found with that code.')), 10000);
    c.on('open', () => { clearTimeout(timer); done(); });
    peer.on('error', e => { clearTimeout(timer); fail(e); });
  });
  c.on('data', data => h.message('host', data));
  c.on('close', () => h.closed('The host left the room.'));
  return { id: peer.id, send: data => c.send(data), close: () => peer.destroy() };
}
