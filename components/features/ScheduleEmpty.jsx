import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Button } from '@astryxdesign/core/Button';

// Shared empty state for the three Schedule views.
export default function ScheduleEmpty() {
  return (
    <div className="ss-centered">
      <EmptyState
        isCompact
        title="Nothing scheduled today"
        description="Add drafts in Tasks, then tap the sparkles icon to plan them with AI."
        actions={<Button label="Add tasks" href="/tasks" />}
      />
    </div>
  );
}
