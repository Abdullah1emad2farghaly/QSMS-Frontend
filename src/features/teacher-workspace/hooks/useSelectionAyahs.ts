import { useQuery } from '@tanstack/react-query';

import { STALE_TIME } from '@/lib/query';

import { teacherWorkspaceApi } from '../api/teacher-workspace.api';
import { teacherWorkspaceKeys } from '../constants/query-keys';
import type { TeacherStudyKind } from '../types/study-kit.types';

/**
 * One block of 100 ayahs for choosing where a range starts, from the study's
 * own selection endpoint (`/memorization/ayahs` or `/revision/ayahs`: the same
 * Quran either way). Reference data: kept for the session; the previous block
 * stays on screen while the next one loads.
 */
export function useSelectionAyahs(kind: TeacherStudyKind, block: number, enabled: boolean) {
  return useQuery({
    queryKey: teacherWorkspaceKeys.selectionAyahs(kind, block),
    queryFn: () => teacherWorkspaceApi.selectionAyahs(kind, block),
    enabled,
    staleTime: STALE_TIME.static,
    placeholderData: (previous) => previous,
  });
}
