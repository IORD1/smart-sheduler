'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, Zap } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Banner } from '@astryxdesign/core/Banner';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import PhoneFrame from '../components/ui/PhoneFrame';
import LogoMark from '../components/ui/LogoMark';
import { useGoogleAuth } from '../hooks/useGoogleAuth';

// Google's "G", drawn in the button's own text colour.
function GoogleMark(props) {
  return (
    <svg viewBox="0 0 50 50" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M 25.996094 48 C 13.3125 48 2.992188 37.683594 2.992188 25 C 2.992188 12.316406 13.3125 2 25.996094 2 C 31.742188 2 37.242188 4.128906 41.488281 7.996094 L 42.261719 8.703125 L 34.675781 16.289063 L 33.972656 15.6875 C 31.746094 13.78125 28.914063 12.730469 25.996094 12.730469 C 19.230469 12.730469 13.722656 18.234375 13.722656 25 C 13.722656 31.765625 19.230469 37.269531 25.996094 37.269531 C 30.875 37.269531 34.730469 34.777344 36.546875 30.53125 L 24.996094 30.53125 L 24.996094 20.175781 L 47.546875 20.207031 L 47.714844 21 C 48.890625 26.582031 47.949219 34.792969 43.183594 40.667969 C 39.238281 45.53125 33.457031 48 25.996094 48 Z" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { signIn, ready, token, error: googleProblem } = useGoogleAuth();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Already signed in (a still-valid token from an earlier visit): go straight
  // to the schedule instead of asking for the Google popup again.
  useEffect(() => {
    if (ready && token) router.replace('/schedule');
  }, [ready, token, router]);

  const handleContinue = async () => {
    setError(null);
    setBusy(true);
    try {
      await signIn();
      router.push('/schedule');
    } catch (err) {
      if (err?.type === 'popup_closed') {
        // The user closed the Google window — not an error worth reporting.
      } else if (err?.googleUnavailable) {
        // Google can't be used at all; the banner for that is already showing.
      } else if (err?.type === 'popup_failed_to_open') {
        setError('Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.');
      } else if (err?.error === 'access_denied') {
        setError('Calendar access was declined. The scheduler needs it to plan around your events.');
      } else {
        setError(err?.message || 'Sign-in failed. Try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <PhoneFrame>
      <div className="ss-login">
        <HStack hAlign="end">
          <Token size="sm" label="v 2.0 · beta" />
        </HStack>

        <div className="ss-login-hero">
          <div className="ss-logo">
            <LogoMark />
          </div>
          {/* The words "AI plans" are the one spot of colour on this screen. */}
          <Heading level={1} type="display-2" weight="bold">
            Brain&nbsp;dump.
            <br />
            <span className="ss-hl-text">AI plans</span> the day.
          </Heading>
          <Text as="p" type="large" color="secondary">
            Type tasks how you talk — <Text type="code">tennis @1h</Text>,{' '}
            <Text type="code">lunch @30m</Text> — we fit them around your calendar.
          </Text>
        </div>

        <VStack gap={4}>
          <HStack gap={1.5} wrap="wrap">
            <Token size="sm" label="Gemini AI" icon={<Icon icon={Sparkles} size="xsm" />} />
            <Token size="sm" label="Google Calendar" icon={<Icon icon="calendar" size="xsm" />} />
            <Token size="sm" label="Energy-aware" icon={<Icon icon={Zap} size="xsm" />} />
          </HStack>

          <Button
            variant="primary"
            size="lg"
            width="100%"
            label={busy ? 'Connecting…' : 'Continue with Google'}
            icon={<Icon icon={GoogleMark} />}
            onClick={handleContinue}
            isDisabled={busy}
          />

          {error ? (
            <Banner status="error" title={error} />
          ) : googleProblem ? (
            <Banner
              status="error"
              title={googleProblem.title}
              description={googleProblem.detail}
            />
          ) : null}

          <Text as="p" type="supporting" justify="center">
            We only ask for calendar access. Tasks sync to your account so you can pick up where you left off.
          </Text>
        </VStack>
      </div>
    </PhoneFrame>
  );
}
