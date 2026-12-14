/**
 * How a visitor reaches the QSMS team. Organizations are created by the team,
 * not by visitors: the landing page offers WhatsApp and a phone call instead.
 * The number is shown as it is written in Egypt and dialled in international form.
 */
export const CONTACT_PHONE = {
  display: '01030150397',
  international: '+201030150397',
} as const;

export const CONTACT_TEL_HREF = `tel:${CONTACT_PHONE.international}`;

/** wa.me takes the number without "+" and an optional prefilled message. */
export function whatsappHref(message: string): string {
  const number = CONTACT_PHONE.international.replace('+', '');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
