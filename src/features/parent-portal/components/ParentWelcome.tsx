import { GraduationCap, Phone, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ProfileHeader, type ProfileFact } from '@/components/shared';
import { Button } from '@/components/ui';
import { formatNumber } from '@/lib/utils/format-number';

interface ParentWelcomeProps {
  /** The Parent's name: the API's once loaded, the session's until then. */
  name: string;
  /** From `GET /parents/me`, once loaded. */
  phone: string | null;
  /** How many children the complete `GET /students/mine` lists (`null` until known). */
  childrenCount: number | null;
  language: string;
  onRefresh: () => void;
  refreshing: boolean;
}

/**
 * Top of the Parent's home: the name as the page's `h1`, the phone and how
 * many children are registered under it, and a Refresh for every section.
 */
export function ParentWelcome({
  name,
  phone,
  childrenCount,
  language,
  onRefresh,
  refreshing,
}: ParentWelcomeProps) {
  const { t } = useTranslation('parentPortal');

  const facts: ProfileFact[] = [
    ...(phone
      ? [
          {
            icon: Phone,
            label: t('dashboard.facts.phone'),
            value: (
              <bdi dir="ltr" className="tabular-nums">
                {phone}
              </bdi>
            ),
          },
        ]
      : []),
    ...(childrenCount === null
      ? []
      : [
          {
            icon: GraduationCap,
            label: t('dashboard.facts.children'),
            value: t('dashboard.facts.childrenCount', {
              count: childrenCount,
              formatted: formatNumber(childrenCount, language),
            }),
          },
        ]),
  ];

  return (
    <ProfileHeader
      name={name}
      role={t('dashboard.role')}
      facts={facts}
      actions={
        <Button variant="secondary" size="sm" onClick={onRefresh} loading={refreshing}>
          {refreshing ? null : <RefreshCw aria-hidden className="size-3.5" />}
          {t('dashboard.refresh')}
        </Button>
      }
    />
  );
}
