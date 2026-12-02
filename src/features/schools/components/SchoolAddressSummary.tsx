import { useTranslation } from 'react-i18next';

import type { School } from '../types/school.types';
import { addressUnits } from '../utils/school-display';

/** Two lines for lists: locality and unit, then the unit's parent. */
export function SchoolAddressSummary({ school }: { school: School }) {
  const { t } = useTranslation('schools');
  const units = addressUnits(school);
  const place = units.at(-1);
  const parent = units.at(-2);
  if (!place && !school.villageName) {
    return <span className="text-muted-foreground">{t('details.noAddress')}</span>;
  }
  return (
    <div className="min-w-0">
      <p>{[school.villageName, place].filter(Boolean).join(t('separator'))}</p>
      {parent ? <p className="text-xs text-muted-foreground">{parent}</p> : null}
    </div>
  );
}
