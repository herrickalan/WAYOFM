import { useEffect, useState } from 'react';
import programs from '../../data/programs.json';
import schedule from '../../data/schedule.json';
import { type Guide, validGuide } from '../services/guide';
import { fetchWithTimeout } from '../services/station';

export const guideBase = (process.env.EXPO_PUBLIC_GUIDE_URL ||
  'https://raw.githubusercontent.com/herrickalan/WAYOFM/main/data').replace(/\/+$/, '');
const key = 'wayo.guide.v1:' + guideBase;

// Resolve native storage inside the cache error handlers so a missing
// native module cannot prevent the bundled guide from rendering.
function storage() {
  const module: typeof import('@react-native-async-storage/async-storage') =
    require('@react-native-async-storage/async-storage');
  return module.default;
}

async function read(name: string) {
  const response = await fetchWithTimeout(guideBase + '/' + name + '.json');
  if (!response.ok) throw Error('Guide unavailable');
  return response.json();
}

export function useGuide() {
  const [guide, setGuide] = useState<Guide>({ programs, schedule });
  const [status, setStatus] = useState('Checking for updates…');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function refresh() {
      setStatus('Checking for updates…');
      try {
        const cached = JSON.parse(await storage().getItem(key) || 'null');
        if (active && validGuide(cached)) setGuide(cached);
      } catch { /* The bundled guide works without storage. */ }
      if (!active) return;
      try {
        const [programs, schedule] = await Promise.all([read('programs'), read('schedule')]);
        const next = { programs, schedule };
        if (!validGuide(next)) throw Error('Invalid guide');
        if (!active) return;
        setGuide(next);
        setStatus('Updated from WAYO');
        try { await storage().setItem(key, JSON.stringify(next)); }
        catch { if (active) setStatus('Couldn’t save offline'); }
      } catch { if (active) setStatus('Update unavailable · offline copy'); }
    }
    void refresh();
    return () => { active = false; };
  }, [attempt]);
  return { guide, status, refresh: () => retry(n => n + 1) };
}
