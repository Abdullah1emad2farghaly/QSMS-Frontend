import type { Exam, ExamResults, StudentExamOutcome } from '@/features/exams/types/exam.types';

/*
 * Exams of school-1 in the Swagger shapes. exam-1 is on Monday 7 December
 * 2026, 10:00–12:00 in Cairo (08:00–10:00 UTC), for group-1, 5 questions of 10.
 */

export function exam(overrides: Partial<Exam> = {}): Exam {
  return {
    id: 'exam-1',
    schoolId: 'school-1',
    status: 'DRAFT',
    wholeSchool: false,
    groupIds: ['group-1'],
    startAt: '2026-12-07T08:00:00.000Z',
    endAt: '2026-12-07T10:00:00.000Z',
    questionCount: 5,
    maxScore: 10,
    maxTotal: 50,
    examiners: [],
    createdAt: '2026-11-25T08:00:00.000Z',
    resultsApprovedAt: null,
    ...overrides,
  };
}

export function examResults(overrides: Partial<ExamResults> = {}): ExamResults {
  return {
    examId: 'exam-1',
    status: 'COMPLETED',
    resultsApprovedAt: null,
    results: [
      {
        id: 'res-1',
        examId: 'exam-1',
        studentId: 'student-1',
        groupId: 'group-1',
        scores: [8.5, 10, 9, 7, 6],
        total: 40.5,
        maxTotal: 50,
        recordedAt: '2026-12-07T09:00:00.000Z',
        questions: [
          { question: 1, score: 8.5, hiddenErrors: 2, clearErrors: 0, prompts: 1 },
          { question: 2, score: 10, hiddenErrors: 0, clearErrors: 0, prompts: 0 },
          { question: 3, score: 9, hiddenErrors: 1, clearErrors: 0, prompts: 0 },
          { question: 4, score: 7, hiddenErrors: 3, clearErrors: 1, prompts: 2 },
          { question: 5, score: 6, hiddenErrors: 4, clearErrors: 2, prompts: 1 },
        ],
        errorTotals: { hiddenErrors: 10, clearErrors: 3, prompts: 4 },
      },
    ],
    absent: [{ studentId: 'student-2', groupId: 'group-1', fullName: 'Laila Ahmed Mohamed' }],
    ...overrides,
  };
}

export function studentOutcome(overrides: Partial<StudentExamOutcome> = {}): StudentExamOutcome {
  return {
    exam: {
      id: 'exam-1',
      schoolId: 'school-1',
      status: 'COMPLETED',
      wholeSchool: false,
      startAt: '2026-12-07T08:00:00.000Z',
      endAt: '2026-12-07T10:00:00.000Z',
      resultsApproved: true,
      questionCount: 5,
      maxScore: 10,
    },
    outcome: 'EXAMINED',
    resultApproved: true,
    result: {
      scores: [8.5, 10, 9, 7, 6],
      total: 40.5,
      maxTotal: 50,
      recordedAt: '2026-12-07T09:00:00.000Z',
      questions: [
        { question: 1, score: 8.5, hiddenErrors: 2, clearErrors: 0, prompts: 1 },
        { question: 2, score: 10, hiddenErrors: 0, clearErrors: 0, prompts: 0 },
        { question: 3, score: 9, hiddenErrors: 1, clearErrors: 0, prompts: 0 },
        { question: 4, score: 7, hiddenErrors: 3, clearErrors: 1, prompts: 2 },
        { question: 5, score: 6, hiddenErrors: 4, clearErrors: 2, prompts: 1 },
      ],
      errorTotals: { hiddenErrors: 10, clearErrors: 3, prompts: 4 },
    },
    ...overrides,
  };
}
