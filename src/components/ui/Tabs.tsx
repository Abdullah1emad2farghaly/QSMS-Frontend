import { Tabs as RadixTabs } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

/** Tab set: Radix handles roles, arrow keys and the reading direction. */
export function Tabs({ className, ...props }: ComponentProps<typeof RadixTabs.Root>) {
  return <RadixTabs.Root className={cn('min-w-0', className)} {...props} />;
}

/** The tab buttons; they wrap on narrow screens (nothing scrolls sideways). */
export function TabsList({ className, ...props }: ComponentProps<typeof RadixTabs.List>) {
  return (
    <RadixTabs.List
      className={cn('flex min-w-0 flex-wrap gap-x-1 border-b border-border', className)}
      {...props}
    />
  );
}

interface TabsTriggerProps extends ComponentProps<typeof RadixTabs.Trigger> {
  /** A count or status shown after the label. */
  badge?: ReactNode;
}

export function TabsTrigger({ className, children, badge, ...props }: TabsTriggerProps) {
  return (
    <RadixTabs.Trigger
      className={cn(
        'relative -mb-px inline-flex h-11 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors',
        'hover:text-foreground focus-visible:rounded-t-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        'data-[state=active]:border-primary data-[state=active]:text-foreground',
        className,
      )}
      {...props}
    >
      {children}
      {badge !== undefined && badge !== null ? (
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
          {badge}
        </span>
      ) : null}
    </RadixTabs.Trigger>
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof RadixTabs.Content>) {
  return (
    <RadixTabs.Content
      className={cn('min-w-0 pt-6 focus-visible:outline-none', className)}
      {...props}
    />
  );
}
