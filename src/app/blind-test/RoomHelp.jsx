import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleHelp } from 'lucide-react';

// Keep the tooltip in the current fullscreen element or modal top layer.
export function ButtonHints() {
  const marker = useRef(null);
  useEffect(() => {
    const root = marker.current.closest('main');
    const tip = document.createElement('div');
    tip.className = 'bt-hint';
    tip.id = 'bt-hint';
    tip.setAttribute('role', 'tooltip');
    let active, timer, observer;
    let tabbing = false;
    function hide() {
      clearTimeout(timer);
      observer?.disconnect();
      if (active?.getAttribute('aria-describedby') === tip.id) active.removeAttribute('aria-describedby');
      tip.remove();
      active = null;
    }
    function show(event) {
      if (event.pointerType === 'touch') return;
      const el = event.target.closest('button, a[href], select, input[type="range"], [data-tip]');
      if (!el || el === active || (event.type === 'focusin' && !tabbing)) return;
      hide();
      active = el;
      timer = setTimeout(() => {
        if (!el.isConnected || el.closest('dialog:not([open])')) return hide();
        const text = el.dataset.tip || el.getAttribute('aria-label') || el.textContent.trim();
        if (!text) return hide();
        tip.textContent = text;
        (el.closest('dialog[open], .bt-room') || root).append(tip);
        if (!el.hasAttribute('aria-describedby')) el.setAttribute('aria-describedby', tip.id);
        const box = el.getBoundingClientRect();
        const x = box.left + (box.width - tip.offsetWidth) / 2;
        const above = box.top - tip.offsetHeight - 9;
        tip.style.left = Math.max(6, Math.min(x, innerWidth - tip.offsetWidth - 6)) + 'px';
        tip.style.top = (above >= 6 ? above : Math.min(box.bottom + 9, innerHeight - tip.offsetHeight - 6)) + 'px';
        observer = new MutationObserver(() => {
          if (!el.isConnected || el.closest('dialog:not([open])') ||
              text !== (el.dataset.tip || el.getAttribute('aria-label') || el.textContent.trim())) hide();
        });
        observer.observe(root, { subtree: true, childList: true, characterData: true,
          attributes: true, attributeFilter: ['open', 'aria-label', 'data-tip'] });
      }, event.type === 'focusin' ? 0 : 280);
    }
    function leave(event) {
      if (active?.contains(event.target) && (!(event.relatedTarget instanceof Node) || !active.contains(event.relatedTarget))) hide();
    }
    function key(event) {
      tabbing = event.key === 'Tab';
      if (event.key === 'Escape') hide();
    }
    function reset() { tabbing = false; hide(); }
    const listeners = { pointerover: show, focusin: show, pointerout: leave, focusout: leave, pointerdown: reset, keydown: key };
    for (const [type, fn] of Object.entries(listeners)) root.addEventListener(type, fn, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('blur', hide);
    return () => {
      hide();
      for (const [type, fn] of Object.entries(listeners)) root.removeEventListener(type, fn, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('blur', hide);
    };
  }, []);
  return <i hidden ref={marker} />;
}

function tourSteps(host, paid, canExpand) {
  return [
    ['.bt-feeds', 'Les webcams sont ici', 'Repère ton pseudo avec la mention « toi ». Autorise la caméra et le micro dans ton navigateur. Caméra coupée, tes initiales restent visibles.'],
    ['.bt-ranking', 'Le classement en direct', paid
      ? 'Les points apparaissent à côté de chaque pseudo. La couronne indique la première place. Pendant le chargement, vérifie qui est prêt.'
      : 'Ici, tu vois ton pseudo. Tu testes une manche en solo. Dans le salon complet, les scores de tous les joueurs s’affichent en direct.'],
    ['.bt-cameras .bt-row', 'Ton micro et ta caméra', 'Le micro est coupé à ton arrivée. Active-le pour répondre à voix haute. Le bouton caméra te permet de masquer ou de rétablir ton image.'],
    paid && ['.bt-volume-control|.bt-feeds', 'Le son des autres joueurs', 'Dès qu’un ami arrive, règle sa voix avec le curseur sur sa vignette. Ce réglage ne change que ce que tu entends. Si besoin, utilise le haut-parleur ou la flèche de reconnexion.'],
    paid && ['.bt-invite-friends', 'Inviter des amis', 'Partage le code à six chiffres, le QR code ou le lien par WhatsApp. Le salon accueille six personnes en comptant le DJ. Les invités jouent gratuitement.'],
    !paid && ['.bt-invite', 'Ton essai gratuit', 'Essaie le buzzer sur une vidéo YouTube. Débloquer ce salon coûte 4,99 € en une fois pour le DJ. Tu pourras alors inviter cinq amis et changer de vidéo.'],
    host && paid && ['.bt-change-video', 'Choisir une vidéo', 'Colle un lien YouTube puis clique sur « Charger ». La vidéo remplace celle en cours. Si YouTube refuse la lecture intégrée, essaie un autre lien.'],
    host && paid && ['.bt-open-queue', 'Préparer les manches', 'Ajoute jusqu’à 30 liens dans la file. Choisis « Charger » à côté d’une vidéo, puis « Lancer » dans le salon.'],
    ['.bt-player', 'La vidéo partagée', host
      ? 'Tout le monde regarde le même extrait. Utilise les commandes du salon pour lancer la vidéo ou la mettre en pause pour tous.'
      : 'Le DJ choisit la vidéo et contrôle la lecture. Reste sur cet écran pendant le chargement pour que ton lecteur se prépare.'],
    ['.bt-playback', 'Démarrer ensemble', host
      ? 'Clique sur « Lancer ». Le décompte démarre quand les lecteurs sont prêts. « Annuler » interrompt la préparation et « Pause » arrête la lecture.'
      : 'Si « Activer YouTube » apparaît, touche-le pour autoriser la lecture. Utilise « Son » pour rétablir le son ou « Recaler » si ton extrait est décalé.'],
    host && ['.bt-answer-limit', 'Le temps de réponse', 'Choisis de 5 à 30 secondes avant le buzz. Le chrono s’arrête dès que tu vérifies la réponse. Sans intervention de ta part, à zéro, ' + (paid ? 'la vidéo reprend sans attribuer de point.' : 'l’essai se termine.')],
    ['.bt-room > .bt-buzz|.bt-playback', 'Buzzer au bon moment', 'Le bouton rouge apparaît pendant la lecture. Appuie dès que tu reconnais le morceau. Le premier buzz met la vidéo en pause. Donne ta réponse au micro.', 'buzz'],
    host && ['.bt-answer|.bt-playback', 'Vérifier la réponse', 'Choisis « Vérifier en vidéo » pour écouter la suite, puis « Décider ». Si tu connais la réponse, clique directement sur « Réponse vérifiée ».'],
    host && paid && ['.bt-answer|.bt-ranking', 'Attribuer les points', 'Accorde 1 ou 2 points au joueur qui a buzzé, ou choisis « Passer » pour ne rien attribuer. La vidéo reprend pour tout le monde.', 'points'],
    !host && ['.bt-answer|.bt-ranking', 'Après ton buzz', 'Réponds avant la fin du décompte. Le DJ vérifie ta proposition et accorde 1 ou 2 points, ou passe. Attends que la vidéo reparte pour buzzer à nouveau.'],
    paid && ['.bt-hand', 'Tes trois jokers', 'Ouvre « Jokers » pour lire les effets de tes trois cartes tirées au sort. Tu peux les utiliser pendant la lecture. Elles reviennent quand le DJ remet les scores à zéro.'],
    paid && ['.bt-joker-rail|.bt-feeds', 'Choisir ta cible', 'Touche un joker à droite de la webcam adverse. Une fois joué, il est grisé partout. Miroir te protège. Chaos total et Black-out visent tous tes adversaires.'],
    paid && ['.bt-reactions|.bt-feeds', 'Réagir en direct', 'Sur grand écran, clique sur un emoji dans la barre du salon. Ta réaction apparaît quelques secondes sur ta webcam.'],
    host && paid && ['.bt-kick|.bt-ranking', 'Gérer les participants', 'Pour exclure un joueur, utilise la silhouette avec une croix à côté de son score. Attention, il quitte immédiatement le salon.'],
    host && paid && ['.bt-show-podium', 'Le podium', 'Ouvre le trophée pour voir les résultats. « Partager les résultats » ouvre les options de partage ou copie le classement.'],
    host && paid && ['.bt-reset-scores', 'Rejouer dans le même salon', 'La flèche circulaire remet les scores à zéro, arrête les effets et redonne trois jokers à chacun. Le salon reste ouvert.'],
    canExpand && ['.bt-expand', 'Le plein écran', 'Agrandis le salon avec ce bouton. Clique à nouveau pour revenir à l’affichage normal. Sur téléphone, essaie aussi le mode paysage.'],
    ['.bt-exit', host ? 'Fermer le salon' : 'Quitter le salon', host
      ? 'Si tu confirmes la fermeture, la partie se termine pour tous.' + (paid ? ' Si tu fermes seulement l’onglet, tu peux reprendre le salon sur ce navigateur pendant les 24 h suivant le paiement.' : '')
      : 'Clique ici pour partir. Le salon reste ouvert pour les autres joueurs. Tu peux le rejoindre avec le même code tant qu’il est ouvert.'],
    ['.bt-help', 'À toi de jouer !', 'Le bouton « ? » relance cette visite à tout moment. Sur ordinateur, laisse la souris sur une commande pour afficher son explication.'],
  ].filter(Boolean);
}

// Highlight a live control, falling back to its section before it appears.
function positionGuide(dialog, selector) {
  const root = dialog.closest('.bt-room');
  const card = dialog.querySelector('.bt-guide-card');
  const ring = dialog.querySelector('.bt-guide-ring');
  let frame;
  let current;
  let viewport;
  function place() {
    const target = selector.split('|').map(s => root.querySelector(s)).find(el => el?.offsetWidth) || root;
    const { width, height, left, top } = dialog.getBoundingClientRect();
    const pad = 10;
    if (current !== target || viewport !== width + ':' + height) {
      current = target;
      viewport = width + ':' + height;
      // On phones leave the other half of the viewport free for the explanation.
      const block = height > width && width <= 760 ? 'start' : 'center';
      target.scrollIntoView({ block, inline: 'nearest', behavior: 'instant' });
    }
    const box = target.getBoundingClientRect();
    const x = Math.max(4, box.left - left - 4);
    const y = Math.max(4, box.top - top - 4);
    const right = Math.min(width - 4, box.right - left + 4);
    let bottom = Math.min(height - 4, box.bottom - top + 4);
    const sideSpace = Math.floor(width - right - 25);
    const narrow = sideSpace >= 165 && sideSpace < 390 && target.matches('.bt-player');
    card.style.width = narrow ? sideSpace + 'px' : '';
    card.classList.toggle('bt-guide-narrow', narrow);
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const clamp = (n, max) => Math.max(pad, Math.min(n, max - pad));
    let cx = clamp((x + right - w) / 2, width - w);
    let cy = clamp((y + bottom - h) / 2, height - h);
    if (bottom + h + 24 <= height) cy = bottom + 14;
    else if (y >= h + 24) cy = y - h - 14;
    else if (right + w + 24 <= width) cx = right + 14;
    else if (x >= w + 24) cx = x - w - 14;
    else {
      cy = y > height - bottom ? pad : height - h - pad;
      if (cy > y + 40) bottom = Math.min(bottom, cy - 10);
    }
    Object.assign(ring.style, { left: x + 'px', top: y + 'px', width: Math.max(0, right - x) + 'px', height: Math.max(0, bottom - y) + 'px' });
    Object.assign(card.style, { left: cx + 'px', top: cy + 'px' });
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(place);
  }
  const size = new ResizeObserver(schedule);
  size.observe(root);
  size.observe(card);
  size.observe(dialog);
  const changes = new MutationObserver(schedule);
  changes.observe(root, { subtree: true, childList: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, true);
  window.visualViewport?.addEventListener('resize', schedule);
  place();
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    changes.disconnect();
    window.removeEventListener('resize', schedule);
    window.removeEventListener('scroll', schedule, true);
    window.visualViewport?.removeEventListener('resize', schedule);
  };
}

function Guide({ host, paid, canExpand, finish }) {
  const modal = useRef(null);
  const [index, setIndex] = useState(0);
  const steps = tourSteps(host, paid, canExpand);
  const last = index >= steps.length - 1;
  const [selector, title, body, sample] = steps[Math.min(index, steps.length - 1)];
  const next = () => last ? finish() : setIndex(n => n + 1);
  const back = () => setIndex(n => Math.max(0, n - 1));
  useLayoutEffect(() => {
    const dialog = modal.current;
    const start = window.scrollY;
    dialog.showModal();
    dialog.querySelector('.bt-guide-next').focus({ preventScroll: true });
    return () => {
      dialog.close();
      window.scrollTo({ top: start, behavior: 'instant' });
    };
  }, []);
  useLayoutEffect(() => {
    const dialog = modal.current;
    dialog.querySelector('.bt-guide-card').scrollTop = 0;
    return positionGuide(dialog, selector);
  }, [selector, index]);
  return <dialog ref={modal} className="bt-guide" aria-labelledby="bt-guide-title" aria-describedby="bt-guide-copy"
    onCancel={event => { event.preventDefault(); finish(); }}
    onKeyDown={event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        if (event.key === 'ArrowRight') next(); else back();
      }
    }}>
    <div className="bt-guide-ring" aria-hidden="true" />
    <section className="bt-guide-card">
      <div className="bt-guide-meta">
        <b>{host ? 'Guide du DJ' : 'Guide du joueur'} · {index + 1}/{steps.length}</b>
        <button data-tip="Fermer le tutoriel" onClick={finish}>Passer</button>
      </div>
      <div className="bt-guide-progress"><i style={{ width: (index + 1) * 100 / steps.length + '%' }} /></div>
      <div key={title} aria-live="polite" aria-atomic="true" className="bt-guide-step">
        <h2 id="bt-guide-title">{title}</h2>
        <p id="bt-guide-copy">{body}</p>
        {sample === 'buzz' && <div className="bt-example" aria-hidden="true"><i /> Buzzer !</div>}
        {sample === 'points' && <div className="bt-example" aria-hidden="true">+2 points　 +1 point　 Passer</div>}
      </div>
      <div className="bt-guide-nav">
        <button disabled={!index} onClick={back} data-tip="Revenir à l’étape précédente"><ArrowLeft /> Précédent</button>
        <button className="bt-guide-next" autoFocus onClick={next} data-tip={last ? 'Fermer le tutoriel' : 'Voir l’étape suivante'}>
          {last ? <>Terminer <Check /></> : <>Suivant <ArrowRight /></>}
        </button>
      </div>
    </section>
  </dialog>;
}

export default function RoomHelp({ host, paid, canExpand, blocked, onReplay }) {
  const [open, setOpen] = useState(true);
  return <>
    <button className="bt-help" aria-label="Revoir le tutoriel du salon" onClick={() => {
      onReplay();
      setOpen(true);
    }}><CircleHelp /></button>
    {open && !blocked && <Guide host={host} paid={paid} canExpand={canExpand} finish={() => setOpen(false)} />}
  </>;
}
