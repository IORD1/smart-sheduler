'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Repeat, Sparkles } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Banner } from '@astryxdesign/core/Banner';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import PhoneFrame from '../../components/ui/PhoneFrame';
import AppHeader from '../../components/ui/AppHeader';
import Greeting from '../../components/ui/Greeting';
import Note from '../../components/ui/Note';
import AISummaryCard from '../../components/features/AISummaryCard';
import ProposalRow from '../../components/features/ProposalRow';
import DraggableList from '../../components/features/DraggableList';
import { AISummarySkel, ProposalRowSkel, SkelStack } from '../../components/ui/Skeletons';
import { tToMin, minToISO, ampmToHHMM } from '../../lib/time';
import { classify } from '../../lib/categories';
import { splitCalendarEvents } from '../../lib/calendarEvents';
import { retimeAfterMove } from '../../lib/replan';
import { apiFetch } from '../../lib/userId';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { listEventsTodayFromCalendars, insertEvent } from '../../services/googleCalendar';
import { useTodos } from '../../hooks/useTodos';

const DEFAULT_SUMMARY = 'Slotted your tasks into the gaps between today’s events.';

function userTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export default function PreviewPage() {
  const router = useRouter();
  const { ready, token } = useGoogleAuth();
  const { todos = [], isLoading: todosLoading, removeTodo } = useTodos();
  const [events, setEvents] = useState([]); // today's timed calendar events
  const [proposal, setProposal] = useState(null); // {items, summary, leftOut}
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [regenSeed, setRegenSeed] = useState(0);
  // Times the user changed by dragging a row: id → { start, end }. They win
  // over the AI's times, and reset with every new plan.
  const [timeEdits, setTimeEdits] = useState(() => new Map());
  // What the last drag did: { title, detail, undo: Map | null }
  const [moveNote, setMoveNote] = useState(null);
  // Ids of proposal rows that are already in the calendar.
  const [addedIds, setAddedIds] = useState(() => new Set());
  // Rows whose insert failed on the last attempt: [{ row, error }]
  const [failed, setFailed] = useState([]);
  // True once any row of this proposal has been written to the calendar. From
  // then on its drafts are being removed one by one, and that must not be
  // mistaken for "the drafts changed, plan again".
  const committedRef = useRef(false);

  // Signature of the drafts' content, so the effect doesn't refire on every
  // todos array reference. Ids are left out on purpose: a draft that was just
  // added swaps its temporary id for the server's a moment later, and that
  // alone shouldn't cost a second AI call.
  const todoSignature = useMemo(
    () =>
      todos
        .map((t) => `${t.task}:${t.duration}:${t.category}:${t.priority}`)
        .join('|'),
    [todos]
  );

  useEffect(() => {
    if (!ready) return;
    if (!token) {
      setLoading(false);
      return;
    }
    if (todosLoading) return;
    if (committedRef.current) return;

    // Nothing to plan: say so instead of asking the AI to schedule nothing
    // (which comes back as "couldn't fit any of your tasks").
    if (todos.length === 0) {
      setProposal(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const [prefs, energyRes] = await Promise.all([
          apiFetch('/api/preferences').catch(() => null),
          apiFetch('/api/energy').catch(() => null),
        ]);
        const calendarIds = [
          'primary',
          ...(Array.isArray(prefs?.selectedCalendarIds) ? prefs.selectedCalendarIds : []),
        ];

        const rawEvents = await listEventsTodayFromCalendars(calendarIds);
        if (cancelled) return;
        // All-day events are left out: a holiday or birthday is not a block of
        // time, and sent as 00:00–23:59 it tells the AI the whole day is taken.
        const { timed } = splitCalendarEvents(rawEvents);

        const body = JSON.stringify({
          timeZone: userTimeZone(),
          events: timed.map(({ title, start, end, category }) => ({ title, start, end, category })),
          todos: todos.map((t) => ({
            id: t._id,
            task: t.task,
            duration: t.duration,
            category: t.category,
            priority: t.priority,
          })),
          energy: Array.isArray(energyRes?.windows) ? energyRes.windows : [],
        });

        const data = await apiFetch('/api/schedule', { method: 'POST', body });
        if (cancelled) return;

        const items = Array.isArray(data?.todos) ? data.todos : [];
        setEvents(timed);
        setProposal({
          items,
          summary: data?.summary || data?.rationale || DEFAULT_SUMMARY,
          // Drafts the AI had no room for. They are not part of this plan and
          // stay in the drafts list.
          leftOut: Math.max(0, todos.length - items.length),
        });
        // A new plan starts from a clean slate.
        setTimeEdits(new Map());
        setMoveNote(null);
        setAddedIds(new Set());
        setFailed([]);
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Could not generate schedule.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, token, todosLoading, todoSignature, regenSeed]);

  const combined = useMemo(() => {
    if (!proposal) return [];
    const existing = events.map((ev) => ({ ...ev, new: false }));
    const planned = proposal.items
      .map((p, idx) => {
        const title = p.task || p.title || '';
        const id = p.id || `n-${idx}-${title}`;
        const done = addedIds.has(id);
        const edit = timeEdits.get(id);
        return {
          id,
          title,
          start: edit?.start || ampmToHHMM(p.start_time || p.start),
          end: edit?.end || ampmToHHMM(p.end_time || p.end),
          category: p.category || classify(title),
          priority: !!p.priority,
          // Once a row is in the calendar it behaves like any other event.
          locked: done,
          new: !done,
        };
      })
      .filter((row) => row.start && row.end);
    // Always in time order, so the list reads as the day will actually run.
    const all = [...existing, ...planned];
    all.sort((a, b) => tToMin(a.start) - tToMin(b.start) || tToMin(a.end) - tToMin(b.end));
    return all;
  }, [events, proposal, addedIds, timeEdits]);

  const newCount = combined.filter((i) => i.new).length;
  const eventCount = combined.filter((i) => !i.new).length;

  // The note about the last drag clears itself after a few seconds.
  useEffect(() => {
    if (!moveNote) return undefined;
    const timer = setTimeout(() => setMoveNote(null), 7000);
    return () => clearTimeout(timer);
  }, [moveNote]);

  // Dragging a planned row somewhere else in the day gives it the time that
  // goes with that place: right after the row it was dropped under. Planned
  // rows it lands on are pushed later; calendar events never move.
  const handleReorder = (ids, move) => {
    if (submitting || !move) return;
    const byId = new Map(combined.map((row) => [row.id, row]));
    const row = byId.get(move.id);
    if (!row || row.locked) return;

    const now = new Date();
    const changes = retimeAfterMove(
      ids.map((id) => byId.get(id)).filter(Boolean),
      move.id,
      { nowMin: now.getHours() * 60 + now.getMinutes() }
    );
    if (!changes) {
      setMoveNote({ title: row.title, detail: 'Not enough time left today to move it there', undo: null });
      return;
    }
    const mine = changes.get(move.id);
    if (!mine) {
      setMoveNote({ title: row.title, detail: `No free time there — it stays at ${row.start}`, undo: null });
      return;
    }
    const others = changes.size - 1;
    setMoveNote({
      title: row.title,
      detail:
        `Now ${mine.start}–${mine.end}` +
        (others > 0 ? ` · ${others} other ${others === 1 ? 'task' : 'tasks'} moved later` : ''),
      undo: timeEdits,
    });
    setTimeEdits(new Map([...timeEdits, ...changes]));
  };

  const handleUndoMove = () => {
    if (moveNote?.undo && !submitting) setTimeEdits(moveNote.undo);
    setMoveNote(null);
  };

  const handleDiscard = () => router.push('/tasks');

  // Match a proposal row back to its draft. The server sends the draft's id
  // with each row; the title match is a fallback for rows it couldn't tie back.
  const findDraftIdForRow = (row) => {
    if (!row) return null;
    const direct = todos.find((t) => t._id === row.id);
    if (direct) return direct._id;
    const title = (row.title || '').trim().toLowerCase();
    if (!title) return null;
    const byTitle = todos.find(
      (t) => (t.task || '').trim().toLowerCase() === title
    );
    return byTitle?._id || null;
  };

  // Adds every row that isn't in the calendar yet — so after a partial failure
  // the same button retries just the rows that failed, never the ones that
  // already went through.
  const handleConfirm = async () => {
    if (submitting) return;
    const rows = combined.filter((i) => i.new);
    if (rows.length === 0) return;
    setSubmitting(true);
    setError(null);
    // Once rows start going into the calendar their times can't be undone here.
    setMoveNote(null);
    try {
      const nowAdded = [];
      const nowFailed = [];
      for (const row of rows) {
        try {
          await insertEvent({
            summary: row.title,
            startISO: minToISO(tToMin(row.start)),
            endISO: minToISO(tToMin(row.end)),
          });
          nowAdded.push(row);
        } catch (err) {
          nowFailed.push({
            row,
            error: err?.result?.error?.message || err?.message || 'Insert failed',
          });
        }
      }

      if (nowAdded.length > 0) {
        committedRef.current = true;
        setAddedIds((prev) => new Set([...prev, ...nowAdded.map((r) => r.id)]));
        // Remove only the drafts that made it into the calendar. Drafts the AI
        // couldn't place, and rows that failed, stay in the list.
        for (const row of nowAdded) {
          const draftId = findDraftIdForRow(row);
          if (draftId) await removeTodo(draftId);
        }
      }
      setFailed(nowFailed);
      if (nowFailed.length === 0) router.push('/schedule');
    } catch (err) {
      setError(err?.message || 'Failed to add events to calendar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegenerate = () => {
    committedRef.current = false;
    setRegenSeed((s) => s + 1);
  };

  const summary = proposal
    ? proposal.leftOut > 0
      ? `${proposal.summary} ${proposal.leftOut} ${
          proposal.leftOut === 1 ? 'task' : 'tasks'
        } didn’t fit today and will stay in your drafts.`
      : proposal.summary
    : '';

  return (
    <PhoneFrame>
      <AppHeader
        left={<IconButton label="Back" icon={<Icon icon="chevronLeft" />} href="/tasks" />}
        center={<Greeting day="AI proposal" date="Review & confirm" isHighlighted />}
        right={
          <IconButton
            label="Regenerate"
            icon={<Icon icon={Sparkles} className="ss-hl-icon" />}
            onClick={handleRegenerate}
            isDisabled={loading || submitting || (!proposal && !error)}
          />
        }
      />

      {ready && !token ? (
        <div className="ss-centered">
          <EmptyState
            title="Sign in to preview your day"
            description="We need your Google Calendar to fit your todos around existing events."
            actions={<Button variant="primary" label="Continue with Google" href="/" />}
          />
        </div>
      ) : loading ? (
        <>
          <div className="ss-bar">
            <AISummarySkel />
          </div>
          <div className="ss-scroll">
            <SkelStack component={ProposalRowSkel} count={4} />
          </div>
        </>
      ) : error ? (
        <div className="ss-centered">
          <Banner
            status="error"
            title="Couldn’t make a plan"
            description={error}
            endContent={<Button label="Try again" size="sm" onClick={handleRegenerate} />}
          />
        </div>
      ) : !proposal ? (
        <div className="ss-centered">
          <EmptyState
            title="No drafts to schedule yet"
            description="Add a few tasks first — the AI fits them around today’s calendar."
            actions={
              <Button
                variant="primary"
                label="Add tasks"
                icon={<Icon icon={Plus} />}
                href="/tasks"
              />
            }
          />
        </div>
      ) : proposal.items.length === 0 ? (
        <div className="ss-centered">
          <EmptyState
            title="AI couldn’t fit any of your tasks today"
            description="Try shorter durations, fewer events, or come back when your calendar opens up."
            actions={
              <>
                <Button variant="primary" label="Back to Tasks" href="/tasks" />
                <Button variant="ghost" label="Try again" onClick={handleRegenerate} />
              </>
            }
          />
        </div>
      ) : (
        <>
          <div className="ss-bar">
            <AISummaryCard
              newCount={newCount}
              eventCount={eventCount}
              summary={summary}
            />
          </div>

          {failed.length > 0 ? (
            <div className="ss-bar">
              <Banner
                status="error"
                title={`Added ${addedIds.size} of ${addedIds.size + failed.length} events`}
                description={`Failed: ${failed.map((f) => f.row.title).join(', ')}`}
                endContent={
                  <Button
                    label="Retry failed"
                    size="sm"
                    icon={<Icon icon={Repeat} />}
                    onClick={handleConfirm}
                    isLoading={submitting}
                  />
                }
              />
            </div>
          ) : null}

          {/* The list and the note about the last drag share this box, so the
              note sits at the bottom of the list, clear of the buttons. */}
          <div className="ss-fill">
            <div className="ss-scroll">
              <div className="ss-stack">
                <DraggableList
                  items={combined}
                  getId={(i) => i.id}
                  onReorder={handleReorder}
                  renderItem={(ev, { dragHandleProps }) => (
                    <ProposalRow
                      ev={ev}
                      dragHandleProps={ev.locked ? undefined : dragHandleProps}
                    />
                  )}
                />
              </div>
              {/* room for the note so it never hides the last row */}
              <div style={{ height: moveNote ? 84 : 16 }} />
            </div>

            {moveNote ? (
              <Note
                title={moveNote.title}
                detail={moveNote.detail}
                actionLabel={moveNote.undo ? 'Undo' : undefined}
                onAction={handleUndoMove}
                onDismiss={() => setMoveNote(null)}
              />
            ) : null}
          </div>
        </>
      )}

      <div className="ss-bar-actions ss-split">
        <Button
          size="lg"
          label={addedIds.size > 0 ? 'Done' : 'Discard'}
          onClick={handleDiscard}
          isDisabled={submitting}
        />
        <Button
          variant="primary"
          size="lg"
          label="Add to Calendar"
          icon={<Icon icon="check" />}
          onClick={handleConfirm}
          isLoading={submitting}
          isDisabled={loading || !!error || newCount === 0}
        />
      </div>
    </PhoneFrame>
  );
}
