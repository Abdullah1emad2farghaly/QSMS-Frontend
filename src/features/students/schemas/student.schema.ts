import { z } from 'zod';

import { nameParts, toAsciiDigits } from '@/features/auth';
import { isCalendarDate } from '@/lib/utils/format-date';

/** The student's own first name: exactly one part (the Parent's names follow it). */
const ownNameSchema = z
  .string()
  .trim()
  .min(1, 'common:validation.required')
  .refine((value) => nameParts(value).length === 1, 'students:validation.oneName');

/** Optional parts after the Parent's two names. */
const restOfNameSchema = z.string().trim().max(200, 'common:validation.tooLong');

/** Exactly 14 digits; Arabic-Indic digits are converted, as the API does. */
const nationalIdSchema = z
  .string()
  .trim()
  .min(1, 'common:validation.required')
  .transform((value) => toAsciiDigits(value).replace(/\s/g, ''))
  .refine((value) => /^\d{14}$/.test(value), 'students:validation.nationalId');

/** `POST /students`: the Parent, the name, the National ID and an optional join date (empty = today, Cairo). */
export const registerStudentSchema = z.object({
  parentId: z.string().min(1, 'students:validation.parentRequired'),
  ownName: ownNameSchema,
  restOfName: restOfNameSchema,
  nationalId: nationalIdSchema,
  joinDate: z
    .string()
    .trim()
    .refine((value) => value === '' || isCalendarDate(value), 'students:validation.joinDate'),
});
export type RegisterStudentInput = z.input<typeof registerStudentSchema>;
export type RegisterStudentValues = z.output<typeof registerStudentSchema>;

/** `PATCH /students/{id}`: the name (its two family parts are kept) and the join date. */
export const updateStudentSchema = z.object({
  ownName: ownNameSchema,
  restOfName: restOfNameSchema,
  joinDate: z
    .string()
    .trim()
    .min(1, 'common:validation.required')
    .refine(isCalendarDate, 'students:validation.joinDate'),
});
export type UpdateStudentInput = z.input<typeof updateStudentSchema>;
export type UpdateStudentValues = z.output<typeof updateStudentSchema>;
