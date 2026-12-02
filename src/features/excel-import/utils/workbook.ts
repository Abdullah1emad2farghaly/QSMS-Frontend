import { MAX_FILE_BYTES } from '../types/excel-import.types';

export type WorkbookProblem = 'type' | 'empty' | 'size';

/**
 * Quick checks of the chosen file before it is sent: the API takes ONE .xlsx
 * of at most 10 MB. The API still validates the content (and the 10,000-row
 * limit), so passing here proves nothing about the file's rows.
 */
export function workbookProblem(file: Pick<File, 'name' | 'size'>): WorkbookProblem | null {
  if (!file.name.toLowerCase().endsWith('.xlsx')) return 'type';
  if (file.size === 0) return 'empty';
  if (file.size > MAX_FILE_BYTES) return 'size';
  return null;
}

/** Starts the browser download of a file the API returned. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before releasing the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
