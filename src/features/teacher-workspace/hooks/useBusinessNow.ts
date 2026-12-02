import { useEffect, useState } from 'react';

import type { BusinessMoment } from '../types/teacher-workspace.types';
import { businessMoment } from '../utils/business-clock';

const TICK_MS = 30_000;

function sameMoment(a: BusinessMoment, b: BusinessMoment): boolean {
  return a.date === b.date && a.time === b.time;
}

/**
 * The current moment in the business zone (Africa/Cairo), updated every 30
 * seconds so "later today" and the date roll over while the page stays open.
 */
export function useBusinessNow(): BusinessMoment {
  const [now, setNow] = useState(() => businessMoment(Date.now()));

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = businessMoment(Date.now());
      setNow((previous) => (sameMoment(previous, next) ? previous : next));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  return now;
}
