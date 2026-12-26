import Script from 'next/script';
import './globals.css';
import { Providers } from './providers';

export const metadata = {
  title: 'Smart Scheduler',
  description: 'Brain dump. AI plans the day.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Scheduler',
  },
  icons: {
    // SVG where the browser takes one, PNG where it doesn't.
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    shortcut: '/icon.svg',
    // iOS only uses a PNG for the home-screen icon, and rounds the corners itself.
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  // Lets the page use the safe-area insets (see .ss-phone in styles/app.css).
  viewportFit: 'cover',
  // Page colour of the dark theme; hooks/useTheme.js swaps it for light.
  themeColor: '#1b1b1b',
};

// Registers the service worker so Chrome offers the Install prompt.
const swBootstrap = `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}`;

// Runs before first paint — applies the saved theme + highlight colour from
// localStorage so there's no flash, and shows the mock iPhone status bar if it
// was switched on in Settings. Only data attributes are set; the colours
// themselves come from the Astryx theme and styles/app.css.
const themeBootstrap = `(function(){try{
var t=localStorage.getItem('smart_sheduler_theme');
var a=localStorage.getItem('smart_sheduler_accent');
document.documentElement.dataset.theme=t==='light'?'light':'dark';
document.documentElement.dataset.accent=['lime','sky','rose','amber'].indexOf(a)>-1?a:'lime';
if(localStorage.getItem('smart_sheduler_status_bar')==='on')document.documentElement.dataset.statusbar='on';
}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    // data-astryx-theme lets the theme's colours reach <html> and <body>
    // before the app has started; <Theme> keeps it in step afterwards.
    <html
      lang="en"
      data-theme="dark"
      data-accent="lime"
      data-astryx-theme="neutral"
      suppressHydrationWarning
    >
      <body>
        {/* First thing in <body>, so it still runs before anything is painted.
            It used to sit in <head>, but React matches what it renders there
            by position, and a host that adds so much as a line break to
            <head> (Netlify does, around a comment) then fails hydration on
            every page. Nothing we render lives in <head> now. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
        <Script src="https://apis.google.com/js/api.js" strategy="afterInteractive" />
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
        <Script id="sw-register" strategy="afterInteractive">{swBootstrap}</Script>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
