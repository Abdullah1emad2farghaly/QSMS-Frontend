import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { useUpdateGroup } from '../hooks/useGroups';
import {
  groupFormSchema,
  type GroupFormInput,
  type GroupFormValues,
} from '../schemas/group.schema';
import type { Group, UpdateGroupRequest } from '../types/group.types';
import { GROUP_CODE_FIELDS, GROUP_FIELDS } from '../utils/group-errors';
import { GroupFormFields } from './GroupFormFields';

interface EditGroupDialogProps {
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `PATCH /groups/{id}` on an ACTIVE group: the name, learning mode,
 * progression and starting surah. Only what differs is sent; a learning mode or
 * progression change applies from now on and rewrites nothing.
 */
export function EditGroupDialog({ group, open, onOpenChange }: EditGroupDialogProps) {
  const { t } = useTranslation('groups');
  const formId = useId();
  const update = useUpdateGroup(group.id);
  const form = useForm<GroupFormInput, unknown, GroupFormValues>({
    resolver: zodResolver(groupFormSchema),
    values: {
      name: group.name,
      learningMode: group.learningMode,
      progression: group.progression,
      startingSurah: group.startingSurah,
      teacherId: null,
    },
  });
  const errors = form.formState.errors;

  function close(next: boolean) {
    if (update.isPending) return;
    if (!next) {
      update.reset();
      form.reset();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit(({ name, learningMode, progression, startingSurah }) => {
    if (update.isPending) return;
    const body: UpdateGroupRequest = {};
    if (name !== group.name) body.name = name;
    if (learningMode !== null && learningMode !== group.learningMode)
      body.learningMode = learningMode;
    if (progression !== null && progression !== group.progression) body.progression = progression;
    if (startingSurah !== null && startingSurah !== group.startingSurah)
      body.startingSurah = startingSurah;
    if (Object.keys(body).length === 0) {
      close(false);
      toast.info(t('edit.nothingChanged'));
      return;
    }
    update.mutate(body, {
      onSuccess: (updated) => {
        close(false);
        toast.success(t('edit.done', { name: updated.name }));
      },
      onError: (error) => {
        applyServerFieldErrors(error, form.setError, {
          fields: GROUP_FIELDS,
          codeFields: GROUP_CODE_FIELDS,
        });
      },
    });
  });

  const showBanner = update.isError && Object.keys(errors).length === 0;

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('edit.title', { name: group.name })}
      description={t('edit.description')}
      className="sm:max-w-2xl"
      footer={
        <>
          <Button variant="secondary" disabled={update.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={update.isPending}>
            {t('edit.save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-5 pb-2"
      >
        <GroupFormFields form={form} withTeacher={false} />
        {showBanner ? <Alert tone="danger">{getErrorMessage(update.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}
