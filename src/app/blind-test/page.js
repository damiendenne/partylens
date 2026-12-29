"use client";

import { useEffect, useRef, useState } from 'react';
import { collection, deleteDoc, doc, getDocFromServer, increment, onSnapshot, runTransaction, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { AudioLines, Check, DoorOpen, LogOut, Maximize, Plus, Send, SquarePlay, X, RotateCcw, Share2, UserRoundX, ListVideo } from 'lucide-react';
import { beginRoomCheckout, explain, EXPIRY, gameClient, hasSavedHostRoom, invitation, joinGame, LIMIT, openGame, resumeHostGame, forgetSavedHostRoom, noteHostRoomPaid, youtubeId } from './game';
import Player from './Player';
import { canResolve, REVIEW_PAUSED } from './round.mjs';
import { roomMedia } from './media.mjs';
import Webcams from './Webcams';
import JokerMenu, { jokerRequest, useJokers } from './JokerMenu';
import { playbackClock } from './playbackClock';
import './blind-test.css';
import './jokers.css';
import RoomHelp, { ButtonHints } from './RoomHelp';
import './room-help.css';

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
  const [canResume, setCanResume] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [trialAvailable, setTrialAvailable] = useState(null);
  const [mediaCheck, setMediaCheck] = useState('');
  const resumeRef = useRef(() => {});
  useEffect(() => setCanResume(hasSavedHostRoom()), []);
  useEffect(() => {
    const link = invitation(window.location.href);
    if (link) { setCode(link); setJoining(true); }
  }, []);
  useEffect(() => {
    if (joining) { setTrialAvailable(null); return; }
    let active = true;
    fetch('/api/blind-test/trial', { cache: 'no-store' })
      .then(response => response.json())
      .then(result => { if (active && typeof result.available === 'boolean') setTrialAvailable(result.available); })
      .catch(() => { if (active) setTrialAvailable(null); });
    return () => { active = false; };
  }, [joining]);
  async function submit(event) {
    event.preventDefault();
    if (busy || resuming) return;
    if (!name.trim()) return setError('Choisis un pseudo pour jouer.');
    const id = youtubeId(video);
    if (!joining && !id) return setError('Colle un lien YouTube pour essayer BuzzLive.');
    const checkoutPopup = !joining && trialAvailable === false ? window.open('about:blank', '_blank') : null;
    setBusy(true);
    setError('');
    try {
      if (!joining) {
        const check = await fetch('/api/blind-test/validate-video', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ videoId: id }),
        });
        const result = await check.json().catch(() => ({}));
        if (!check.ok) throw new Error(result.error || 'Cette vidéo YouTube ne semble pas disponible. Vérifie le lien puis réessaie.');
      }
      const client = await gameClient();
      const session = joining ? await joinGame(client, name.trim(), code) : await openGame(client, name.trim(), id);
      if (!joining && session.room.trialUsed) {
        const checkout = await beginRoomCheckout(session);
        if (checkout.url) {
          if (checkoutPopup) checkoutPopup.location.assign(checkout.url);
          else window.location.assign(checkout.url);
          enter(session);
          return;
        }
        throw new Error('Le paiement n’a pas pu être ouvert. Réessaie depuis ton salon.');
      }
      checkoutPopup?.close();
      enter(session);
    } catch (reason) { checkoutPopup?.close(); setError(explain(reason)); setCanResume(hasSavedHostRoom()); setBusy(false); }
  }
  async function resume() {
    if (busy || resuming) return;
    setResuming(true);
    setError('');
    try { enter(await resumeHostGame()); }
    catch (reason) { setError(explain(reason)); setCanResume(hasSavedHostRoom()); }
    finally { setResuming(false); }
  }
  resumeRef.current = resume;
  async function checkMedia() {
    setMediaCheck('Vérification…');
    try {
      const stream = await roomMedia(navigator);
      stream.getTracks().forEach(track => track.stop());
      setMediaCheck(!stream.getVideoTracks().length ? 'Micro prêt. Tu peux jouer sans caméra.'
        : !stream.getAudioTracks().length ? 'Caméra prête. Micro indisponible pour le moment.'
        : 'Caméra et micro prêts');
    } catch (reason) {
      if (reason.name === 'NotAllowedError') setMediaCheck('Autorise caméra et micro dans ton navigateur, puis réessaie.');
      else setMediaCheck('Caméra et micro indisponibles sur cet appareil.');
    }
  }
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('resume') !== '1') return;
    url.searchParams.delete('resume');
    window.history.replaceState(window.history.state, '', url.href);
    resumeRef.current();
  }, []);
  return <div className="bt-lobby">
    <div className="bt-welcome">
      <Brand />
      <h2>Le blind test en visio qui réunit tes amis, où qu’ils soient.</h2>
      <p>Choisis un lien YouTube, retrouve tes amis en webcam et buzze dès que tu reconnais le morceau.</p>
      <ul className="bt-benefits" aria-label="Fonctionnalités BuzzLive">
        <li><span>🎥</span> Webcams en direct</li><li><span>🔴</span> Buzzer et scores en direct</li>
        <li><span>📱</span> Téléphone, tablette et ordinateur</li><li><span>👥</span> Jusqu’à 6 participants, DJ compris</li>
      </ul>
      <p className="bt-no-account">Sans inscription · Sans application à installer</p>
      <div className="bt-device-list" aria-label="Appareils compatibles"><span>▣ Ordinateur</span><span>▯ Tablette</span><span>▯ Téléphone</span></div>
      <a className="bt-tutorial-link" href="#comment-jouer">Comment jouer ? <span aria-hidden="true">↓</span></a>
      <div className="bt-wave" aria-hidden="true">{Array.from({ length: 49 }, (_, i) =>
        <i key={i} style={{ height: (12 + 80 * Math.abs(Math.sin(i * 1.8) * Math.sin(i / 5))) + '%' }} />)}</div>
    </div>
    <form className="bt-card bt-form" id="jouer" onSubmit={submit}>
      <div className="bt-tabs">
        <button type="button" data-tip="Animer un salon en tant que DJ" disabled={busy} aria-pressed={!joining} onClick={() => { setJoining(false); setError(''); }}><Plus /> Créer</button>
        <button type="button" data-tip="Entrer le code à six chiffres reçu du DJ" disabled={busy} aria-pressed={joining} onClick={() => { setJoining(true); setError(''); }}><DoorOpen /> Rejoindre</button>
      </div>
      <label>Ton pseudo<input autoComplete="nickname" required maxLength={30} value={name} onChange={event => setName(event.target.value)} placeholder="Ex. Camille" /></label>
      {joining ? <label>Code du salon<input key="code" required inputMode="numeric" autoComplete="off" value={code} onChange={event => setCode(event.target.value)} placeholder="6 chiffres" /></label>
        : <label>{trialAvailable === false ? 'Lien YouTube de ton salon' : 'Ton lien YouTube pour l’essai'}<input key="video" required value={video} onChange={event => setVideo(event.target.value)} placeholder="https://youtu.be/…" /></label>}
      {joining && <div className="bt-media-check"><button type="button" data-tip="Vérifier les autorisations de la caméra et du micro avant d’entrer" onClick={checkMedia}>Tester caméra et micro</button>{mediaCheck && <small role="status">{mediaCheck}</small>}</div>}
      <Notice message={error} dismiss={() => setError('')} />
      <button className="bt-primary" data-tip={joining ? 'Entrer dans le salon avec ce pseudo' : trialAvailable === false ? 'Ouvrir le paiement unique du salon' : 'Tester une manche en solo'} disabled={busy}>{busy ? 'Connexion…' : joining ? 'Rejoindre le salon' : trialAvailable === false ? 'Payer 4,99 € et créer mon salon' : 'Créer mon salon'}</button>
      {canResume && !joining && <button type="button" className="bt-resume" data-tip="Retrouver ton salon DJ sur ce navigateur" disabled={busy || resuming} onClick={resume}>
        {resuming ? 'Reconnexion au salon…' : 'Reprendre mon salon DJ'}
      </button>}
      {canResume && !joining && <small className="bt-resume-note">Bouton disponible pendant 24 h après le déblocage du salon.</small>}
      <p>{joining ? 'Le DJ doit avoir débloqué son salon.' : trialAvailable === false
        ? 'Ton essai est déjà utilisé. Paie 4,99 € une seule fois pour créer et débloquer ce salon. Les invités jouent gratuitement.'
        : 'Essai gratuit : teste une manche avec un lien YouTube. Le DJ et les invités comptent dans la limite de 6 participants. Débloque ensuite le salon pour 4,99 €, en paiement unique.'}</p>
    </form>
    <section className="bt-info" aria-label="Découvrir BuzzLive">
      <div className="bt-info-heading"><span>BLIND TEST EN VISIO</span><h2>Une partie se lance en quelques secondes</h2><p>Le DJ choisit une vidéo YouTube, partage son code et anime la partie.</p></div>
      <div className="bt-demo"><video controls playsInline preload="metadata" poster="/buzzlive-home-promo-festive.png" aria-label="Présentation de BuzzLive en vidéo"><source src="/media/buzzlive-demo-30s.mp4" type="video/mp4" />Ton navigateur ne lit pas cette vidéo. Utilise le bouton Créer pour découvrir BuzzLive.</video><p>Découvre BuzzLive en 30 secondes</p></div>
      <h2 className="bt-section-title" id="comment-jouer">Comment jouer ?</h2>
      <div className="bt-how">
        <article><b>01</b><h3>Le DJ crée le salon</h3><p>Il saisit son pseudo et colle un lien YouTube pour lancer la manche d’essai.</p></article>
        <article><b>02</b><h3>Les amis rejoignent</h3><p>Après déblocage, le DJ partage le code à 6 chiffres. Les invités ouvrent le lien sur leur téléphone, tablette ou ordinateur.</p></article>
        <article><b>03</b><h3>On regarde, on buzze</h3><p>Les webcams se retrouvent dans le salon. À la première réponse, la vidéo se met en pause et le DJ attribue les points.</p></article>
      </div>
      <div className="bt-pricing">
        <div className="bt-pricing-heading"><span>TARIFS CLAIRS</span><h2>Tu testes, puis tu débloques si tu veux continuer</h2><p>Le DJ paie une seule fois. La participation des invités est gratuite.</p></div>
        <div className="bt-comparison-wrap"><table className="bt-comparison"><thead><tr><th>Fonctionnalité</th><th>Essai gratuit</th><th>Salon complet</th></tr></thead><tbody>
          <tr><th>Prix</th><td>0 €</td><td>4,99 € une fois</td></tr>
          <tr><th>Vidéos YouTube</th><td>1 lien</td><td>Plusieurs liens</td></tr>
          <tr><th>Buzzer</th><td>Essai</td><td>Oui</td></tr>
          <tr><th>Jokers aléatoires</th><td>—</td><td>3 par joueur et par partie</td></tr>
          <tr><th>Points et classement entre amis</th><td>—</td><td>Oui</td></tr>
          <tr><th>Inviter des amis en visio</th><td>—</td><td>Oui</td></tr>
          <tr><th>Participants au total, DJ compris</th><td>DJ seul</td><td>Jusqu’à 6</td></tr>
          <tr><th>Reprise du salon DJ</th><td>—</td><td>24 h sur le même appareil</td></tr>
          <tr><th>Abonnement</th><td>Aucun</td><td>Aucun</td></tr>
        </tbody></table></div>
      </div>
      <a className="bt-info-cta" href="#jouer">Créer ou rejoindre un salon <span aria-hidden="true">↑</span></a>
      <section className="bt-faq" aria-labelledby="bt-faq-title"><span>UNE QUESTION ?</span><h2 id="bt-faq-title">Questions fréquentes</h2>
        <details><summary>Comment jouer à BuzzLive ?</summary><p>Le DJ crée un salon avec un lien YouTube, puis partage son code à 6 chiffres. Les invités rejoignent avec leur pseudo et le code.</p></details>
        <details><summary>Faut-il installer une application ou créer un compte ?</summary><p>Non. BuzzLive s’ouvre dans le navigateur, sur ordinateur, tablette ou téléphone.</p></details>
        <details><summary>Combien de personnes peuvent participer ?</summary><p>Jusqu’à 6 personnes au total, DJ compris.</p></details>
        <details><summary>Comment utiliser mes jokers ?</summary><p>Pendant la lecture, touche un joker à droite de la webcam du joueur que tu veux viser. Tu as trois jokers en tout. Une fois utilisé, le joker se grise sur toutes les webcams. Chaos total et Black-out visent tous tes adversaires. Miroir te protège en renvoyant la prochaine attaque. Ouvre « Jokers » pour lire les effets. Quand le DJ remet les scores à zéro, chacun reçoit trois nouveaux jokers.</p></details>
        <details><summary>Quel type de vidéo YouTube puis-je utiliser ?</summary><p>Utilise un lien YouTube public dont la lecture intégrée est autorisée. Les vidéos privées ou bloquées pour l’intégration ne pourront pas être lues dans le salon.</p></details>
        <details><summary>Comment fonctionnent les webcams et le micro ?</summary><p>Le navigateur demande l’accès à la caméra et au micro quand tu rejoins le salon. Tu peux couper ou réactiver chacun depuis les commandes Webcam.</p></details>
        <details><summary>Qui paie les 4,99 € ?</summary><p>Le DJ débloque une fois son salon. Les invités rejoignent gratuitement.</p></details>
        <details><summary>Est-ce un abonnement ?</summary><p>Non. Le déblocage du salon est un paiement unique de 4,99 €.</p></details>
        <details><summary>Comment le DJ reprend-il son salon après paiement ?</summary><p>Le DJ rouvre BuzzLive sur le même navigateur et le même appareil, puis utilise « Reprendre mon salon DJ ». Ce bouton reste disponible pendant 24 heures après le déblocage.</p></details>
      </section>
    </section>
  </div>;
}

function Room({ game, exit }) {
  const { ref, me } = game;
  const [room, setRoom] = useState(game.room);
  const [players, setPlayers] = useState([me]);
  const [error, setError] = useState('');
  const [clock] = useState(playbackClock);
  const jokers = useJokers(game, room, players, clock, setError);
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
  const [queueLink, setQueueLink] = useState('');
  const [queueBusy, setQueueBusy] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resultsCopied, setResultsCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [sendingBuzz, setSendingBuzz] = useState(false);
  const [paywall, setPaywall] = useState(!game.room.paid && game.room.trialUsed);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [podiumOpen, setPodiumOpen] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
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
        noteHostRoomPaid(ref.id, next.paidAt?.toMillis?.() || Date.now());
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
      if (host) forgetSavedHostRoom();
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
  async function shareInvite() {
    const url = new URL('/buzzlive', location.origin);
    url.searchParams.set(room.inviteCode ? 'code' : 'room', room.inviteCode || ref.id);
    if (navigator.share) {
      try { await navigator.share({ title: 'Rejoins mon salon BuzzLive', text: `Entre le code ${room.inviteCode} pour jouer avec nous !`, url: url.href }); }
      catch (reason) { if (reason.name !== 'AbortError') setError('Partage indisponible sur cet appareil.'); }
    } else await invite();
  }
  async function resetScores() {
    if (!host || resetBusy || held) return;
    setResetBusy(true);
    try {
      await jokerRequest(game, jokers.generation, 'reset');
      setPodiumOpen(false);
    } catch (reason) { setError(reason.message); }
    finally { setResetBusy(false); }
  }
  async function shareResults() {
    const ordered = [...players].sort((a, b) => b.score - a.score);
    const results = ordered.map((p, index) => `${index + 1}. ${p.name} · ${p.score} pt${p.score > 1 ? 's' : ''}`).join('\n');
    try {
      if (navigator.share) await navigator.share({ title: 'Résultats BuzzLive', text: `Résultats de notre blind test BuzzLive\n${results}` });
      else { await navigator.clipboard.writeText(`Résultats de notre blind test BuzzLive\n${results}`); setResultsCopied(true); setTimeout(() => setResultsCopied(false), 2200); }
    } catch (reason) { if (reason.name !== 'AbortError') setError('Impossible de partager le classement.'); }
  }
  async function loadVideo(videoId, queueIndex) {
    if (!host || held || queueBusy) return;
    setQueueBusy(true);
    try {
      await runTransaction(ref.firestore, async tx => {
        const current = (await tx.get(ref)).data();
        if (current?.status !== 'open') throw new Error('Ce salon est fermé.');
        if (current.lastBuzz) throw new Error('Termine la réponse en cours avant de changer de vidéo.');
        const change = { videoId, syncId: '', playing: false, currentTime: 0, round: increment(1), updatedAt: serverTimestamp() };
        if (queueIndex !== undefined) {
          if (current.videoQueue?.[queueIndex] !== videoId) throw new Error('La file a changé. Sélectionne à nouveau ta vidéo.');
          change.videoQueue = current.videoQueue.filter((_, i) => i !== queueIndex);
        }
        tx.update(ref, change);
      });
      setLink('');
      setSourceOpen(false);
      setQueueOpen(false);
      setError('');
    } catch (reason) { setError(explain(reason)); }
    finally { setQueueBusy(false); }
  }
  function change(event) {
    event.preventDefault();
    if (held) return;
    const videoId = youtubeId(link);
    if (!videoId) return setError('Vérifie ton lien YouTube.');
    if (!room.paid && (room.trialUsed || videoId !== game.room.videoId)) return setPaywall(true);
    loadVideo(videoId);
  }
  async function addQueuedVideo(event) {
    event.preventDefault();
    if (!host || queueBusy || !room.paid) return;
    const videoId = youtubeId(queueLink);
    if (!videoId) return setError('Vérifie le lien YouTube à ajouter.');
    setQueueBusy(true);
    try {
      const response = await fetch('/api/blind-test/validate-video', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ videoId }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Cette vidéo YouTube ne semble pas disponible.');
      await runTransaction(ref.firestore, async tx => {
        const current = (await tx.get(ref)).data();
        if (current?.status !== 'open') throw new Error('Ce salon est fermé.');
        const queue = current.videoQueue || [];
        if (queue.length >= 30) throw new Error('La file contient déjà 30 vidéos. Charge une vidéo pour libérer une place.');
        tx.update(ref, { videoQueue: [...queue, videoId] });
      });
      setQueueLink('');
      setError('');
    } catch (reason) { setError(reason.message || 'Impossible d’ajouter la vidéo.'); }
    finally { setQueueBusy(false); }
  }
  async function react(emoji) {
    try { await updateDoc(doc(ref, 'participants', me.uid), { reaction: emoji, reactionAt: Date.now() }); }
    catch (reason) { setError(explain(reason)); }
  }
  async function sendBuzz() {
    if (busy || buzzing.current || buzz) return;
    buzzing.current = true;
    setSendingBuzz(true);
    const round = room.round ?? 0;
    try {
      // The rule accepts only the first write of this round. No read before the tap.
      await updateDoc(ref, { lastBuzz: { uid: me.uid, name: me.name, at: Math.round(clock.now()), round } });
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
  async function playRound(points, automatic = false) {
    if (!host || busy || sendingBuzz || !canResolve(room, buzz, automatic)) return;
    setBusy(true);
    try {
      const resumeSyncId = doc(collection(ref, 'participants')).id;
      const endedTrial = await runTransaction(ref.firestore, async tx => {
        const current = (await tx.get(ref)).data();
        if (current?.status !== 'open') throw new Error('Ce salon est fermé.');
        if (!canResolve(current, buzz, automatic)) return;
        if (!current.paid) {
          tx.update(ref, { lastBuzz: null, playing: false, syncId: '', trialUsed: true, updatedAt: serverTimestamp() });
          return true;
        }
        const winner = doc(ref, 'participants', buzz.uid);
        const row = (await tx.get(winner)).data();
        if (row && points) tx.update(winner, { score: Math.max(0, row.score + points) });
        // Prepare a fresh shared start. Every player aligns to the paused
        // position, then the host starts playback once the room is ready.
        tx.update(ref, { lastBuzz: null, playing: false, syncId: resumeSyncId, round: increment(1), updatedAt: serverTimestamp() });
      });
      if (endedTrial) setPaywall(true);
    } catch (reason) { setError(explain(reason)); }
    finally { setBusy(false); }
  }
  async function purchase() {
    if (checkoutBusy || room.paid) return;
    const popup = window.open('about:blank', '_blank');
    setCheckoutBusy(true);
    try {
      setError('');
      const result = await beginRoomCheckout(game);
      if (!result.url && !result.paid) throw new Error('Paiement indisponible.');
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
      <h1>BuzzLive<span> by PartyLens</span></h1>
      <div className="bt-row">
        {host && <button className="bt-change-video" aria-label="Changer la vidéo YouTube" data-tip={room.paid ? 'Charger une autre vidéo YouTube pour tout le salon' : 'Débloquer le salon pour changer de vidéo'} disabled={held} onClick={() => room.paid ? setSourceOpen(true) : setPaywall(true)}><SquarePlay /></button>}
        {host && room.paid && <button className="bt-open-queue" aria-label="Ouvrir la file des vidéos" data-tip={queueOpen ? 'Fermer la file des vidéos' : 'Préparer plusieurs liens YouTube pour les prochaines manches'} onClick={() => setQueueOpen(value => !value)}><ListVideo /></button>}
        {canExpand && <button className="bt-expand" aria-label="Basculer en plein écran" onClick={fullscreen}><Maximize /></button>}
        <button className="bt-exit" data-tip={host ? 'Fermer le salon pour tous les joueurs' : 'Quitter la partie sans fermer le salon'} aria-label={host ? 'Fermer le salon' : 'Quitter le salon'} onClick={() => host ? setConfirm(true) : leave()}><LogOut /></button>
      </div>
    </header>
    <div className="bt-invite">
      <span>{room.paid ? <><span>Salon </span><b>#{room.inviteCode || 'privé'}</b> · {players.length}/{LIMIT}<span> joueurs</span></> : <>Essai gratuit · 1 lien YouTube</>}</span>
      <RoomHelp host={host} paid={room.paid} canExpand={canExpand}
        blocked={host && (paymentComplete || (paywall && !room.paid))}
        onReplay={() => { setQueueOpen(false); setSourceOpen(false); setConfirm(false); jokers.cancel(); }} />
      {room.paid && <JokerMenu game={game} room={room} players={players} actions={jokers} clock={clock} />}
      {room.paid ? <button className="bt-invite-friends" data-tip="Inviter par QR code, lien ou WhatsApp" onClick={() => setShareOpen(true)}>{copied ? <><Check /> Copié</> : <>Inviter <span>des amis</span> <Plus /></>}</button>
        : <span className="bt-trial-hint">Débloque le salon pour inviter</span>}
      {room.paid && <div className="bt-reactions" aria-label="Réactions rapides">{['👏','😂','🔥','🎶'].map(emoji => <button key={emoji} data-tip={'Afficher ' + emoji + ' sur ta webcam pendant 3 secondes'} aria-label={`Réagir ${emoji}`} onClick={() => react(emoji)}>{emoji}</button>)}</div>}
    </div>
    {shareOpen && <div className="bt-share-overlay" role="dialog" aria-modal="true" aria-labelledby="bt-share-title">
      <section className="bt-share-card"><button className="bt-share-close" aria-label="Fermer" onClick={() => setShareOpen(false)}><X /></button>
        <h2 id="bt-share-title">Inviter tes amis</h2><p>Scanne le QR code ou partage le lien et le code du salon.</p>
        <div className="bt-share-qr"><QRCodeSVG value={new URL(`/buzzlive?code=${room.inviteCode}`, location.origin).href} size={210} level="H" includeMargin /></div>
        <strong className="bt-share-code">Code {room.inviteCode}</strong>
        <div className="bt-row bt-share-actions"><button data-tip="Copier le lien d’invitation dans le presse-papiers" onClick={invite}>{copied ? <><Check /> Lien copié</> : <><Share2 /> Copier le lien</>}</button>
          <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Rejoins mon salon BuzzLive avec le code ${room.inviteCode} : ${new URL(`/buzzlive?code=${room.inviteCode}`, location.origin).href}`)}`}>WhatsApp</a>
          <button data-tip="Ouvrir le partage de l’appareil ou copier le lien" onClick={shareInvite}>Partager…</button></div>
      </section></div>}
    {podiumOpen && <div className="bt-share-overlay" role="dialog" aria-modal="true" aria-labelledby="bt-podium-title">
      <section className="bt-share-card bt-podium"><button className="bt-share-close" aria-label="Fermer" onClick={() => setPodiumOpen(false)}><X /></button>
        <span className="bt-confetti" aria-hidden="true">✦　✧　✦　✧　✦</span><h2 id="bt-podium-title">🏆 Podium BuzzLive</h2>
        <ol>{[...players].sort((a,b) => b.score - a.score).map((p,index) => <li key={p.uid}><b>{['🥇','🥈','🥉'][index] || `${index + 1}.`}</b><span>{p.name}</span><strong>{p.score} pt{p.score > 1 ? 's' : ''}</strong></li>)}</ol>
        <button className="bt-primary" onClick={shareResults}><Share2 /> {resultsCopied ? 'Résultats copiés' : 'Partager les résultats'}</button>
      </section></div>}
    {host && sourceOpen && <form onSubmit={change} className="bt-source">
      <input autoFocus aria-label="Lien YouTube" placeholder="Coller un lien YouTube" value={link} onChange={event => setLink(event.target.value)} />
      <button data-tip="Remplacer la vidéo du salon par ce lien YouTube" disabled={held || queueBusy || !link.trim()}><Send /> Charger</button>
      <button type="button" aria-label="Fermer" onClick={() => setSourceOpen(false)}><X /></button>
    </form>}
    {host && room.paid && queueOpen && <section className="bt-queue">
      <button className="bt-queue-close" aria-label="Fermer la file" onClick={() => setQueueOpen(false)}><X /></button>
      <h2>File des vidéos YouTube</h2>
      <form className="bt-queue-add" onSubmit={addQueuedVideo}><input aria-label="Lien YouTube à ajouter à la file" placeholder="Ajouter un lien YouTube à la file" value={queueLink} onChange={event => setQueueLink(event.target.value)} /><button disabled={queueBusy || !queueLink.trim()}>{queueBusy ? 'Vérification…' : 'Ajouter à la file'}</button></form>
      {!!room.videoQueue?.length && <ol>{room.videoQueue.map((id, index) => <li key={`${id}-${index}`}><span>Vidéo {index + 1}</span><button disabled={held || queueBusy} data-tip={'Charger la vidéo ' + (index + 1) + ' dans le lecteur du salon'} onClick={() => loadVideo(id, index)}>Charger</button></li>)}</ol>}
    </section>}
    {confirm && <div className="bt-confirm" role="alert">
      <strong>Fermer le salon pour tous les joueurs ?</strong>
      <div className="bt-row"><button onClick={() => setConfirm(false)}>Annuler</button><button className="bt-primary" onClick={leave}>Fermer le salon</button></div>
    </div>}
    {!paywall && <Notice message={error} dismiss={() => setError('')} />}
    {paywall && !room.paid && host && <div className="bt-paywall" role="dialog" aria-modal="true" aria-labelledby="bt-paywall-title">
      <section className="bt-card">
        <button className="bt-paywall-close" aria-label="Fermer" onClick={() => setPaywall(false)}><X /></button>
        <h2 id="bt-paywall-title">{room.trialUsed ? 'Ton essai gratuit est terminé' : 'Débloque ton salon'}</h2>
        {error && <p role="alert">{error}</p>}
        <p>Débloque ce salon pour poursuivre, inviter des amis, jouer jusqu’à {LIMIT} participants avec le DJ et lancer d’autres liens YouTube.</p>
        <button className="bt-primary" disabled={checkoutBusy} onClick={purchase}>{checkoutBusy ? 'Ouverture du paiement…' : 'Débloquer le salon · 4,99 €'}</button>
        <small>Paiement unique par le DJ. Les invités jouent gratuitement.</small>
      </section>
    </div>}
    {paymentComplete && host && <div className="bt-paywall" role="dialog" aria-modal="true" aria-labelledby="bt-payment-complete-title">
      <section className="bt-card">
        <h2 id="bt-payment-complete-title">Félicitations !</h2>
        <p>Ton salon BuzzLive est débloqué. Tu peux inviter des amis, jusqu’à {LIMIT} participants en comptant le DJ, et continuer avec d’autres vidéos.</p>
        <button className="bt-primary" onClick={() => setPaymentComplete(false)}>OK</button>
      </section>
    </div>}
    <Player room={room} game={game} players={players} host={host} onBuzz={sendBuzz} clock={clock}
      sendingBuzz={sendingBuzz} busy={busy} report={setError} playRound={playRound} onUnlock={() => setPaywall(true)} />
    <aside className="bt-ranking">
      <div className="bt-ranking-heading"><h2>Classement</h2><div className="bt-row bt-ranking-tools">{host && <label className="bt-answer-limit">Réponse <select data-tip="Temps accordé après le buzz avant de passer automatiquement" aria-label="Durée pour répondre après le buzzer" value={room.answerTimeLimit ?? 15} disabled={!!buzz} onChange={event => updateDoc(ref, { answerTimeLimit: Number(event.target.value) }).catch(reason => setError(explain(reason)))}>{[5, 10, 15, 20, 30].map(seconds => <option key={seconds} value={seconds}>{seconds} s</option>)}</select></label>}{host && room.paid && <><button className="bt-show-podium" data-tip="Voir le podium et partager le classement" aria-label="Afficher le podium" onClick={() => setPodiumOpen(true)}>🏆</button><button className="bt-reset-scores" aria-label="Remettre les scores à zéro et redistribuer les jokers" disabled={resetBusy || !!buzz} onClick={resetScores}><RotateCcw /></button></>}</div></div>
      <ol aria-live="polite">
        {[...players].sort((a,b) => b.score - a.score).map((p,index) => <li key={p.uid}>
          <span>{index + 1}. {p.name}{p.uid === me.uid ? ' (toi)' : ''}</span>
          {room.syncId && room.syncId !== REVIEW_PAUSED && !room.playing && (!held || room.syncId.startsWith('review-')) && <small className={p.readyFor === room.syncId ? 'bt-ready' : ''}>
            {p.readyFor === room.syncId ? 'Prêt' : p.stalledFor === room.syncId ? 'À activer' : 'Charge…'}
          </small>}
          <strong>{p.score} pt{p.score > 1 ? 's' : ''}</strong>
          {host && p.uid !== me.uid && <button className="bt-kick" data-tip={'Exclure immédiatement ' + p.name + ' du salon'} aria-label={'Exclure ' + p.name} onClick={() => deleteDoc(doc(ref, 'participants', p.uid)).catch(reason => setError(explain(reason)))}><UserRoundX /></button>}
        </li>)}
      </ol>
    </aside>
    <Webcams game={game} players={players} jokers={room.paid ? jokers : null} />
  </div>;
}

export default function BlindTestPage() {
  const [game, setGame] = useState(null);
  const [message, setMessage] = useState('');
  const exit = useRef(note => { setMessage(note); setGame(null); });
  return <main className={game ? "bt bt-active" : "bt"}>
    <ButtonHints />
    {game ? <Room game={game} exit={exit.current} /> : <Lobby enter={setGame} initialMessage={message} />}
  </main>;
}
