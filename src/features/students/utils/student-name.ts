import { nameParts } from '@/features/auth';

/**
 * The student-name rule of `POST /students` and `PATCH /students/{id}`: at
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

/** The Parent's first and second names, or null when the Parent's name has fewer than two parts. */
export function familyNamesOf(parentName: string): [string, string] | null {
  const [first, second] = nameParts(parentName);
  return first && second ? [first, second] : null;
}

/** Splits a stored student name; the family part is read from its parts 2 and 3. */
export function splitStudentName(fullName: string): StudentNameParts | null {
  const [own, first, second, ...rest] = nameParts(fullName);
  if (!own || !first || !second) return null;
  return { own, family: [first, second], rest: rest.join(' ') };
}

/** The full name sent to the API: own name, then the two family names, then the rest. */
export function composeStudentName({ own, family, rest }: StudentNameParts): string {
  return [...nameParts(own), ...family, ...nameParts(rest)].join(' ');
}
