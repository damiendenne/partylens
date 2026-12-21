import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';

// Each pair owns a separate call. Negotiate both directions before the
// permission prompt finishes so a viewer can receive without a camera.
export function webcamPeer(roomRef, me, uid, sessionId, display) {
  const signals = collection(roomRef, 'signals');
  const first = me.uid < uid;
  const pending = new Map();
  const seen = new Set();
  let call;
  let media;
  let camera = 'pending';
  let closed = false;
  let retries = 0;
  let timeout;
  let retryTimer;
  let chain = Promise.resolve();

  function current(c) { return !closed && call === c; }
  function send(c, kind, payload) {
    if (!current(c)) return;
    return addDoc(signals, {
      fromUid: me.uid, fromSession: me.sessionId, toUid: uid, toSession: sessionId,
      callId: c.id, kind, payload, createdAt: serverTimestamp(),
    });
  }
  function dispose() {
    clearTimeout(timeout);
    clearTimeout(retryTimer);
    retryTimer = undefined;
    const old = call;
    call = undefined;
    old?.pc.close();
  }
  function recover(c, delay = 1000) {
    if (!current(c) || retryTimer !== undefined) return;
    clearTimeout(timeout);
    if (retries >= 2) {
      c.expired = true;
      display({ status: 'Connexion impossible', error: true });
      return;
    }
    display({ status: 'Reconnexion…' });
    retryTimer = setTimeout(() => {
      if (!current(c)) return;
      retries++;
      offer();
    }, delay + (first ? 0 : 1600));
  }
  function publish(c) {
    if (c.channel?.readyState === 'open') c.channel.send(camera);
  }
  function attach(c) {
    for (const sender of c.senders) {
      const track = media?.getTracks().find(t => t.kind === sender.kind && t.readyState === 'live') || null;
      if (sender.rtp.track !== track) sender.rtp.replaceTrack(track).catch(() => recover(c));
    }
    publish(c);
  }
  function create(id, outgoing) {
    dispose();
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    const c = { pc, id, outgoing, senders: [], stream: new MediaStream() };
    call = c;
    seen.add(id);
    display({ status: retries ? 'Reconnexion…' : 'Connexion…' });
    timeout = setTimeout(() => recover(c), 14000);
    function render() {
      if (current(c) && c.connected) display({ stream: c.stream, camera: c.remoteCamera ?? 'on' });
    }
    function channel(dc) {
      c.channel = dc;
      dc.onopen = () => { if (current(c)) publish(c); };
      dc.onmessage = ({ data }) => {
        if (!['pending', 'off', 'on', 'denied', 'paused'].includes(data)) return;
        c.remoteCamera = data;
        render();
      };
      publish(c);
    }
    if (outgoing) channel(pc.createDataChannel('camera'));
    else pc.ondatachannel = event => channel(event.channel);
    pc.ontrack = ({ track }) => {
      if (!current(c)) return;
      c.stream.addTrack(track);
      render();
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate && current(c)) send(c, 'ice', candidate.toJSON()).catch(() => recover(c));
    };
    function update() {
      if (!current(c)) return;
      const state = pc.connectionState || pc.iceConnectionState;
      if (state === 'connected' || state === 'completed') {
        clearTimeout(timeout);
        clearTimeout(retryTimer);
        retryTimer = undefined;
        c.connected = true;
        retries = 0;
        render();
      } else if (state === 'failed' || state === 'disconnected') {
        c.connected = false;
        recover(c, state === 'failed' ? 500 : 4000);
      }
    }
    pc.onconnectionstatechange = pc.oniceconnectionstatechange = update;
    return c;
  }
  async function describe(c, kind) {
    const { pc } = c;
    const description = kind === 'offer' ? await pc.createOffer() : await pc.createAnswer();
    if (!current(c)) return;
    await pc.setLocalDescription(description);
    await send(c, kind, { type: description.type, sdp: description.sdp });
  }
  function offer() {
    if (closed) return;
    const c = create(doc(signals).id, true);
    for (const kind of ['audio', 'video']) {
      const { sender } = c.pc.addTransceiver(kind, { direction: 'sendrecv' });
      c.senders.push({ kind, rtp: sender });
    }
    attach(c);
    describe(c, 'offer').catch(() => recover(c));
  }
  async function receive({ kind, payload, callId }) {
    if (closed || !callId) return;
    if (kind === 'ice') {
      if (callId === call?.id && call.pc.remoteDescription) {
        await call.pc.addIceCandidate(payload).catch(() => {});
      } else if (!seen.has(callId) || callId === call?.id) {
        const queue = pending.get(callId) || [];
        if (queue.length < 64) queue.push(payload);
        pending.set(callId, queue);
      }
      return;
    }
    if (kind === 'offer') {
      if (seen.has(callId)) return;
      // On simultaneous retries the same side wins on both devices.
      if (first && call?.outgoing && !call.pc.remoteDescription && !call.expired) {
        seen.add(callId);
        pending.delete(callId);
        return;
      }
      create(callId, false);
    } else if (!call?.outgoing || callId !== call.id || call.pc.remoteDescription) return;
    const c = call;
    try {
      await c.pc.setRemoteDescription(payload);
      if (!current(c)) return;
      if (kind === 'offer') {
        for (const transceiver of c.pc.getTransceivers()) {
          transceiver.direction = 'sendrecv';
          c.senders.push({ kind: transceiver.receiver.track.kind, rtp: transceiver.sender });
        }
        attach(c);
        await describe(c, 'answer');
      }
      for (const candidate of pending.get(callId) || []) await c.pc.addIceCandidate(candidate).catch(() => {});
      pending.delete(callId);
    } catch { recover(c); }
  }
  const inbox = query(signals, where('toUid', '==', me.uid), where('fromUid', '==', uid));
  function read(snapshot) {
    const incoming = snapshot.docChanges().filter(change => change.type === 'added')
      .map(change => change.doc.data())
      .filter(s => s.toSession === me.sessionId && s.fromSession === sessionId)
      .sort((a,b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0));
    for (const signal of incoming) {
      chain = chain.then(() => receive(signal)).catch(() => { if (call) recover(call); });
    }
  }
  function subscribe() {
    return onSnapshot(inbox, read, () => {
      if (closed) return;
      dispose();
      stop = null;
      display({ status: 'Salon inaccessible', error: true });
    });
  }
  let stop = subscribe();
  if (first) offer();
  else timeout = setTimeout(offer, 17000);
  return {
    setMedia(stream, state) {
      media = stream;
      camera = state;
      if (call) attach(call);
    },
    retry() { retries = 0; stop ??= subscribe(); offer(); },
    close() { closed = true; stop?.(); dispose(); },
  };
}
