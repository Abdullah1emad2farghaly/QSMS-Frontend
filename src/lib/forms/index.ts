/**
 * Forms infrastructure: React Hook Form + Zod.
 *
 * Convention (see ARCHITECTURE.md → "Forms"):
 *   // features/<name>/schemas/thing.schema.ts
 *   export const thingSchema = z.object({ title: z.string().min(1) });
 *   export type ThingFormValues = z.infer<typeof thingSchema>;
 *
 *   // features/<name>/components/ThingForm.tsx
 *   const form = useForm({ resolver: zodResolver(thingSchema), defaultValues });
 */
export { zodResolver } from '@hookform/resolvers/zod';
export { fieldErrorMessage } from './field-error';
export { applyServerFieldErrors } from './server-errors';
export { applyZodLocale } from './zod-locale';
