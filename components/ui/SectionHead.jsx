import { Text } from '@astryxdesign/core/Text';

export default function SectionHead({ title, count, action }) {
  return (
    <div className="ss-toolbar">
      <Text as="h2" type="supporting" weight="semibold" className="ss-eyebrow">
        {title}
      </Text>
      {action ??
        (count != null ? (
          <Text type="supporting" hasTabularNumbers>
            {count}
          </Text>
        ) : null)}
    </div>
  );
}
