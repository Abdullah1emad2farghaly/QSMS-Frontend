import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/** Excel import of the School Manager area (children of the app shell at `/school`). */
export const routes: RouteObject[] = [
  {
    path: 'import',
    handle: { crumb: 'shell:nav.import' },
    children: [
      { index: true, lazy: lazyRoute(() => import('./pages/ImportUploadPage')) },
      {
        path: ':previewId',
        handle: { crumb: 'excelImport:crumb' },
        lazy: lazyRoute(() => import('./pages/ImportPreviewPage')),
      },
    ],
  },
];
