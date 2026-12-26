import { Divider } from '@astryxdesign/core/Divider';
import { formatDuration } from '../../lib/time';

// Free time between two blocks, in the list and hybrid views.
export default function GapRow({ durMin }) {
  return (
    <div className="ss-gap">
      <Divider label={`Free · ${formatDuration(durMin)}`} />
    </div>
  );
}
