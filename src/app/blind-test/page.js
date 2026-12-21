"use client";

import { useEffect, useRef, useState } from 'react';
import { collection, deleteDoc, doc, getDocFromServer, increment, onSnapshot, runTransaction, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { ArrowLeft, AudioLines, Check, DoorOpen, LogOut, Maximize, Plus, Send, SquarePlay, X } from 'lucide-react';
import { explain, EXPIRY, gameClient, invitation, joinGame, LIMIT, openGame, youtubeId } from './game';
import Player, { REVIEW_PAUSED } from './Player';
import Webcams from './Webcams';
import './blind-test.css';

function Brand() {
  return <h1 className="bt-brand"><AudioLines /><span>BuzzLive <b>by PartyLens</b></span></h1>;
}

function Notice({ message, dismiss }) {
  return message ? <div role="alert" className="bt-notice">{message}<button aria-label="Fermer le message" onClick={dismiss}><X /></button></div> : null;
}

function Lobby({ enter, initialMessage }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [video, setVideo] = useState('');
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialMessage);
  useEffect(() => {
    const link = invitation(window.location.href);
    if (link) { setCode(link); setJoining(true); }
  }, []);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) return setError('Choisis un pseudo pour jouer.');
    const id = youtubeId(video);
    if (!joining && !id) return setError('Colle un lien YouTube pour essayer BuzzLive.');
    setBusy(true);
    setError('');
    try {
      const client = await gameClient();
      const session = joining ? await joinGame(client, name.trim(), code) : await openGame(client, name.trim(), id);
      enter(session);
    } catch (reason) { setError(explain(reason)); setBusy(false); }
  }
  return <div className="bt-lobby">
    <div className="bt-welcome">
      <Brand />
      <h2>Qui reconnaîtra <em>le titre en premier ?</em></h2>
        <p>Essaie une manche gratuitement. Débloque ensuite ton salon complet pour 4,99 €.</p>
      <div className="bt-wave" aria-hidden="true">{Array.from({ length: 49 }, (_, i) =>
        <i key={i} style={{ height: (12 + 80 * Math.abs(Math.sin(i * 1.8) * Math.sin(i / 5))) + '%' }} />)}</div>
    </div>
    <form className="bt-card bt-form" onSubmit={submit}>
      <div className="bt-tabs">
        <button type="button" disabled={busy} aria-pressed={!joining} onClick={() => { setJoining(false); setError(''); }}><Plus /> Créer</button>
        <button type="button" disabled={busy} aria-pressed={joining} onClick={() => { setJoining(true); setError(''); }}><DoorOpen /> Rejoindre</button>
      </div>
      <label>Ton pseudo<input autoComplete="nickname" required maxLength={30} value={name} onChange={event => setName(event.target.value)} placeholder="Ex. Camille" /></label>
      {joining ? <label>Code du salon<input key="code" required inputMode="numeric" autoComplete="off" value={code} onChange={event => setCode(event.target.value)} placeholder="6 chiffres" /></label>
        : <label>Ton lien YouTube pour l’essai<input key="video" required value={video} onChange={event => setVideo(event.target.value)} placeholder="https://youtu.be/…" /></label>}
      <Notice message={error} dismiss={() => setError('')} />
      <button className="bt-primary" disabled={busy}>{busy ? 'Connexion…' : joining ? 'Rejoindre le salon' : 'Créer mon salon'}</button>
      <p>{joining ? 'Le DJ doit avoir débloqué son salon.' : 'Essai gratuit : teste une manche avec un lien YouTube. Pour inviter jusqu’à 6 joueurs et continuer avec d’autres vidéos, débloque ton salon pour 4,99 €, une seule fois.'}</p>
    </form>
  </div>;
}

function Room({ game, exit }) {
  const { ref, me } = game;
  const [room, setRoom] = useState(game.room);
  const [players, setPlayers] = useState([me]);
  const [error, setError] = useState('');
  const [canExpand, setCanExpand] = useState(false);
  const roomElement = useRef(null);
  useEffect(() => {
    const node = roomElement.current;
    const viewport = window.visualViewport;
    setCanExpand(!!(document.fullscreenEnabled || document.webkitFullscreenEnabled));
    let frame;
    function resize() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (viewport && viewport.scale !== 1) return;
        const height = viewport?.height || window.innerHeight;
        node.style.setProperty('--room-height', height + 'px');
        node.style.setProperty('--room-top', (viewport?.offsetTop || 0) + 'px');
      });
    }
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
    };
  }, []);
  const [sourceOpen, setSourceOpen] = useState(!game.room.videoId);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [sendingBuzz, setSendingBuzz] = useState(false);
  const [paywall, setPaywall] = useState(false);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const paidSeen = useRef(Boolean(game.room.paid));
  const buzzing = useRef(false);
  const leaving = useRef(false);
  const host = me.host && room.hostUid === me.uid && room.hostSession === me.sessionId;
  const buzz = room.lastBuzz;
  const held = sendingBuzz || !!buzz;
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.webkitFullscreenElement) await document.webkitExitFullscreen();
      else if (roomElement.current.requestFullscreen) await roomElement.current.requestFullscreen();
      else await roomElement.current.webkitRequestFullscreen();
    } catch { setError('Plein écran indisponible sur ce navigateur.'); }
  }

  useEffect(() => {
    const memberRef = doc(ref, 'participants', me.uid);
    const failed = reason => { if (!leaving.current) setError(explain(reason)); };
    const stopRoom = onSnapshot(ref, snapshot => {
      if (leaving.current) return;
      const next = snapshot.data();
      if (next?.paid) {
        setPaywall(false);
        if (!paidSeen.current) setPaymentComplete(true);
        paidSeen.current = true;
      }
      if (next?.status !== 'open') {
        leaving.current = true;
        deleteDoc(memberRef).catch(() => {});
        exit('Le DJ a fermé le salon.');
      } else setRoom(next);
    }, failed);
    const stopMembers = onSnapshot(collection(ref, 'participants'), { includeMetadataChanges: true }, snapshot => {
      if (leaving.current || snapshot.metadata.fromCache) return;
      const members = snapshot.docs.map(d => d.data());
      const self = members.find(p => p.uid === me.uid);
      if (!self || self.sessionId !== me.sessionId) {
        leaving.current = true;
        exit('Ta session a expiré. Rejoins à nouveau le salon.');
        return;
      }
      const active = members.filter(p => p.uid === game.room.hostUid || p.uid === me.uid || p.lastSeen >= Date.now() - EXPIRY);
      active.sort((a, b) => Number(b.uid === game.room.hostUid) - Number(a.uid === game.room.hostUid)
        || (a.joinedAt?.toMillis?.() || 0) - (b.joinedAt?.toMillis?.() || 0) || a.uid.localeCompare(b.uid));
      if (active.findIndex(p => p.uid === me.uid) >= LIMIT) {
        leaving.current = true;
        deleteDoc(memberRef).catch(() => {});
        exit('Le salon est complet.');
        return;
      }
      setPlayers(active.slice(0, LIMIT));
      if (me.host) {
        for (const p of members) {
          if (p.uid === me.uid || p.lastSeen >= Date.now() - EXPIRY) continue;
          const stale = doc(ref, 'participants', p.uid);
          runTransaction(ref.firestore, async tx => {
            const current = (await tx.get(stale)).data();
            if (current?.lastSeen < Date.now() - EXPIRY) tx.delete(stale);
          }).catch(failed);
        }
      }
    }, failed);
    function heartbeat() {
      if (!leaving.current) updateDoc(memberRef, { lastSeen: Date.now() }).catch(failed);
    }
    const timer = setInterval(heartbeat, 20000);
    window.addEventListener('pageshow', heartbeat);
    return () => {
      stopRoom(); stopMembers(); clearInterval(timer);
      window.removeEventListener('pageshow', heartbeat);
    };
  }, [game, me, ref, exit]);

  async function leave() {
    if (leaving.current) return;
    leaving.current = true;
    try {
      const batch = writeBatch(ref.firestore);
      if (host) {
        batch.update(ref, { status: 'closed', playing: false, updatedAt: serverTimestamp() });
        if (room.inviteCode) batch.delete(doc(ref.firestore, 'blindTestRoomCodes', room.inviteCode));
      }
      batch.delete(doc(ref, 'participants', me.uid));
      await batch.commit();
      exit('');
    } catch (reason) { leaving.current = false; setError(explain(reason)); }
  }
  async function invite() {
    const url = new URL('/buzzlive', location.origin);
    url.searchParams.set(room.inviteCode ? 'code' : 'room', room.inviteCode || ref.id);
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch { setError('Copie ce lien pour inviter tes amis ' + url.href); }
  }
  async function change(event) {
    event.preventDefault();
    if (held) return;
    const videoId = youtubeId(link);
    if (!videoId) return setError('Vérifie ton lien YouTube.');
    if (!room.paid && (room.trialUsed || videoId !== game.room.videoId)) return setPaywall(true);
    try {
      await updateDoc(ref, { videoId, syncId: '', playing: false, currentTime: 0, round: increment(1), updatedAt: serverTimestamp() });
      setLink('');
      setSourceOpen(false);
      setError('');
    } catch (reason) { setError(explain(reason)); }
  }
  async function sendBuzz() {
    if (busy || buzzing.current || buzz) return;
    buzzing.current = true;
    setSendingBuzz(true);
    const round = room.round ?? 0;
    try {
      // The rule accepts only the first write of this round. No read before the tap.
      await updateDoc(ref, { lastBuzz: { uid: me.uid, name: me.name, at: Date.now(), round } });
    } catch (reason) {
      // A simultaneous buzz is expected. Resolve from the server after rollback.
      const current = reason.code === 'permission-denied'
        ? await getDocFromServer(ref).then(snapshot => snapshot.data()).catch(() => null) : null;
      if (current) setRoom(current);
      if (!current || (!current.lastBuzz && (current.round ?? 0) === round)) setError(explain(reason));
    } finally {
      buzzing.current = false;
      setSendingBuzz(false);
    }
  }
  async function playRound(points) {
    if (!host || busy || !buzz || sendingBuzz || room.playing || room.syncId !== REVIEW_PAUSED) return;
    setBusy(true);
    try {
      await runTransaction(ref.firestore, async tx => {
        const current = (await tx.get(ref)).data();
        if (current?.status !== 'open') throw new Error('Ce salon est fermé.');
        if (current.lastBuzz?.uid !== buzz.uid || current.lastBuzz.at !== buzz.at ||
          current.lastBuzz.round !== buzz.round || current.playing || current.syncId !== REVIEW_PAUSED) return;
        if (!current.paid) {
          tx.update(ref, { lastBuzz: null, playing: false, trialUsed: true, updatedAt: serverTimestamp() });
          return;
        }
        const winner = doc(ref, 'participants', buzz.uid);
        const row = (await tx.get(winner)).data();
        if (row && points) tx.update(winner, { score: Math.max(0, row.score + points) });
        tx.update(ref, { lastBuzz: null, playing: false, syncId: '', round: increment(1) });
      });
      if (!room.paid) setPaywall(true);
    } catch (reason) { setError(explain(reason)); }
    finally { setBusy(false); }
  }
  async function purchase() {
    if (checkoutBusy || room.paid) return;
    const popup = window.open('about:blank', '_blank');
    setCheckoutBusy(true);
    try {
      const currentToken = await game.auth?.currentUser?.getIdToken();
      if (!currentToken) throw new Error('Session expirée. Recharge BuzzLive puis réessaie.');
      const response = await fetch('/api/blind-test/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${currentToken}` },
        body: JSON.stringify({ roomId: ref.id })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Paiement indisponible.');
      if (result.url) popup ? popup.location.assign(result.url) : window.location.assign(result.url);
      else popup?.close();
    } catch (reason) {
      popup?.close();
      setError(reason.message || 'Paiement indisponible.');
    } finally { setCheckoutBusy(false); }
  }

  return <div className="bt-room" ref={roomElement}>
    <header>
      <span className="bt-lights" aria-hidden="true"><i /><i /><i /></span>
      <h1>BuzzLive by PartyLens</h1>
      <div className="bt-row">
        {host && <button aria-label="Changer la vidéo YouTube" title="Vidéo YouTube" disabled={held || (!room.paid && room.trialUsed)} onClick={() => room.paid ? setSourceOpen(true) : setPaywall(true)}><SquarePlay /></button>}
        {canExpand && <button className="bt-expand" aria-label="Basculer en plein écran" onClick={fullscreen}><Maximize /></button>}
        <button className="bt-exit" aria-label={host ? 'Fermer le salon' : 'Quitter le salon'} onClick={() => host ? setConfirm(true) : leave()}><LogOut /></button>
      </div>
    </header>
    <div className="bt-invite">
      <span>{room.paid ? <>Salon <b>#{room.inviteCode || 'privé'}</b> · {players.length}/{LIMIT} joueurs</> : <>Essai gratuit · 1 lien YouTube</>}</span>
      {room.paid ? <button onClick={invite}>{copied ? <><Check /> Copié</> : <>Inviter <span>des amis</span> <Plus /></>}</button>
        : <span className="bt-trial-hint">Débloque le salon pour inviter</span>}
    </div>
    {host && sourceOpen && <form onSubmit={change} className="bt-source">
      <input autoFocus aria-label="Lien YouTube" placeholder="Coller un lien YouTube" value={link} onChange={event => setLink(event.target.value)} />
      <button disabled={held || !link.trim()}><Send /> Charger</button>
      <button type="button" aria-label="Fermer" onClick={() => setSourceOpen(false)}><X /></button>
    </form>}
    {confirm && <div className="bt-confirm" role="alert">
      <strong>Fermer le salon pour tous les joueurs ?</strong>
      <div className="bt-row"><button onClick={() => setConfirm(false)}>Annuler</button><button className="bt-primary" onClick={leave}>Fermer le salon</button></div>
    </div>}
    <Notice message={error} dismiss={() => setError('')} />
    {paywall && !room.paid && host && <div className="bt-paywall" role="dialog" aria-modal="true" aria-labelledby="bt-paywall-title">
      <section className="bt-card">
        <button className="bt-paywall-close" aria-label="Fermer" onClick={() => setPaywall(false)}><X /></button>
        <h2 id="bt-paywall-title">Ton essai gratuit est terminé</h2>
        <p>Débloque ce salon pour poursuivre, inviter jusqu’à {LIMIT} joueurs et lancer d’autres liens YouTube.</p>
        <button className="bt-primary" disabled={checkoutBusy} onClick={purchase}>{checkoutBusy ? 'Ouverture du paiement…' : 'Débloquer le salon · 4,99 €'}</button>
        <small>Paiement unique par le DJ. Les invités jouent gratuitement.</small>
      </section>
    </div>}
    {paymentComplete && host && <div className="bt-paywall" role="dialog" aria-modal="true" aria-labelledby="bt-payment-complete-title">
      <section className="bt-card">
        <h2 id="bt-payment-complete-title">Félicitations !</h2>
        <p>Ton salon BuzzLive est débloqué. Tu peux inviter jusqu’à {LIMIT} joueurs et continuer avec d’autres vidéos.</p>
        <button className="bt-primary" onClick={() => setPaymentComplete(false)}>OK</button>
      </section>
    </div>}
    <Player room={room} game={game} players={players} host={host} onBuzz={sendBuzz}
      sendingBuzz={sendingBuzz} busy={busy} report={setError} playRound={playRound} />
    <aside className="bt-ranking">
      <h2>Classement</h2>
      <ol aria-live="polite">
        {[...players].sort((a,b) => b.score - a.score).map((p,index) => <li key={p.uid}>
          <span>{index + 1}. {p.name}{p.uid === me.uid ? ' (toi)' : ''}</span>
          {room.syncId && room.syncId !== REVIEW_PAUSED && !room.playing && (!held || room.syncId.startsWith('review-')) && <small className={p.readyFor === room.syncId ? 'bt-ready' : ''}>
            {p.readyFor === room.syncId ? 'Prêt' : p.stalledFor === room.syncId ? 'À activer' : 'Charge…'}
          </small>}
          <strong>{p.score} pt{p.score > 1 ? 's' : ''}</strong>
        </li>)}
      </ol>
    </aside>
    <Webcams game={game} players={players} />
  </div>;
}

export default function BlindTestPage() {
  const [game, setGame] = useState(null);
  const [message, setMessage] = useState('');
  const exit = useRef(note => { setMessage(note); setGame(null); });
  return <main className={game ? "bt bt-active" : "bt"}>
    {game ? <Room game={game} exit={exit.current} /> : <Lobby enter={setGame} initialMessage={message} />}
  </main>;
}
