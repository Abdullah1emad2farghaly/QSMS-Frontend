import { FileQuestion } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ROUTES } from '@/app/router/routes';
import { ErrorState } from '@/components/feedback';

export default function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <ErrorState
      icon={FileQuestion}
      title={t('feedback.notFoundTitle')}
      description={t('feedback.notFoundDescription')}
      action={
        <Link
          to={ROUTES.HOME}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {t('feedback.goHome')}
        </Link>
      }
    />
  );
}
