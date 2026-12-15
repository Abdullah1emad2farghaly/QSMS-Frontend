import { z } from 'zod';

/** Free-text village / locality (`villageName`, at most 200 characters); empty means none. */
export const localitySchema = z.string().trim().max(200, 'common:validation.tooLong');

/** `PATCH /parents/{id}`: the locality only (blank clears it). */
export const updateLocalitySchema = z.object({ villageName: localitySchema });
export type UpdateLocalityInput = z.input<typeof updateLocalitySchema>;
export type UpdateLocalityValues = z.output<typeof updateLocalitySchema>;
