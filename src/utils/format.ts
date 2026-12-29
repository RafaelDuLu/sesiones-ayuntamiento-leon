export function formatSeconds(totalSeconds = 0): string {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatLongDate(isoDate = ''): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const months = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ];
  const day = Number(match[3]);
  const month = months[Number(match[2]) - 1] ?? match[2];
  return `${day} de ${month} de ${match[1]}`;
}

export function ytTimestampUrl(videoId: string, seconds = 0): string {
  return `https://youtu.be/${videoId}?t=${Math.max(0, Math.floor(Number(seconds) || 0))}`;
}

export function normalizeQuery(str = ''): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}
