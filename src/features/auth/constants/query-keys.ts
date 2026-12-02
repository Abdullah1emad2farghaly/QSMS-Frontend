import { createQueryKeys } from '@/lib/query';

export const authKeys = {
  ...createQueryKeys('auth'),
  sessions: () => ['auth', 'sessions'] as const,
};
