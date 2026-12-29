export const REVIEW_PAUSED = 'review-paused';

// The buzz stays locked while the DJ checks the answer and assigns points.
export function answerPhase(room) {
  if (!room.lastBuzz) return 'idle';
  if (room.syncId === REVIEW_PAUSED) return 'decision';
  return room.syncId?.startsWith('review-') ? 'review' : 'answer';
}

export function canResolve(room, buzz, automatic) {
  if (!buzz || room.playing || room.status !== 'open') return false;
  const current = room.lastBuzz;
  return current?.uid === buzz.uid && current.at === buzz.at && current.round === buzz.round &&
    answerPhase(room) === (automatic ? 'answer' : 'decision');
}
