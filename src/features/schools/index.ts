/**
 * Public API of the "schools" feature: the Organization Manager's schools
 * (list, details, creation, status and address changes, managers) and the
 * School Manager area (its route map, the active school, the school dashboard).
 * Routes are exposed separately through `./routes` (router only).
 */
export { SchoolPicker } from './components/SchoolPicker';
export { activeSchoolKeys } from './constants/query-keys';
export { SCHOOL_AREA_ROUTES } from './constants/routes';
export { useActiveSchool, useActiveSchoolId } from './hooks/useActiveSchool';
export type { School, SchoolStatus } from './types/school.types';
export { addressUnits } from './utils/school-display';
