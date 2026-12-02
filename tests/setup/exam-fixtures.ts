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
    ...overrides,
  };
}

export function examResults(overrides: Partial<ExamResults> = {}): ExamResults {
  return {
    examId: 'exam-1',
    status: 'COMPLETED',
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
      questionCount: 5,
      maxScore: 10,
    },
    outcome: 'EXAMINED',
    result: {
      scores: [8.5, 10, 9, 7, 6],
      total: 40.5,
      maxTotal: 50,
      recordedAt: '2026-12-07T09:00:00.000Z',
    },
    ...overrides,
  };
}
