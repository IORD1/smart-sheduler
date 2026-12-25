'use client';

import Icon from './Icon';

export default function Segment({ value, onChange, options, style }) {
  return (
    <div className="ss-segment" style={style}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={value === opt.value ? 'active' : ''}
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
        >
          {opt.icon ? <Icon name={opt.icon} size={14} /> : null}
          {opt.label}
        </button>
      ))}
    </div>
  );
}
