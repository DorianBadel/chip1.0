import { useEffect, useMemo, useRef, useState } from '@lynx-js/react';

import { fold, matchAlbums } from '../../lib/albumMatch.js';
import {
  albumIcon,
  albumOf,
  createAlbum,
  moveToAlbum,
  moveToDefault,
  useStore,
} from '../../lib/store.js';
import type { Photo } from '../../lib/types.js';
import { Icon, Sheet } from '../../ui/primitives.js';

/** Matches `.list-row` in base.css. */
const ROW_H = 56;
/** Room below the last row so it can scroll fully clear of the sheet edge. */
const LIST_END_PAD = 16;
/** The list shows at most this many rows before it scrolls. */
const MAX_ROWS = 5;
/**
 * The tap that opens the sheet can land again on whatever row slides in under
 * the finger; ignore picks this soon after mounting.
 */
const GHOST_TAP_MS = 400;
const INPUT_ID = 'album-search';

/**
 * Move a photo into an album. Typing filters the list; Enter moves the photo
 * to the first match, or creates an album with that name when nothing
 * matches. The album it is in shows as marked; tapping that one moves it back
 * to the default location. Either way the photo leaves the list it was opened
 * from, so the sheet closes.
 */
export function AlbumSheet({
  photo,
  onClose,
}: {
  photo: Photo;
  onClose: () => void;
}) {
  // Selectors must return stable references; derive the filtered list with useMemo.
  const allAlbums = useStore((s) => s.albums);
  const albumIcons = useStore((s) => s.albumIcons);
  const albums = useMemo(
    () => allAlbums.filter((a) => a.kind === 'user'),
    [allAlbums],
  );
  const live = useStore((s) => s.photos[photo.id]) ?? photo;
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const currentId = albumOf(live);
  const current = albums.find((a) => a.id === currentId);
  // Before typing, the album the photo is in leads the list.
  const matches = useMemo(() => {
    const found = matchAlbums(albums, query);
    if (query.trim()) return found;
    return [
      ...found.filter((a) => a.id === currentId),
      ...found.filter((a) => a.id !== currentId),
    ];
  }, [albums, query, currentId]);
  const title = query.trim();
  // Offer a new album unless one already has this exact name.
  const canCreate =
    !!title && !albums.some((a) => fold(a.title) === fold(title));
  const rows = matches.length + (canCreate ? 1 : 0);

  // Lynx scroll-views need a definite height to scroll to the end; maxHeight alone lets the last rows fall out of reach.
  const listHeight =
    Math.min(Math.max(rows, 1), MAX_ROWS) * ROW_H + LIST_END_PAD;

  const openedAt = useRef(Date.now());
  const settled = () => Date.now() - openedAt.current >= GHOST_TAP_MS;

  // Open ready to type.
  useEffect(() => {
    const t = setTimeout(() => {
      lynx
        .createSelectorQuery()
        .select(`#${INPUT_ID}`)
        .invoke({ method: 'focus', fail: () => {} })
        .exec();
    }, 250);
    return () => clearTimeout(t);
  }, []);

  const pick = (albumId: string) => {
    if (!settled()) return;
    onClose();
    void (albumOf(live) === albumId
      ? moveToDefault(photo.id)
      : moveToAlbum(photo.id, albumId));
  };

  const create = async () => {
    if (!canCreate || creating || !settled()) return;
    setCreating(true);
    const album = await createAlbum(title);
    setCreating(false);
    if (album) {
      onClose();
      await moveToAlbum(photo.id, album.id);
    }
  };

  const confirm = () => {
    const first = title ? matches[0] : undefined;
    if (first) pick(first.id);
    else void create();
  };

  return (
    <Sheet title="Albums" onClose={onClose}>
      <input
        id={INPUT_ID}
        className="input"
        style={{ marginBottom: '6px' }}
        placeholder="Find or create an album"
        default-value=""
        confirm-type="go"
        bindinput={(e) => setQuery(e.detail.value)}
        bindconfirm={confirm}
      />
      {title ? (
        <text className="label" style={{ marginBottom: '6px' }}>
          {matches.length
            ? 'Enter moves it to the first match.'
            : 'No match. Enter creates this album.'}
        </text>
      ) : (
        <view className="row" style={{ height: '40px', marginBottom: '2px' }}>
          <view style={{ marginRight: '8px' }}>
            <Icon
              name={current ? albumIcon(current.id, albumIcons) : 'camera'}
              size={18}
              color={current ? 'chip' : 'muted'}
            />
          </view>
          <text className="body grow">
            {current ? `Now in ${current.title}` : 'Now in the camera roll'}
          </text>
          {current ? (
            <text
              className="kicker"
              style={{ padding: '10px 0 10px 12px' }}
              bindtap={() => {
                if (!settled()) return;
                onClose();
                void moveToDefault(photo.id);
              }}
            >
              Move out
            </text>
          ) : null}
        </view>
      )}

      <scroll-view
        scroll-orientation="vertical"
        style={{ height: `${listHeight}px` }}
        scroll-bar-enable={false}
      >
        {rows === 0 ? (
          <text className="label" style={{ padding: '18px 0' }}>
            No albums yet. Type a name above to create one.
          </text>
        ) : null}
        {matches.map((a, n) => {
          const on = currentId === a.id;
          // The row Enter would pick.
          const target = !!title && n === 0;
          return (
            <view key={a.id} className="list-row" bindtap={() => pick(a.id)}>
              <AlbumTile
                icon={albumIcon(a.id, albumIcons)}
                strong={target}
                current={on}
              />
              <view className="col grow">
                <text style={{ fontWeight: '500' }}>{a.title}</text>
                <text
                  className="kicker"
                  style={on ? { color: 'var(--chip)' } : undefined}
                >
                  {on ? 'In this album · tap to move out' : `${a.count} photos`}
                </text>
              </view>
              <view
                className="iconbtn"
                style={{
                  width: '28px',
                  height: '28px',
                  border: `1px solid ${on ? 'var(--chip)' : 'var(--line-strong)'}`,
                  backgroundColor: on ? 'var(--chip)' : 'transparent',
                }}
              >
                {on ? <Icon name="check" size={16} color="onAccent" /> : null}
              </view>
            </view>
          );
        })}
        {canCreate ? (
          <view className="list-row" bindtap={() => void create()}>
            <AlbumTile icon="plus" strong={matches.length === 0} />
            <view className="col grow">
              <text style={{ fontWeight: '500' }}>
                {creating ? 'Creating…' : `Create “${title}”`}
              </text>
              <text className="kicker">New album</text>
            </view>
          </view>
        ) : null}
        <view style={{ height: `${LIST_END_PAD}px` }} />
      </scroll-view>
    </Sheet>
  );
}

/**
 * The album's icon in a square; `strong` marks the row Enter would pick and
 * `current` the album the photo is in.
 */
function AlbumTile({
  icon,
  strong,
  current,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  strong?: boolean;
  current?: boolean;
}) {
  return (
    <view
      className="col center"
      style={{
        width: '40px',
        height: '40px',
        marginRight: '12px',
        border: `1px solid ${current ? 'var(--chip)' : strong ? 'var(--fg)' : 'var(--line)'}`,
        backgroundColor: 'var(--panel-raised)',
      }}
    >
      <Icon name={icon} size={18} color={current ? 'chip' : 'fg'} />
    </view>
  );
}
