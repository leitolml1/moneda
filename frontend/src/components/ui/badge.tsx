import * as React from 'react';
import { cn } from '../../lib/utils.js';

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline';
}

const variants = {
  default: 'bg-primary text-on-primary-container',
  secondary: 'bg-surface-elevated text-on-surface',
  destructive: 'bg-negative/10 text-negative-text border border-negative/30',
  outline: 'border border-border bg-transparent text-text-secondary',
};

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(({ className, variant = 'default', ...props }, ref) => (
  <div ref={ref} className={cn('rounded-xs border px-2.5 py-0.5 text-xs font-mono', variants[variant], className)} {...props} />
));
Badge.displayName = 'Badge';

export { Badge };
