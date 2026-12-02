import { CalendarClock, ChevronDown, Clock, Pencil, Plus, RotateCw, Trash2 } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import {
  Alert,
  Button,
  Combobox,
  ConfirmDialog,
  Dialog,
  FormField,
  Input,
  Skeleton,
  type ComboboxOption,
} from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { cn } from '@/lib/utils/cn';
import { formatDateTime, formatWallClock } from '@/lib/utils/format-date';
import { toast } from '@/stores/toast.store';

import { useGroupSlots, useRemoveSlot, useSaveSlot, useSlotHistory } from '../hooks/useSchedule';
import { slotFormSchema, type SlotFormInput, type SlotFormValues } from '../schemas/group.schema';
import {
  DAYS_OF_WEEK,
  type DayOfWeek,
  type Group,
  type ScheduleSlot,
  type SlotRequest,
} from '../types/group.types';
import { weekOf } from '../utils/group-display';
import { SLOT_CODE_FIELDS, SLOT_FIELDS } from '../utils/group-errors';

interface SlotDialogProps {
  group: Group;
  /** The slot to change, or null to add one. */
  slot: ScheduleSlot | null;
  /** Days that already have a slot (the API allows ONE per weekday). */
  takenDays: readonly DayOfWeek[];
  initialDay: DayOfWeek | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Adds a weekly slot (`POST`) or changes one (`PATCH`: the API retires it and
 * answers its replacement). Only free weekdays are offered; the times are the
 * school's local wall-clock (`HH:MM`, 24-hour), the end after the start.
 */
function SlotDialog({ group, slot, takenDays, initialDay, open, onOpenChange }: SlotDialogProps) {
  const { t } = useTranslation('groups');
  const formId = useId();
  const save = useSaveSlot(group.id);
  const form = useForm<SlotFormInput, unknown, SlotFormValues>({
    resolver: zodResolver(slotFormSchema),
    values: {
      dayOfWeek: slot?.dayOfWeek ?? initialDay,
      startTime: slot?.startTime ?? '',
      endTime: slot?.endTime ?? '',
    },
  });
  const errors = form.formState.errors;

  const dayOptions = useMemo<ComboboxOption[]>(
    () =>
      DAYS_OF_WEEK.map((day) => ({
        value: day,
        label: t(`days.${day}`),
        disabled: day !== slot?.dayOfWeek && takenDays.includes(day),
        description:
          day !== slot?.dayOfWeek && takenDays.includes(day) ? t('schedule.dayTaken') : undefined,
      })),
    [t, takenDays, slot?.dayOfWeek],
  );

  function close(next: boolean) {
    if (save.isPending) return;
    if (!next) {
      save.reset();
      form.reset();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit(({ dayOfWeek, startTime, endTime }) => {
    if (dayOfWeek === null || save.isPending) return;
    let body: Partial<SlotRequest> = { dayOfWeek, startTime, endTime };
    if (slot) {
      body = {};
      if (dayOfWeek !== slot.dayOfWeek) body.dayOfWeek = dayOfWeek;
      if (startTime !== slot.startTime) body.startTime = startTime;
      if (endTime !== slot.endTime) body.endTime = endTime;
      if (Object.keys(body).length === 0) {
        close(false);
        toast.info(t('schedule.nothingChanged'));
        return;
      }
    }
    save.mutate(
      { slotId: slot?.id ?? null, body },
      {
        onSuccess: (saved) => {
          close(false);
          toast.success(
            t(slot ? 'schedule.changed' : 'schedule.added', { day: t(`days.${saved.dayOfWeek}`) }),
          );
        },
        onError: (error) => {
          applyServerFieldErrors(error, form.setError, {
            fields: SLOT_FIELDS,
            codeFields: SLOT_CODE_FIELDS,
          });
        },
      },
    );
  });

  const showBanner = save.isError && Object.keys(errors).length === 0;

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={
        slot
          ? t('schedule.changeTitle', { day: t(`days.${slot.dayOfWeek}`) })
          : t('schedule.addTitle')
      }
      description={slot ? t('schedule.changeDescription') : t('schedule.addDescription')}
      footer={
        <>
          <Button variant="secondary" disabled={save.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={save.isPending}>
            {slot ? t('schedule.saveChange') : t('schedule.add')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-4 pb-2"
      >
        <Controller
          control={form.control}
          name="dayOfWeek"
          render={({ field, fieldState }) => (
            <FormField label={t('fields.day')} error={fieldErrorMessage(fieldState.error)} required>
              {(control) => (
                <Combobox
                  {...control}
                  value={field.value}
                  onChange={(value) =>
                    field.onChange(DAYS_OF_WEEK.find((day) => day === value) ?? null)
                  }
                  onBlur={field.onBlur}
                  options={dayOptions}
                  placeholder={t('schedule.dayPlaceholder')}
                />
              )}
            </FormField>
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={t('fields.startTime')}
            error={fieldErrorMessage(errors.startTime)}
            required
          >
            {(control) => (
              <Input {...control} {...form.register('startTime')} type="time" step={60} dir="ltr" />
            )}
          </FormField>
          <FormField label={t('fields.endTime')} error={fieldErrorMessage(errors.endTime)} required>
            {(control) => (
              <Input {...control} {...form.register('endTime')} type="time" step={60} dir="ltr" />
            )}
          </FormField>
        </div>
        <p className="text-sm text-pretty text-muted-foreground">{t('schedule.rules')}</p>
        {showBanner ? <Alert tone="danger">{getErrorMessage(save.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}

/** Retired slots of the group (`GET /group-schedules/{id}/slots/history`), loaded when opened. */
function PastSlots({ group, language }: { group: Group; language: string }) {
  const { t } = useTranslation('groups');
  const [open, setOpen] = useState(false);
  const history = useSlotHistory(group.id, { enabled: open });
  const retired = (history.data ?? []).filter((slot) => slot.status === 'RETIRED').reverse();

  return (
    <section aria-labelledby="past-slots" className="rounded-2xl border border-border bg-surface">
      <h3 id="past-slots">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-start text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {t('schedule.pastTitle')}
          <ChevronDown
            aria-hidden
            className={cn(
              'size-4 text-muted-foreground transition-transform',
              open && 'rotate-180',
            )}
          />
        </button>
      </h3>
      {open ? (
        <div className="border-t border-border px-5 py-4">
          {history.data ? (
            retired.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('schedule.pastEmpty')}</p>
            ) : (
              <ul className="divide-y divide-border">
                {retired.map((slot) => (
                  <li
                    key={slot.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
                  >
                    <span>
                      <span className="font-medium">{t(`days.${slot.dayOfWeek}`)}</span>{' '}
                      <span className="text-muted-foreground tabular-nums">
                        {t('schedule.range', {
                          start: formatWallClock(slot.startTime, language),
                          end: formatWallClock(slot.endTime, language),
                        })}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {slot.retireReason ? t(`schedule.retireReason.${slot.retireReason}`) : null}
                      {slot.retiredAt ? ` · ${formatDateTime(slot.retiredAt, language)}` : null}
                    </span>
                  </li>
                ))}
              </ul>
            )
          ) : history.isError ? (
            <Alert tone="danger">{getErrorMessage(history.error)}</Alert>
          ) : (
            <div role="status">
              <span className="sr-only">{t('loading')}</span>
              <Skeleton className="h-10 w-full" />
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

/**
 * The group's weekly schedule (`GET /group-schedules/{id}/slots`) as a week,
 * Saturday first, with at most ONE slot per weekday as the API allows. On an
 * ACTIVE group each day can get a slot, and each slot can be changed or removed.
 */
export function ScheduleTab({ group }: { group: Group }) {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const slots = useGroupSlots(group.id);
  const remove = useRemoveSlot(group.id);
  const [dialog, setDialog] = useState<
    | { kind: 'save'; slot: ScheduleSlot | null; day: DayOfWeek | null }
    | { kind: 'remove'; slot: ScheduleSlot }
    | null
  >(null);
  const editable = group.status === 'ACTIVE';
  const week = slots.data ? weekOf(slots.data) : null;
  const takenDays = (slots.data ?? [])
    .filter((slot) => slot.status === 'ACTIVE')
    .map((slot) => slot.dayOfWeek);

  if (slots.isError && !slots.data) {
    return (
      <Alert
        tone="danger"
        title={t('schedule.error')}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={slots.isFetching}
            onClick={() => void slots.refetch()}
          >
            {slots.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(slots.error)}
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
          <Clock aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t('schedule.intro')}
        </p>
        {editable && takenDays.length < DAYS_OF_WEEK.length ? (
          <Button onClick={() => setDialog({ kind: 'save', slot: null, day: null })}>
            <Plus aria-hidden className="size-4" />
            {t('schedule.add')}
          </Button>
        ) : null}
      </div>

      {week ? (
        takenDays.length === 0 && !editable ? (
          <EmptyState icon={CalendarClock} title={t('schedule.emptyArchived')} />
        ) : (
          <ol
            aria-label={t('schedule.weekLabel')}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
          >
            {week.map(({ day, slot }) => (
              <li
                key={day}
                className={cn(
                  'flex min-h-32 min-w-0 flex-col gap-2 rounded-2xl border p-4',
                  slot
                    ? 'border-primary/30 bg-primary-soft/40'
                    : 'border-dashed border-input bg-surface',
                )}
              >
                <p className="text-sm font-semibold">{t(`days.${day}`)}</p>
                {slot ? (
                  <>
                    <p className="text-base font-semibold tabular-nums">
                      {t('schedule.range', {
                        start: formatWallClock(slot.startTime, language),
                        end: formatWallClock(slot.endTime, language),
                      })}
                    </p>
                    {editable ? (
                      <div className="mt-auto flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t('schedule.changeLabel', { day: t(`days.${day}`) })}
                          onClick={() => setDialog({ kind: 'save', slot, day })}
                          className="size-9"
                        >
                          <Pencil aria-hidden className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t('schedule.removeLabel', { day: t(`days.${day}`) })}
                          onClick={() => setDialog({ kind: 'remove', slot })}
                          className="size-9 text-destructive hover:bg-destructive-soft"
                        >
                          <Trash2 aria-hidden className="size-4" />
                        </Button>
                      </div>
                    ) : null}
                  </>
                ) : editable ? (
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: 'save', slot: null, day })}
                    aria-label={t('schedule.addFor', { day: t(`days.${day}`) })}
                    className="mt-auto inline-flex items-center gap-1.5 self-start rounded-md text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Plus aria-hidden className="size-4" />
                    {t('schedule.addShort')}
                  </button>
                ) : (
                  <p className="text-sm text-muted-foreground">{t('schedule.noSlot')}</p>
                )}
              </li>
            ))}
          </ol>
        )
      ) : (
        <div role="status" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <span className="sr-only">{t('loading')}</span>
          {DAYS_OF_WEEK.map((day) => (
            <Skeleton key={day} className="h-32 rounded-2xl" />
          ))}
        </div>
      )}

      <PastSlots group={group} language={language} />

      {editable && dialog?.kind === 'save' ? (
        <SlotDialog
          group={group}
          slot={dialog.slot}
          initialDay={dialog.day}
          takenDays={takenDays}
          open
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
        />
      ) : null}
      {editable && dialog?.kind === 'remove' ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              remove.reset();
              setDialog(null);
            }
          }}
          title={t('schedule.removeTitle', { day: t(`days.${dialog.slot.dayOfWeek}`) })}
          description={t('schedule.removeDescription')}
          confirmLabel={t('schedule.remove')}
          tone="danger"
          loading={remove.isPending}
          onConfirm={() =>
            remove.mutate(dialog.slot.id, {
              onSuccess: () => {
                toast.success(t('schedule.removed', { day: t(`days.${dialog.slot.dayOfWeek}`) }));
                setDialog(null);
              },
            })
          }
        >
          {remove.isError ? <Alert tone="danger">{getErrorMessage(remove.error)}</Alert> : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
