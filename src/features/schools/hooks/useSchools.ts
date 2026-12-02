import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { organizationKeys, useActiveOrganizationId } from '@/features/organizations';
import type { Gps } from '@/features/public-creation';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { schoolsApi } from '../api/schools.api';
import { schoolKeys } from '../constants/query-keys';
import type { CreateSchoolRequest, School, SchoolListParams } from '../types/school.types';

/** The active organization id, or a placeholder that keeps queries disabled. */
function useScope() {
  const organizationId = useActiveOrganizationId();
  return { organizationId: organizationId ?? 'none', enabled: organizationId !== null };
}

/**
 * One page of the active organization's schools. While another page or filter
 * loads, the previous page stays visible, but only if it is of the SAME
 * organization: another organization's schools are never used as a placeholder.
 */
export function useSchoolList(params: SchoolListParams) {
  const { organizationId, enabled } = useScope();
  return useQuery({
    queryKey: schoolKeys.list(organizationId, params),
    queryFn: () => schoolsApi.list(params),
    enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === organizationId ? previous : undefined,
  });
}

export function useSchool(schoolId: string) {
  const { organizationId, enabled } = useScope();
  return useQuery({
    queryKey: schoolKeys.detail(organizationId, schoolId),
    queryFn: () => schoolsApi.get(schoolId),
    enabled,
    staleTime: STALE_TIME.short,
  });
}

export function useSchoolManager(schoolId: string, options: { enabled: boolean }) {
  const { organizationId, enabled } = useScope();
  return useQuery({
    queryKey: schoolKeys.manager(organizationId, schoolId),
    queryFn: () => schoolsApi.manager(schoolId),
    enabled: enabled && options.enabled,
    staleTime: STALE_TIME.short,
  });
}

export function useSchoolManagerHistory(schoolId: string, options: { enabled: boolean }) {
  const { organizationId, enabled } = useScope();
  return useQuery({
    queryKey: schoolKeys.managerHistory(organizationId, schoolId),
    queryFn: () => schoolsApi.managerHistory(schoolId),
    enabled: enabled && options.enabled,
    staleTime: STALE_TIME.short,
  });
}

/**
 * After a school changes: store the API's answer as the school's details, and
 * refetch the lists and the dashboard counts of the same organization.
 */
function useSchoolChanged() {
  const queryClient = useQueryClient();
  const { organizationId } = useScope();
  return (school: School) => {
    queryClient.setQueryData(schoolKeys.detail(organizationId, school.id), school);
    void queryClient.invalidateQueries({ queryKey: schoolKeys.lists(organizationId) });
    void queryClient.invalidateQueries({ queryKey: organizationKeys.dashboard(organizationId) });
  };
}

export function useCreateSchool() {
  const onChanged = useSchoolChanged();
  return useMutation({
    mutationFn: (body: CreateSchoolRequest) => schoolsApi.create(body),
    onSuccess: onChanged,
  });
}

export function useSchoolStatusChange(schoolId: string) {
  const onChanged = useSchoolChanged();
  return useMutation({
    mutationFn: (change: 'deactivate' | 'reactivate') =>
      change === 'deactivate' ? schoolsApi.deactivate(schoolId) : schoolsApi.reactivate(schoolId),
    onSuccess: onChanged,
  });
}

export function useChangeSchoolAddress(schoolId: string) {
  const onChanged = useSchoolChanged();
  return useMutation({
    mutationFn: (administrativeUnitId: string) =>
      schoolsApi.setAdministrativeUnit(schoolId, administrativeUnitId),
    onSuccess: onChanged,
  });
}

/**
 * When a review is refused because the school changed meanwhile (decided by
 * someone else, GPS locked, deleted), reload it so the page shows its real state.
 */
function useReloadIfStale(schoolId: string) {
  const queryClient = useQueryClient();
  const { organizationId } = useScope();
  return (error: unknown) => {
    if (
      hasErrorCode(
        error,
        'SCHOOL_INVALID_STATUS_TRANSITION',
        'SCHOOL_GPS_LOCKED',
        'SCHOOL_NOT_FOUND',
      )
    ) {
      void queryClient.invalidateQueries({ queryKey: schoolKeys.detail(organizationId, schoolId) });
      void queryClient.invalidateQueries({ queryKey: schoolKeys.lists(organizationId) });
    }
  };
}

/** `POST /schools/{id}/approve`. The requester may become the manager, so the manager data is reloaded too. */
export function useApproveSchool(schoolId: string) {
  const queryClient = useQueryClient();
  const { organizationId } = useScope();
  const onChanged = useSchoolChanged();
  const onError = useReloadIfStale(schoolId);
  return useMutation({
    mutationFn: () => schoolsApi.approve(schoolId),
    onSuccess: ({ school }) => {
      onChanged(school);
      void queryClient.invalidateQueries({
        queryKey: schoolKeys.manager(organizationId, schoolId),
      });
      void queryClient.invalidateQueries({
        queryKey: schoolKeys.managerHistory(organizationId, schoolId),
      });
    },
    onError,
  });
}

/** `POST /schools/{id}/reject` with the mandatory reason. */
export function useRejectSchool(schoolId: string) {
  const onChanged = useSchoolChanged();
  const onError = useReloadIfStale(schoolId);
  return useMutation({
    mutationFn: (reason: string) => schoolsApi.reject(schoolId, { reason }),
    onSuccess: onChanged,
    onError,
  });
}

/** `PATCH /schools/{id}/gps` while the school is PENDING. */
export function useCorrectSchoolGps(schoolId: string) {
  const onChanged = useSchoolChanged();
  const onError = useReloadIfStale(schoolId);
  return useMutation({
    mutationFn: (gps: Gps) => schoolsApi.correctGps(schoolId, gps),
    onSuccess: onChanged,
    onError,
  });
}

/** Reloads the school's current manager and history (after assigning or ending). */
function useManagerChanged(schoolId: string) {
  const queryClient = useQueryClient();
  const { organizationId } = useScope();
  return () => {
    void queryClient.invalidateQueries({ queryKey: schoolKeys.manager(organizationId, schoolId) });
    void queryClient.invalidateQueries({
      queryKey: schoolKeys.managerHistory(organizationId, schoolId),
    });
    // Who manages what also shows in the organization's user list (linked as SCHOOL_MANAGER).
    void queryClient.invalidateQueries({ queryKey: ['organizations', organizationId, 'users'] });
  };
}

/** `PUT /schools/{id}/manager` */
export function useAssignSchoolManager(schoolId: string) {
  const onChanged = useManagerChanged(schoolId);
  return useMutation({
    mutationFn: (userId: string) => schoolsApi.assignManager(schoolId, userId),
    onSuccess: onChanged,
    // Someone else may have appointed a manager meanwhile: show the real one.
    onError: (error) => {
      if (hasErrorCode(error, 'SCHOOL_ALREADY_HAS_MANAGER', 'SCHOOL_NOT_ACTIVE')) onChanged();
    },
  });
}

/** `DELETE /schools/{id}/manager` */
export function useEndSchoolManager(schoolId: string) {
  const onChanged = useManagerChanged(schoolId);
  return useMutation({
    mutationFn: () => schoolsApi.endManager(schoolId),
    onSuccess: onChanged,
    onError: (error) => {
      if (hasErrorCode(error, 'SCHOOL_MANAGER_ASSIGNMENT_NOT_FOUND')) onChanged();
    },
  });
}
