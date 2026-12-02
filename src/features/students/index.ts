/**
 * Public API of the "students" feature (School Manager: the students of the
 * active school, registered under their Parent). Routes are exposed separately
 * through `./routes` (router only).
 */
export { StudentPicker } from './components/StudentPicker';
export { StudentStatusBadge } from './components/StudentStatusBadge';
export { studentKeys } from './constants/query-keys';
export { useStudent } from './hooks/useStudents';
export type { Student, StudentStatus, StudentWithGroup } from './types/student.types';
export { STUDENT_STATUSES } from './types/student.types';
