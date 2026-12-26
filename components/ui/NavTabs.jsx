'use client';

import { List } from 'lucide-react';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { Icon } from '@astryxdesign/core/Icon';

// The two main screens. They are pages, so each tab is a link.
export default function NavTabs({ current }) {
  return (
    <div className="ss-bar">
      <TabList value={current} onChange={() => {}} layout="fill" hasDivider>
        <Tab value="schedule" label="Schedule" href="/schedule" icon={<Icon icon="calendar" />} />
        <Tab value="tasks" label="Tasks" href="/tasks" icon={<Icon icon={List} />} />
      </TabList>
    </div>
  );
}
