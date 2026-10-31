import { useState } from '@lynx-js/react';

import {
  DAY_MS,
  daysInMonth,
  MONTHS_SHORT,
  WEEKDAYS_SHORT,
} from '../../lib/dates.js';
import { setPhotoDate, shiftPhotoDates } from '../../lib/store.js';
import type { Photo } from '../../lib/types.js';
import { Button, Icon, Sheet } from '../../ui/primitives.js';

interface Parts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
}

function toParts(ms: number): Parts {
  const d = new Date(ms);
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    minute: d.getMinutes(),
  };
}

function fromParts(p: Parts): number {
  const day = Math.min(p.day, daysInMonth(p.year, p.month));
  return new Date(p.year, p.month - 1, day, p.hour, p.minute, 0, 0).getTime();
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Capture-date editor. Writes through `setPhotoDate`, which updates the real
 * EXIF / MediaStore / PHAsset metadata so every gallery agrees with Chip.
 *
 * With `ids` (bulk select), `photo` is the anchor: picking its new date shifts
 * every listed photo by the same amount, so they keep their order and spacing.
 */
export function DateSheet({
  photo,
  prevPhoto,
  ids,
  onClose,
}: {
  photo: Photo;
  prevPhoto?: Photo;
  ids?: string[];
  onClose: () => void;
}) {
  const [parts, setParts] = useState<Parts>(() => toParts(photo.takenAt));
  const [saving, setSaving] = useState(false);
  const value = fromParts(parts);
  const dirty = value !== photo.takenAt;
  const weekday = WEEKDAYS_SHORT[new Date(value).getDay()];

  const bump = (key: keyof Parts, delta: number) => {
    setParts((p) => {
      // Day/hour/minute roll over naturally by going through a Date.
      if (key === 'day' || key === 'hour' || key === 'minute') {
        const unit =
          key === 'day' ? DAY_MS : key === 'hour' ? 3_600_000 : 60_000;
        return toParts(fromParts(p) + delta * unit);
      }
      const next = { ...p };
      if (key === 'month') {
        let m = p.month + delta;
        let y = p.year;
        if (m < 1) {
          m = 12;
          y -= 1;
        } else if (m > 12) {
          m = 1;
          y += 1;
        }
        next.month = m;
        next.year = y;
      } else if (key === 'year') {
        next.year = p.year + delta;
      }
      next.day = Math.min(next.day, daysInMonth(next.year, next.month));
      return next;
    });
  };

  const apply = async () => {
    if (!dirty || saving) return;
    setSaving(true);
    const ok = ids
      ? await shiftPhotoDates(ids, value - photo.takenAt)
      : await setPhotoDate(photo.id, value);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Sheet title="Change date" onClose={onClose}>
      <text className="label" style={{ marginBottom: '12px' }}>
        {ids
          ? `Pick the new date for the newest photo. All ${ids.length} move by the same amount and keep their order.`
          : "Rewrites the capture date in the photo's metadata, so every gallery shows it here."}
      </text>

      <view
        className="row"
        style={{ alignItems: 'baseline', marginBottom: '12px' }}
      >
        <text className="display" style={{ fontSize: '26px' }}>
          {`${weekday} ${parts.day} ${MONTHS_SHORT[parts.month - 1]} ${parts.year}`}
        </text>
        <text
          className="title muted"
          style={{ fontSize: '18px', marginLeft: '10px' }}
        >
          {`${pad(parts.hour)}:${pad(parts.minute)}`}
        </text>
      </view>

      {/* Quick presets */}
      <scroll-view
        scroll-orientation="horizontal"
        scroll-bar-enable={false}
        style={{ marginBottom: '12px', height: '34px' }}
      >
        <view className="row" style={{ height: '34px' }}>
          <Quick label="Now" onTap={() => setParts(toParts(Date.now()))} />
          <Quick label="−1 day" onTap={() => bump('day', -1)} />
          <Quick label="+1 day" onTap={() => bump('day', 1)} />
          <Quick label="−1 hour" onTap={() => bump('hour', -1)} />
          <Quick label="+1 hour" onTap={() => bump('hour', 1)} />
          {prevPhoto ? (
            <Quick
              label="Match next photo"
              onTap={() => setParts(toParts(prevPhoto.takenAt))}
            />
          ) : null}
          <Quick label="Reset" onTap={() => setParts(toParts(photo.takenAt))} />
        </view>
      </scroll-view>

      <view
        style={{
          border: '1px solid var(--line)',
          backgroundColor: 'var(--panel)',
          padding: '0 6px 0 12px',
          marginBottom: '14px',
        }}
      >
        <Stepper
          label="Year"
          value={String(parts.year)}
          onDelta={(d) => bump('year', d)}
        />
        <Stepper
          label="Month"
          value={MONTHS_SHORT[parts.month - 1]!}
          onDelta={(d) => bump('month', d)}
        />
        <Stepper
          label="Day"
          value={String(parts.day)}
          onDelta={(d) => bump('day', d)}
        />
        <Stepper
          label="Hour"
          value={pad(parts.hour)}
          onDelta={(d) => bump('hour', d)}
        />
        <Stepper
          label="Minute"
          value={pad(parts.minute)}
          onDelta={(d) => bump('minute', d)}
          last
        />
      </view>

      <Button
        variant="accent"
        block
        icon="check"
        onTap={() => void apply()}
        disabled={!dirty || saving}
      >
        {saving
          ? 'Saving…'
          : ids
            ? `Apply to ${ids.length} photos`
            : 'Apply to photo'}
      </Button>
    </Sheet>
  );
}

function Stepper({
  label,
  value,
  onDelta,
  last,
}: {
  label: string;
  value: string;
  onDelta: (d: number) => void;
  last?: boolean;
}) {
  return (
    <view
      className="row"
      style={{
        height: '46px',
        borderBottom: last ? 'none' : '1px solid var(--line)',
      }}
    >
      <text className="kicker" style={{ width: '70px' }}>
        {label}
      </text>
      <text
        className="mono-num"
        style={{
          flex: '1',
          fontSize: '17px',
          fontWeight: '700',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </text>
      <view
        className="iconbtn"
        style={{ width: '42px', height: '42px' }}
        bindtap={() => onDelta(-1)}
      >
        <Icon name="minus" size={18} />
      </view>
      <view
        className="iconbtn"
        style={{ width: '42px', height: '42px' }}
        bindtap={() => onDelta(1)}
      >
        <Icon name="plus" size={18} />
      </view>
    </view>
  );
}

function Quick({ label, onTap }: { label: string; onTap: () => void }) {
  return (
    <view
      className="pill"
      style={{ marginRight: '6px', height: '32px' }}
      bindtap={onTap}
    >
      <text
        className="pill-text"
        style={{ color: 'var(--fg)', whiteSpace: 'nowrap' }}
      >
        {label}
      </text>
    </view>
  );
}
