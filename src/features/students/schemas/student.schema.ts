import { z } from 'zod';

import { nameParts, toAsciiDigits } from '@/features/auth';
import { isCalendarDate } from '@/lib/utils/format-date';

import {
  MAX_STUDENT_REASON_LENGTH,
  STUDENT_GENDERS,
  type StudentGender,
} from '../types/student.types';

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

const isGender = (value: string): value is StudentGender =>
  (STUDENT_GENDERS as readonly string[]).includes(value);

/** `MALE` or `FEMALE`, chosen explicitly (nothing is preselected: the API has no default). */
const genderSchema = z
  .string()
  .refine(isGender, 'students:validation.gender')
  .transform((value): StudentGender => (value === 'FEMALE' ? 'FEMALE' : 'MALE'));

/**
 * `POST /students`: the Parent, the name, the National ID, the gender (0.80.0)
 * and an optional join date (empty = today, Cairo).
 */
export const registerStudentSchema = z.object({
  parentId: z.string().min(1, 'students:validation.parentRequired'),
  ownName: ownNameSchema,
  restOfName: restOfNameSchema,
  nationalId: nationalIdSchema,
  gender: genderSchema,
  joinDate: z
    .string()
    .trim()
    .refine((value) => value === '' || isCalendarDate(value), 'students:validation.joinDate'),
});
export type RegisterStudentInput = z.input<typeof registerStudentSchema>;
export type RegisterStudentValues = z.output<typeof registerStudentSchema>;

/**
 * `PATCH /students/{id}` for one student: the name (its two family parts are
 * kept), the gender, the join date and the National ID. Changing the National
 * ID needs a reason (`STUDENT_NATIONAL_ID_REASON_REQUIRED`), checked here
 * against the student's current one. The gender may stay empty only for an
 * older student that never had one.
 */
export function makeUpdateStudentSchema(current: {
  nationalId: string;
  gender: StudentGender | null;
}) {
  return z
    .object({
      ownName: ownNameSchema,
      restOfName: restOfNameSchema,
      gender: z
        .string()
        .refine(
          (value) => (value === '' ? current.gender === null : isGender(value)),
          'students:validation.gender',
        )
        .transform((value): StudentGender | null =>
          value === '' ? null : value === 'FEMALE' ? 'FEMALE' : 'MALE',
        ),
      joinDate: z
        .string()
        .trim()
        .min(1, 'common:validation.required')
        .refine(isCalendarDate, 'students:validation.joinDate'),
      nationalId: nationalIdSchema,
      reason: z.string().trim().max(MAX_STUDENT_REASON_LENGTH, 'common:validation.tooLong'),
    })
    .superRefine((values, context) => {
      if (values.nationalId !== current.nationalId && values.reason === '') {
        context.addIssue({
          code: 'custom',
          path: ['reason'],
          message: 'students:validation.nationalIdReason',
        });
      }
    });
}
export type UpdateStudentInput = z.input<ReturnType<typeof makeUpdateStudentSchema>>;
export type UpdateStudentValues = z.output<ReturnType<typeof makeUpdateStudentSchema>>;
