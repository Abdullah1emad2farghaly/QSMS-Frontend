import { z } from 'zod';

/*
 * Credential rules from the Swagger contracts. Messages are translation keys
 * resolved at render time (see `fieldErrorMessage`).
 */

/** Password policy (change-password, reset, new accounts): 4–12 characters, no composition rule. */
export const PASSWORD_MIN_LENGTH = 4;
export const PASSWORD_MAX_LENGTH = 12;

const ARABIC_INDIC_DIGITS = /[٠-٩۰-۹]/g;

/** Arabic keyboards type ٠١٢…; the value is identical, so send ASCII digits. */
export function toAsciiDigits(value: string): string {
  return value.replace(ARABIC_INDIC_DIGITS, (digit) => String((digit.charCodeAt(0) & 0xf) % 10));
}

/**
 * The backend normalizes any accepted phone format. The client only checks it
 * looks like a phone number (digits with optional +, spaces, dashes, brackets)
 * and leaves the real validation to the API.
 */
export const phoneSchema = z
  .string()
  .trim()
  .min(1, 'common:validation.required')
  .max(40, 'common:validation.tooLong')
  .transform(toAsciiDigits)
  .refine(
    (value) => /^\+?[\d\s()-]+$/.test(value) && value.replace(/\D/g, '').length >= 6,
    'common:validation.phone',
  );

/** The parts of a personal name, as the API counts them (separated by whitespace). */
export function nameParts(value: string): string[] {
  return value.trim().split(/\s+/).filter(Boolean);
}

/**
 * The canonical personal name stored on an account (Parents, Teachers):
 * EXACTLY three parts, at most 200 characters. The API checks it again
 * (`INVALID_PARENT_NAME` / `INVALID_TEACHER_NAME`).
 */
export const accountNameSchema = z
  .string()
  .trim()
  .min(1, 'common:validation.required')
  .max(200, 'common:validation.tooLong')
  .transform((value) => nameParts(value).join(' '))
  .refine((value) => nameParts(value).length === 3, 'common:validation.threePartName');

/** A password to create or change: the platform policy. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, 'common:validation.passwordPolicy')
  .max(PASSWORD_MAX_LENGTH, 'common:validation.passwordPolicy');

/** An existing password: only presence (old accounts may predate the policy). */
export const existingPasswordSchema = z
  .string()
  .min(1, 'common:validation.required')
  .max(128, 'common:validation.tooLong');

export const loginSchema = z.object({
  phone: phoneSchema,
  password: existingPasswordSchema,
});

export type LoginFormInput = z.input<typeof loginSchema>;
export type LoginFormValues = z.output<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: existingPasswordSchema,
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, 'common:validation.required'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'common:validation.passwordsMismatch',
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ['newPassword'],
    message: 'common:validation.passwordSameAsCurrent',
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export const recoveryPhoneSchema = z.object({ phone: phoneSchema });
export type RecoveryPhoneInput = z.input<typeof recoveryPhoneSchema>;
export type RecoveryPhoneValues = z.output<typeof recoveryPhoneSchema>;

export const recoveryOtpSchema = z.object({
  otp: z
    .string()
    .trim()
    .min(1, 'common:validation.required')
    .max(32, 'common:validation.tooLong')
    .transform(toAsciiDigits),
});
export type RecoveryOtpInput = z.input<typeof recoveryOtpSchema>;
export type RecoveryOtpValues = z.output<typeof recoveryOtpSchema>;

export const resetPasswordSchema = z
  .object({
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, 'common:validation.required'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'common:validation.passwordsMismatch',
  });
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
