'use client';

import { useId } from 'react';

// The app's mark: "31" (a date) with a sparkle between the digits. It is the
// same drawing as the app icon in public/icon.svg, without the tile: the
// digits take the text colour around them and the sparkle takes the
// highlight colour, so it follows the theme (see .ss-logo in styles/app.css).
const THREE =
  'M112.937 122.368C107.437 122.368 90.9367 122.368 93.437 152.368C86.4367 152.368 71.9373 155.868 71.9373 130.868C71.9373 105.868 97.9993 87.8266 137.437 87.8679C179.5 90.8044 227.5 144.804 134.5 167.804C221.5 185.304 192 239.414 176.937 253.368C149.883 278.429 94.4375 276.368 92.437 273.868C32.9375 250.368 77.4366 213.368 88.937 220.368C96.937 255.368 122.437 251.868 133.937 245.368C145.437 238.868 149.437 218.868 141.437 210.368C133.437 201.868 100.437 199.868 100.437 199.868L96.937 174.868C96.937 174.868 133.937 171.368 133.937 146.868C133.937 122.368 118.437 122.368 112.937 122.368Z';
const SPARKLE =
  'M206.06 106.219C197.06 161.219 175.56 157.219 146.06 167.485C146.06 167.485 202.06 170.719 207.06 227.985C214.06 190.219 220.06 175.219 267.56 168.219C224.06 161.719 217.06 146.219 206.06 106.219Z';
const ONE_TOP =
  'M257.56 74.7185C229.828 83.8193 214.327 88.9757 185.06 96.2185C184.694 111.819 189.424 113.613 200.06 113.719C202.801 108.115 204.148 104.848 206.06 98.7185C219.734 140.492 227.56 157.719 259.06 163.719L257.56 74.7185Z';
const ONE_BOTTOM =
  'M215.56 239.719V203.719C227.669 179.936 238.06 177.719 259.06 172.719L258.56 238.219L287.56 243.219C287.56 249.719 292.06 257.219 266.06 261.219C239.56 262.552 186.31 266.226 186.06 265.719C183.06 249.719 194.06 244.719 215.56 239.719Z';

export default function LogoMark({ width = 56, label = 'Smart Scheduler' }) {
  const cut = useId();
  return (
    <svg
      className="ss-mark"
      viewBox="58 70 234 210"
      width={width}
      height={(width * 210) / 234}
      role="img"
      aria-label={label}
    >
      {/* Cuts the digits back around the sparkle, so the gap between them is
          even at every size. */}
      <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="350" height="350">
        <rect width="350" height="350" fill="#fff" />
        <path d={SPARKLE} fill="#000" stroke="#000" strokeWidth="8" strokeLinejoin="round" />
      </mask>
      <g mask={`url(#${cut})`} fill="currentColor">
        <path d={THREE} />
        <path d={ONE_TOP} />
        <path d={ONE_BOTTOM} />
      </g>
      <path className="ss-mark-sparkle" d={SPARKLE} />
    </svg>
  );
}
