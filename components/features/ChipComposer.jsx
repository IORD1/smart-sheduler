'use client';

import { Flag, Plus } from 'lucide-react';
import { TextInput } from '@astryxdesign/core/TextInput';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Token } from '@astryxdesign/core/Token';
import { Text } from '@astryxdesign/core/Text';
import { parseTodo } from '../../lib/parseTodo';
import { CATEGORIES } from '../../lib/categories';
import { formatDuration } from '../../lib/time';

export default function ChipComposer({
  value,
  onChange,
  onSubmit,
  placeholder = 'Try: tennis @1h #health !',
}) {
  const parsed = parseTodo(value);
  const empty =
    !parsed.task && !parsed.category && !parsed.priority && parsed.duration == null;
  const hasMetaOnly =
    !parsed.task && (parsed.category || parsed.priority || parsed.duration != null);

  const submit = () => {
    if (!parsed.task) return;
    onSubmit(parsed);
    onChange('');
  };

  const handleKey = (e) => {
    // Enter while an IME is composing confirms the composition, not the task.
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && parsed.task) {
      submit();
    }
  };

  return (
    <div>
      {/* What the text will be saved as, read back while typing. */}
      {!empty && (
        <div className="ss-parsed">
          {parsed.task ? <Text weight="medium">{parsed.task}</Text> : null}
          {parsed.duration != null ? (
            <Token size="sm" label={formatDuration(parsed.duration)} icon={<Icon icon="clock" size="xsm" />} />
          ) : null}
          {parsed.category ? (
            <Token size="sm" label={CATEGORIES[parsed.category].label} />
          ) : null}
          {parsed.priority ? (
            <Token size="sm" color="red" label="Priority" icon={<Icon icon={Flag} size="xsm" />} />
          ) : null}
          {hasMetaOnly ? <Text type="supporting">Add a task name</Text> : null}
        </div>
      )}
      <div className="ss-composer">
        <TextInput
          label="New task"
          isLabelHidden
          size="lg"
          placeholder={placeholder}
          value={value}
          onChange={(next) => onChange(next)}
          onKeyDown={handleKey}
          enterKeyHint="done"
          hasAutoFocus
        />
        <IconButton
          label="Add task"
          icon={<Icon icon={Plus} />}
          variant="primary"
          size="lg"
          isDisabled={!parsed.task}
          onClick={submit}
        />
      </div>
    </div>
  );
}
