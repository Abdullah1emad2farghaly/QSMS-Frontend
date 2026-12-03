import { BookOpenCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

import type { TeacherStudyKind } from '../types/study-kit.types';
import { AyahPickerDialog } from './AyahPickerDialog';
import { StartPreview } from './RangePreviews';

interface Point {
  surah: number;
  ayah: number;
}

/**
 * Under a range's start: the ayah it starts with, and a way to choose the
 * start by tapping it in the text instead of typing its number.
 */
export function StartFromText({
  kind,
  start,
  onPick,
  disabled = false,
}: {
  kind: TeacherStudyKind;
  /** The start the form holds now, when complete and within its surah; null otherwise. */
  start: Point | null;
  onPick: (point: Point) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation('quran');
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <StartPreview point={start} />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <BookOpenCheck aria-hidden className="size-4" />
        {t('picker.open')}
      </Button>
      <AyahPickerDialog
        kind={kind}
        open={open}
        onOpenChange={setOpen}
        initial={start}
        onPick={onPick}
      />
    </div>
  );
}
