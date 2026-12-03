import React from 'react';
import {THEME} from '../theme';

interface IconProps {
  size?: number;
  color?: string;
}

const Icon: React.FC<React.PropsWithChildren<IconProps>> = ({
  size = 22,
  color = THEME.textMuted,
  children,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

export const GridIcon: React.FC<IconProps> = (props) => (
  <Icon {...props}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </Icon>
);

export const ScanIcon: React.FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="M4 8V5a1 1 0 0 1 1-1h3" />
    <path d="M16 4h3a1 1 0 0 1 1 1v3" />
    <path d="M20 16v3a1 1 0 0 1-1 1h-3" />
    <path d="M8 20H5a1 1 0 0 1-1-1v-3" />
    <path d="M4 12h16" />
  </Icon>
);

export const SparkIcon: React.FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
    <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
  </Icon>
);

export const ChartIcon: React.FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="M4 4v16h16" />
    <path d="M7 16l4-5 3 3 4-6" />
    <path d="M18 8h-3" />
  </Icon>
);

export const BotIcon: React.FC<IconProps> = (props) => (
  <Icon {...props}>
    <rect x="4" y="7" width="16" height="12" rx="4" />
    <path d="M12 3v4" />
    <path d="M8 12h.01M16 12h.01" />
    <path d="M9 16h6" />
  </Icon>
);

export const ShieldIcon: React.FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="M12 3l7 3v5c0 4.5-2.8 8.2-7 10-4.2-1.8-7-5.5-7-10V6l7-3z" />
    <path d="M9 12l2 2 4-4" />
  </Icon>
);

export const BellIcon: React.FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
    <path d="M10 21h4" />
  </Icon>
);

export const GaugeIcon: React.FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="M4 18a8 8 0 1 1 16 0" />
    <path d="M12 18l4-6" />
    <path d="M4 18h16" />
  </Icon>
);
