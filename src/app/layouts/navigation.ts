import {
  BookOpen,
  BookOpenText,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  Building2,
  FileUp,
  History,
  Inbox,
  GraduationCap,
  LayoutDashboard,
  MapPinned,
  School,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

import type { AuthSession } from '@/features/auth';
import { ORGANIZATION_ROUTES } from '@/features/organizations';
import { PARENT_AREA_ROUTES } from '@/features/parent-portal';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { TEACHER_AREA_ROUTES } from '@/features/teacher-workspace';

export interface NavItem {
  to: string;
  /** Key in the `shell` namespace. */
  labelKey:
    | 'nav.dashboard'
    | 'nav.schools'
    | 'nav.schoolRequests'
    | 'nav.regionManagers'
    | 'nav.reports'
    | 'nav.activityLog'
    | 'nav.organizationProfile'
    | 'nav.students'
    | 'nav.parents'
    | 'nav.teachers'
    | 'nav.groups'
    | 'nav.exams'
    | 'nav.mushaf'
    | 'nav.billing'
    | 'nav.import'
    | 'nav.schedule';
  icon: LucideIcon;
  /** Active only on this exact path (a section home that is a prefix of its pages). */
  end?: boolean;
}

export interface NavSection {
  id: string;
  /** Key in the `shell` namespace. */
  labelKey:
    | 'nav.sections.organization'
    | 'nav.sections.school'
    | 'nav.sections.teaching'
    | 'nav.sections.family';
  items: NavItem[];
}

/**
 * Sidebar sections for the ACTIVE role. Only pages that exist are listed:
 * each later phase adds its items here (schools, requests…).
 */
export function navigationFor(session: AuthSession): NavSection[] {
  if (session.activeRole === 'ORGANIZATION_MANAGER' && session.entityKind === 'ORGANIZATION') {
    return [
      {
        id: 'organization',
        labelKey: 'nav.sections.organization',
        items: [
          {
            to: ORGANIZATION_ROUTES.DASHBOARD,
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
          },
          { to: ORGANIZATION_ROUTES.SCHOOLS, labelKey: 'nav.schools', icon: School },
          { to: ORGANIZATION_ROUTES.SCHOOL_REQUESTS, labelKey: 'nav.schoolRequests', icon: Inbox },
          {
            to: ORGANIZATION_ROUTES.REGION_MANAGERS,
            labelKey: 'nav.regionManagers',
            icon: MapPinned,
          },
          { to: ORGANIZATION_ROUTES.REPORTS, labelKey: 'nav.reports', icon: ChartColumn },
          { to: ORGANIZATION_ROUTES.ACTIVITY_LOG, labelKey: 'nav.activityLog', icon: History },
          { to: ORGANIZATION_ROUTES.PROFILE, labelKey: 'nav.organizationProfile', icon: Building2 },
        ],
      },
    ];
  }
  if (session.activeRole === 'SCHOOL_MANAGER' && session.entityKind === 'SCHOOL') {
    // Only built pages are listed; later School Manager phases add theirs here.
    return [
      {
        id: 'school',
        labelKey: 'nav.sections.school',
        items: [
          {
            to: SCHOOL_AREA_ROUTES.DASHBOARD,
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
          },
          { to: SCHOOL_AREA_ROUTES.STUDENTS, labelKey: 'nav.students', icon: GraduationCap },
          { to: SCHOOL_AREA_ROUTES.PARENTS, labelKey: 'nav.parents', icon: UsersRound },
          { to: SCHOOL_AREA_ROUTES.TEACHERS, labelKey: 'nav.teachers', icon: BookOpenText },
          { to: SCHOOL_AREA_ROUTES.GROUPS, labelKey: 'nav.groups', icon: Users },
          { to: SCHOOL_AREA_ROUTES.EXAMS, labelKey: 'nav.exams', icon: ClipboardCheck },
          { to: SCHOOL_AREA_ROUTES.BILLING, labelKey: 'nav.billing', icon: Wallet },
          { to: SCHOOL_AREA_ROUTES.REPORTS, labelKey: 'nav.reports', icon: ChartColumn },
          { to: SCHOOL_AREA_ROUTES.IMPORT, labelKey: 'nav.import', icon: FileUp },
          { to: SCHOOL_AREA_ROUTES.ACTIVITY, labelKey: 'nav.activityLog', icon: History },
        ],
      },
    ];
  }
  if (session.activeRole === 'TEACHER' && session.entityKind === 'SCHOOL') {
    // Only built pages are listed; later Teacher phases add theirs here.
    return [
      {
        id: 'teaching',
        labelKey: 'nav.sections.teaching',
        items: [
          {
            to: TEACHER_AREA_ROUTES.DASHBOARD,
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
          },
          { to: TEACHER_AREA_ROUTES.GROUPS, labelKey: 'nav.groups', icon: Users },
          { to: TEACHER_AREA_ROUTES.SCHEDULE, labelKey: 'nav.schedule', icon: CalendarDays },
          { to: TEACHER_AREA_ROUTES.EXAMS, labelKey: 'nav.exams', icon: ClipboardCheck },
          { to: TEACHER_AREA_ROUTES.MUSHAF, labelKey: 'nav.mushaf', icon: BookOpen },
        ],
      },
    ];
  }
  if (session.activeRole === 'PARENT') {
    // Only built pages are listed; later Parent phases add theirs here.
    return [
      {
        id: 'family',
        labelKey: 'nav.sections.family',
        items: [
          {
            to: PARENT_AREA_ROUTES.DASHBOARD,
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
          },
          { to: PARENT_AREA_ROUTES.EXAMS, labelKey: 'nav.exams', icon: ClipboardCheck },
          { to: PARENT_AREA_ROUTES.REPORTS, labelKey: 'nav.reports', icon: ChartColumn },
        ],
      },
    ];
  }
  return [];
}
