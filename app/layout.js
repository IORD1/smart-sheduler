import Script from 'next/script';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import 'react-loading-skeleton/dist/skeleton.css';

// Self-hosted by Next at build time. (The stylesheet used to pull these in
// with an @import placed after other rules, which browsers ignore — the fonts
// never loaded and the app fell back to the system font.)
const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });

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
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  // Lets the page use the safe-area insets (see .ss-phone in tokens.css).
  viewportFit: 'cover',
  themeColor: '#09090C',
};

// Registers the service worker so Chrome offers the Install prompt.
const swBootstrap = `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}`;

// Runs before first paint — applies theme + accent from localStorage so there's no flash.
// Only the two data attributes are set; the colours themselves live in styles/tokens.css.
const themeBootstrap = `(function(){try{
var t=localStorage.getItem('smart_sheduler_theme');
var a=localStorage.getItem('smart_sheduler_accent');
document.documentElement.dataset.theme=t==='light'?'light':'dark';
document.documentElement.dataset.accent=['lime','sky','rose','amber'].indexOf(a)>-1?a:'lime';
}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-accent="lime"
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <Script src="https://apis.google.com/js/api.js" strategy="afterInteractive" />
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
        <Script id="sw-register" strategy="afterInteractive">{swBootstrap}</Script>
        {children}
      </body>
    </html>
  );
}
