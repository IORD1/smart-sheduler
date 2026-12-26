'use client';

import { Toast } from '@astryxdesign/core/Toast';
import { Button } from '@astryxdesign/core/Button';

// A short message over the bottom of a list: "Deleted …  Undo", "Saved",
// "Couldn't save". The parent decides how long it stays (it owns the timer,
// because for a delete the timer is also what commits the delete).
//
// It is an Astryx Toast, placed by .ss-note inside the screen region rather
// than in Astryx's window-level toast viewport, so on desktop it stays inside
// the phone frame. A Toast drawn by hand announces nothing, so this wrapper
// is the live region.
export default function Note({ title, detail, kind = 'info', actionLabel, onAction, onDismiss }) {
  return (
    <div className="ss-note" role="status" aria-live="polite">
      <Toast
        type={kind === 'error' ? 'error' : 'info'}
        isAutoHide={false}
        autoHideDuration={0}
        onDismiss={() => onDismiss?.()}
        body={
          detail ? (
            <>
              <strong>{title}</strong>
              <br />
              {detail}
            </>
          ) : (
            title
          )
        }
        endContent={
          actionLabel ? (
            <Button label={actionLabel} variant="ghost" size="sm" onClick={onAction} />
          ) : undefined
        }
      />
    </div>
  );
}
