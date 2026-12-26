import StatusBar from './StatusBar';

export default function PhoneFrame({ children }) {
  return (
    <div className="ss-page">
      <div className="ss-phone">
        {/* Mock iPhone status bar for screenshots; hidden unless switched on. */}
        <StatusBar />
        <div className="ss-screen">{children}</div>
      </div>
    </div>
  );
}
