import { Bell, ClipboardCheck, Users, type LucideIcon } from 'lucide-react';

/**
 * An icon for the notification kinds the API names (`EXAM_RESULT_RECORDED`,
 * the `Notification.type` example; `GROUP_STUDENT_MOVED`, sent to a Parent
 * when a child changes group); any other kind gets the bell, as `type` is an
 * open list. Only the icon depends on the kind: title and text are the API's.
 */
const ICONS: Readonly<Record<string, LucideIcon>> = {
  EXAM_RESULT_RECORDED: ClipboardCheck,
  GROUP_STUDENT_MOVED: Users,
};

export function notificationIcon(type: string): LucideIcon {
  return ICONS[type] ?? Bell;
}

/** The count on the bell: exact up to 99, then "99+". */
export function badgeCount(count: number, format: (value: number) => string): string {
  return count > 99 ? `${format(99)}+` : format(count);
}
