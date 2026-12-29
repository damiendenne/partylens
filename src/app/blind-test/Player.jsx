import { Fragment, useEffect, useRef, useState } from 'react';
import { collection, doc, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore';
import { Check, Pause, Play, RotateCw, Volume2, Zap } from 'lucide-react';
import JokerBuzzer from './JokerBuzzer';
import { activeEffects, JOKERS } from './jokers';
import { answerPhase, REVIEW_PAUSED } from './round.mjs';

let api;
function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve();
  if (!api) api = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const previous = window.onYouTubeIframeAPIReady;
    const reset = () => {
      clearTimeout(deadline);
      script.onerror = null;
      window.onYouTubeIframeAPIReady = previous;
    };
    const fail = () => {
      reset();
      script.remove();
      api = null;
      reject(new Error('YouTube est inaccessible.'));
    };
    const deadline = setTimeout(fail, 14000);
    window.onYouTubeIframeAPIReady = () => { reset(); resolve(); previous?.(); };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return api;
}

const DRIFT = 0.22;
const SEEK_COOLDOWN = 1800;
const POLL = 250;
function reviewing(room) {
  return answerPhase(room) === 'review';
}

function youtubeErrorMessage(code) {
  if (code === 2) return 'YouTube refuse ce lien (erreur 2). Vérifie que le lien est complet.';
  if (code === 5) return 'Le lecteur YouTube de cet appareil ne peut pas lire cette vidéo (erreur 5). Essaie un autre navigateur.';
  if (code === 100) return 'Cette vidéo est privée ou a été supprimée (erreur 100).';
  if (code === 101 || code === 150) return 'YouTube refuse la lecture intégrée de cette vidéo (erreur ' + code + ').';
  if (code === 153) return 'YouTube ne reçoit pas l’adresse de ce site depuis ton navigateur (erreur 153). Recharge BuzzLive hors navigation privée, puis réessaie sans bloqueur de contenu.';
  return 'Le lecteur YouTube a rencontré une erreur (' + (Number.isFinite(code) ? 'code ' + code : 'inconnue') + '). Réessaie ou ouvre BuzzLive dans un autre navigateur.';
}


export default function Player({ room, game, players, host, onBuzz, sendingBuzz, busy, report, playRound, clock, onUnlock }) {
  const mount = useRef(null);
  const control = useRef(null);
  const buzzAudio = useRef(null);
  const latest = useRef({ room, players });
  const hold = useRef(false);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [silent, setSilent] = useState(false);
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [playingId, setPlayingId] = useState(null);
  const [answerSeconds, setAnswerSeconds] = useState(15);
  const playRoundRef = useRef(playRound);
  const { videoId, syncId, playing } = room;
  const { ref: roomRef, me } = game;
  const buzzed = room.lastBuzz;
  const phase = answerPhase(room);
  const buzzedAt = buzzed?.at;
  const bomb = !!buzzed && !!activeEffects(room, buzzed.uid, buzzedAt).bomb;
  const answerLimit = bomb ? 3 : [5, 10, 15, 20, 30].includes(room.answerTimeLimit) ? room.answerTimeLimit : 15;
  const locked = sendingBuzz || !!buzzed;
  const review = phase === 'review';
  const deciding = phase === 'decision';
  const held = locked && !review;
  const preparing = !!syncId && !playing && !held;
  const waiting = players.filter(p => p.readyFor !== syncId);
  const localWaiting = preparing && waiting.some(p => p.uid === me.uid);
  const running = playing && !held && !countdown;
  const trialEnded = !room.paid && room.trialUsed;
  const canBuzz = !trialEnded && !locked && running && ready && !failure && !blocked && playingId === (syncId || 'legacy');
  const [, tick] = useState(0);
  const nowMs = clock.now();
  const effects = activeEffects(room, me.uid, nowMs);
  const generation = room.jokers?.generation ?? 0;
  const timed = [effects.button, effects.audio].some(e => e && Number.isFinite(e.until));
  const silenced = !!effects.audio && !locked;
  useEffect(() => {
    if (!timed) return;
    const timer = setInterval(() => tick(n => n + 1), 150);
    return () => clearInterval(timer);
  }, [timed]);

  useEffect(() => { playRoundRef.current = playRound; }, [playRound]);
  const expiredBuzz = useRef(null);
  useEffect(() => {
    if (phase !== 'answer') { expiredBuzz.current = null; return; }
    function count() {
      const remaining = Math.max(0, answerLimit - (clock.now() - buzzedAt) / 1000);
      setAnswerSeconds(Math.ceil(remaining));
      if (!remaining && host && expiredBuzz.current !== buzzedAt && !playing && !sendingBuzz && !busy) {
        expiredBuzz.current = buzzedAt;
        playRoundRef.current(0, true);
      }
    }
    const timer = setInterval(count, 250);
    count();
    return () => clearInterval(timer);
  }, [answerLimit, buzzedAt, phase, host, clock, playing, sendingBuzz, busy]);

  useEffect(() => {
    function refresh() {
      if (!document.hidden) clock.calibrate();
    }
    refresh();
    const timer = setInterval(refresh, 300000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clock.stop();
      clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [clock]);

  useEffect(() => {
    latest.current = { room, players };
    hold.current = held;
    control.current?.sync();
  }, [room, players, held]);

  useEffect(() => {
    setReady(false);
    setBlocked(false);
    setSilent(false);
    setFailure('');
    setCountdown(0);
    setPlayingId(null);
    if (!videoId) return;
    let active = true;
    let player;
    let timer;
    let startTimer;
    let scheduled;
    let preparingId;
    let alreadyPlayedId;
    let prepareStarted;
    let bufferingSince;
    let failed = false;
    let failedSync;
    let seekAttempts = 0;
    let lastManual = -Infinity;
    let mutedRetry = false;
    let primed = false;
    let mutedForLoad = false;
    let needsTap = false;
    let lastSeek = -Infinity;
    let lastPlay = -Infinity;
    let driftDirection = 0;
    let stableSince;
    let stalledSince;
    let lastPosition;
    let lastAdvance;
    let announced;
    let retryAfter = 0;
    let writing = false;
    let pendingDecision;
    let lastRound = latest.current.room.round ?? 0;
    let startedId;
    let lastCorrection = -Infinity;
    let nextCalibration = 0;
    let ignorePauseUntil = 0;
    let activeGeneration = latest.current.room.jokers?.generation ?? 0;
    let mutedByJoker = false;
    let restoreSound = false;
    function jokerMute(value) {
      if (value) {
        if (!mutedByJoker) restoreSound = !player.isMuted() || mutedForLoad;
        mutedByJoker = true;
        if (!player.isMuted()) player.mute();
      } else if (mutedByJoker) {
        mutedByJoker = false;
        if (restoreSound && !mutedRetry && !mutedForLoad) player.unMute();
      }
    }
    const memberRef = doc(roomRef, 'participants', me.uid);
    const container = mount.current;
    const timeout = setTimeout(() => {
      if (active && !control.current) failPlayback('Le lecteur met trop de temps à charger.');
    }, 15000);
    function announce(readyFor, stalledFor = '') {
      const key = readyFor + ':' + stalledFor;
      if (key === announced || performance.now() < retryAfter) return;
      announced = key;
      updateDoc(memberRef, { readyFor, stalledFor }).catch(() => {
        if (active && announced === key) {
          announced = null;
          retryAfter = performance.now() + 3000;
          report('Connexion au salon interrompue. Vérifie ton réseau.');
        }
      });
    }
    function command(values) {
      if (!host || writing || !active) return;
      writing = true;
      updateDoc(roomRef, values).catch(() => {
        if (active) report('La commande YouTube n’a pas été transmise. Vérifie ta connexion.');
      }).finally(() => {
        writing = false;
        if (!active) return;
        const pending = pendingDecision;
        pendingDecision = undefined;
        const buzz = latest.current.room.lastBuzz;
        if (pending && buzz && pending.at === buzz.at && pending.uid === buzz.uid && pending.round === buzz.round) {
          verify(false);
        } else if (failed) syncFailure();
      });
    }
    function stopAt(time, prepare = false, reviewMode = reviewing(latest.current.room)) {
      const id = prepare ? doc(collection(roomRef, 'participants')).id : '';
      const syncId = reviewMode ? (prepare ? 'review-' + id : REVIEW_PAUSED) : id;
      command({
        playing: false, currentTime: Math.max(0, time || 0), updatedAt: serverTimestamp(),
        syncId,
      });
      return syncId;
    }
    function verify(play) {
      const current = latest.current.room;
      if (!host || !current.lastBuzz) return;
      if (writing) {
        if (!play) pendingDecision = current.lastBuzz;
        return;
      }
      if (failed) {
        if (!play) stopAt(current.currentTime, false, true);
        return;
      }
      if (play) {
        if (current.playing || reviewing(current)) return;
        stopAt(current.currentTime, true, true);
      } else {
        const position = current.playing && scheduled === undefined && startedId
          ? player.getCurrentTime() : current.currentTime;
        pause();
        stopAt(position, false, true);
      }
    }
    function pause() {
      ignorePauseUntil = performance.now() + 450;
      player.pauseVideo();
    }
    function askToPlay(manual = false) {
      if (manual) {
        lastManual = performance.now();
        needsTap = false;
        setBlocked(false);
      }
      const now = performance.now();
      if (needsTap || (!manual && now - lastPlay < 1200)) return;
      lastPlay = now;
      player.playVideo();
    }
    function unmute() {
      if (mutedForLoad) {
        mutedForLoad = false;
        if (!mutedByJoker) player.unMute();
      }
    }
    function promptPlayback() {
      needsTap = true;
      setBlocked(true);
      if (latest.current.room.syncId) announce('', latest.current.room.syncId);
    }
    function retryMuted() {
      mutedRetry = true;
      setSilent(true);
      player.mute();
      askToPlay(true);
    }
    function failPlayback(message) {
      if (failed || !active) return;
      failed = true;
      clearTimeout(timeout);
      cancelStart();
      if (player?.getPlayerState?.() === 1) pause();
      setPlayingId(null);
      setReady(false);
      setFailure(message);
      // Errors may arrive before onReady, or while a DJ command is in flight.
      // Keep listening for a new syncId until the player is retried or replaced.
      control.current = { sync: syncFailure, verify };
      syncFailure();
    }
    function syncFailure() {
      const current = latest.current.room;
      if (!active || current.videoId !== videoId || current.status !== 'open') return;
      if (!host) {
        if (current.syncId) announce('', current.syncId);
        return;
      }
      if (writing || (!current.playing && (!current.syncId || current.syncId === REVIEW_PAUSED))) return;
      // Avoid repeatedly writing the same pause if Firestore rejects it.
      if (failedSync === (current.syncId || 'legacy')) return;
      failedSync = current.syncId || 'legacy';
      // The iframe can report zero after an error. Preserve the last shared position.
      const position = current.playing && startedId === (current.syncId || 'legacy') && lastPosition > 0
        ? lastPosition : current.currentTime;
      stopAt(position);
    }
    function warm(manual = false) {
      if (!player.isMuted()) {
        mutedForLoad = true;
        player.mute();
      }
      askToPlay(manual);
    }
    function seek(target) {
      lastSeek = performance.now();
      driftDirection = 0;
      player.seekTo(target, true);
    }
    function cancelStart() {
      if (scheduled !== undefined) {
        clearTimeout(startTimer);
        scheduled = undefined;
        setCountdown(0);
      }
    }
    // A cued iframe may not have downloaded any media. Wait for actual
    // playback, then pause and align at the requested position before voting.
    function prepare(current, roster, state, now) {
      const id = current.syncId;
      if (preparingId !== id) {
        preparingId = id;
        prepareStarted = now;
        bufferingSince = undefined;
        seekAttempts = 0;
        primed = id === alreadyPlayedId;
        alreadyPlayedId = undefined;
        stableSince = undefined;
        // Keep the cooldown of the DJ's playVideo() from the click handler.
        lastSeek = -Infinity;
        startedId = undefined;
        stalledSince = undefined;
        lastPosition = undefined;
        lastAdvance = now;
        driftDirection = 0;
      }
      if (!clock.calibrated() && now > nextCalibration) {
        nextCalibration = now + 6000;
        clock.calibrate();
      }
      if (document.hidden || needsTap) {
        if (state === 1) pause();
        announce('', needsTap ? id : '');
        return;
      }
      if (state === 3) {
        bufferingSince ??= now;
        if (now - bufferingSince > 20000) {
          failPlayback('Le chargement de la vidéo est bloqué. Relance le lecteur.');
          return;
        }
      } else bufferingSince = undefined;
      if (!primed) {
        if (state === 1) {
          primed = true;
          pause();
        } else if (now - Math.max(prepareStarted, lastManual) > 4500 && state !== 3) {
          promptPlayback();
        } else if (state !== 3) warm();
        return;
      }
      if (state === 1) { pause(); return; }
      if (state !== 2) {
        stableSince = undefined;
        if (announced === id + ':') announce('');
        if (state !== 3) primed = false;
        return;
      }
      const target = current.currentTime || 0;
      // Some mobile players land on a nearby keyframe. Once playback has
      // succeeded, finish alignment during playback instead of seeking forever.
      if (Math.abs(player.getCurrentTime() - target) > DRIFT && seekAttempts < 2) {
        if (now - lastSeek > 1200) {
          seekAttempts++;
          seek(target);
        }
        if (announced === id + ':') announce('');
        stableSince = undefined;
        return;
      }
      stableSince ??= now;
      if (!clock.calibrated() && now - prepareStarted < 5000) return;
      if (now - stableSince < 450 || now - lastSeek < 450) return;
      const duration = player.getDuration();
      const loaded = player.getVideoLoadedFraction() * duration;
      if (duration > 0 && loaded > 0 && loaded < Math.min(duration, target + 2) && now - stableSince < 4000) return;
      announce(id);
      if (host && !writing && roster.every(p => p.readyFor === id)) {
        command({ playing: true, updatedAt: Timestamp.fromMillis(Math.round(clock.now() + 3000)) });
      }
    }

    function sync() {
      if (!active || !control.current) return;
      if (failed) { syncFailure(); return; }
      const { room: current, players: roster } = latest.current;
      if (current.videoId !== videoId) return;
      const state = player.getPlayerState();
      const now = performance.now();
      const time = player.getCurrentTime() || 0;
      const id = current.syncId;
      const nextGeneration = current.jokers?.generation ?? 0;
      if (!current.paid && current.trialUsed) {
        cancelStart();
        setPlayingId(null);
        if (state === 1 || state === 3) pause();
        return;
      }
      if (activeGeneration !== nextGeneration || lastRound !== (current.round ?? 0)) {
        activeGeneration = nextGeneration;
        lastRound = current.round ?? 0;
        // A remote score reset stops playback. Don't interpret a still-playing
        // iframe as a manual click on YouTube's start button.
        if (!current.playing && !id) {
          pause();
          if (current.currentTime === 0 && time > DRIFT) seek(0);
        }
      }
      if (hold.current || !current.playing) {
        setPlayingId(null);
        cancelStart();
        if (hold.current) {
          if (state === 1 || state === 3) pause();
          if (host && current.lastBuzz && !writing && (current.playing || (id && id !== REVIEW_PAUSED))) {
            stopAt(time, false, false);
          }
          return;
        }
        if (id) { prepare(current, roster, state, now); return; }
        preparingId = undefined;
        startedId = undefined;
        if (state === 1) {
          if (host && !writing && now > ignorePauseUntil) alreadyPlayedId = stopAt(time, true);
          pause();
        }
        if (!host && state === 2 && Math.abs(time - current.currentTime) > DRIFT && now - lastSeek > SEEK_COOLDOWN) seek(current.currentTime);
        return;
      }
      const stamp = current.updatedAt?.toMillis?.();
      if (!Number.isFinite(stamp)) return;
      const remaining = stamp - clock.now();
      if (host && id && !writing && roster.some(p => p.stalledFor === id || (remaining > 0 && p.readyFor !== id))) {
        stopAt(remaining > 0 ? current.currentTime : time, true);
        return;
      }
      if (remaining > 0 && startedId !== id) {
        if (id && (document.hidden || needsTap || state === 3)) {
          announce('', id);
          return;
        }
        if (state === 1) pause();
        if (scheduled !== stamp) {
          cancelStart();
          scheduled = stamp;
          startTimer = setTimeout(sync, remaining + 1);
        }
        setCountdown(Math.ceil(remaining / 1000));
        return;
      }
      cancelStart();
      const target = current.currentTime + Math.max(0, -remaining) / 1000;
      const duration = player.getDuration();
      if (state === 0 && duration && target >= duration - DRIFT) {
        if (host) stopAt(0);
        return;
      }
      if (startedId !== (id || 'legacy')) {
        startedId = id || 'legacy';
        lastAdvance = now;
        lastPlay = -Infinity;
        lastPosition = time;
        lastCorrection = now;
        lastSeek = -Infinity;
        stalledSince = undefined;
        if (!mutedRetry) unmute();
        if (Math.abs(time - target) > DRIFT && state !== 3) seek(target);
        askToPlay();
        return;
      }
      if (time !== lastPosition) { lastAdvance = now; lastPosition = time; }
      const stalled = state === 3 || state !== 1 || now - lastAdvance > 800 || needsTap;
      if (stalled) {
        setPlayingId(null);
        stalledSince ??= now;
        if (state !== 3 && state !== 1 && !needsTap && now - stalledSince > 1800) {
          // Some embedded browsers never fire onAutoplayBlocked.
          if (!mutedRetry) {
            stalledSince = now;
            retryMuted();
            return;
          }
          promptPlayback();
        }
        if (id && now - stalledSince > 2000) {
          if (host) stopAt(time, true);
          else announce('', id);
        } else if (state !== 3 && state !== 1) askToPlay();
        return;
      }
      stalledSince = undefined;
      setPlayingId(id || 'legacy');
      const gap = Math.abs(target - time);
      if (host) {
        if (gap > 0.45 || now - lastCorrection > 6000) {
          lastCorrection = now;
          command({ currentTime: time, updatedAt: Timestamp.fromMillis(Math.round(clock.now())) });
        }
        return;
      }
      const direction = gap > DRIFT ? Math.sign(target - time) : 0;
      if (now - lastSeek > SEEK_COOLDOWN && (gap > 1 || (direction && direction === driftDirection))) {
        seek(Math.min(target, duration || target));
      } else driftDirection = direction;
    }
    function toggle() {
      if (hold.current) return;
      const current = latest.current.room;
      if ((!host || needsTap || (mutedRetry && current.playing && scheduled === undefined)) && (current.syncId || current.playing)) {
        if (!current.playing) {
          primed = false;
          stableSince = bufferingSince = undefined;
          prepareStarted = performance.now();
          announce('');
        }
        mutedForLoad = false;
        mutedRetry = false;
        setSilent(false);
        if (!mutedByJoker) player.unMute();
        lastSeek = -Infinity;
        driftDirection = 0;
        askToPlay(true);
        if (current.playing) sync();
      } else if (host) {
        if (current.playing || current.syncId) {
          pause();
          const inPlayback = current.playing && scheduled === undefined;
          stopAt(inPlayback ? player.getCurrentTime() : current.currentTime, false, reviewing(current));
        } else {
          const state = player.getPlayerState();
          const time = state === -1 || state === 5 ? current.currentTime : player.getCurrentTime();
          stopAt(state === 0 ? 0 : time, true);
          warm(true);
        }
      }
    }
    loadYouTube().then(() => {
      if (!active || failed) return;
      const element = document.createElement('div');
      container.replaceChildren(element);
      player = new window.YT.Player(element, {
        width: '100%', height: '100%', videoId,
        playerVars: { playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: () => {
            if (!active || failed) return;
            clearTimeout(timeout);
            setFailure('');
            control.current = { sync, toggle, verify, jokerMute };
            setReady(true);
            sync();
            timer = setInterval(sync, POLL);
            document.addEventListener('visibilitychange', sync);
          },
          onStateChange: ({ data }) => {
            if (!active || !control.current) return;
            const current = latest.current.room;
            if (data !== 1) setPlayingId(null);
            if (failed) {
              if (data === 1) pause();
              return;
            }
            if (data === 1) {
              setBlocked(false);
              needsTap = false;
              if (current.playing) setSilent(mutedRetry || (!mutedByJoker && !host && player.isMuted()));
            }
            if (hold.current && (data === 1 || data === 3)) { pause(); return; }
            if (host && current.playing && startedId && !hold.current && !writing) {
              if (data === 2 && performance.now() > ignorePauseUntil) { stopAt(player.getCurrentTime()); return; }
              if (data === 0) { stopAt(0); return; }
            }
            if (data === 1) sync();
          },
          onAutoplayBlocked: () => {
            if (!active || failed || hold.current) return;
            if (!latest.current.room.playing && !latest.current.room.syncId) return;
            if (latest.current.room.playing && !mutedRetry && scheduled === undefined) {
              retryMuted();
            } else promptPlayback();
          },
          onError: ({ data }) => {
            if (!active) return;
            failPlayback(youtubeErrorMessage(data));
          },
        },
      });
    }).catch(() => failPlayback('YouTube est inaccessible.'));
    return () => {
      active = false;
      clearTimeout(timeout);
      clearTimeout(startTimer);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      control.current = null;
      player?.destroy?.();
    };
  }, [videoId, roomRef, me, host, attempt, report, clock]);

  useEffect(() => {
    if (ready) control.current?.jokerMute?.(silenced);
  }, [ready, silenced, playingId]);

  function buzz() {
    if (busy || hold.current || !canBuzz || room.updatedAt?.toMillis?.() > clock.now()) return;
    hold.current = true;
    try {
      if (!buzzAudio.current) {
        buzzAudio.current = new Audio('/buzzlive-buzzer.mp3');
        buzzAudio.current.preload = 'auto';
        buzzAudio.current.volume = 0.62;
      }
      buzzAudio.current.currentTime = 0;
      buzzAudio.current.play().catch(() => {});
    } catch {}
    onBuzz();
    control.current?.sync();
  }
  const activate = ready && !failure && !held && ((blocked && (playing || preparing)) || (!host && localWaiting));
  const playbackHint = !ready ? 'Le lecteur YouTube se prépare'
    : activate ? 'Autoriser la lecture sur cet appareil pour rejoindre les autres'
    : running && silent ? 'Rétablir le son de la vidéo sur ton appareil'
    : !host ? running ? 'Resynchroniser ta vidéo avec celle du DJ' : 'Le DJ contrôle la lecture'
    : preparing || countdown ? 'Annuler le départ pour tout le salon'
    : playing ? 'Mettre la vidéo en pause pour tout le salon' : 'Préparer les lecteurs puis démarrer ensemble';
  const status = trialEnded ? 'Essai terminé' : failure ? 'Lecture bloquée' : deciding ? 'Décision du DJ' : held ? 'Réponse en cours' : countdown ? 'Départ dans ' + countdown + '…'
    : running && !playingId && !activate ? 'Chargement…'
    : activate ? (blocked ? 'Action requise' : 'Préparation…') : running && silent ? 'Vidéo sans son'
    : preparing ? (waiting.length ? 'En attente de ' + waiting.map(p => p.name).join(', ') : 'Lecteurs prêts')
    : review ? 'Vérification en cours' : playing ? 'En lecture' : videoId ? 'En pause' : 'En attente du DJ';
  return <>
    <div className="bt-player">
      <div ref={mount} />
      {(!videoId || failure) && <div className="bt-empty">
        <Play fill="currentColor" />
        <strong>{failure || (host ? 'Ajoute une vidéo YouTube' : 'Le DJ prépare le premier extrait')}</strong>
        {failure && <button data-tip="Recharger le lecteur YouTube sur ton appareil" onClick={() => setAttempt(n => n + 1)}><RotateCw /> Réessayer</button>}
      </div>}
    </div>
    <div className="bt-playback">
      {canBuzz && (effects.button || effects.audio || effects.bomb) ?
        <span className="bt-penalties">{Object.values(effects).map(e => <b key={e.id} data-tip={JOKERS[e.kind].name + ' · ' + JOKERS[e.kind].text}>
          {JOKERS[e.kind].icon} {Number.isFinite(e.until) ? Math.ceil((e.until - nowMs) / 1000) + ' s' : e.kind === 'bomb' ? '3 s' : '×5'}
        </b>)}</span> : <span role="status" title={status}>{status}</span>}
      {deciding && host && <button data-tip="Continuer à écouter pour vérifier la réponse" disabled={busy || !ready || !!failure} onClick={() => control.current?.verify(true)}><Play /> Continuer</button>}
      {trialEnded && host && <button className="bt-activate" onClick={onUnlock}>Débloquer · 4,99 €</button>}
      {!trialEnded && !held && !failure && <button data-tip={playbackHint} className={activate || (silent && running) ? 'bt-activate' : ''} disabled={!ready || (!host && !activate && !running)} onClick={() => control.current?.toggle()}>
        {activate ? <><Play /> Activer YouTube</> : running && silent ? <><Volume2 /> Son</> : host ? preparing || countdown ? 'Annuler' : playing ? <><Pause /> Pause</> : <><Play /> Lancer</>
          : running ? <><RotateCw /> Recaler</> : preparing && !waiting.some(p => p.uid === me.uid) ? 'Prêt' : 'Joueur'}
      </button>}
    </div>
    {locked ? <div className={'bt-answer' + (review && host ? ' bt-review' : '')}>
      <strong role="status"><Zap />
        <span>{sendingBuzz ? 'Buzz envoyé…' : (buzzed.uid === me.uid ? 'Tu as buzzé !' : buzzed.name + ' a buzzé !')}
          {!sendingBuzz && <small className="bt-answer-timer">{review ? 'Vérification en vidéo' : deciding ? 'Décision du DJ' :
            <>{bomb && '💣 '}{answerSeconds} s pour répondre</>}</small>}
        </span>
      </strong>
      {host && !sendingBuzz && <div className="bt-row">
        {deciding ? <Fragment key="decision">
          <button data-tip={'Donner 2 points à ' + buzzed.name + ' et reprendre la partie'} disabled={busy} onClick={() => playRound(2)}>+2 points</button>
          <button data-tip={'Donner 1 point à ' + buzzed.name + ' et reprendre la partie'} disabled={busy} onClick={() => playRound(1)}>+1 point</button>
          <button data-tip="Reprendre la partie sans donner de point" disabled={busy} onClick={() => playRound(0)}>Passer</button>
        </Fragment> : review ? <button data-tip="Arrêter la vérification pour choisir les points" disabled={busy} onClick={() => control.current?.verify(false)}><Check /> Décider</button>
          : <>
            <button data-tip="Écouter la suite de la vidéo avant de décider" disabled={busy || playing || !ready || !!failure} onClick={() => control.current?.verify(true)}><Play /> Vérifier en vidéo</button>
            <button data-tip="Choisir les points sans relancer la vidéo" disabled={busy || playing} onClick={() => control.current?.verify(false)}><Check /> Réponse vérifiée</button>
          </>}
      </div>}
    </div> : canBuzz && <JokerBuzzer key={generation + ':' + syncId}
      effect={effects.button} busy={busy} onBuzz={buzz} clock={clock} />}
  </>;
}
