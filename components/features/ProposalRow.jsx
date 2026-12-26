'use client';

import { Pin } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Item } from '@astryxdesign/core/Item';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { CATEGORIES } from '../../lib/categories';
import { tToMin, minToShort, durMin, formatDuration } from '../../lib/time';
import { PriorityMark, NewBadge } from '../ui/Marks';

// One row of the proposed day. Planned tasks (`ev.new`) are what the user is
// deciding on: they carry the New badge and a grip. Calendar events are there
// for context, so they are quieter and cannot be moved.
export default function ProposalRow({ ev, dragHandleProps }) {
  const detail = [
    CATEGORIES[ev.category] ? `#${ev.category}` : null,
    formatDuration(durMin(ev.start, ev.end)),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card
      padding={1}
      variant={ev.new ? 'default' : 'muted'}
      className={ev.new ? undefined : 'ss-row-quiet'}
    >
      <Item
        density="compact"
        startContent={
          <div className="ss-row-time">
            <Text type="supporting" color="primary">
              {minToShort(tToMin(ev.start))}
            </Text>
            <Text type="supporting">{minToShort(tToMin(ev.end))}</Text>
          </div>
        }
        label={
          <span className="ss-row-title">
            {ev.priority ? <PriorityMark /> : null}
            {/* The title is its own box so it can shrink and ellipsize; as bare
                text in this flex row it pushed the New badge out of view. */}
            <span className="ss-truncate" title={ev.title}>
              {ev.title}
            </span>
            {ev.new ? <NewBadge /> : null}
          </span>
        }
        description={detail}
        endContent={
          ev.locked ? (
            <Icon icon={Pin} size="sm" color="secondary" label="In your calendar" />
          ) : (
            <IconButton
              label="Drag to reorder"
              icon={<Icon icon="drag" color="secondary" />}
              variant="ghost"
              size="sm"
              className="ss-handle"
              {...(dragHandleProps || {})}
            />
          )
        }
      />
    </Card>
  );
}
