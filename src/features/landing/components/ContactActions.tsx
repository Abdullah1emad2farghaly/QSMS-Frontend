import { MessageCircle, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import { CONTACT_PHONE, CONTACT_TEL_HREF, whatsappHref } from '../constants/contact';
import { CTA_PRIMARY, CTA_SECONDARY } from '../constants/styles';

/**
 * WhatsApp and a direct call: how a visitor asks for an organization (the QSMS
 * team creates it; there is no public self-registration). WhatsApp opens with a
 * prefilled message in the interface language; the number is dialled in
 * international form and shown as it is written in Egypt, left to right.
 */
export function ContactActions({
  className,
  showNumber = false,
}: {
  className?: string;
  showNumber?: boolean;
}) {
  const { t } = useTranslation('landing');
  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      <a
        href={whatsappHref(t('contact.whatsappMessage'))}
        target="_blank"
        rel="noopener noreferrer"
        className={CTA_PRIMARY}
      >
        <MessageCircle aria-hidden className="size-5" />
        {t('contact.whatsapp')}
        <span className="sr-only">{t('contact.opensInNewTab')}</span>
      </a>
      <a href={CONTACT_TEL_HREF} className={CTA_SECONDARY}>
        <Phone aria-hidden className="size-5" />
        {t('contact.call')}
        {showNumber && (
          <bdi dir="ltr" className="font-medium tabular-nums opacity-80">
            {CONTACT_PHONE.display}
          </bdi>
        )}
      </a>
    </div>
  );
}
