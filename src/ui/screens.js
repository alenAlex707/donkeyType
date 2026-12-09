export function getScreen({ mode, status, localFinished }) {
  if (mode === 'solo') return 'solo';

  switch (status) {
    case 'countdown': return 'countdown';
    case 'racing': return localFinished ? 'waiting' : 'racing';
    case 'finished': return 'results';
    default: return 'lobby';
  }
}
