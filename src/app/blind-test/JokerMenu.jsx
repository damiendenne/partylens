import { useEffect, useRef, useState } from 'react';
import { Layers, Shield, Users, X } from 'lucide-react';
import { JOKERS } from './jokers';

export async function jokerRequest(game, generation, action, options = {}) {
  const token = await game.auth.currentUser?.getIdToken();
  if (!token) throw new Error('Session expirée. Rejoins le salon.');
  const response = await fetch('/api/blind-test/jokers', {
    method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
    body: JSON.stringify({ roomId: game.ref.id, sessionId: game.me.sessionId, generation, action, ...options }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Impossible de jouer ce joker.');
  return result;
}

export function useJokers(game, room, players, clock, report) {
  const [picked, setPicked] = useState(null);
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const generation = room.jokers?.generation ?? 0;
  const [deal, setDeal] = useState(null);
  const [retry, setRetry] = useState(0);
  const [confirm, setConfirm] = useState(null);
  const [started, setStarted] = useState(false);
  const dialog = useRef(null);
  const uid = game.me.uid;
  const hand = deal?.generation === generation ? deal.cards : null;
  const spent = new Set(room.jokers?.events.filter(e => e.by === uid).map(e => e.kind));
  const stamp = room.updatedAt?.toMillis?.();
  const canPlay = room.paid && room.playing && !room.lastBuzz;
  const available = canPlay && started && players.length > 1 && !pending;
  const cancel = () => setPicked(null);
  useEffect(() => { setPicked(null); setConfirm(null); }, [generation, room.syncId, canPlay]);
  function openMenu(kind = null) {
    cancel();
    setConfirm(kind);
    dialog.current?.showModal();
  }
  async function play(kind, target) {
    if (!available || sending.current || !hand?.includes(kind) || spent.has(kind)) return;
    sending.current = true;
    setPending(true);
    cancel();
    try { await jokerRequest(game, generation, 'play', { kind, target, syncId: room.syncId }); }
    catch (error) { report(error.message); }
    finally { sending.current = false; setPending(false); }
  }
  function playOn(kind, target) {
    if (kind === 'mirror' || JOKERS[kind].group) openMenu(kind);
    else play(kind, target);
  }
  useEffect(() => {
    if (!room.paid) return;
    let active = true;
    setDeal(null);
    jokerRequest(game, generation, 'deal')
      .then(result => { if (active) setDeal({ generation, cards: result.cards }); })
      .catch(() => { if (active) setDeal({ generation, cards: [] }); });
    return () => { active = false; };
  }, [game, room.paid, generation, retry]);
  useEffect(() => {
    if (!canPlay) { setStarted(false); return; }
    const delay = stamp - clock.now();
    if (!(delay > 0)) { setStarted(true); return; }
    setStarted(false);
    const timer = setTimeout(() => setStarted(true), delay + 40);
    return () => clearTimeout(timer);
  }, [stamp, canPlay, clock]);
  useEffect(() => {
    if (!picked) return;
    function escape(event) { if (event.key === 'Escape') setPicked(null); }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [picked, setPicked]);
  return { generation, hand, spent, available, playOn, play, openMenu, dialog,
    confirm, setConfirm, picked, setPicked, cancel, setRetry };
}

export function WebcamJokers({ player, actions }) {
  const { hand, spent, available, playOn, openMenu } = actions;
  if (!hand) return null;
  if (!hand.length) return <button className="bt-joker-retry" aria-label="Réessayer le tirage des jokers" onClick={() => openMenu()}>↻</button>;
  return <div className="bt-joker-rail" role="group" aria-label={'Mes jokers · ' + player.name}>
    {hand.map(kind => {
      const card = JOKERS[kind];
      const used = spent.has(kind);
      const target = card.group ? 'Tous les adversaires' : kind === 'mirror' ? 'Me protéger' : 'Viser ' + player.name;
      const label = card.name + ' · ' + (used ? 'Déjà utilisé' : target);
      return <button type="button" key={kind} aria-label={label} data-tip={label + ' · ' + card.text}
        disabled={!available || used} data-used={used} onClick={() => playOn(kind, player.uid)}>
        <i aria-hidden="true">{card.icon}</i>
        {!used && (card.group ? <Users aria-hidden="true" /> : kind === 'mirror' && <Shield aria-hidden="true" />)}
      </button>;
    })}
  </div>;
}

export default function JokerMenu({ game, room, players, actions, clock }) {
  const { generation, hand, spent, available, play, openMenu, dialog,
    confirm, setConfirm, picked, setPicked, cancel, setRetry } = actions;
  const [notice, setNotice] = useState('');
  const previousGeneration = useRef(generation);
  const latest = room.jokers?.events.at(-1);
  const shield = room.jokers?.mirrors.includes(game.me.uid);
  const names = useRef(players);
  names.current = players;
  useEffect(() => {
    setNotice('');
    if (previousGeneration.current !== generation) {
      previousGeneration.current = generation;
      dialog.current?.close();
      setNotice('🃏 Scores à zéro · 3 nouveaux jokers !');
      const timer = setTimeout(() => setNotice(''), 3200);
      return () => clearTimeout(timer);
    }
    if (!latest || clock.now() - latest.at > 3500) return;
    const name = id => names.current.find(p => p.uid === id)?.name || 'Joueur';
    const card = JOKERS[latest.kind];
    const target = card.group ? 'Tous les adversaires' : latest.kind === 'mirror' ? '' : name(latest.targets[0]);
    const bounce = latest.reflected.length ? ' · 🪞 Renvoi de ' + latest.reflected.map(name).join(', ') : '';
    setNotice(card.icon + ' ' + name(latest.by) + ' · ' + card.name + (target ? ' → ' + target : '') + bounce);
    const timer = setTimeout(() => setNotice(''), 3200);
    return () => clearTimeout(timer);
  }, [generation, latest?.id, clock, dialog]); // eslint-disable-line react-hooks/exhaustive-deps
  function select(kind) {
    if (kind === 'mirror' || JOKERS[kind].group) { setConfirm(kind); return; }
    dialog.current.close();
    setPicked(kind);
    if (window.matchMedia('(orientation: portrait) and (max-width:760px)').matches)
      document.querySelector('.bt-feeds')?.scrollIntoView({ block: 'center' });
  }
  return <>
    <button className="bt-hand" data-tip="Voir tes trois jokers et découvrir leurs effets" aria-label={'Mes jokers, ' + (3 - spent.size) + ' sur 3'} onClick={() => openMenu()}>
      <Layers /><b>Jokers</b>{shield && '🪞'}<i>{3 - spent.size}</i></button>
    <dialog className="bt-jokers" ref={dialog} aria-label="Mes jokers" onClick={e => {
      if (e.target === dialog.current) dialog.current.close();
    }}>
      <section>
        <div className="bt-between"><h2>Mes jokers · {3 - spent.size}/3</h2>
          <button aria-label="Fermer" onClick={() => dialog.current.close()}><X /></button></div>
        {!hand ? <p>Tirage en cours…</p> : !hand.length ?
          <button onClick={() => setRetry(n => n + 1)}>Tirage indisponible · Réessayer</button> : <>
          <p>{spent.size === 3 ? 'Le DJ redistribue les jokers en remettant les scores à zéro.' :
            players.length < 2 ? 'En attente d’un adversaire.' : !available ? 'Joue tes cartes pendant la lecture.' :
              'Touche un joker à droite de la webcam adverse ou choisis une carte ici.'}</p>
          {hand.map(kind => {
            const card = JOKERS[kind];
            return <button key={kind} className="bt-card-choice" data-tip={card.name + ' · ' + card.text} aria-pressed={confirm === kind}
              disabled={!available || spent.has(kind)} onClick={() => select(kind)}>
              <i>{card.icon}</i><span><b>{card.name}</b><small>{card.text}</small></span>
              <em>{spent.has(kind) ? 'Utilisé' : card.group ? 'Tous' : kind === 'mirror' ? 'Moi' : 'Cibler'}</em>
            </button>;
          })}
          {confirm && <button className="bt-primary" disabled={!available} onClick={() => {
            dialog.current.close(); play(confirm);
          }}>{confirm === 'mirror' ? 'Activer mon miroir' : 'Lancer sur tous mes adversaires'}</button>}
        </>}
      </section>
    </dialog>
    {picked ? <div className="bt-joker-toast bt-target-hint" role="status">{JOKERS[picked].icon} Choisis une webcam
      <button onClick={cancel}>Annuler</button></div> :
      notice && <div className="bt-joker-toast" role="status">{notice}</div>}
  </>;
}
