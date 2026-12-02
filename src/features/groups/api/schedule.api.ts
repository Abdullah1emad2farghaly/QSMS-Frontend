import { api } from '@/lib/api';

import type { ScheduleSlot, SlotRequest } from '../types/group.types';

const slotsPath = (groupId: string) => `/group-schedules/${encodeURIComponent(groupId)}/slots`;

/** The weekly schedule of a group (Swagger tag "Group Schedules"; SCHOOL_MANAGER manages it). */
export const scheduleApi = {
  /** `GET /group-schedules/{id}/slots`: ACTIVE slots, Saturday first, then by start time. */
  slots: (groupId: string) => api.get<ScheduleSlot[]>(slotsPath(groupId)),

  /** `GET /group-schedules/{id}/slots/history`: every slot, active and retired, oldest first. */
  history: (groupId: string) => api.get<ScheduleSlot[]>(`${slotsPath(groupId)}/history`),

  /** `POST /group-schedules/{id}/slots`: at most ONE slot per weekday. */
  add: (groupId: string, body: SlotRequest) =>
    api.post<ScheduleSlot, SlotRequest>(slotsPath(groupId), body),

  /** `PATCH /group-schedules/{id}/slots/{slotId}`: retires the slot and answers its replacement (a new id). */
  change: (groupId: string, slotId: string, body: Partial<SlotRequest>) =>
    api.patch<ScheduleSlot, Partial<SlotRequest>>(
      `${slotsPath(groupId)}/${encodeURIComponent(slotId)}`,
      body,
    ),

  /** `DELETE /group-schedules/{id}/slots/{slotId}`: retires it (REMOVED). 204. */
  remove: (groupId: string, slotId: string) =>
    api.deleteNoContent(`${slotsPath(groupId)}/${encodeURIComponent(slotId)}`),
};
