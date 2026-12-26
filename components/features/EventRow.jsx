'use client';

import { Pin } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Item } from '@astryxdesign/core/Item';
import { Icon } from '@astryxdesign/core/Icon';
import { CATEGORIES } from '../../lib/categories';
import { tToMin, minToT, minToShort, durMin, formatDuration } from '../../lib/time';
import { PriorityMark, NewBadge } from '../ui/Marks';

// One block of the day. `isCompact` is the shorter line used beside the rail
// in the hybrid view.
export default function EventRow({ ev, onClick, isCompact = false }) {
  const clickable = typeof onClick === 'function';
  const detail = isCompact
    ? [
        CATEGORIES[ev.category] ? `#${ev.category}` : null,
        `${minToShort(tToMin(ev.start))}–${minToShort(tToMin(ev.end))}`,
      ]
        .filter(Boolean)
        .join(' · ')
    : `${minToT(tToMin(ev.start))} – ${minToT(tToMin(ev.end))} · ${formatDuration(durMin(ev.start, ev.end))}`;
  return (
    <Card padding={1}>
      <Item
        density="compact"
        onClick={clickable ? () => onClick(ev) : undefined}
        label={
          <span className="ss-row-title">
            {ev.priority ? <PriorityMark /> : null}
            <span className="ss-truncate">{ev.title}</span>
          </span>
        }
        description={detail}
        endContent={
          ev.new ? (
            <NewBadge />
          ) : ev.locked ? (
            <Icon icon={Pin} size="sm" color="secondary" label="Fixed" />
          ) : clickable ? (
            <Icon icon="externalLink" size="sm" color="secondary" />
          ) : undefined
        }
      />
    </Card>
  );
}
