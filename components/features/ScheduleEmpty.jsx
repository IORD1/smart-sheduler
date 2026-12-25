// Shared empty state for the three Schedule views.
export default function ScheduleEmpty() {
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        className="ss-card"
        style={{
          textAlign: 'center',
          color: 'var(--fg-2)',
          fontSize: 12,
          lineHeight: 1.55,
          maxWidth: 260,
        }}
      >
        Nothing scheduled today. Add drafts in Tasks, then tap the sparkles
        icon to plan them with AI.
      </div>
    </div>
  );
}
