import type { AuditDetail, AuditLanguage, AuditRecord } from '@/features/activity-log';

import type { FakeRequest } from './fake-api';

/*
 * The readable fields of an audit record (Swagger 0.84.0), written the way the
 * server writes them: in the request's `Accept-Language` (Arabic by default),
 * from the record's stable values. Only the few values the tests use are
 * known; anything else keeps its stable value, as the API does for a key it
 * does not know.
 */

type Words = Record<AuditLanguage, string>;

const ACTIONS: Record<string, { label: Words; verb: Words }> = {
  CREATE: { label: { en: 'Created', ar: 'إنشاء' }, verb: { en: 'created', ar: 'أنشأ' } },
  UPDATE: { label: { en: 'Updated', ar: 'تعديل' }, verb: { en: 'updated', ar: 'عدّل' } },
  APPROVE: { label: { en: 'Approved', ar: 'موافقة' }, verb: { en: 'approved', ar: 'وافق على' } },
  PAYMENT: {
    label: { en: 'Payment', ar: 'تسجيل دفعة' },
    verb: { en: 'recorded', ar: 'سجّل' },
  },
  STATUS_CHANGE: {
    label: { en: 'Status changed', ar: 'تغيير حالة' },
    verb: { en: 'changed the status of', ar: 'غيّر حالة' },
  },
};

const MODULES: Record<string, Words> = {
  students: { en: 'Students', ar: 'الطلاب' },
  schools: { en: 'Schools', ar: 'المدارس' },
  subscriptions: { en: 'Subscriptions', ar: 'الاشتراكات' },
};

const FIELDS: Record<string, Words> = {
  fullName: { en: 'Full name', ar: 'الاسم الكامل' },
  status: { en: 'Status', ar: 'الحالة' },
  amount: { en: 'Amount', ar: 'المبلغ' },
};

const VALUES: Record<string, Words> = {
  PENDING: { en: 'Pending', ar: 'قيد المراجعة' },
  APPROVED: { en: 'Approved', ar: 'مقبولة' },
  ACTIVE: { en: 'Active', ar: 'نشط' },
};

const UNKNOWN: Words = { en: '(unknown)', ar: '(غير معروف)' };
const SYSTEM: Words = { en: 'The system', ar: 'النظام' };

function details(
  state: Record<string, unknown> | null,
  language: AuditLanguage,
): AuditDetail[] | null {
  if (state === null) return null;
  return Object.entries(state).map(([field, value]) => ({
    field,
    label: FIELDS[field]?.[language] ?? field,
    value,
    displayValue: displayOf(value, language),
  }));
}

/** As the API shows a value: a label for a fixed value, a list joined, an object as JSON; null stays null. */
function displayOf(value: unknown, language: AuditLanguage): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return VALUES[value]?.[language] ?? value;
  if (typeof value === 'number' || typeof value === 'boolean') return `${value}`;
  if (Array.isArray(value)) return value.map((item) => displayOf(item, language) ?? '').join(', ');
  return JSON.stringify(value);
}

type StableRecord = Omit<
  AuditRecord,
  | 'language'
  | 'actionLabel'
  | 'moduleLabel'
  | 'entityTypeLabel'
  | 'description'
  | 'beforeDetails'
  | 'afterDetails'
  | 'eventType'
> &
  Partial<AuditRecord>;

/** The record with its readable fields in `language`; readable fields it already carries are kept. */
export function readableAudit(record: StableRecord, language: AuditLanguage = 'en'): AuditRecord {
  const action = ACTIONS[record.action];
  const actor =
    record.actorName ?? (record.actorUserId === null ? SYSTEM[language] : UNKNOWN[language]);
  const type = record.entityTypeName?.[language] ?? record.entityType;
  const object = record.entityName ? `${type} ${record.entityName}` : type;
  const description =
    language === 'en'
      ? `${actor} ${action?.verb.en ?? record.action} the ${object}.`
      : `${actor} ${action?.verb.ar ?? record.action} ${object}.`;
  return {
    eventType: null,
    language,
    actionLabel: action?.label[language] ?? record.action,
    moduleLabel: MODULES[record.module]?.[language] ?? record.module,
    entityTypeLabel: record.entityTypeName?.[language] ?? null,
    description,
    beforeDetails: details(record.before, language),
    afterDetails: details(record.after, language),
    ...record,
  };
}

/** The language a fake request asked for (`Accept-Language`); Arabic, the API's default, when none. */
export function requestLanguage(request: FakeRequest): AuditLanguage {
  return request.language?.startsWith('en') ? 'en' : 'ar';
}

const READABLE_FIELDS = [
  'language',
  'actionLabel',
  'moduleLabel',
  'entityTypeLabel',
  'description',
  'beforeDetails',
  'afterDetails',
] as const;

/** The same record as the API would write it for a request in `language`. */
export function auditIn(record: AuditRecord, language: AuditLanguage): AuditRecord {
  const stable: Partial<AuditRecord> = { ...record };
  for (const field of READABLE_FIELDS) delete stable[field];
  return readableAudit(stable as StableRecord, language);
}
