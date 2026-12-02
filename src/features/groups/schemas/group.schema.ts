import { z } from 'zod';

import { MAX_GROUP_NAME_LENGTH, MAX_GROUP_REASON_LENGTH } from '../types/group.types';

/*
 * Form schemas of the groups feature. Messages are translation keys. Choices
 * the API requires start empty (no default is invented) and must be made.
 */

const isSet = <T>(value: T | null) => value !== null;

export const groupFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'common:validation.required')
    .max(MAX_GROUP_NAME_LENGTH, 'common:validation.tooLong'),
  learningMode: z
    .enum(['GROUP', 'INDIVIDUAL'])
    .nullable()
    .refine(isSet, 'groups:validation.learningModeRequired'),
  progression: z
    .enum(['FORWARD', 'BACKWARD'])
    .nullable()
    .refine(isSet, 'groups:validation.progressionRequired'),
  startingSurah: z
    .number()
    .int()
    .min(1)
    .max(114)
    .nullable()
    .refine(isSet, 'groups:validation.surahRequired'),
  /** Create only: an optional Teacher of the school. */
  teacherId: z.string().nullable(),
});
export type GroupFormInput = z.input<typeof groupFormSchema>;
export type GroupFormValues = z.output<typeof groupFormSchema>;

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A weekly slot: one weekday, `HH:MM` 24-hour times, the end after the start on the same day. */
export const slotFormSchema = z
  .object({
    dayOfWeek: z
      .enum(['SATURDAY', 'SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'])
      .nullable()
      .refine(isSet, 'groups:validation.dayRequired'),
    startTime: z.string().regex(HH_MM, 'groups:validation.time'),
    endTime: z.string().regex(HH_MM, 'groups:validation.time'),
  })
  .refine(
    (slot) =>
      !HH_MM.test(slot.startTime) || !HH_MM.test(slot.endTime) || slot.endTime > slot.startTime,
    {
      path: ['endTime'],
      message: 'groups:validation.endAfterStart',
    },
  );
export type SlotFormInput = z.input<typeof slotFormSchema>;
export type SlotFormValues = z.output<typeof slotFormSchema>;

/** `POST /groups/{id}/students/{studentId}/move`: another ACTIVE group and a REQUIRED reason (1–500). */
export const moveFormSchema = z.object({
  targetGroupId: z.string().min(1, 'groups:validation.targetRequired'),
  reason: z
    .string()
    .trim()
    .min(1, 'groups:validation.reasonRequired')
    .max(MAX_GROUP_REASON_LENGTH, 'common:validation.tooLong'),
});
export type MoveFormInput = z.input<typeof moveFormSchema>;
export type MoveFormValues = z.output<typeof moveFormSchema>;
