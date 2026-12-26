'use client';

import { Flag } from 'lucide-react';
import { Icon } from '@astryxdesign/core/Icon';
import { Badge } from '@astryxdesign/core/Badge';
import { useTheme } from '../../hooks/useTheme';

// The two marks that are allowed colour in the lists.

// A task the user flagged with "!".
export function PriorityMark() {
  return <Icon icon={Flag} size="xsm" color="red" label="Priority" />;
}

// A task the AI has just planned, in the highlight colour.
export function NewBadge() {
  const { hue } = useTheme();
  return <Badge variant={hue} label="New" />;
}
