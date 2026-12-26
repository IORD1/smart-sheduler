'use client';

import { Sparkles } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { useTheme } from '../../hooks/useTheme';

export default function AISummaryCard({ newCount, eventCount, summary }) {
  const { hue } = useTheme();
  const taskWord = newCount === 1 ? 'task' : 'tasks';
  const eventWord = eventCount === 1 ? 'event' : 'events';
  const headline =
    eventCount === 0
      ? `Plan ${newCount} ${taskWord} for today`
      : `Fit ${newCount} ${taskWord} around ${eventCount} ${eventWord}`;
  return (
    <Card padding={3}>
      <VStack gap={1}>
        <HStack gap={2} vAlign="center">
          <Icon icon={Sparkles} size="sm" color={hue} />
          <Text type="label" weight="semibold">
            {headline}
          </Text>
        </HStack>
        <Text type="supporting">{summary}</Text>
      </VStack>
    </Card>
  );
}
