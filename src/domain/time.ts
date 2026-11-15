const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Translate = (key: 'time.days' | 'time.hours' | 'time.minutes', options: { count: number }) => string;

/** "3 d.", "2 val. 14 min." or "14 min." depending on how much time is left. */
export function formatTimeLeft(ms: number, t: Translate): string {
  const left = Math.max(0, ms);
  if (left >= 2 * DAY) return t('time.days', { count: Math.floor(left / DAY) });
  const hours = Math.floor(left / HOUR);
  const minutes = Math.floor((left % HOUR) / MINUTE);
  if (hours === 0) return t('time.minutes', { count: Math.max(1, minutes) });
  return `${t('time.hours', { count: hours })} ${t('time.minutes', { count: minutes })}`;
}

/** Local time as "YYYY-MM-DD HH:mm", the format the administrator types lock times in. */
export function formatLocalDateTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** Parses "YYYY-MM-DD HH:mm" as local time. Returns null when the text is not a real date. */
export function parseLocalDateTime(text: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day, hour, minute);
  const valid =
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day &&
    date.getHours() === hour &&
    date.getMinutes() === minute;
  return valid ? date.toISOString() : null;
}
