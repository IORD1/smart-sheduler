'use client';

import NextLink from 'next/link';
import { Theme } from '@astryxdesign/core/theme';
import { LinkProvider } from '@astryxdesign/core/Link';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { AppearanceProvider, useTheme } from '../hooks/useTheme';

// Astryx gives a custom link component both `href` and `to` (some routers use
// `to`). next/link only takes `href`, and would print `to` into the page as a
// made-up HTML attribute, so it is dropped here.
function AppLink({ to: _to, ...props }) {
  return <NextLink {...props} />;
}

function ThemedApp({ children }) {
  const { theme, ready } = useTheme();
  // Until the saved choice has been read, the wrapper names no mode and takes
  // the one already on <html> (set before first paint by the script in
  // app/layout.js). Forcing the default here would paint dark first for
  // someone who picked light.
  return (
    <Theme theme={neutralTheme} mode={ready ? theme : 'system'}>
      {/* Astryx links and link-buttons navigate through the Next.js router. */}
      <LinkProvider component={AppLink}>{children}</LinkProvider>
    </Theme>
  );
}

export function Providers({ children }) {
  return (
    <AppearanceProvider>
      <ThemedApp>{children}</ThemedApp>
    </AppearanceProvider>
  );
}
