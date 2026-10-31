import { useState } from '@lynx-js/react';
import { screenSize } from '../lib/screen.js';
import {
  albumIcon,
  createAlbum,
  deleteAlbum,
  nav,
  setAlbumIcon,
  useStore,
} from '../lib/store.js';
import { Bento, BentoCell, BentoRow } from '../ui/bento.js';
import { ALBUM_ICONS } from '../ui/icons.js';
import {
  Button,
  Icon,
  Screen,
  ScrollBody,
  Sheet,
  TopBar,
} from '../ui/primitives.js';

const PICKER_COLUMNS = 5;
const iconRows: (typeof ALBUM_ICONS)[] = [];
for (let i = 0; i < ALBUM_ICONS.length; i += PICKER_COLUMNS)
  iconRows.push(ALBUM_ICONS.slice(i, i + PICKER_COLUMNS));
/** Matches .icon-pick's height. */
const PICK_H = 56;

export function AlbumsScreen() {
  const albums = useStore((s) => s.albums);
  const albumIcons = useStore((s) => s.albumIcons);
  const [creating, setCreating] = useState(false);
  /** Album whose icon is being picked. */
  const [picking, setPicking] = useState<string | null>(null);
  const pickingAlbum = albums.find((a) => a.id === picking);
  /** Album waiting for the delete confirmation. */
  const [deleting, setDeleting] = useState<string | null>(null);
  const deletingAlbum = albums.find((a) => a.id === deleting);
  const pickerHeight = Math.min(
    iconRows.length * PICK_H + 1,
    Math.round(screenSize().height * 0.55),
  );
  /** While on, tapping an album picks its icon instead of opening it. */
  const [editingIcons, setEditingIcons] = useState(false);
  const [draft, setDraft] = useState('');

  const rows: (typeof albums)[] = [];
  for (let i = 0; i < albums.length; i += 2) rows.push(albums.slice(i, i + 2));

  const create = async () => {
    const title = draft.trim();
    if (!title) return;
    const album = await createAlbum(title);
    if (album) {
      setDraft('');
      setCreating(false);
    }
  };

  return (
    <Screen>
      <TopBar
        title="Albums"
        onBack={nav.pop}
        right={
          <view className="row" style={{ paddingRight: '8px' }}>
            {albums.length ? (
              <Button
                variant="ghost"
                icon={editingIcons ? 'check' : 'sparkle'}
                onTap={() => setEditingIcons((v) => !v)}
              >
                {editingIcons ? 'Done' : 'Icons'}
              </Button>
            ) : null}
            {editingIcons ? null : (
              <Button
                variant="ghost"
                icon="plus"
                onTap={() => setCreating(true)}
              >
                New
              </Button>
            )}
          </view>
        }
      />
      <ScrollBody>
        <Bento>
          {rows.length === 0 ? (
            <view className="empty" style={{ paddingTop: '80px' }}>
              <text className="title">No albums</text>
              <text className="label" style={{ marginTop: '6px' }}>
                Create one, then sort photos into it from the viewer.
              </text>
            </view>
          ) : (
            <text
              className="label"
              style={{ marginTop: '12px', marginBottom: '10px' }}
            >
              {editingIcons
                ? 'Tap an album to pick its icon.'
                : 'Hold an album to change its icon or delete it.'}
            </text>
          )}
          {rows.map((row) => (
            <BentoRow key={row[0]!.id}>
              {row.map((a) => (
                <BentoCell
                  key={a.id}
                  cover={a.coverUri ?? ''}
                  coverHeight={110}
                  kicker={a.kind === 'smart' ? 'smart' : 'album'}
                  count={a.title}
                  caption={`${a.count} photos`}
                  onTap={() =>
                    editingIcons
                      ? setPicking(a.id)
                      : nav.push({
                          name: 'grid',
                          collection: { kind: 'album', id: a.id },
                        })
                  }
                  onLongPress={() => setPicking(a.id)}
                >
                  <view className="album-badge">
                    <Icon name={albumIcon(a.id, albumIcons)} size={16} />
                  </view>
                </BentoCell>
              ))}
              {row.length === 1 ? (
                <view style={{ flex: '1', marginLeft: 'var(--gap)' }} />
              ) : null}
            </BentoRow>
          ))}
        </Bento>
      </ScrollBody>

      {pickingAlbum ? (
        <Sheet title={pickingAlbum.title} onClose={() => setPicking(null)}>
          {/* Explicit rows (no flex-wrap) in a scroll-view with a definite height: Lynx won't scroll on maxHeight alone. */}
          <scroll-view
            scroll-orientation="vertical"
            className="icon-picker"
            style={{ height: `${pickerHeight}px` }}
          >
            {iconRows.map((row) => (
              <view key={row[0]} className="row">
                {row.map((name) => {
                  const on = albumIcon(pickingAlbum.id, albumIcons) === name;
                  return (
                    <view
                      key={name}
                      className={`icon-pick${on ? ' icon-pick-on' : ''}`}
                      bindtap={() => {
                        setAlbumIcon(pickingAlbum.id, name);
                        setPicking(null);
                      }}
                    >
                      <Icon name={name} size={22} color={on ? 'chip' : 'fg'} />
                    </view>
                  );
                })}
              </view>
            ))}
          </scroll-view>
          <view style={{ height: '12px' }} />
          <Button
            variant="danger"
            icon="trash"
            block
            onTap={() => {
              setDeleting(pickingAlbum.id);
              setPicking(null);
            }}
          >
            Delete album
          </Button>
        </Sheet>
      ) : null}

      {deletingAlbum ? (
        <Sheet
          title={`Delete ${deletingAlbum.title}?`}
          onClose={() => setDeleting(null)}
        >
          <text className="body muted" style={{ marginBottom: '18px' }}>
            {deletingAlbum.count
              ? `Its ${deletingAlbum.count} photo${deletingAlbum.count === 1 ? '' : 's'} move back to the camera roll. Nothing goes to the trash. Your phone may ask you to allow the move.`
              : 'The album is empty, so no photos are affected.'}
          </text>
          <Button
            variant="danger"
            icon="trash"
            block
            onTap={() => {
              const id = deletingAlbum.id;
              setDeleting(null);
              void deleteAlbum(id);
            }}
          >
            Delete album
          </Button>
          <view style={{ height: '8px' }} />
          <Button variant="ghost" block onTap={() => setDeleting(null)}>
            Keep it
          </Button>
        </Sheet>
      ) : null}

      {creating ? (
        <Sheet title="New album" onClose={() => setCreating(false)}>
          <input
            className="input"
            style={{ marginBottom: '12px' }}
            placeholder="Album name"
            default-value=""
            bindinput={(e) => setDraft(e.detail.value)}
            bindconfirm={() => void create()}
          />
          <Button
            variant="accent"
            block
            icon="check"
            onTap={() => void create()}
            disabled={!draft.trim()}
          >
            Create album
          </Button>
        </Sheet>
      ) : null}
    </Screen>
  );
}
