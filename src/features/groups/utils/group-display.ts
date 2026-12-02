import type { StatusTone } from '@/components/ui';

import type { ClassSessionStatus, DayOfWeek, ScheduleSlot } from '../types/group.types';
import { DAYS_OF_WEEK } from '../types/group.types';

export const SESSION_STATUS_TONE: Record<ClassSessionStatus, StatusTone> = {
  SCHEDULED: 'neutral',
  OPEN: 'info',
  IN_PROGRESS: 'success',
  COMPLETED: 'neutral',
  CANCELLED: 'danger',
};

/** The week in the API's order (Saturday first), each day with its ONE active slot, if any. */
export function weekOf(
  slots: readonly ScheduleSlot[],
): { day: DayOfWeek; slot: ScheduleSlot | null }[] {
  return DAYS_OF_WEEK.map((day) => ({
    day,
    slot: slots.find((slot) => slot.dayOfWeek === day && slot.status === 'ACTIVE') ?? null,
  }));
}
