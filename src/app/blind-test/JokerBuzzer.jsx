import { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';

export default function JokerBuzzer({ effect, busy, onBuzz, clock }) {
  const [waiting, setWaiting] = useState(false);
  const delayed = useRef(null);
  const latest = useRef(onBuzz);
  useEffect(() => { latest.current = onBuzz; }, [onBuzz]);
  useEffect(() => () => clearTimeout(delayed.current), []);
  function submit() {
    if (busy || delayed.current) return;
    if (effect?.kind !== 'slow') { onBuzz(); return; }
    // Let an accepted tap finish its delay even if Escargot expires meanwhile.
    setWaiting(true);
    delayed.current = setTimeout(() => {
      delayed.current = null;
      setWaiting(false);
      latest.current();
    }, 2000);
  }
  if (waiting) return <button className="bt-buzz" disabled data-tip="Escargot retarde ton buzz de deux secondes">🐌 Patiente…</button>;
  return <Button key={effect?.id || 'plain'} effect={effect} busy={busy} onBuzz={submit} clock={clock} />;
}

function Button({ effect, busy, onBuzz, clock }) {
  const [hits, setHits] = useState(0);
  const [seed] = useState(() => Math.floor(Math.random() * 6));
  const kind = effect?.kind;
  const dodging = kind === 'run' && hits < 2;
  const frozen = kind === 'freeze';
  const shifting = kind === 'chaos' || kind === 'run';
  function tap() {
    if (busy || frozen) return;
    if (dodging || (kind === 'ice' && hits < 4)) {
      setHits(n => n + 1);
      return;
    }
    onBuzz();
  }
  const label = frozen ? '❄️ Gelé' : kind === 'ice' ?
    '🧊 ' + (5 - hits) + '×' : dodging ? 'Attrape-moi' : 'Buzzer !';
  if (kind === 'mix') {
    return <div className="bt-buzz bt-mix" role="group" aria-label="Trouve le vrai buzzer avec l’éclair">
      {[0, 1, 2].map(i => {
        const real = i === seed % 3;
        return <button key={i} className="bt-buzz" disabled={busy || !!(hits & (1 << i))}
          onClick={real ? onBuzz : () => setHits(n => n | (1 << i))} aria-label={real ? 'Buzzer' : 'Leurre'} data-tip="Vise le buzzer avec l’éclair">
          {real ? <Zap fill="currentColor" /> : <b>{hits & (1 << i) ? '×' : '?'}</b>}
        </button>;
      })}
    </div>;
  }
  const step = kind === 'chaos' ? Math.floor((clock.now() - effect.at) / 950) : hits;
  return <button type="button" className={'bt-buzz ' + (kind ? 'bt-effect-' + kind : '')}
    data-tip={frozen ? 'Ton buzzer est gelé pendant cinq secondes' : kind === 'ice' ? 'Brise la glace en appuyant plusieurs fois' :
      dodging ? 'Attrape le buzzer qui se déplace' : 'Buzzer pour mettre la vidéo en pause et donner ta réponse'}
    style={shifting ? { '--shift-x': ((seed + step) % 2 ? 25 : -25) + '%', '--shift-y': ((seed + step) % 3 - 1) * 20 + '%' } : undefined}
    disabled={busy || frozen} onClick={tap}>
    {!frozen && kind !== 'ice' && <Zap fill="currentColor" />}{label}
  </button>;
}
