/**
 * Public API of the "exams" feature (School Manager: the exams of the active
 * school, Module 30). A student's exam history is shown on the student's
 * record (academics). Routes are exposed separately through `./routes`. The
 * Teacher area (examiners) reuses the status badge, the exam's time span, the
 * score format and the exam types; the Parent area also reuses the scores per
 * question, the sorts and the student outcome type.
 */
export { ExamStatusBadge } from './components/ExamStatusBadge';
export { ErrorTotals, QuestionScores } from './components/ResultsPanel';
export { StudentExamHistory } from './components/StudentExamHistory';
export { examKeys } from './constants/query-keys';
export { useExamWhen } from './hooks/useExamWhen';
export type {
  Exam,
  ExamErrorCounts,
  ExamPendingGroup,
  ExamPendingStudent,
  ExamSort,
  ExamStatus,
  StudentExamOutcome,
} from './types/exam.types';
export { EXAM_SORTS } from './types/exam.types';
export { formatScore as formatExamScore } from './utils/exam-display';
