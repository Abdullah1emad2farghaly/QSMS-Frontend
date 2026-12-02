import type { StatusTone } from '@/components/ui';

import type { School, SchoolStatus } from '../types/school.types';

export const STATUS_TONE: Record<SchoolStatus, StatusTone> = {
  ACTIVE: 'success',
  PENDING: 'warning',
  INACTIVE: 'neutral',
  REJECTED: 'danger',
};

/**
 * The school's formal address, root first (governorate › … › unit), from the
 * API's localized `administrativeUnit`. Empty when the school has no unit.
 */
export function addressUnits(school: Pick<School, 'administrativeUnit'>): string[] {
  const unit = school.administrativeUnit;
  if (!unit) return [];
  const path = unit.path.map((part) => part.name);
  // `path` lists the ancestors; add the unit itself unless the API already ended with it.
  return unit.path.at(-1)?.id === unit.id ? path : [...path, unit.name];
}

/** Status changes the API offers for a status (deactivate / reactivate). */
export function statusChangeFor(status: SchoolStatus): 'deactivate' | 'reactivate' | null {
  if (status === 'ACTIVE') return 'deactivate';
  if (status === 'INACTIVE') return 'reactivate';
  return null;
}

/** The API refuses an address change for a REJECTED school. */
export const canChangeAddress = (status: SchoolStatus) => status !== 'REJECTED';

/** OpenStreetMap link for a GPS reading (no API key, opens in a new tab). */
export function mapUrl({ latitude, longitude }: { latitude: number; longitude: number }): string {
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
}
