import { School, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Skeleton } from '@/components/ui';
import { useSchoolGroups } from '@/features/groups';
import { formatNumber } from '@/lib/utils/format-number';

import type { Exam } from '../types/exam.types';

/** Who an exam is for: the whole school, or its groups by name. */
export function ExamTargets({
  exam,
  compact = false,
}: {
  exam: Pick<Exam, 'wholeSchool' | 'groupIds'>;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation('exams');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const groups = useSchoolGroups({ enabled: !exam.wholeSchool });

  if (exam.wholeSchool) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <School aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        {t('targets.wholeSchool')}
      </span>
    );
  }
  if (!groups.data) {
    return groups.isError ? (
      <span>
        {t('targets.groups', {
          count: exam.groupIds.length,
          formatted: formatNumber(exam.groupIds.length, language),
        })}
      </span>
    ) : (
      <Skeleton className="inline-block h-4 w-32 align-middle" />
    );
  }
  const names = exam.groupIds.map(
    (id) => groups.data.find((group) => group.id === id)?.name ?? t('targets.unknownGroup'),
  );
  if (compact && names.length > 2) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <Users aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 break-words">
          {t('targets.someAndMore', {
            names: names.slice(0, 2).join(t('targets.separator')),
            count: names.length - 2,
            formatted: formatNumber(names.length - 2, language),
          })}
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Users aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 break-words">{names.join(t('targets.separator'))}</span>
    </span>
  );
}
