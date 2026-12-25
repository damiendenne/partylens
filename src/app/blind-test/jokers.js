export const JOKERS = {
  freeze: { icon: '❄️', name: 'Congélateur', seconds: 5, text: 'Bloque le buzzer pendant 5 secondes.' },
  slow: { icon: '🐌', name: 'Escargot', seconds: 10, text: 'Retarde le buzz de 2 secondes pendant 10 secondes.' },
  run: { icon: '🏃', name: 'Buzzer fuyant', seconds: 8, text: 'Le buzzer esquive les deux premières tentatives pendant 8 secondes.' },
  mute: { icon: '🔇', name: 'Panne de son', seconds: 5, text: 'Coupe le son de la vidéo pendant 5 secondes.' },
  bomb: { icon: '💣', name: 'Bombe', text: 'Si ta cible buzze en premier, elle aura 3 secondes pour répondre.' },
  mini: { icon: '🎯', name: 'Mini buzzer', seconds: 8, text: 'Réduit le buzzer pendant 8 secondes.' },
  mix: { icon: '🔀', name: 'Mélangeur', seconds: 8, text: 'Ajoute deux leurres pendant 8 secondes. Vise l’éclair !' },
  ice: { icon: '🧊', name: 'Brise-glace', text: 'Il faut 5 appuis pour briser la glace et buzzer.' },
  chaos: { icon: '🌀', name: 'Chaos total', group: true, seconds: 8, text: 'Déplace les buzzers de tous tes adversaires pendant 8 secondes.' },
  blackout: { icon: '🌑', name: 'Black-out', group: true, seconds: 3, text: 'Coupe le son de la vidéo chez tous tes adversaires pendant 3 secondes.' },
  mirror: { icon: '🪞', name: 'Miroir', text: 'Renvoie la prochaine attaque à son auteur, même si elle est collective.' },
};

export function effectType(kind) {
  if (kind === 'mute' || kind === 'blackout') return 'audio';
  return kind === 'bomb' ? 'bomb' : 'button';
}

export function activeEffects(room, uid, now) {
  const effects = {};
  for (const event of room.jokers?.events || []) {
    if (event.kind === 'mirror' || !event.targets.includes(uid) || event.round !== (room.round ?? 0)) continue;
    const seconds = JOKERS[event.kind].seconds;
    const until = seconds ? event.at + seconds * 1000 : Infinity;
    if (until > now) effects[effectType(event.kind)] = { ...event, until };
  }
  return effects;
}
