import { useMemo, useState } from '@lynx-js/react';

import { screenSize } from '../../lib/screen.js';
import {
  albumIcon,
  albumOf,
  createAlbum,
  moveManyToAlbum,
  moveManyToDefault,
  useStore,
} from '../../lib/store.js';
import type { IconName } from '../../ui/icons.js';
import { Button, Icon, Sheet } from '../../ui/primitives.js';

/** Matches `.list-row` in base.css. */
const ROW_H = 56;
const LIST_END_PAD = 16;

/**
 * Move a bulk selection into one album, or back to the camera roll. Albums
 * already holding some of the selection say how many. New albums are created
 * inline and the selection moves straight in.
 */
export function BulkAlbumSheet({
  ids,
  onDone,
  onClose,
}: {
  ids: string[];
  /** Called once a move has been started, so the caller can leave select mode. */
  onDone: () => void;
  onClose: () => void;
}) {
  const allAlbums = useStore((s) => s.albums);
  const photos = useStore((s) => s.photos);
  const albumIcons = useStore((s) => s.albumIcons);
  const albums = useMemo(
    () => allAlbums.filter((a) => a.kind === 'user'),
    [allAlbums],
  );
  // How many of the selection each album already holds ('' = camera roll).
  const held = useMemo(() => {
    const out: Record<string, number> = {};
    for (const id of ids) {
      const p = photos[id];
      if (!p) continue;
      const a = albumOf(p);
      out[a] = (out[a] ?? 0) + 1;
    }
    return out;
  }, [ids, photos]);
  const inAlbums = ids.length - (held[''] ?? 0);
  const rows = albums.length + (inAlbums ? 1 : 0);
  const listHeight = Math.min(
    Math.max(rows, 1) * ROW_H + LIST_END_PAD,
    Math.round(screenSize().height * 0.48),
  );
  const [draft, setDraft] = useState('');
  const [creating, setCreating] = useState(false);

  const go = (move: () => Promise<void>) => {
    onDone();
    onClose();
    void move();
  };

  const create = async () => {
    const title = draft.trim();
    if (!title || creating) return;
    setCreating(true);
    const album = await createAlbum(title);
    setCreating(false);
    if (album) go(() => moveManyToAlbum(ids, album.id));
  };

  return (
    <Sheet
      title={`Move ${ids.length} photo${ids.length === 1 ? '' : 's'}`}
      onClose={onClose}
    >
      <view className="row" style={{ marginBottom: '12px' }}>
        <input
          className="input"
          style={{ flex: '1', marginRight: '8px' }}
          placeholder="New album name"
          default-value=""
          bindinput={(e) => setDraft(e.detail.value)}
          bindconfirm={() => void create()}
        />
        <Button
          variant="primary"
          icon="plus"
          onTap={() => void create()}
          disabled={!draft.trim() || creating}
        >
          Create
        </Button>
      </view>

      <scroll-view
        scroll-orientation="vertical"
        style={{ height: `${listHeight}px` }}
        scroll-bar-enable={false}
      >
        {inAlbums ? (
          <AlbumRow
            icon="camera"
            title="Camera roll"
            note={`move ${inAlbums} out of ${inAlbums === 1 ? 'its album' : 'their albums'}`}
            onTap={() => go(() => moveManyToDefault(ids))}
          />
        ) : null}
        {albums.length === 0 ? (
          <text className="label" style={{ padding: '18px 0' }}>
            No albums yet. Create one above.
          </text>
        ) : null}
        {albums.map((a) => (
          <AlbumRow
            key={a.id}
            icon={albumIcon(a.id, albumIcons)}
            title={a.title}
            note={
              held[a.id]
                ? `${a.count} photos · ${held[a.id] === ids.length ? 'all' : held[a.id]} already here`
                : `${a.count} photos`
            }
            onTap={() => go(() => moveManyToAlbum(ids, a.id))}
          />
        ))}
        <view style={{ height: `${LIST_END_PAD}px` }} />
      </scroll-view>
    </Sheet>
  );
}

function AlbumRow({
  icon,
  title,
  note,
  onTap,
}: {
  icon: IconName;
  title: string;
  note: string;
  onTap: () => void;
}) {
  return (
    <view className="list-row" bindtap={onTap}>
      <view
        className="iconbtn"
        style={{
          width: '40px',
          height: '40px',
          backgroundColor: 'var(--panel-raised)',
          marginRight: '12px',
        }}
      >
        <Icon name={icon} size={18} />
      </view>
      <view className="col grow">
        <text style={{ fontWeight: '500' }}>{title}</text>
        <text className="kicker">{note}</text>
      </view>
      <Icon name="chevron" size={16} color="subtle" />
    </view>
  );
}
