// A stand-in for the iPhone status bar, for taking mockup screenshots.
//
// It is always in the page and hidden unless <html data-statusbar="on">
// (Settings → Screenshots). That attribute is set before first paint by the
// script in app/layout.js, so the bar never pops in after the page loads.
//
// Purely decorative: the time is always 9:41 and the levels are always full.
// The middle is left empty for the notch or Dynamic Island of whatever device
// frame the screenshot is dropped into.
export default function StatusBar() {
  return (
    <div className="ss-statusbar" aria-hidden="true">
      <span className="ss-statusbar-time">9:41</span>
      <span className="ss-statusbar-icons">
        {/* Signal: four bars */}
        <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor">
          <rect x="0" y="7" width="3" height="4" rx="0.8" />
          <rect x="4.67" y="5" width="3" height="6" rx="0.8" />
          <rect x="9.33" y="2.5" width="3" height="8.5" rx="0.8" />
          <rect x="14" y="0" width="3" height="11" rx="0.8" />
        </svg>
        {/* Wi-Fi: a wedge and two bands */}
        <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M0.93 4.23A10 10 0 0 1 15.07 4.23" />
          <path d="M3.62 6.92A6.2 6.2 0 0 1 12.38 6.92" />
          <path d="M8 11.3L5.6 8.9A3.4 3.4 0 0 1 10.4 8.9Z" fill="currentColor" stroke="none" />
        </svg>
        {/* Battery: outline, full charge, cap */}
        <svg width="27" height="13" viewBox="0 0 27 13" fill="currentColor">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" opacity="0.4" />
          <rect x="2" y="2" width="20" height="9" rx="2.5" />
          <path d="M25 4.5v4c0.9-0.3 1.5-1.1 1.5-2s-0.6-1.7-1.5-2z" opacity="0.45" />
        </svg>
      </span>
    </div>
  );
}
