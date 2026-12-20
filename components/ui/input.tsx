import * as React from 'react';

import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'border-input bg-card dark:bg-card focus-visible:border-primary aria-invalid:border-destructive dark:aria-invalid:border-destructive h-9 rounded-[4px] border-[1.5px] px-3 py-1.5 text-sm shadow-none transition-colors file:h-7 file:text-sm file:font-medium focus-visible:ring-0 file:text-foreground placeholder:text-muted-foreground w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
