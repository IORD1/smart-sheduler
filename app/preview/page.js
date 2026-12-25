'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import PhoneFrame from '../../components/ui/PhoneFrame';
import AppHeader from '../../components/ui/AppHeader';
import Button from '../../components/ui/Button';
import Icon from '../../components/ui/Icon';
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

const centered = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '0 24px',
  textAlign: 'center',
};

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
        left={
          <button
            type="button"
            className="ss-iconbtn"
            onClick={() => router.push('/tasks')}
            aria-label="Back"
          >
            <Icon name="arrowL" size={16} />
          </button>
        }
        center={
          <div className="ss-greeting">
            <div className="day" style={{ color: 'var(--go)' }}>
              AI PROPOSAL
            </div>
            <div className="date">Review &amp; confirm</div>
          </div>
        }
        right={
          <button
            type="button"
            className="ss-iconbtn"
            aria-label="Regenerate"
            onClick={handleRegenerate}
            disabled={loading || submitting || (!proposal && !error)}
          >
            <Icon name="sparkles" size={16} color="var(--go)" />
          </button>
        }
      />

      {ready && !token ? (
        <div style={{ ...centered, gap: 12 }}>
          <div style={{ color: 'var(--fg-1)', fontSize: 14, fontWeight: 600 }}>
            Sign in to preview your day
          </div>
          <div style={{ color: 'var(--fg-2)', fontSize: 12, lineHeight: 1.5 }}>
            We need your Google Calendar to fit your todos around existing events.
          </div>
          <Button variant="go" onClick={() => router.push('/')}>
            <Icon name="sparkles" size={14} /> Continue with Google
          </Button>
        </div>
      ) : loading ? (
        <>
          <AISummarySkel />
          <div
            className="ss-scroll"
            style={{ flex: 1, minHeight: 0, padding: '0 16px' }}
          >
            <SkelStack component={ProposalRowSkel} count={4} />
          </div>
        </>
      ) : error ? (
        <div style={{ ...centered, gap: 12, padding: '0 16px' }}>
          <div
            className="ss-card"
            style={{
              width: '100%',
              color: 'var(--prio)',
              fontSize: 12,
              lineHeight: 1.5,
              textAlign: 'center',
            }}
          >
            {error}
          </div>
          <Button variant="ghost" onClick={handleRegenerate}>
            <Icon name="sparkles" size={13} /> Try again
          </Button>
        </div>
      ) : !proposal ? (
        <div style={{ ...centered, gap: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg-1)' }}>
            No drafts to schedule yet
          </div>
          <div style={{ fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.5 }}>
            Add a few tasks first — the AI fits them around today’s calendar.
          </div>
          <Button variant="go" onClick={() => router.push('/tasks')}>
            <Icon name="plus" size={14} stroke={2.2} /> Add tasks
          </Button>
        </div>
      ) : proposal.items.length === 0 ? (
        <div style={{ ...centered, gap: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--fg-1)' }}>
            AI couldn’t fit any of your tasks today
          </div>
          <div style={{ fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.5 }}>
            Try shorter durations, fewer events, or come back when your
            calendar opens up.
          </div>
          <Button variant="go" onClick={() => router.push('/tasks')}>
            <Icon name="arrowL" size={14} /> Back to Tasks
          </Button>
          <button
            type="button"
            onClick={handleRegenerate}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--fg-2)',
              fontSize: 12,
              cursor: 'pointer',
              fontFamily: 'inherit',
              textDecoration: 'underline',
              padding: 4,
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <AISummaryCard
            newCount={newCount}
            eventCount={eventCount}
            summary={summary}
          />

          {failed.length > 0 ? (
            <div style={{ padding: '0 16px 12px' }}>
              <div
                className="ss-card"
                style={{
                  borderColor: 'var(--prio)',
                  fontSize: 12,
                  lineHeight: 1.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ color: 'var(--fg)', fontWeight: 600 }}>
                  Added {addedIds.size} of {addedIds.size + failed.length} events
                </div>
                <div style={{ color: 'var(--fg-2)' }}>
                  Failed:{' '}
                  {failed.map((f, i) => (
                    <span key={f.row.id} style={{ color: 'var(--prio)' }}>
                      {i > 0 ? ', ' : ''}
                      {f.row.title}
                    </span>
                  ))}
                </div>
                <div>
                  <Button
                    variant="ghost"
                    onClick={handleConfirm}
                    disabled={submitting}
                  >
                    <Icon name="repeat" size={13} />{' '}
                    {submitting ? 'Retrying…' : 'Retry failed'}
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          {/* The list and the note about the last drag share this box, so the
              note sits at the bottom of the list, clear of the buttons. */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              className="ss-scroll"
              style={{ flex: 1, minHeight: 0, padding: '0 16px' }}
            >
              <div className="ss-stack ss-stack-tight">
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
              <div style={{ height: moveNote ? 72 : 16 }} />
            </div>

            {moveNote ? (
              <div
                role="status"
                aria-live="polite"
                className="ss-card"
                style={{
                  position: 'absolute',
                  left: 16,
                  right: 16,
                  bottom: 8,
                  padding: '9px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  fontSize: 12,
                  background: 'var(--surface-1)',
                  border: '1px solid var(--hairline)',
                  boxShadow: 'var(--shadow-md)',
                  fontFamily: 'var(--font-mono)',
                  zIndex: 5,
                }}
              >
                <div style={{ minWidth: 0, lineHeight: 1.45 }}>
                  <div
                    style={{
                      color: 'var(--fg)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {moveNote.title}
                  </div>
                  <div style={{ color: 'var(--fg-2)', fontSize: 11 }}>{moveNote.detail}</div>
                </div>
                {moveNote.undo ? (
                  <button
                    type="button"
                    onClick={handleUndoMove}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--go)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: '2px 6px',
                      flexShrink: 0,
                    }}
                  >
                    Undo
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </>
      )}

      <div
        style={{
          padding: '12px 16px 18px',
          display: 'flex',
          gap: 10,
        }}
      >
        <Button
          variant="ghost"
          onClick={handleDiscard}
          style={{ flex: 1 }}
          disabled={submitting}
        >
          <Icon name="x" size={14} /> {addedIds.size > 0 ? 'Done' : 'Discard'}
        </Button>
        <Button
          variant="go"
          onClick={handleConfirm}
          style={{ flex: 2 }}
          disabled={loading || !!error || submitting || newCount === 0}
        >
          <Icon name="check" size={16} stroke={2.4} />{' '}
          {submitting ? 'Adding…' : 'Add to Calendar'}
        </Button>
      </div>
    </PhoneFrame>
  );
}
