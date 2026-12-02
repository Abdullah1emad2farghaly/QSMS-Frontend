/**
 * Public API of the "exams" feature (School Manager: the exams of the active
 * school, Module 30). A student's exam history is shown on the student's
 * record (academics). Routes are exposed separately through `./routes`.
 */
export { StudentExamHistory } from './components/StudentExamHistory';
export { examKeys } from './constants/query-keys';
export type { Exam, ExamSort, ExamStatus } from './types/exam.types';
