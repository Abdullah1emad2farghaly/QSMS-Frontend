import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog } from '@/components/ui';
import { LocationFields, type LocationValue } from '@/features/public-creation';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useChangeSchoolAddress } from '../hooks/useSchools';
import type { School } from '../types/school.types';

interface ChangeAddressDialogProps {
  school: School;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `PUT /schools/{id}/administrative-unit`: picks a new unit of the school's
 * country down to the last formal level. The endpoint changes the unit only,
 * so the typed locality (village) is shown but not editable here.
 */
export function ChangeAddressDialog({ school, open, onOpenChange }: ChangeAddressDialogProps) {
  const { t } = useTranslation('schools');
  const empty: LocationValue = {
    countryId: school.countryId,
    countryName: '',
    units: [],
    villageName: '',
  };
  const [location, setLocation] = useState<LocationValue>(empty);
  const mutation = useChangeSchoolAddress(school.id);
  const lastUnit = location.units.at(-1);
  const complete = lastUnit?.nextStep === 'ENTER_LOCALITY';

  function close(next: boolean) {
    if (mutation.isPending) return;
    if (!next) {
      setLocation(empty);
      mutation.reset();
    }
    onOpenChange(next);
  }

  function save() {
    if (!lastUnit || !complete) return;
    mutation.mutate(lastUnit.id, {
      onSuccess: (updated) => {
        close(false);
        toast.success(t('address.done', { name: updated.name }));
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('address.title')}
      description={
        school.villageName
          ? t('address.descriptionWithLocality', { locality: school.villageName })
          : t('address.description')
      }
      footer={
        <>
          <Button variant="secondary" disabled={mutation.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button loading={mutation.isPending} disabled={!complete} onClick={save}>
            {t('address.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <LocationFields
          value={location}
          onChange={setLocation}
          onBlur={() => undefined}
          showCountry={false}
          showLocality={false}
        />
        {mutation.isError ? <Alert tone="danger">{getErrorMessage(mutation.error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
