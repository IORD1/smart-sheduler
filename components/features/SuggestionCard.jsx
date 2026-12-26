'use client';

import { Bell, Lightbulb, Repeat, Zap } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';

// lib/suggestions.js names each idea's icon; these are the drawings for them.
const ICONS = { lightning: Zap, repeat: Repeat, bell: Bell };

export default function SuggestionCard({ suggestion, onDismiss, onAct, showAct = true }) {
  const canAct = showAct && Boolean(suggestion.action);
  return (
    <Card padding={3}>
      <VStack gap={3}>
        <HStack gap={3} vAlign="start">
          <Icon icon={ICONS[suggestion.icon] || Lightbulb} color="secondary" />
          <VStack gap={0.5} style={{ flex: 1, minWidth: 0 }}>
            <Text weight="medium">{suggestion.title}</Text>
            <Text type="supporting">{suggestion.subtitle}</Text>
          </VStack>
        </HStack>
        <HStack gap={2} hAlign="end">
          <Button
            label="Dismiss"
            variant="ghost"
            size="sm"
            onClick={() => onDismiss?.(suggestion)}
          />
          {canAct ? (
            <Button
              label={suggestion.action}
              variant="primary"
              size="sm"
              onClick={() => onAct?.(suggestion)}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}
