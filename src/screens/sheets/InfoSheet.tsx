import { useEffect, useState } from '@lynx-js/react';

import { formatBytes, fullDateLabel } from '../../lib/dates.js';
import { getProvider } from '../../lib/provider/index.js';
import type { Photo, PhotoInfo } from '../../lib/types.js';
import { Icon, Sheet } from '../../ui/primitives.js';

export function InfoSheet({
  photo,
  onClose,
  onEditDate,
}: {
  photo: Photo;
  onClose: () => void;
  /** Opens the date editor; the capture date lives here rather than on the action bar. */
  onEditDate?: () => void;
}) {
  const [info, setInfo] = useState<PhotoInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getProvider()
      .getPhotoInfo(photo.id)
      .then((i) => alive && setInfo(i))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [photo.id]);

  const rows: Array<[string, string | undefined]> = [
    ['File', info?.fileName ?? photo.fileName],
    ['Taken', fullDateLabel(photo.takenAt)],
    [
      'Size',
      `${photo.width} × ${photo.height} · ${formatBytes(photo.sizeBytes)}`,
    ],
    ['Type', photo.mime],
    ['Camera', info?.camera],
    ['Lens', info?.lens],
    [
      'Exposure',
      [
        info?.exposure,
        info?.aperture,
        info?.iso ? `ISO ${info.iso}` : undefined,
      ]
        .filter(Boolean)
        .join(' · ') || undefined,
    ],
    ['Focal', info?.focalLength],
    [
      'Location',
      info?.latitude != null
        ? `${info.latitude.toFixed(5)}, ${info.longitude?.toFixed(5)}`
        : undefined,
    ],
    ['Path', info?.path],
    ['ID', photo.id],
  ];

  return (
    <Sheet title="Details" onClose={onClose}>
      {error ? <text className="danger label">{error}</text> : null}
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <view
            key={k}
            className="row"
            style={{
              minHeight: '40px',
              borderBottom: '1px solid var(--line)',
              paddingTop: '8px',
              paddingBottom: '8px',
              alignItems: 'flex-start',
            }}
          >
            <text
              className="kicker"
              style={{ width: '84px', paddingTop: '3px' }}
            >
              {k}
            </text>
            <text className="body" style={{ flex: '1' }}>
              {v!}
            </text>
            {k === 'Taken' && onEditDate ? (
              <view
                className="row"
                style={{ marginLeft: '8px' }}
                bindtap={onEditDate}
              >
                <Icon name="calendar" size={16} />
                <text className="kicker" style={{ marginLeft: '6px' }}>
                  Change
                </text>
              </view>
            ) : null}
          </view>
        ))}
    </Sheet>
  );
}
