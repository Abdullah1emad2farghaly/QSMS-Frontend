import { z } from 'zod';

import { accountNameSchema, phoneSchema } from '@/features/auth';

/** `POST /subscriptions/schools/{schoolId}/collectors`: a three-part name and a phone. */
export const registerCollectorSchema = z.object({
  name: accountNameSchema,
  phone: phoneSchema,
});
export type RegisterCollectorInput = z.input<typeof registerCollectorSchema>;
export type RegisterCollectorValues = z.output<typeof registerCollectorSchema>;

/**
 * Business codes of the registration that belong to one field; shown there
 * with the localized wording of the code.
 */
export const COLLECTOR_CODE_FIELDS: Partial<Record<string, keyof RegisterCollectorInput>> = {
  INVALID_COLLECTOR_NAME: 'name',
  INVALID_PHONE_NUMBER: 'phone',
  USER_PHONE_ALREADY_EXISTS: 'phone',
  COLLECTOR_IDENTITY_CONFLICT: 'phone',
  COLLECTOR_ORGANIZATION_CONFLICT: 'phone',
  COLLECTOR_ACCOUNT_INACTIVE: 'phone',
  COLLECTOR_ALREADY_LINKED_TO_SCHOOL: 'phone',
};
export const COLLECTOR_FIELDS: readonly (keyof RegisterCollectorInput)[] = ['name', 'phone'];
