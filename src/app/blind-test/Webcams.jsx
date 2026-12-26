import { useEffect, useRef, useState } from 'react';
import { CameraOff, Mic, MicOff, RotateCw, Video, VideoOff, Volume2 } from 'lucide-react';
import { webcamPeer } from './webcamPeer';
import { WebcamJokers } from './JokerMenu';

const constraints = { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 270 }, frameRate: { ideal: 20 } };
const labels = {
  pending: 'Autorisation en attente',
  denied: 'Caméra indisponible',
  paused: 'Caméra en pause',
  off: 'Caméra coupée',
};

function Retry({ retry, name }) {
  return <button className="bt-retry" aria-label={'Reconnecter la caméra de ' + name} onClick={retry}><RotateCw /></button>;
}

function Feed({ stream, camera, local = false, retry, name, volume = 1 }) {
  const video = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const node = video.current;
    let active = true;
    node.muted = local;
    node.srcObject = stream;
    async function play() {
      if (!stream.getTracks().length) return;
      try {
        await node.play();
      } catch (error) {
        if (!active || local || error.name === 'AbortError') return;
        node.muted = true;
        setBlocked(true);
        node.play().catch(() => {});
      }
    }
    play();
    stream.addEventListener('addtrack', play);
    return () => {
      active = false;
      stream.removeEventListener('addtrack', play);
      node.srcObject = null;
    };
  }, [stream, local]);
  useEffect(() => {
    if (video.current) video.current.volume = Math.max(0, Math.min(1, volume));
  }, [volume]);
  useEffect(() => {
    if (camera !== 'on') { setPlaying(false); setLate(false); return; }
    const node = video.current;
    let frame;
    let timer;
    function waiting() {
      setPlaying(false);
      clearTimeout(timer);
      timer = setTimeout(() => setLate(true), 8000);
    }
    function visible() {
      if (!node.videoWidth || node.paused || node.readyState < 2) return;
      clearTimeout(timer);
      setPlaying(true);
      setLate(false);
    }
    waiting();
    if (node.requestVideoFrameCallback) frame = node.requestVideoFrameCallback(visible);
    else visible();
    node.addEventListener('playing', visible);
    node.addEventListener('resize', visible);
    node.addEventListener('waiting', waiting);
    node.addEventListener('pause', waiting);
    return () => {
      clearTimeout(timer);
      if (frame !== undefined) node.cancelVideoFrameCallback(frame);
      node.removeEventListener('playing', visible);
      node.removeEventListener('resize', visible);
      node.removeEventListener('waiting', waiting);
      node.removeEventListener('pause', waiting);
    };
  }, [stream, camera]);
  async function listen() {
    const node = video.current;
    node.muted = false;
    try { await node.play(); setBlocked(false); }
    catch { node.muted = true; }
  }
  const visible = playing && camera === 'on';
  return <>
    <video ref={video} autoPlay playsInline muted={local || blocked} style={{ opacity: visible ? 1 : 0 }} />
    {!visible && <div className="bt-camera-placeholder"><b className="bt-avatar" aria-hidden="true">{(name || 'Joueur').trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase()}</b><small>{labels[camera] || (late ? 'Image indisponible' : 'Chargement…')}</small></div>}
    {late && retry && <Retry retry={retry} name={name} />}
    {blocked && <button className="bt-listen" onClick={listen} aria-label={'Activer le son de ' + name}><Volume2 /></button>}
  </>;
}

function RemoteFeed({ roomRef, me, remote, media, camera, volume }) {
  const peer = useRef(null);
  const [view, setView] = useState({ status: 'Connexion…' });
  const { uid, sessionId, name } = remote;
  useEffect(() => {
    if (!window.RTCPeerConnection) { setView({ status: 'Vidéo indisponible' }); return; }
    const link = webcamPeer(roomRef, me, uid, sessionId, setView);
    peer.current = link;
    return () => { peer.current = null; link.close(); };
  }, [roomRef, me, uid, sessionId]);
  useEffect(() => { peer.current?.setMedia(media, camera); }, [media, camera, roomRef, me, uid, sessionId]);
  const retry = () => peer.current?.retry();
  return view.stream ? <Feed stream={view.stream} camera={view.camera} retry={retry} name={name} volume={volume} />
    : <><small>{view.status}</small>{view.error && <Retry retry={retry} name={name} />}</>;
}

export default function Webcams({ game, players, jokers }) {
  const [media, setMedia] = useState(null);
  const [mic, setMic] = useState(false);
  const [camera, setCamera] = useState('pending');
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [volumes, setVolumes] = useState({});
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 700); return () => clearInterval(timer); }, []);
  useEffect(() => {
    let active = true;
    let stream;
    async function start() {
      setCamera('pending');
      setMic(false);
      setMedia(null);
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: constraints });
      } catch (error) {
        if (!active) return;
        if (error.name === 'NotAllowedError') {
          const permission = await navigator.permissions?.query({ name: 'camera' }).catch(() => null);
          if (!active) return;
          if (permission?.state !== 'granted') { setCamera('denied'); return; }
        }
        // A missing microphone should not prevent a camera-only connection.
        try { stream = await navigator.mediaDevices.getUserMedia({ video: constraints }); }
        catch { if (active) setCamera('denied'); return; }
      }
      if (!active) { stream.getTracks().forEach(t => t.stop()); return; }
      stream.getAudioTracks().forEach(t => { t.enabled = false; });
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onmute = () => { if (active && track.enabled) setCamera('paused'); };
        track.onunmute = () => { if (active && track.enabled) setCamera('on'); };
        track.onended = () => { if (active) setCamera('denied'); };
      }
      setMedia(stream);
      setCamera(track ? (track.muted ? 'paused' : 'on') : 'denied');
    }
    start();
    return () => { active = false; stream?.getTracks().forEach(t => t.stop()); };
  }, [attempt]);
  function retry() { setAttempt(n => n + 1); }
  function toggleCamera() {
    const track = media?.getVideoTracks()[0];
    if (!track || track.readyState === 'ended' || camera === 'paused') return retry();
    track.enabled = !track.enabled;
    setCamera(track.enabled ? 'on' : 'off');
  }
  function toggleMic() {
    media?.getAudioTracks().forEach(t => { t.enabled = !mic; });
    setMic(!mic);
  }
  return <section className="bt-cameras">
    <div className="bt-between">
      <h2>Webcams</h2>
      <div className="bt-row">
        <button data-tip={!media?.getAudioTracks().length ? 'Autorise le micro dans ton navigateur pour parler' : undefined} disabled={!media?.getAudioTracks().length} aria-label={mic ? 'Couper le micro' : 'Activer le micro'} aria-pressed={mic} onClick={toggleMic}>{mic ? <Mic /> : <MicOff />}</button>
        <button disabled={camera === 'pending'} aria-label={camera === 'on' ? 'Couper la caméra' : 'Activer la caméra'} aria-pressed={camera === 'on'} onClick={toggleCamera}>{camera === 'on' ? <Video /> : <VideoOff />}</button>
      </div>
    </div>
    <div className="bt-feeds">
      {players.map(p => {
        const local = p.uid === game.me.uid;
        const withJokers = !local && !!jokers;
        return <article key={p.uid + ':' + p.sessionId} className={withJokers ? 'bt-opponent' : undefined}>
          <div className="bt-feed-image">
            {local ? media && camera === 'on' ? <Feed stream={media} camera={camera} local retry={retry} name={p.name} />
              : <><div className="bt-camera-placeholder"><b className="bt-avatar" aria-hidden="true">{(p.name || 'Joueur').trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase()}</b><small><CameraOff /> {labels[camera]}</small></div>{['paused', 'denied'].includes(camera) && <Retry retry={retry} name={p.name} />}</>
              : <RemoteFeed roomRef={game.ref} me={game.me} remote={p} media={media} camera={camera} volume={volumes[p.uid] ?? 1} />}
            {!local && <label className="bt-volume-control" title={`Volume de ${p.name}`}><Volume2 aria-hidden="true"/><input aria-label={`Volume de ${p.name}`} type="range" min="0" max="1" step="0.1" value={volumes[p.uid] ?? 1} onChange={event => setVolumes(current => ({ ...current, [p.uid]: Number(event.target.value) }))} /></label>}
            {p.reaction && now - p.reactionAt < 3000 && <b className="bt-feed-reaction" aria-label={`Réaction de ${p.name}`}>{p.reaction}</b>}
            <span>{p.name}{local && ' · toi'}</span>
            {withJokers && jokers.picked && <button className="bt-target" onClick={() => jokers.play(jokers.picked, p.uid)}
              aria-label={'Viser ' + p.name}><b>{p.name}</b></button>}
          </div>
          {withJokers && <WebcamJokers player={p} actions={jokers} />}
        </article>;
      })}
    </div>
  </section>;
}
