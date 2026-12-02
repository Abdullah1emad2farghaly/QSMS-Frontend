/**
 * Up to two letters for an avatar: the first letter of the first two parts of
 * a name, in any script (Arabic names included).
 */
export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? '')
    .join('');
}
