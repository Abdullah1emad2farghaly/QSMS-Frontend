/**
 * Public API of the "teachers" feature (School Manager: the Teachers of the
 * active school). Routes are exposed separately through `./routes` (router only).
 */
export { TeacherPicker } from './components/TeacherPicker';
export { teacherKeys } from './constants/query-keys';
export { useSchoolTeachers } from './hooks/useTeachers';
export type { SchoolTeacher, Teacher } from './types/teacher.types';
