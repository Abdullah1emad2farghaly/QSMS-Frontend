import { describe, expect, it } from 'vitest';

import { MAX_FILE_BYTES } from '../types/excel-import.types';
import { workbookProblem } from './workbook';

describe('workbookProblem', () => {
  it('accepts one .xlsx up to the documented 10 MB', () => {
    expect(workbookProblem({ name: 'Students.XLSX', size: 1 })).toBeNull();
    expect(workbookProblem({ name: 'students.xlsx', size: MAX_FILE_BYTES })).toBeNull();
  });

  it('refuses another type, an empty file and a file over 10 MB', () => {
    expect(workbookProblem({ name: 'students.xls', size: 10 })).toBe('type');
    expect(workbookProblem({ name: 'students.csv', size: 10 })).toBe('type');
    expect(workbookProblem({ name: 'students.xlsx', size: 0 })).toBe('empty');
    expect(workbookProblem({ name: 'students.xlsx', size: MAX_FILE_BYTES + 1 })).toBe('size');
  });
});
