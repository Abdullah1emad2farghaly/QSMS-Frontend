import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog } from '@/components/ui';
import { GpsField, MAX_GPS_ACCURACY_METERS, type Gps } from '@/features/public-creation';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useCorrectSchoolGps } from '../hooks/useSchools';
import type { School } from '../types/school.types';
import { GpsReading } from './SchoolLocationSection';

interface CorrectGpsDialogProps {
  school: School;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `PATCH /schools/{id}/gps` while the school is PENDING. The new reading comes
 * from the device (latitude, longitude and its real accuracy, which the API
 * requires to be 20 m or better); nothing else of the school is sent.
 */
export function CorrectGpsDialog({ school, open, onOpenChange }: CorrectGpsDialogProps) {
  const { t } = useTranslation('schools');
  const [gps, setGps] = useState<Gps | null>(null);
  const correct = useCorrectSchoolGps(school.id);
  const usable = gps !== null && gps.accuracyMeters <= MAX_GPS_ACCURACY_METERS;

  function close(next: boolean) {
    if (correct.isPending) return;
    if (!next) {
      setGps(null);
      correct.reset();
    }
    onOpenChange(next);
  }

  function save() {
    if (!gps || !usable || correct.isPending) return;
    correct.mutate(gps, {
      onSuccess: (updated) => {
        close(false);
        toast.success(t('review.gps.done', { name: updated.name }));
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('review.gps.title')}
      description={t('review.gps.description')}
      footer={
        <>
          <Button variant="secondary" disabled={correct.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button loading={correct.isPending} disabled={!usable} onClick={save}>
            {t('review.gps.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-5 pb-2">
        <div className="rounded-xl border border-border px-4 py-3 text-sm">
          <p className="mb-1 font-medium">{t('review.gps.current')}</p>
          <GpsReading gps={school.gps} />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{t('review.gps.new')}</p>
          <GpsField value={gps} onChange={setGps} />
        </div>
        {correct.isError ? <Alert tone="danger">{getErrorMessage(correct.error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
