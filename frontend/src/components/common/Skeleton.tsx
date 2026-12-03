interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return <div className={`animate-pulse rounded-xs bg-surface-elevated ${className}`} aria-hidden="true" />;
}
