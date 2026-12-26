'use client';

import { useId } from 'react';

// The app's mark: "31" (a date) with a sparkle between the digits. It is the
// same drawing as the app icon in public/icon.svg, without the tile: the
// digits take the text colour around them and the sparkle takes the
// highlight colour, so it follows the theme (see .ss-logo in styles/app.css).
const THREE =
  'M104.748 121.989C99.2487 121.989 82.7483 121.989 85.2485 151.989C78.2483 151.989 63.7487 155.489 63.7487 130.489C63.7487 105.489 89.8109 87.4474 129.248 87.4887C170.749 85.9888 198.704 144.021 140.248 168.989C215.249 181.989 174.748 245.989 168.748 252.989C144.748 280.989 86.249 275.989 84.2485 273.489C24.749 249.989 69.2482 212.989 80.7485 219.989C88.7485 254.989 114.249 251.489 125.748 244.989C137.248 238.489 141.248 218.489 133.248 209.989C125.249 201.489 92.2485 199.489 92.2485 199.489L88.7485 174.489C88.7485 174.489 125.748 170.989 125.748 146.489C125.748 121.989 110.248 121.989 104.748 121.989Z';
const SPARKLE =
  'M214.249 105.989C205.249 160.989 183.749 156.989 154.249 167.255C154.249 167.255 210.249 170.489 215.249 227.755C222.249 189.989 228.249 174.989 275.749 167.989C232.249 161.489 225.249 145.989 214.249 105.989Z';
const ONE_TOP =
  'M265.749 74.4888C238.017 83.5896 222.517 88.746 193.249 95.9888C192.883 111.59 197.613 113.383 208.249 113.489C210.99 107.885 212.336 104.619 214.249 98.4888C227.923 140.263 235.749 157.489 267.249 163.489L265.749 74.4888Z';
const ONE_BOTTOM =
  'M223.749 239.489V203.489C235.711 179.993 245.998 177.545 266.494 172.669L267.249 172.489L266.749 237.989L295.749 242.989C295.749 249.489 300.249 256.989 274.249 260.989C247.749 262.322 194.5 265.996 194.249 265.489C191.249 249.489 202.249 244.489 223.749 239.489Z';

export default function LogoMark({ width = 56, label = 'Smart Scheduler' }) {
  const cut = useId();
  return (
    <svg
      className="ss-mark"
      viewBox="50 70 250 210"
      width={width}
      height={(width * 210) / 250}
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
