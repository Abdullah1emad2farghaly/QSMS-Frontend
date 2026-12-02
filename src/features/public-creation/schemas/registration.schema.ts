import { z } from 'zod';

import { newPasswordSchema, phoneSchema } from '@/features/auth';

import { MAX_GPS_ACCURACY_METERS } from '../types/public-creation.types';

/*
 * Form schemas for the two public flows. Messages are translation keys.
 * The applicant block differs by session state:
 *   signed out → name, phone, password (+ confirmation), a new account is created;
 *   signed in  → name and phone only; the backend uses the logged-in account.
 */

const nameSchema = z
  .string()
  .trim()
  .min(1, 'common:validation.required')
  .max(200, 'common:validation.tooLong');

/** One chosen administrative unit, kept with what the form needs to continue the cascade. */
export const selectedUnitSchema = z.object({
  id: z.string(),
  name: z.string(),
  divisionTypeName: z.string(),
  nextStep: z.enum(['SELECT_UNIT', 'ENTER_LOCALITY']),
});
export type SelectedUnit = z.infer<typeof selectedUnitSchema>;

/**
 * Address: country → administrative units down to the last formal level
 * (`nextStep = ENTER_LOCALITY`) → optional free-text locality.
 */
export const locationSchema = z.object({
  countryId: z.string().min(1, 'common:validation.selectRequired'),
  countryName: z.string(),
  units: z
    .array(selectedUnitSchema)
    .min(1, 'registration:location.unitRequired')
    .refine(
      (units) => units.at(-1)?.nextStep === 'ENTER_LOCALITY',
      'registration:location.incomplete',
    ),
  villageName: z.string().trim().max(200, 'common:validation.tooLong'),
});
export type LocationValue = z.infer<typeof locationSchema>;

export const EMPTY_LOCATION: LocationValue = {
  countryId: '',
  countryName: '',
  units: [],
  villageName: '',
};

const guestApplicantSchema = z
  .object({
    name: nameSchema,
    phone: phoneSchema,
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'common:validation.required'),
  })
  .refine((applicant) => applicant.password === applicant.confirmPassword, {
    path: ['confirmPassword'],
    message: 'common:validation.passwordsMismatch',
  });

const memberApplicantSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  password: z.string().optional(),
  confirmPassword: z.string().optional(),
});

function applicantSchema(isGuest: boolean) {
  return isGuest ? guestApplicantSchema : memberApplicantSchema;
}

export interface ApplicantFormInput {
  name: string;
  phone: string;
  password?: string | undefined;
  confirmPassword?: string | undefined;
}

export const EMPTY_APPLICANT: ApplicantFormInput = {
  name: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

/* ---------------------------------------------------------- Organization */

export function createOrganizationSchema(isGuest: boolean) {
  return z.object({
    applicant: applicantSchema(isGuest),
    organization: z.object({ name: nameSchema, location: locationSchema }),
  });
}

export type OrganizationFormInput = z.input<ReturnType<typeof createOrganizationSchema>>;
export type OrganizationFormValues = z.output<ReturnType<typeof createOrganizationSchema>>;

/* ---------------------------------------------------------------- School */

export const gpsSchema = z
  .object({ latitude: z.number(), longitude: z.number(), accuracyMeters: z.number() })
  .nullable()
  .refine((gps) => gps !== null, 'registration:gps.required')
  .refine(
    (gps) => gps === null || gps.accuracyMeters <= MAX_GPS_ACCURACY_METERS,
    'registration:gps.tooInaccurate',
  );

export function createSchoolSchema(isGuest: boolean) {
  return z.object({
    applicant: applicantSchema(isGuest),
    organizationId: z.string().min(1, 'common:validation.selectRequired'),
    organizationName: z.string(),
    school: z.object({ name: nameSchema, location: locationSchema, gps: gpsSchema }),
  });
}

export type SchoolFormInput = z.input<ReturnType<typeof createSchoolSchema>>;
export type SchoolFormValues = z.output<ReturnType<typeof createSchoolSchema>>;
