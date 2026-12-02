import { createContext, useContext } from 'react';

import type { AssignmentLabels } from './useAssignmentLabels';

/**
 * The page's resolved names, read by the table cells. Going through context
 * (not through the column definitions) keeps the columns stable, so cells are
 * updated in place when names arrive instead of being remounted.
 */
export const AssignmentLabelsContext = createContext<AssignmentLabels | null>(null);

export function useLabels(): AssignmentLabels {
  const labels = useContext(AssignmentLabelsContext);
  if (!labels) throw new Error('AssignmentLabelsContext is missing');
  return labels;
}
