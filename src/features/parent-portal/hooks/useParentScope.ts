import { useAuth } from '@/features/auth';

/**
 * The signed-in account's id, which starts every key of the area, or a
 * placeholder that keeps every query disabled while there is no session.
 */
export function useParentScope() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  return { userId: userId ?? 'none', enabled: userId !== null };
}
