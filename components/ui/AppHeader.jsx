// Always renders all three slots: the header is a 3-column grid (see .ss-header)
// and the empty side column is what keeps the title centred.
export default function AppHeader({ left, center, right }) {
  return (
    <div className="ss-header">
      <div>{left}</div>
      <div>{center}</div>
      <div>{right}</div>
    </div>
  );
}
