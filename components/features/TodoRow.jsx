'use client';

import { Card } from '@astryxdesign/core/Card';
import { Item } from '@astryxdesign/core/Item';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { CATEGORIES } from '../../lib/categories';
import { formatDuration } from '../../lib/time';
import { PriorityMark } from '../ui/Marks';

export default function TodoRow({ todo, onRemove, onRequestDelete, dragHandleProps }) {
  const meta = [
    CATEGORIES[todo.category] ? `#${todo.category}` : null,
    todo.duration ? formatDuration(todo.duration) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card padding={1}>
      <Item
        density="compact"
        startContent={
          dragHandleProps ? (
            <IconButton
              label="Drag to reorder"
              icon={<Icon icon="drag" color="secondary" />}
              variant="ghost"
              size="sm"
              className="ss-handle"
              {...dragHandleProps}
            />
          ) : undefined
        }
        label={
          <span className="ss-row-title">
            {todo.priority ? <PriorityMark /> : null}
            <span className="ss-truncate">{todo.task}</span>
          </span>
        }
        description={meta || undefined}
        endContent={
          <IconButton
            label="Remove todo"
            icon={<Icon icon="close" />}
            variant="ghost"
            size="sm"
            onClick={onRequestDelete || onRemove}
          />
        }
      />
    </Card>
  );
}
