/**
 * Public API of the "exams" feature (School Manager: the exams of the active
 * school, Module 30). A student's exam history is shown on the student's
 * record (academics). Routes are exposed separately through `./routes`. The
 * Teacher area (examiners) reuses the status badge, the exam's time span, the
 * score format and the exam types.
 */
export { ExamStatusBadge } from './components/ExamStatusBadge';
export { StudentExamHistory } from './components/StudentExamHistory';
export { examKeys } from './constants/query-keys';
export { useExamWhen } from './hooks/useExamWhen';
export type {
  Exam,
  ExamPendingGroup,
  ExamPendingStudent,
  ExamSort,
  ExamStatus,
} from './types/exam.types';
export { formatScore as formatExamScore } from './utils/exam-display';
