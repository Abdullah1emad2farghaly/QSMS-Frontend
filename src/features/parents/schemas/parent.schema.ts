import { z } from 'zod';

import { accountNameSchema, phoneSchema } from '@/features/auth';

/** Free-text village / locality (`villageName`, at most 200 characters); empty means none. */
export const localitySchema = z.string().trim().max(200, 'common:validation.tooLong');

/** `POST /parents`: a three-part name, a phone and an optional locality (the rest of the address follows the school). */
export const registerParentSchema = z.object({
  name: accountNameSchema,
  phone: phoneSchema,
  villageName: localitySchema,
});
export type RegisterParentInput = z.input<typeof registerParentSchema>;
export type RegisterParentValues = z.output<typeof registerParentSchema>;

/** `PATCH /parents/{id}`: the locality only (blank clears it). */
export const updateLocalitySchema = z.object({ villageName: localitySchema });
export type UpdateLocalityInput = z.input<typeof updateLocalitySchema>;
export type UpdateLocalityValues = z.output<typeof updateLocalitySchema>;
