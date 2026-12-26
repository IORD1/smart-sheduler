'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Settings, Sparkles } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Banner } from '@astryxdesign/core/Banner';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import PhoneFrame from '../../components/ui/PhoneFrame';
import AppHeader from '../../components/ui/AppHeader';
import Greeting from '../../components/ui/Greeting';
import NavTabs from '../../components/ui/NavTabs';
import SectionHead from '../../components/ui/SectionHead';
import Note from '../../components/ui/Note';
import ChipComposer from '../../components/features/ChipComposer';
import QuickAdd from '../../components/features/QuickAdd';
import TodoRow from '../../components/features/TodoRow';
import DraggableList from '../../components/features/DraggableList';
import { RowSkel, SkelStack } from '../../components/ui/Skeletons';
import { formatDuration } from '../../lib/time';
import { useTodos } from '../../hooks/useTodos';

export default function TasksPage() {
  const router = useRouter();
  const { todos = [], isLoading, error, addTodo, removeTodo, reorderTodos, reload } = useTodos();
  const [draft, setDraft] = useState('');
  // pendingDeletion: { id, task, timeoutId } | null
  // Holds the row that is hidden but not yet deleted on the server. The
  // timeout fires removeTodo after a grace window; Undo clears it.
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const pendingRef = useRef(null);
  pendingRef.current = pendingDeletion;

  // Note: if the page unmounts with a pending deletion, the setTimeout still
  // fires and removeTodo is the module-level singleton from useTodos, so the
  // deletion commits as the user intended. No cleanup needed.

  // Hide pending row from the list so the UI updates immediately.
  const visibleTodos = pendingDeletion
    ? todos.filter((t) => t._id !== pendingDeletion.id)
    : todos;
  const totalMin = visibleTodos.reduce((s, t) => s + (t.duration || 0), 0);

  const handleScheduleClick = () => {
    if (visibleTodos.length === 0) return;
    // Commit a delete that is still in its undo window, so the AI isn't asked
    // to schedule a task the user just removed.
    if (pendingRef.current) {
      clearTimeout(pendingRef.current.timeoutId);
      removeTodo(pendingRef.current.id);
      setPendingDeletion(null);
    }
    router.push('/preview');
  };

  const handleRequestDelete = (todo) => {
    // If another deletion is already pending, commit it now before queuing
    // the next — keeps state simple (only one pending at a time).
    if (pendingRef.current) {
      clearTimeout(pendingRef.current.timeoutId);
      removeTodo(pendingRef.current.id);
    }
    const id = todo._id;
    const timeoutId = setTimeout(() => {
      removeTodo(id);
      setPendingDeletion((cur) => (cur && cur.id === id ? null : cur));
    }, 3500);
    setPendingDeletion({ id, task: todo.task, timeoutId });
  };

  const handleUndoDelete = () => {
    if (!pendingDeletion) return;
    clearTimeout(pendingDeletion.timeoutId);
    setPendingDeletion(null);
  };

  // Closing the note gives up the chance to undo: delete now.
  const handleDismissDelete = () => {
    if (!pendingDeletion) return;
    clearTimeout(pendingDeletion.timeoutId);
    removeTodo(pendingDeletion.id);
    setPendingDeletion(null);
  };

  return (
    <PhoneFrame>
      <AppHeader
        left={
          <IconButton
            label="Back to schedule"
            icon={<Icon icon="chevronLeft" />}
            href="/schedule"
          />
        }
        center={<Greeting day="Today · Brain dump" />}
        right={<IconButton label="Settings" icon={<Icon icon={Settings} />} href="/settings" />}
      />

      <NavTabs current="tasks" />

      <SectionHead
        title="Drafts"
        count={`${visibleTodos.length} · ${formatDuration(totalMin) || '0m'} total`}
      />

      {/* The list and the undo note share this box, so the note sits at the
          bottom of the list instead of on top of the composer below it. */}
      <div className="ss-fill">
        <div className="ss-scroll">
          {isLoading && visibleTodos.length === 0 ? (
            <SkelStack component={RowSkel} count={3} />
          ) : visibleTodos.length === 0 ? (
            error ? (
              <Banner
                status="error"
                title="Couldn’t load your drafts"
                endContent={<Button label="Try again" size="sm" onClick={() => reload()} />}
              />
            ) : (
              <EmptyState
                isCompact
                title="No drafts yet"
                description="Type a task below, or tap a quick-add button."
              />
            )
          ) : (
            <div className="ss-stack">
              <DraggableList
                items={visibleTodos}
                getId={(t) => t._id}
                onReorder={(orderedIds) => reorderTodos(orderedIds)}
                renderItem={(t, { dragHandleProps }) => (
                  <TodoRow
                    todo={t}
                    onRequestDelete={() => handleRequestDelete(t)}
                    dragHandleProps={dragHandleProps}
                  />
                )}
              />
            </div>
          )}
          {/* room for the undo note so it never hides the last row */}
          <div style={{ height: pendingDeletion ? 64 : 8 }} />
        </div>

        {pendingDeletion ? (
          <Note
            title={`Deleted ${pendingDeletion.task}`}
            actionLabel="Undo"
            onAction={handleUndoDelete}
            onDismiss={handleDismissDelete}
          />
        ) : null}
      </div>

      <QuickAdd onAdd={(parsed) => addTodo(parsed)} />

      <ChipComposer
        value={draft}
        onChange={setDraft}
        onSubmit={(parsed) => addTodo(parsed)}
      />

      <div className="ss-bar-actions">
        <Button
          variant="primary"
          size="lg"
          width="100%"
          label={`Schedule ${visibleTodos.length} ${visibleTodos.length === 1 ? 'task' : 'tasks'} with AI`}
          icon={<Icon icon={Sparkles} />}
          onClick={handleScheduleClick}
          isDisabled={visibleTodos.length === 0}
        />
      </div>
    </PhoneFrame>
  );
}
