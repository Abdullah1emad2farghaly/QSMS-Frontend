import { z } from 'zod';

import { accountNameSchema, phoneSchema } from '@/features/auth';

/** `POST /teachers`: a three-part name and a phone. */
export const registerTeacherSchema = z.object({
  name: accountNameSchema,
  phone: phoneSchema,
});
export type RegisterTeacherInput = z.input<typeof registerTeacherSchema>;
export type RegisterTeacherValues = z.output<typeof registerTeacherSchema>;
