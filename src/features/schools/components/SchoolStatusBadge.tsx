import { useTranslation } from 'react-i18next';

import { StatusBadge } from '@/components/ui';

import type { SchoolStatus } from '../types/school.types';
import { STATUS_TONE } from '../utils/school-display';

export function SchoolStatusBadge({
  status,
  className,
}: {
  status: SchoolStatus;
  className?: string;
}) {
  const { t } = useTranslation('schools');
  return (
    <StatusBadge tone={STATUS_TONE[status]} label={t(`status.${status}`)} className={className} />
  );
}
