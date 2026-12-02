import {
  BookOpenText,
  Building2,
  Coins,
  GraduationCap,
  MapPinned,
  School,
  ShieldCheck,
  UsersRound,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

import { KNOWN_ROLES, type KnownRole } from '../types/auth.types';

export const ROLE_ICONS: Readonly<Record<KnownRole, LucideIcon>> = {
  MAIN_ADMIN: ShieldCheck,
  ORGANIZATION_MANAGER: Building2,
  REGION_MANAGER: MapPinned,
  SCHOOL_MANAGER: School,
  TEACHER: BookOpenText,
  STUDENT: GraduationCap,
  PARENT: UsersRound,
  SUBSCRIPTION_COLLECTOR: Coins,
};

export const FALLBACK_ROLE_ICON = UserRound;

export function isKnownRole(role: string): role is KnownRole {
  return (KNOWN_ROLES as readonly string[]).includes(role);
}
