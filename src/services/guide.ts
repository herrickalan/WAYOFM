export type Program = { id: string; title: string; kind: string; time: string;
  hosts?: string; description?: string; artwork?: string;
  videos?: { title: string; id: string }[];
};
export type Slot = { id: string | null; title: string; start: number; end: number };
export type Guide = {
  programs: { version: string; shows: Program[] };
  schedule: { version: string; week: string; days: Slot[][] };
};

function label(s: unknown): s is string {
  return typeof s === 'string' && !!s.trim() && s.length <= 300;
}

export function validGuide(value: unknown): value is Guide {
  const { programs, schedule } = (value ?? {}) as Partial<Guide>;
  if (!programs || !schedule || !label(programs.version) || programs.version !== schedule.version ||
      !Number.isFinite(Date.parse(programs.version)) || !label(schedule.week) ||
      !Array.isArray(programs.shows) || !programs.shows.length ||
      !Array.isArray(schedule.days) || schedule.days.length !== 7) return false;
  const ids = new Set<string>();
  for (const show of programs.shows) {
    if (!label(show?.id) || !/^[a-z0-9_-]+$/i.test(show.id) || ids.has(show.id) ||
        !label(show.title) || !label(show.kind) || !label(show.time)) return false;
    if ((show.hosts !== undefined && typeof show.hosts !== 'string') ||
        (show.description !== undefined && typeof show.description !== 'string') ||
        (show.artwork !== undefined && (typeof show.artwork !== 'string' || !show.artwork.startsWith('/media/'))) ||
        (show.videos !== undefined && (!Array.isArray(show.videos) ||
          !show.videos.every(v => label(v?.title) && label(v.id) && /^[\w-]{11}$/.test(v.id))))) return false;
    ids.add(show.id);
  }
  // Minutes after 6 am. Require full coverage, including automation.
  return schedule.days.every(day => Array.isArray(day) && day.length > 0 &&
    day.every((slot, i) => label(slot?.title) && (slot.id === null || ids.has(slot.id)) &&
      slot.start === (i ? day[i-1]!.end : 0) && Number.isInteger(slot.end) &&
      slot.end > slot.start && slot.end <= 1440) && day[day.length-1]!.end === 1440);
}

export function broadcastDay(date: Date) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', weekday: 'short', hourCycle: 'h23', hour: 'numeric',
    }).formatToParts(date);
    const weekday = days.indexOf(parts.find(p => p.type === 'weekday')?.value ?? '');
    const hour = Number(parts.find(p => p.type === 'hour')?.value);
    if (weekday >= 0 && Number.isInteger(hour) && hour >= 0 && hour < 24 &&
        !parts.some(p => p.type === 'dayPeriod')) {
      return (weekday + (hour < 6 ? 6 : 0)) % 7;
    }
  } catch { /* Some native runtimes lack formatToParts or timezone data. */ }

  // US Eastern rules since 2007. DST starts on March's second Sunday at
  // 07:00 UTC and ends on November's first Sunday at 06:00 UTC.
  const year = date.getUTCFullYear();
  const firstSunday = (month: number) =>
    1 + (7 - new Date(Date.UTC(year, month, 1)).getUTCDay()) % 7;
  const summer = date.getTime() >= Date.UTC(year, 2, firstSunday(2) + 7, 7) &&
    date.getTime() < Date.UTC(year, 10, firstSunday(10), 6);
  // Shift Eastern time by another six hours to align the broadcast day.
  return new Date(date.getTime() - (summer ? 10 : 11) * 3600000).getUTCDay();
}
export const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export function clock(minutes: number) {
  const h = (6 + Math.floor(minutes / 60)) % 24;
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
