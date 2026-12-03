import { useAuth } from '@/features/auth';

/**
 * The signed-in account (every key starts with its id) and whether the
 * notifications may be read: only for a ready session (an account that must
 * first change its password is refused with 403).
 */
export function useNotificationScope() {
  const { session, step } = useAuth();
  const userId = session?.user.id ?? null;
  return { userId: userId ?? 'none', enabled: userId !== null && step === 'ready' };
}
