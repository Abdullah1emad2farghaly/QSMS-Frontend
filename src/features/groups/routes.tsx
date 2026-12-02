import type { RouteObject } from 'react-router';

import { lazyRoute } from '@/lib/router';

/**
 * Groups of the School Manager area, children of the app shell at `/school`
 * (same guards as the area). The schedule and the class sessions of a group
 * live inside its page (`?tab=`). Pages that belong to a group but to another
 * feature (one session's attendance and records) are added under the group by
 * the app (`groupChildren`), so this feature never imports them.
 */
export function createRoutes({
  groupChildren = [],
}: { groupChildren?: RouteObject[] } = {}): RouteObject[] {
  return [
    {
      path: 'groups',
      handle: { crumb: 'shell:nav.groups' },
      children: [
        { index: true, lazy: lazyRoute(() => import('./pages/GroupsListPage')) },
        {
          path: 'new',
          handle: { crumb: 'groups:create.crumb' },
          lazy: lazyRoute(() => import('./pages/CreateGroupPage')),
        },
        {
          path: ':groupId',
          handle: { crumb: 'groups:details.crumb' },
          children: [
            { index: true, lazy: lazyRoute(() => import('./pages/GroupDetailsPage')) },
            ...groupChildren,
          ],
        },
      ],
    },
  ];
}

export const routes: RouteObject[] = createRoutes();
