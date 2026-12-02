import { useTranslation } from 'react-i18next';

import { formatCalendarDate, formatTimeInZone } from '@/lib/utils/format-date';

import { EXAM_TIME_ZONE } from '../types/exam.types';
import { cairoDate } from '../utils/cairo-time';

/**
 * When an exam takes place, in Africa/Cairo: the day, the start and the end
 * (or "no end time: completed by the school manager").
 */
export function useExamWhen(startAt: string, endAt: string | null) {
  const { t, i18n } = useTranslation('exams');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const time = (iso: string) =>
    formatTimeInZone(iso, language, EXAM_TIME_ZONE, { zoneName: false });
  const startDay = cairoDate(startAt);
  const endDay = endAt === null ? null : cairoDate(endAt);
  const day = formatCalendarDate(startDay, language);
  const dayMedium = formatCalendarDate(startDay, language, 'medium');

  let span: string;
  if (endAt === null || endDay === null) span = t('when.openEnded', { start: time(startAt) });
  else if (endDay === startDay) span = t('when.range', { start: time(startAt), end: time(endAt) });
  else
    span = t('when.rangeDays', {
      start: time(startAt),
      endDay: formatCalendarDate(endDay, language, 'medium'),
      end: time(endAt),
    });
  return { day, dayMedium, startDay, span, language };
}
