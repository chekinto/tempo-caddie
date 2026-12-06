export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '0:00';
  }
  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

export function formatBpm(bpm: number): string {
  if (!Number.isFinite(bpm)) {
    return '0';
  }
  return Number.isInteger(bpm) ? `${bpm}` : bpm.toFixed(1);
}

export function formatSignedMilliseconds(seconds: number): string {
  const milliseconds = Math.round(seconds * 1000);
  const sign = milliseconds >= 0 ? '+' : '';
  return `${sign}${milliseconds} ms`;
}
