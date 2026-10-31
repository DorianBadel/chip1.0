import { useEffect, useMemo, useRef, useState } from '@lynx-js/react';

import {
  dayLabel,
  durationLabel,
  formatBytes,
  groupByDay,
  groupByMonth,
  monthLabel,
} from '../lib/dates.js';
import { screenWidth, useInsets } from '../lib/screen.js';
import {
  type Collection,
  collectionTitle,
  emptyTrash,
  loadCollection,
  nav,
  registerBackHandler,
  restore,
  restoreAll,
  restoreMany,
  setFavoriteMany,
  sharePhotos,
  shownWith,
  stageTrashMany,
  stillListed,
  useStore,
} from '../lib/store.js';
import type { Photo } from '../lib/types.js';
import { AlbumFilter } from '../ui/albumFilter.js';
import type { IconName } from '../ui/icons.js';
import {
  Button,
  Icon,
  IconButton,
  Pill,
  SAFE_TOP_GAP,
  SafeBottom,
  Screen,
  Sheet,
  TOPBAR_H,
  TopBar,
} from '../ui/primitives.js';
import { BulkAlbumSheet } from './sheets/BulkAlbumSheet.js';
import { DateSheet } from './sheets/DateSheet.js';

const GUTTER = 14;
const GAP = 2;
const RAIL_ITEM = 22;
const FILL = {
  position: 'absolute',
  left: '0',
  top: '0',
  width: '100%',
  height: '100%',
} as const;

type Row =
  | {
      type: 'header';
      key: string;
      label: string;
      short: string;
      count: number;
      ids: string[];
    }
  | { type: 'photo'; key: string; photo: Photo };

export function GridScreen({ collection }: { collection: Collection }) {
  const photos = useStore((s) => s.photos);
  const trash = useStore((s) => s.trash);
  const cols = useStore((s) => s.settings.gridColumns);
  const confirmEmpty = useStore((s) => s.settings.confirmEmptyTrash);
  const busy = useStore((s) => s.busy);
  const hiddenAlbums = useStore((s) => s.hiddenAlbums);
  const [ids, setIds] = useState<string[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const insets = useInsets();

  const isTrash = collection.kind === 'trash';
  // Album lists show their album; every other list can filter albums out.
  const filtered = collection.kind !== 'album';
  const someHidden = filtered && hiddenAlbums.length > 0;
  // The album filter is the list's first item, so it scrolls away and returns at the top.
  const lead = filtered ? 1 : 0;

  useEffect(() => {
    let alive = true;
    void loadCollection(collection).then((list) => alive && setIds(list));
    return () => {
      alive = false;
    };
    // The collection object identity changes only when navigating.
  }, [collection]);

  // Keep the visible set in sync with staged trash, album moves and the album filter without a refetch.
  const visible = useMemo(() => {
    if (!ids) return null;
    const shown = (p: Photo) => !filtered || shownWith(p, hiddenAlbums);
    if (isTrash)
      return trash
        .map((id) => photos[id])
        .filter((p): p is Photo => !!p && shown(p));
    const staged = new Set(trash);
    return ids
      .filter(
        (id) =>
          !staged.has(id) &&
          photos[id] &&
          stillListed(collection, photos[id]) &&
          shown(photos[id]),
      )
      .map((id) => photos[id]!)
      .sort((a, b) => b.takenAt - a.takenAt);
  }, [ids, trash, photos, isTrash, collection, filtered, hiddenAlbums]);

  // Albums and favorites span years, so they group by month; everything else by day.
  const byMonth =
    collection.kind === 'album' || collection.kind === 'favorites';
  const rows = useMemo<Row[]>(() => {
    if (!visible) return [];
    if (isTrash)
      return visible.map((p) => ({ type: 'photo', key: p.id, photo: p }));
    const out: Row[] = [];
    if (byMonth) {
      for (const g of groupByMonth(visible)) {
        out.push({
          type: 'header',
          key: `h-${g.key}`,
          label: monthLabel(g.key, true),
          short: monthLabel(g.key),
          count: g.photos.length,
          ids: g.photos.map((p) => p.id),
        });
        for (const p of g.photos)
          out.push({ type: 'photo', key: p.id, photo: p });
      }
      return out;
    }
    const groups = groupByDay(visible);
    for (const g of groups) {
      // A single group (plain Today) needs no header; it would repeat the title.
      if (groups.length > 1)
        out.push({
          type: 'header',
          key: `h-${g.day}`,
          label: dayLabel(g.day),
          short: String(new Date(g.day).getDate()),
          count: g.photos.length,
          ids: g.photos.map((p) => p.id),
        });
      for (const p of g.photos)
        out.push({ type: 'photo', key: p.id, photo: p });
    }
    return out;
  }, [visible, isTrash, byMonth]);

  // Scrub rail: one entry per header, thinned to what fits on screen.
  const headers = useMemo(() => {
    const hs: { index: number; short: string; label: string }[] = [];
    rows.forEach((r, i) => {
      if (r.type === 'header')
        hs.push({ index: i + lead, short: r.short, label: r.label });
    });
    const max = 26;
    if (hs.length <= max) return hs;
    const step = hs.length / max;
    return Array.from({ length: max }, (_, i) => hs[Math.floor(i * step)]!);
  }, [rows, lead]);
  const showRail = headers.length >= 4 && rows.length > 60;
  const [railLabel, setRailLabel] = useState<string | null>(null);
  const railTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const jumpTo = (h: { index: number; label: string }) => {
    lynx
      .createSelectorQuery()
      .select('#grid')
      .invoke({
        method: 'scrollToPosition',
        // Native reads `index`, the web runtime reads `position`; send both.
        params: {
          index: h.index,
          position: h.index,
          alignTo: 'top',
          smooth: false,
        },
        success: () => console.log('scrollToPosition ok'),
        fail: (res: unknown) => console.warn('scrollToPosition failed', res),
      })
      .exec();
    setRailLabel(h.label);
    if (railTimer.current) clearTimeout(railTimer.current);
    railTimer.current = setTimeout(() => setRailLabel(null), 900);
  };
  // Rail geometry: it starts under the top bar (SafeTop + TopBar) and each entry is RAIL_ITEM tall.
  const railTop = insets.top + SAFE_TOP_GAP + TOPBAR_H + 8;
  const onRailTouch = (e: { detail: { y: number } }) => {
    const i = Math.max(
      0,
      Math.min(
        headers.length - 1,
        Math.floor((e.detail.y - railTop) / RAIL_ITEM),
      ),
    );
    const h = headers[i];
    if (h) jumpTo(h);
  };

  // Screen pads the sides by the insets (a cutout or side nav bar), so the tiles share what is left.
  const tile = Math.floor(
    (screenWidth() -
      insets.left -
      insets.right -
      GUTTER * 2 -
      (showRail ? 26 : 0) -
      GAP * (cols - 1)) /
      cols,
  );
  const title =
    collection.kind === 'month'
      ? monthLabel(collection.key, true)
      : collectionTitle(collection);
  // Emptying and restoring act on every staged photo, including ones the album filter hides.
  const trashBytes = isTrash
    ? trash.reduce((n, id) => n + (photos[id]?.sizeBytes ?? 0), 0)
    : 0;
  const trashHidden = isTrash && visible ? trash.length - visible.length : 0;

  // Bulk select: null outside select mode. Long-press a photo or tap Select to start.
  const [selected, setSelected] = useState<string[] | null>(null);
  const [bulkSheet, setBulkSheet] = useState<null | 'album' | 'date'>(null);
  const selecting = selected !== null;
  // Selected photos can leave the list (trash, album moves), so act only on the visible ones.
  const picked = useMemo(() => {
    if (!selected || !visible) return [];
    const on = new Set(selected);
    return visible.filter((p) => on.has(p.id));
  }, [selected, visible]);
  const pickedIds = useMemo(() => new Set(picked.map((p) => p.id)), [picked]);
  // Tags number photos in the order they were picked, counting only visible ones.
  const pickOrder = useMemo(() => {
    const out = new Map<string, number>();
    for (const id of selected ?? [])
      if (pickedIds.has(id)) out.set(id, out.size + 1);
    return out;
  }, [selected, pickedIds]);
  const allPicked = !!visible && picked.length === visible.length;
  const allFavorite = picked.length > 0 && picked.every((p) => p.isFavorite);
  const endSelect = () => {
    setSelected(null);
    setBulkSheet(null);
  };
  /** Select the photos, or deselect them if they are all selected already. */
  const toggle = (group: string[]) =>
    setSelected((cur) => {
      const on = new Set(cur ?? []);
      const all = group.every((id) => on.has(id));
      for (const id of group) {
        if (all) on.delete(id);
        else on.add(id);
      }
      return [...on];
    });
  useEffect(() => {
    if (!selecting) return;
    return registerBackHandler(() => {
      if (bulkSheet) setBulkSheet(null);
      else endSelect();
      return true;
    });
  }, [selecting, bulkSheet]);

  const openViewer = (id: string) => {
    if (!visible) return;
    const list = visible.map((p) => p.id);
    nav.push({
      name: 'viewer',
      collection,
      ids: list,
      index: Math.max(0, list.indexOf(id)),
    });
  };

  return (
    <Screen>
      {selecting ? (
        <TopBar
          title={`${picked.length} selected`}
          onBack={endSelect}
          right={
            <view className="row" style={{ paddingRight: '8px' }}>
              <Pill
                onTap={() =>
                  setSelected(allPicked ? [] : (visible ?? []).map((p) => p.id))
                }
              >
                {allPicked ? 'None' : 'All'}
              </Pill>
            </view>
          }
        />
      ) : (
        <TopBar
          title={title}
          onBack={nav.pop}
          right={
            <view className="row" style={{ paddingRight: '8px' }}>
              <text className="kicker">
                {visible ? `${visible.length}` : ''}
              </text>
              {visible?.length ? (
                <view style={{ marginLeft: '10px' }}>
                  <Pill onTap={() => setSelected([])}>Select</Pill>
                </view>
              ) : null}
            </view>
          }
        />
      )}
      {/* With nothing to list, keep the filter in reach so hidden albums can be turned back on. */}
      {filtered && visible?.length === 0 ? (
        <AlbumFilter gutter={GUTTER} />
      ) : null}

      {!visible ? (
        <view className="empty">
          <text className="kicker">loading</text>
        </view>
      ) : visible.length === 0 ? (
        <view className="empty">
          <Icon
            name={isTrash ? 'trash' : 'grid'}
            size={36}
            color="var(--subtle)"
          />
          <text
            className="title"
            style={{ marginTop: '14px', textAlign: 'center' }}
          >
            {someHidden
              ? 'Nothing to show'
              : isTrash
                ? 'Trash is empty'
                : 'Nothing here'}
          </text>
          <text
            className="label"
            style={{ marginTop: '6px', textAlign: 'center' }}
          >
            {someHidden
              ? 'Some albums are hidden. Turn them back on above.'
              : isTrash
                ? 'Swipe up on a photo to stage it for deletion.'
                : 'Photos you take will show up here.'}
          </text>
        </view>
      ) : (
        <list
          id="grid"
          list-type="flow"
          span-count={cols}
          scroll-orientation="vertical"
          scroll-bar-enable={false}
          style={`flex:1;padding-left:${GUTTER}px;padding-right:${showRail ? GUTTER + 26 : GUTTER}px;list-main-axis-gap:${GAP}px;list-cross-axis-gap:${GAP}px`}
        >
          {filtered ? (
            <list-item item-key="__filter" key="__filter" full-span>
              <AlbumFilter gutter={0} />
            </list-item>
          ) : null}
          {rows.map((r) =>
            r.type === 'header' ? (
              <list-item item-key={r.key} key={r.key} full-span>
                <view
                  className="row"
                  style={{
                    height: '40px',
                    paddingTop: '8px',
                    backgroundColor: 'var(--bg)',
                  }}
                  bindtap={selecting ? () => toggle(r.ids) : undefined}
                >
                  <text className="kicker" style={{ color: 'var(--fg)' }}>
                    {r.label}
                  </text>
                  <view className="grow" />
                  {selecting ? (
                    <text className="kicker" style={{ color: 'var(--fg)' }}>
                      {r.ids.every((id) => pickedIds.has(id))
                        ? 'deselect'
                        : 'select'}
                    </text>
                  ) : (
                    <text className="kicker subtle">{String(r.count)}</text>
                  )}
                </view>
              </list-item>
            ) : (
              <list-item item-key={r.key} key={r.key}>
                <PhotoTile
                  photo={r.photo}
                  size={tile}
                  onTap={() =>
                    selecting ? toggle([r.photo.id]) : openViewer(r.photo.id)
                  }
                  onLongPress={() =>
                    selecting ? toggle([r.photo.id]) : setSelected([r.photo.id])
                  }
                  selected={selecting ? pickedIds.has(r.photo.id) : undefined}
                  order={pickOrder.get(r.photo.id)}
                  trashed={isTrash}
                />
              </list-item>
            ),
          )}
          <list-item item-key="__pad" key="__pad" full-span>
            <view style={{ height: isTrash ? '120px' : '40px' }} />
          </list-item>
        </list>
      )}

      {/* Scrub rail: tap or drag along the right edge to jump between sections. */}
      {showRail && visible ? (
        <view
          style={{
            position: 'absolute',
            right: `${insets.right}px`,
            top: `${railTop}px`,
            width: '30px',
            paddingRight: '4px',
            alignItems: 'flex-end',
          }}
          bindtouchstart={onRailTouch}
          bindtouchmove={onRailTouch}
        >
          {headers.map((h) => (
            <view
              key={h.index}
              style={{ height: `${RAIL_ITEM}px`, justifyContent: 'center' }}
            >
              <text
                className="kicker"
                style={{
                  fontSize: '9px',
                  letterSpacing: '0px',
                  color: railLabel === h.label ? 'var(--fg)' : 'var(--subtle)',
                }}
              >
                {h.short}
              </text>
            </view>
          ))}
        </view>
      ) : null}
      {railLabel ? (
        <view
          style={{
            position: 'absolute',
            right: `${insets.right + 44}px`,
            top: `${railTop + 40}px`,
            padding: '8px 12px',
            backgroundColor: 'var(--fg)',
          }}
        >
          <text
            style={{ color: 'var(--bg)', fontSize: '13px', fontWeight: '700' }}
          >
            {railLabel}
          </text>
        </view>
      ) : null}

      {/* The selection bar and trash footer carry their own nav-bar inset; everywhere else the list stops above the bar. */}
      {selecting || (isTrash && visible && visible.length > 0) ? null : (
        <SafeBottom />
      )}
      {selecting ? (
        <view
          className="row"
          style={{
            padding: `6px 6px ${insets.bottom + 6}px`,
            borderTop: '1px solid var(--line)',
            backgroundColor: 'var(--bg)',
            justifyContent: 'space-around',
          }}
        >
          {isTrash ? (
            <BulkAction
              icon="restore"
              label="Restore"
              disabled={!picked.length}
              onTap={() => {
                restoreMany(picked.map((p) => p.id));
                endSelect();
              }}
            />
          ) : (
            <>
              <BulkAction
                icon="share"
                label="Share"
                disabled={!picked.length}
                onTap={() => void sharePhotos(picked.map((p) => p.id))}
              />
              <BulkAction
                icon={allFavorite ? 'heartFilled' : 'heart'}
                label={allFavorite ? 'Unfavorite' : 'Favorite'}
                disabled={!picked.length}
                onTap={() =>
                  void setFavoriteMany(
                    picked.map((p) => p.id),
                    !allFavorite,
                  )
                }
              />
              <BulkAction
                icon="album"
                label="Album"
                disabled={!picked.length}
                onTap={() => setBulkSheet('album')}
              />
              <BulkAction
                icon="calendar"
                label="Date"
                disabled={!picked.length}
                onTap={() => setBulkSheet('date')}
              />
              <BulkAction
                icon="trash"
                label="Trash"
                color="danger"
                disabled={!picked.length}
                onTap={() => {
                  stageTrashMany(picked.map((p) => p.id));
                  endSelect();
                }}
              />
            </>
          )}
        </view>
      ) : null}
      {!selecting && isTrash && visible && visible.length > 0 ? (
        <view
          className="col"
          style={{
            padding: `12px 14px ${insets.bottom + 12}px`,
            borderTop: '1px solid var(--line)',
            backgroundColor: 'var(--bg)',
          }}
        >
          <view className="row" style={{ marginBottom: '10px' }}>
            <text className="label" style={{ color: 'var(--fg)' }}>
              {`${trash.length} staged${trashHidden ? ` (${trashHidden} filtered out)` : ''} · ${formatBytes(trashBytes)}`}
            </text>
            <view className="grow" />
            <text className="kicker subtle">
              nothing deleted until you empty
            </text>
          </view>
          <view className="row">
            <view style={{ flex: '1' }}>
              <Button onTap={restoreAll} variant="default" icon="restore" block>
                Restore all
              </Button>
            </view>
            <view style={{ width: '8px' }} />
            <view style={{ flex: '1' }}>
              <Button
                onTap={() =>
                  confirmEmpty ? setConfirming(true) : void emptyTrash()
                }
                variant="danger"
                icon="trash"
                disabled={busy}
                block
              >
                Empty trash
              </Button>
            </view>
          </view>
        </view>
      ) : null}

      {bulkSheet === 'album' && picked.length ? (
        <BulkAlbumSheet
          ids={picked.map((p) => p.id)}
          onDone={endSelect}
          onClose={() => setBulkSheet(null)}
        />
      ) : null}
      {bulkSheet === 'date' && picked[0] ? (
        // The list is newest first, so the anchor is the newest selected photo.
        <DateSheet
          photo={picked[0]}
          ids={picked.map((p) => p.id)}
          onClose={() => setBulkSheet(null)}
        />
      ) : null}

      {confirming ? (
        <Sheet
          title={`Delete ${visible?.length ?? 0} photo${visible?.length === 1 ? '' : 's'}?`}
          onClose={() => setConfirming(false)}
        >
          <text className="body muted" style={{ marginBottom: '18px' }}>
            {`They go to the system's Recently Deleted / trash and free ${formatBytes(trashBytes)}. Your phone may ask you to confirm.`}
          </text>
          <Button
            variant="danger"
            icon="trash"
            block
            onTap={() => {
              setConfirming(false);
              void emptyTrash();
            }}
          >
            Delete permanently
          </Button>
          <view style={{ height: '8px' }} />
          <Button variant="ghost" block onTap={() => setConfirming(false)}>
            Keep them
          </Button>
        </Sheet>
      ) : null}
    </Screen>
  );
}

function BulkAction({
  icon,
  label,
  onTap,
  color = 'fg',
  disabled,
}: {
  icon: IconName;
  label: string;
  onTap: () => void;
  color?: string;
  disabled?: boolean;
}) {
  return (
    <view
      className="col"
      style={{
        alignItems: 'center',
        padding: '6px 4px',
        minWidth: '60px',
        opacity: disabled ? '0.35' : '1',
      }}
      bindtap={disabled ? undefined : onTap}
    >
      <Icon name={icon} size={20} color={color} />
      <text className="kicker" style={{ marginTop: '4px', color: 'var(--fg)' }}>
        {label}
      </text>
    </view>
  );
}

export function PhotoTile({
  photo,
  size,
  onTap,
  onLongPress,
  selected,
  order,
  trashed,
}: {
  photo: Photo;
  size: number;
  onTap: () => void;
  onLongPress?: () => void;
  /** `undefined` outside select mode; otherwise whether this tile is selected. */
  selected?: boolean;
  /** Position in the selection, shown on the selected tag. */
  order?: number;
  trashed?: boolean;
}) {
  // A long press may be followed by a tap on release; swallow that one tap.
  const pressed = useRef(false);
  const selecting = selected !== undefined;
  // The restore control is a *sibling* of the tappable tile, not a child, so no
  // tap has to be stopped from bubbling (catch-style taps misbehave on web).
  return (
    <view
      style={{
        width: `${size}px`,
        height: `${size}px`,
        position: 'relative',
      }}
    >
      <view
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: 'var(--panel-raised)',
        }}
        bindtouchstart={() => {
          pressed.current = false;
        }}
        bindlongpress={
          onLongPress
            ? () => {
                pressed.current = true;
                onLongPress();
              }
            : undefined
        }
        bindtap={() => {
          if (pressed.current) {
            pressed.current = false;
            return;
          }
          onTap();
        }}
      >
        <image
          src={photo.thumbUri}
          mode="aspectFill"
          style={{ width: '100%', height: '100%' }}
        />
        {/* Inside the tappable view so it does not swallow taps. While
            selecting, everything not picked is dimmed; picked photos stay
            bright with a white frame and a numbered tag (croc: white = on). */}
        {selecting && !selected ? (
          <view style={{ ...FILL, backgroundColor: 'var(--scrim)' }} />
        ) : null}
        {selected ? (
          <view style={{ ...FILL, border: '2px solid var(--fg)' }} />
        ) : null}
        {selected ? (
          <view
            style={{
              position: 'absolute',
              left: '0',
              top: '0',
              minWidth: '26px',
              height: '26px',
              padding: '0 6px',
              backgroundColor: 'var(--fg)',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <text
              style={{
                color: 'var(--bg)',
                fontSize: '13px',
                fontWeight: '700',
              }}
            >
              {String(order ?? '')}
            </text>
          </view>
        ) : null}
      </view>
      {photo.mediaType === 'video' ? (
        <view
          className="row"
          style={{
            position: 'absolute',
            left: '0',
            bottom: '0',
            padding: '3px 5px',
            backgroundColor: 'var(--bg)',
          }}
        >
          <Icon name="play" size={9} />
          <text
            style={{
              marginLeft: '3px',
              fontSize: '10px',
              fontWeight: '500',
              color: 'var(--fg)',
            }}
          >
            {durationLabel(photo.durationMs)}
          </text>
        </view>
      ) : null}
      {photo.isFavorite ? (
        <view style={{ position: 'absolute', right: '6px', bottom: '6px' }}>
          <Icon name="heartFilled" size={14} color="var(--chip)" />
        </view>
      ) : null}
      {trashed && !selecting ? (
        <view
          style={{ position: 'absolute', left: '6px', top: '6px' }}
          bindtap={() => restore(photo.id)}
        >
          <view
            className="iconbtn iconbtn-bordered"
            style={{
              width: '30px',
              height: '30px',
              backgroundColor: 'var(--bg)',
            }}
          >
            <Icon name="restore" size={14} />
          </view>
        </view>
      ) : null}
    </view>
  );
}

// Re-exported for tests.
export { IconButton as _IconButton };
