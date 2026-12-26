'use client';

import { useEffect } from 'react';
import { RotateCcw } from 'lucide-react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { VStack } from '@astryxdesign/core/VStack';
import PhoneFrame from '../components/ui/PhoneFrame';
import AppHeader from '../components/ui/AppHeader';
import Greeting from '../components/ui/Greeting';

// App Router auto-detects this as the global error boundary. It must be a
// client component and accepts `error` plus a `reset` function that clears
// the error and re-renders the segment.
export default function Error({ error, reset }) {
  useEffect(() => {
    // Surface to the console so users can copy/paste when reporting.
    // eslint-disable-next-line no-console
    console.error('App error boundary caught:', error);
  }, [error]);

  const message = error?.message || 'Something went wrong.';

  return (
    <PhoneFrame>
      <AppHeader center={<Greeting day="Error" date="Something broke" />} />
      <div className="ss-scroll">
        <VStack gap={4}>
          <Banner status="error" title="Something went wrong" description={message} />
          <VStack gap={2}>
            <Button
              variant="primary"
              size="lg"
              width="100%"
              label="Try again"
              icon={<Icon icon={RotateCcw} />}
              onClick={() => reset()}
            />
            <Button size="lg" width="100%" label="Go home" href="/" />
          </VStack>
        </VStack>
      </div>
    </PhoneFrame>
  );
}
