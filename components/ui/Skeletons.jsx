'use client';

import { Card } from '@astryxdesign/core/Card';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';

// Loading placeholders, each shaped like the content it stands in for.

// A list row: title over a line of details (EventRow / TodoRow).
export function RowSkel({ index = 0 }) {
  return (
    <Card padding={3}>
      <VStack gap={2}>
        <Skeleton width="55%" height={14} radius={1} index={index} />
        <Skeleton width="38%" height={10} radius={1} index={index} />
      </VStack>
    </Card>
  );
}

// A planned row on /preview: times in front, then the row.
export function ProposalRowSkel({ index = 0 }) {
  return (
    <Card padding={3}>
      <HStack gap={3} vAlign="center">
        <VStack gap={1} hAlign="end" width={44}>
          <Skeleton width={32} height={10} radius={1} index={index} />
          <Skeleton width={32} height={10} radius={1} index={index} />
        </VStack>
        <VStack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Skeleton width="60%" height={14} radius={1} index={index} />
          <Skeleton width="35%" height={10} radius={1} index={index} />
        </VStack>
      </HStack>
    </Card>
  );
}

export function AISummarySkel() {
  return (
    <Card padding={3}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center">
          <Skeleton width={20} height={20} radius={1} />
          <Skeleton width="60%" height={14} radius={1} />
        </HStack>
        <Skeleton width="100%" height={10} radius={1} index={1} />
        <Skeleton width="72%" height={10} radius={1} index={1} />
      </VStack>
    </Card>
  );
}

export function SuggestionCardSkel({ index = 0 }) {
  return (
    <Card padding={3}>
      <VStack gap={3}>
        <HStack gap={3} vAlign="start">
          <Skeleton width={20} height={20} radius={1} index={index} />
          <VStack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Skeleton width="70%" height={14} radius={1} index={index} />
            <Skeleton width="90%" height={10} radius={1} index={index} />
          </VStack>
        </HStack>
        <HStack gap={2} hAlign="end">
          <Skeleton width={72} height={28} radius={2} index={index} />
          <Skeleton width={88} height={28} radius={2} index={index} />
        </HStack>
      </VStack>
    </Card>
  );
}

export function EnergyWindowSkel({ index = 0 }) {
  return (
    <Card padding={3}>
      <VStack gap={2}>
        <Skeleton width="100%" height={32} radius={2} index={index} />
        <HStack gap={2}>
          <Skeleton width="50%" height={32} radius={2} index={index} />
          <Skeleton width="50%" height={32} radius={2} index={index} />
        </HStack>
        <Skeleton width="100%" height={32} radius={2} index={index} />
      </VStack>
    </Card>
  );
}

export function SkelStack({ component: Comp, count = 3 }) {
  return (
    <div className="ss-stack">
      {Array.from({ length: count }).map((_, i) => (
        <Comp key={i} index={i} />
      ))}
    </div>
  );
}
