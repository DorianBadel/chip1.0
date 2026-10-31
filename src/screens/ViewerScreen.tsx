import type { MainThreadRef } from '@lynx-js/react';
import {
  type ReactNode,
  runOnBackground,
  useCallback,
  useEffect,
  useMainThreadRef,
  useMemo,
  useRef,
  useState,
} from '@lynx-js/react';
import type { MainThread } from '@lynx-js/types';

import { fullDateLabel } from '../lib/dates.js';
import { screenWidth, useInsets } from '../lib/screen.js';
import {
  albumIcon,
  type Collection,
  moveToAlbum,
  nav,
  QUICK_ALBUMS,
  registerBackHandler,
  sharePhotos,
  stageTrash,
  stillListed,
  toggleFavorite,
  useStore,
} from '../lib/store.js';
import type { Photo } from '../lib/types.js';
import { resolveColor } from '../theme/palette.js';
import { Icon, IconButton } from '../ui/primitives.js';
import {
  useVideo,
  VideoControls,
  type VideoPlayback,
  VideoSurface,
} from '../ui/video.js';
import { AlbumSheet } from './sheets/AlbumSheet.js';
import { DateSheet } from './sheets/DateSheet.js';
import { InfoSheet } from './sheets/InfoSheet.js';

type Dir = 'left' | 'right' | 'up' | 'down';

/** Pixels of movement before the gesture commits to an axis. */
const AXIS_LOCK = 8;
/** Horizontal page flip: fraction of the width, or a flick velocity (px/ms). */
const PAGE_FRACTION = 0.28;
const PAGE_VELOCITY = 0.45;
/** Vertical action: distance in px, or a flick velocity (px/ms). */
const ACTION_Y = 100;
const ACTION_VELOCITY = 0.6;
/** Page animation; the background commits the new index just before it ends. */
const PAGE_MS = 240;
const FLY_MS = 260;

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** Chrome metrics: top bar padding above/below its 48px row, action bar height. */
const TOP_PAD = 10;
const TOP_ROW = 48;
const TOP_GAP = 6;
const ACTION_H = 64;
/** A long-press name floats this far above the bar, clear of the finger on the button. */
const HINT_LIFT = 72;

/**
 * Full-screen photo viewer.
 *
 * Paging is a three-slide strip (previous · current · next) that the finger
 * drags on the main thread; on release it snaps to the neighbour with a short
 * ease and the background thread advances the index just before the animation
 * ends, so the remounted strip shows the same frame the animation finished on.
 * Vertical drags fly the strip out for the two quick actions.
 */
export function ViewerScreen({
  collection,
  ids,
  index,
}: {
  collection: Collection;
  ids: string[];
  index: number;
}) {
  const photos = useStore((s) => s.photos);
  const trash = useStore((s) => s.trash);
  const swipeUp = useStore((s) => s.settings.swipeUp);
  const albums = useStore((s) => s.albums);
  const recentAlbums = useStore((s) => s.recentAlbums);
  const albumIcons = useStore((s) => s.albumIcons);
  const insets = useInsets();

  // Photos staged for trash disappear from the deck unless we are *in* the trash.
  // In an album, moving a photo out of it takes it out of the deck too.
  const deck = useMemo(() => {
    if (collection.kind === 'trash') return ids.filter((id) => photos[id]);
    const staged = new Set(trash);
    return ids.filter(
      (id) =>
        photos[id] && !staged.has(id) && stillListed(collection, photos[id]),
    );
  }, [ids, trash, photos, collection]);

  const [i, setI] = useState(() =>
    Math.min(index, Math.max(0, deck.length - 1)),
  );
  const [chrome, setChrome] = useState(true);
  const [sheet, setSheet] = useState<null | 'date' | 'album' | 'info'>(null);
  /** Name shown above a quick-album button while it is long-pressed. */
  const [hint, setHint] = useState<null | { slot: number; label: string }>(
    null,
  );
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A long press also ends in a tap; this swallows that tap. */
  const pressedAt = useRef(0);
  const showHint = (slot: number, label: string) => {
    pressedAt.current = Date.now();
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint({ slot, label });
    hintTimer.current = setTimeout(() => setHint(null), 1600);
  };
  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  useEffect(() => {
    // Only the live viewer pops itself; the copy kept for the slide-out must not.
    if (deck.length === 0 && nav.current().name === 'viewer') nav.pop();
    else if (i > deck.length - 1) setI(deck.length - 1);
  }, [deck.length, i]);

  // Hardware back closes an open sheet before leaving the viewer.
  useEffect(
    () =>
      registerBackHandler(() => {
        if (!sheet) return false;
        setSheet(null);
        return true;
      }),
    [sheet],
  );

  const id = deck[i];
  const photo = id ? photos[id] : undefined;
  const prev = i > 0 ? photos[deck[i - 1]!] : undefined;
  const next = i < deck.length - 1 ? photos[deck[i + 1]!] : undefined;
  const video = useVideo(photo);

  const commit = useCallback(
    (dir: Dir) => {
      if (!id) return;
      if (dir === 'left') setI((n) => Math.min(deck.length - 1, n + 1));
      else if (dir === 'right') setI((n) => Math.max(0, n - 1));
      else {
        const action =
          (dir === 'up') === (swipeUp === 'trash') ? 'trash' : 'favorite';
        if (action === 'trash') {
          if (collection.kind !== 'trash') stageTrash(id); // deck shrinks, index stays → next photo
        } else {
          void toggleFavorite(id);
        }
      }
    },
    [id, deck.length, swipeUp, collection.kind],
  );

  /** Let the main-thread animation finish before the strip re-renders. */
  const commitAfter = useCallback(
    (dir: Dir, ms: number) => {
      setTimeout(() => commit(dir), ms);
    },
    [commit],
  );

  /* ------------------------ main-thread gesture ------------------------ */
  const W = screenWidth();
  /** Resting strip offset: slide j sits at left = j*W, so the strip shows deck[i] at -i*W. */
  const base = -i * W;
  const hasPrev = !!prev;
  const hasNext = !!next;
  const trashDir: Dir = swipeUp === 'trash' ? 'up' : 'down';
  const canTrash = collection.kind !== 'trash';
  /** An open sheet owns every touch: swipes on it must never move or trash the photo beneath. */
  const sheetOpen = sheet !== null;

  const startX = useMainThreadRef(0);
  const startY = useMainThreadRef(0);
  const lastX = useMainThreadRef(0);
  const lastY = useMainThreadRef(0);
  const lastT = useMainThreadRef(0);
  const vx = useMainThreadRef(0);
  const vy = useMainThreadRef(0);
  /** 0 = undecided, 1 = horizontal, 2 = vertical. */
  const axis = useMainThreadRef(0);
  /** The centre slide: vertical drags move it alone so the neighbours stay put. */
  const card = useMainThreadRef<MainThread.Element | null>(null);
  const hintUp = useMainThreadRef<MainThread.Element | null>(null);
  const hintDown = useMainThreadRef<MainThread.Element | null>(null);

  const onTouchStart = (e: MainThread.TouchEvent) => {
    'main thread';
    const t = e.touches[0];
    if (!t || sheetOpen) return;
    startX.current = t.pageX;
    startY.current = t.pageY;
    lastX.current = t.pageX;
    lastY.current = t.pageY;
    lastT.current = Date.now();
    vx.current = 0;
    vy.current = 0;
    axis.current = 0;
    e.currentTarget.setStyleProperty('transition', 'none');
    card.current?.setStyleProperty('transition', 'none');
  };

  const onTouchMove = (e: MainThread.TouchEvent) => {
    'main thread';
    const t = e.touches[0];
    if (!t || sheetOpen) return;
    const dx = t.pageX - startX.current;
    const dy = t.pageY - startY.current;

    // Velocity, smoothed a little so a final jitter does not decide the flick.
    const now = Date.now();
    const dt = Math.max(1, now - lastT.current);
    vx.current = vx.current * 0.4 + ((t.pageX - lastX.current) / dt) * 0.6;
    vy.current = vy.current * 0.4 + ((t.pageY - lastY.current) / dt) * 0.6;
    lastX.current = t.pageX;
    lastY.current = t.pageY;
    lastT.current = now;

    if (axis.current === 0) {
      if (Math.abs(dx) < AXIS_LOCK && Math.abs(dy) < AXIS_LOCK) return;
      axis.current = Math.abs(dx) >= Math.abs(dy) ? 1 : 2;
    }

    const el = e.currentTarget;
    if (axis.current === 1) {
      // Rubber-band at either end of the deck.
      const blocked = (dx > 0 && !hasPrev) || (dx < 0 && !hasNext);
      const x = blocked ? dx * 0.22 : dx;
      el.setStyleProperty('transform', `translateX(${base + x}px)`);
      return;
    }

    const scale = Math.max(0.86, 1 - Math.abs(dy) / 900);
    card.current?.setStyleProperty(
      'transform',
      `translateY(${dy}px) scale(${scale})`,
    );
    hintUp.current?.setStyleProperty(
      'opacity',
      String(Math.min(1, Math.max(0, -dy / ACTION_Y))),
    );
    hintDown.current?.setStyleProperty(
      'opacity',
      String(Math.min(1, Math.max(0, dy / ACTION_Y))),
    );
  };

  const onTouchEnd = (e: MainThread.TouchEvent) => {
    'main thread';
    const t = e.changedTouches[0];
    if (!t) return;
    if (sheetOpen) {
      // A drag that began before the sheet opened just settles back.
      axis.current = 0;
      e.currentTarget.setStyleProperty('transform', `translateX(${base}px)`);
      card.current?.setStyleProperty('transform', 'translateY(0px) scale(1)');
      return;
    }
    const dx = t.pageX - startX.current;
    const dy = t.pageY - startY.current;
    const el = e.currentTarget;
    const a = axis.current;
    axis.current = 0;
    hintUp.current?.setStyleProperty('opacity', '0');
    hintDown.current?.setStyleProperty('opacity', '0');

    if (a === 1) {
      const far = Math.abs(dx) > W * PAGE_FRACTION;
      const flick = Math.abs(vx.current) > PAGE_VELOCITY;
      // A flick against the drag direction cancels the page.
      const sameWay = dx === 0 || vx.current === 0 || dx > 0 === vx.current > 0;
      const toPrev = dx > 0 && hasPrev;
      const toNext = dx < 0 && hasNext;
      if ((far || flick) && sameWay && (toPrev || toNext)) {
        el.setStyleProperty('transition', `transform ${PAGE_MS}ms ${EASE}`);
        el.setStyleProperty(
          'transform',
          `translateX(${toPrev ? base + W : base - W}px)`,
        );
        runOnBackground(commitAfter)(toPrev ? 'right' : 'left', PAGE_MS - 20);
      } else {
        el.setStyleProperty('transition', `transform 200ms ${EASE}`);
        el.setStyleProperty('transform', `translateX(${base}px)`);
      }
      return;
    }

    if (a === 2) {
      const dir: Dir = dy > 0 ? 'down' : 'up';
      const far = Math.abs(dy) > ACTION_Y;
      const flick =
        Math.abs(vy.current) > ACTION_VELOCITY && dy > 0 === vy.current > 0;
      const isTrash = dir === trashDir;
      if ((far || flick) && (!isTrash || canTrash)) {
        if (isTrash) {
          // Fly out; the deck shrinks and the strip remounts on the next photo.
          const c = card.current;
          c?.setStyleProperty(
            'transition',
            `transform ${FLY_MS}ms ${EASE}, opacity ${FLY_MS}ms`,
          );
          c?.setStyleProperty(
            'transform',
            `translateY(${dy > 0 ? 1000 : -1000}px) scale(0.8)`,
          );
          c?.setStyleProperty('opacity', '0');
          runOnBackground(commitAfter)(dir, FLY_MS - 40);
          return;
        }
        // Favorite keeps the photo: bounce back and toggle at once.
        runOnBackground(commitAfter)(dir, 0);
      }
      card.current?.setStyleProperty('transition', `transform 240ms ${EASE}`);
      card.current?.setStyleProperty('transform', 'translateY(0px) scale(1)');
      return;
    }

    el.setStyleProperty('transform', `translateX(${base}px)`);
  };

  // Quick-move albums: the last ones used, topped up from the album list.
  const quickAlbums = useMemo(() => {
    const user = albums.filter((a) => a.kind === 'user');
    const recent = recentAlbums
      .map((id) => user.find((a) => a.id === id))
      .filter((a) => a !== undefined);
    const rest = user.filter((a) => !recent.includes(a));
    return [...recent, ...rest].slice(0, QUICK_ALBUMS);
  }, [albums, recentAlbums]);

  if (!photo) return <view className="screen" />;

  const upLabel = swipeUp === 'trash' ? 'Trash' : 'Favorite';
  const downLabel = swipeUp === 'trash' ? 'Favorite' : 'Trash';
  const inAlbums = albums
    .filter((a) => photo.albumIds.includes(a.id))
    .map((a) => a.title);

  // Bar heights, matching the chrome below. While it shows, the photo is fitted
  // between the bars instead of running underneath them.
  const topBar = insets.top + TOP_PAD + TOP_ROW + TOP_GAP + 1;
  const bottomBar = ACTION_H + insets.bottom + 1;

  return (
    <view className="screen" style={{ backgroundColor: 'var(--bg)' }}>
      {/* Deck: the full screen, so swipes start anywhere; the photo sits on the stage inside it. */}
      <view
        style={{ flex: '1', position: 'relative', overflow: 'hidden' }}
        bindtap={() => setChrome((c) => !c)}
      >
        {/* Stage: the area the photo is fitted into, between the bars while they show. */}
        <view
          style={{
            position: 'absolute',
            left: '0',
            right: '0',
            top: `${chrome ? topBar : 0}px`,
            bottom: `${chrome ? bottomBar : 0}px`,
            overflow: 'visible',
            transition: `top 200ms ${EASE}, bottom 200ms ${EASE}`,
          }}
        >
          {/* The strip is never remounted: slides are keyed by photo and sit at deck-index positions, so after a page the element that slid in simply *is* the centre. */}
          <view
            style={{
              position: 'absolute',
              left: '0',
              top: '0',
              width: '100%',
              height: '100%',
              overflow: 'visible',
              transform: `translateX(${base}px)`,
            }}
            main-thread:bindtouchstart={onTouchStart}
            main-thread:bindtouchmove={onTouchMove}
            main-thread:bindtouchend={onTouchEnd}
            main-thread:bindtouchcancel={onTouchEnd}
          >
            {prev ? (
              <Slide key={prev.id} photo={prev} left={(i - 1) * W} width={W} />
            ) : null}
            <Slide
              key={photo.id}
              photo={photo}
              left={i * W}
              width={W}
              cardRef={card}
              full
              video={video}
            />
            {next ? (
              <Slide key={next.id} photo={next} left={(i + 1) * W} width={W} />
            ) : null}
          </view>
        </view>

        {/* Swipe hints */}
        <view
          main-thread:ref={hintUp}
          className="col center"
          style={{
            position: 'absolute',
            top: `${topBar + 16}px`,
            left: '0',
            right: '0',
            opacity: '0',
          }}
        >
          <SwipeBadge label={upLabel} danger={upLabel === 'Trash'} icon="up" />
        </view>
        <view
          main-thread:ref={hintDown}
          className="col center"
          style={{
            position: 'absolute',
            bottom: `${bottomBar + 16}px`,
            left: '0',
            right: '0',
            opacity: '0',
          }}
        >
          <SwipeBadge
            label={downLabel}
            danger={downLabel === 'Trash'}
            icon="down"
          />
        </view>
      </view>

      <VideoControls
        video={video}
        top={chrome ? topBar : 0}
        bottom={chrome ? bottomBar : 0}
        width={W}
        chrome={chrome}
      />

      {/* Top chrome */}
      {chrome ? (
        <Bar edge="top">
          <view
            className="row"
            style={{
              paddingTop: `${insets.top + TOP_PAD}px`,
              paddingLeft: `${insets.left}px`,
              paddingRight: `${insets.right + 4}px`,
              paddingBottom: `${TOP_GAP}px`,
            }}
          >
            <IconButton name="back" onTap={nav.pop} label="Back" />
            <view className="col grow">
              <text style={{ fontSize: '13px', fontWeight: '500' }}>
                {fullDateLabel(photo.takenAt)}
              </text>
              <text className="kicker">{`${i + 1} / ${deck.length}${inAlbums.length ? ` · ${inAlbums.join(', ')}` : ''}`}</text>
            </view>
            <IconButton
              name="share"
              onTap={() => void sharePhotos([photo.id])}
              label="Share"
            />
            <IconButton
              name="info"
              onTap={() => setSheet('info')}
              label="Info"
            />
          </view>
        </Bar>
      ) : null}

      {/* Bottom action bar */}
      {chrome ? (
        <Bar edge="bottom">
          {/* Actions sit on the nav bar's inset; the bar's background carries on underneath it. */}
          <view
            className="row"
            style={{
              marginBottom: `${insets.bottom}px`,
              paddingLeft: `${insets.left}px`,
              paddingRight: `${insets.right}px`,
            }}
          >
            <Action
              icon="albumAdd"
              label="Album"
              first
              onTap={() => setSheet('album')}
            />
            {quickAlbums.map((a, n) => (
              <Action
                key={a.id}
                icon={albumIcon(a.id, albumIcons)}
                label={a.title}
                iconOnly
                current={photo.albumIds.includes(a.id)}
                onTap={() => {
                  if (Date.now() - pressedAt.current < 700) return;
                  void moveToAlbum(photo.id, a.id);
                }}
                onLongPress={() => showHint(n + 1, a.title)}
              />
            ))}
          </view>
        </Bar>
      ) : null}

      {chrome && hint ? (
        <AlbumHint
          label={hint.label}
          slot={hint.slot}
          slots={quickAlbums.length + 1}
          bottom={bottomBar + HINT_LIFT}
          width={W}
        />
      ) : null}

      {sheet === 'date' ? (
        <DateSheet
          photo={photo}
          prevPhoto={next}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'album' ? (
        <AlbumSheet photo={photo} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === 'info' ? (
        <InfoSheet
          photo={photo}
          onClose={() => setSheet(null)}
          onEditDate={() => setSheet('date')}
        />
      ) : null}
    </view>
  );
}

function Slide({
  photo,
  left,
  width,
  cardRef,
  full,
  video,
}: {
  photo: Photo;
  left: number;
  width: number;
  cardRef?: MainThreadRef<MainThread.Element | null>;
  /** Only the centre slide decodes the full-resolution file; neighbours show their thumbnail until they arrive. */
  full?: boolean;
  /** The centre slide's player; a video shows its poster until it plays. */
  video?: VideoPlayback;
}) {
  return (
    <view
      main-thread:ref={cardRef}
      style={{
        position: 'absolute',
        top: '0',
        left: `${left}px`,
        width: `${width}px`,
        height: '100%',
      }}
    >
      <image
        src={full ? photo.uri : photo.thumbUri}
        placeholder={photo.thumbUri}
        mode="aspectFit"
        style={{ width: '100%', height: '100%' }}
      />
      {video && video.id === photo.id ? <VideoSurface video={video} /> : null}
    </view>
  );
}

/**
 * Viewer bar on the plain theme background; the photo is fitted between the
 * bars, never under them. It is a sibling of the deck, above it, so taps on it
 * never reach the photo (and `catchtap` would swallow its own buttons on web).
 */
function Bar({
  edge,
  children,
}: {
  edge: 'top' | 'bottom';
  children: ReactNode;
}) {
  return (
    <view
      style={{
        position: 'absolute',
        left: '0',
        right: '0',
        [edge]: '0',
        backgroundColor: 'var(--bg)',
        borderTop: edge === 'bottom' ? '1px solid var(--line)' : undefined,
        borderBottom: edge === 'top' ? '1px solid var(--line)' : undefined,
      }}
    >
      {children}
    </view>
  );
}

function Action({
  icon,
  label,
  onTap,
  onLongPress,
  color,
  first,
  iconOnly,
  current,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  onTap: () => void;
  onLongPress?: () => void;
  color?: string;
  first?: boolean;
  /** Album picks show just their icon; a long press names them. */
  iconOnly?: boolean;
  /** The album the photo is in: marked in the accent colour and named. */
  current?: boolean;
}) {
  const tone = current ? 'chip' : (color ?? 'fg');
  const hex = resolveColor(tone);
  return (
    <view
      className="col center"
      style={{
        flex: '1',
        height: `${ACTION_H}px`,
        borderLeft: first ? 'none' : '1px solid var(--line)',
        borderTop: `3px solid ${current ? hex : 'transparent'}`,
      }}
      bindtap={onTap}
      bindlongpress={onLongPress}
      accessibility-label={current ? `${label}, current album` : label}
    >
      <Icon name={icon} size={20} color={tone} />
      {/* Icon-only buttons keep an invisible label so every icon sits at the same height. */}
      <text
        className="kicker"
        text-maxline="1"
        style={{
          marginTop: '8px',
          paddingLeft: '6px',
          paddingRight: '6px',
          maxWidth: '100%',
          textOverflow: 'ellipsis',
          color: hex,
          opacity: iconOnly && !current ? '0' : '1',
        }}
      >
        {label}
      </text>
    </view>
  );
}

/** A quick-album's name, floating above its button. */
function AlbumHint({
  label,
  slot,
  slots,
  bottom,
  width,
}: {
  label: string;
  slot: number;
  slots: number;
  bottom: number;
  width: number;
}) {
  const cell = width / slots;
  // Centred over its button, nudged in so it never runs off either edge.
  const w = Math.min(width - 16, Math.max(cell, label.length * 9 + 28));
  const left = Math.max(
    8,
    Math.min(width - w - 8, cell * slot + cell / 2 - w / 2),
  );
  return (
    <view
      className="col center"
      style={{
        position: 'absolute',
        left: `${left}px`,
        width: `${w}px`,
        bottom: `${bottom}px`,
        height: '40px',
        backgroundColor: 'var(--fg)',
      }}
    >
      <text
        text-maxline="1"
        style={{
          color: 'var(--bg)',
          fontSize: '15px',
          fontWeight: '600',
          paddingLeft: '10px',
          paddingRight: '10px',
          textOverflow: 'ellipsis',
        }}
      >
        {label}
      </text>
    </view>
  );
}

function SwipeBadge({
  label,
  danger,
  icon,
}: {
  label: string;
  danger: boolean;
  icon: 'up' | 'down';
}) {
  const color = danger ? 'danger' : 'chip';
  const hex = resolveColor(color);
  return (
    <view
      className="row"
      style={{
        height: '40px',
        padding: '0 16px',
        border: `2px solid ${hex}`,
        backgroundColor: 'var(--bg)',
      }}
    >
      <Icon name={icon} size={18} color={color} />
      <text
        style={{
          marginLeft: '8px',
          color: hex,
          fontSize: '13px',
          fontWeight: '700',
          letterSpacing: '1.5px',
          textTransform: 'uppercase',
        }}
      >
        {label}
      </text>
    </view>
  );
}
