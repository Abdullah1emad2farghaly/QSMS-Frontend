import { nameParts } from '@/features/auth';

/**
 * The student-name rule of `PATCH /students/{id}` (registration: `registrationFullName`): at
 * least three parts, the second and third being the Parent's first and second
 * names. The form asks for the student's own first name and, optionally, the
 * parts after the Parent's two names; the two middle parts are never typed.
 */
export interface StudentNameParts {
  /** The student's own first name (one part). */
  own: string;
  /** Parts 2 and 3: the Parent's first and second names. */
  family: [string, string];
  /** Parts 4 and after (may be empty). */
  rest: string;
}

/** Splits a stored student name; the family part is read from its parts 2 and 3. */
export function splitStudentName(fullName: string): StudentNameParts | null {
  const [own, first, second, ...rest] = nameParts(fullName);
  if (!own || !first || !second) return null;
  return { own, family: [first, second], rest: rest.join(' ') };
}

/**
 * The full name of a registration (0.88.0): the student's name, then the
 * Parent's three-part name, each with its spaces tidied. A compound name stays
 * as typed (one part to the API).
 */
export function registrationFullName(own: string, parentName: string): string {
  return [own, parentName]
    .map((part) => nameParts(part).join(' '))
    .filter(Boolean)
    .join(' ');
}

/** The full name sent to the API: own name, then the two family names, then the rest. */
export function composeStudentName({ own, family, rest }: StudentNameParts): string {
  return [...nameParts(own), ...family, ...nameParts(rest)].join(' ');
}
