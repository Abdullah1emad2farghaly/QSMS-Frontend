/**
 * Keys of the Teacher area. Every key starts with the session's ACTIVE school
 * id, so data kept for one school never shows in another (a switch also clears
 * the whole cache). The `/…/mine` endpoints answer for every school of the
 * Teacher; what is cached under a key is already kept to that school.
 */
export const teacherWorkspaceKeys = {
  all: (schoolId: string) => ['teacher-workspace', schoolId] as const,
  /** `GET /teachers/me`: the caller's own profile. */
  profile: (schoolId: string) => ['teacher-workspace', schoolId, 'profile'] as const,
  /** `GET /groups/mine`, kept to the active school. */
  groups: (schoolId: string) => ['teacher-workspace', schoolId, 'groups'] as const,
  /** `GET /group-schedules/mine`, kept to the active school. */
  schedule: (schoolId: string) => ['teacher-workspace', schoolId, 'schedule'] as const,
  /** `GET /sessions/mine` of one business day (`YYYY-MM-DD`, Africa/Cairo), kept to the active school. */
  sessionsOn: (schoolId: string, date: string) =>
    ['teacher-workspace', schoolId, 'sessions', date] as const,
};

/** Lists that show what is happening now refresh every minute while open. */
export const LIVE_REFRESH_MS = 60_000;
