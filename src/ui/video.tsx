import { useCallback, useEffect, useState } from '@lynx-js/react';

import { durationLabel } from '../lib/dates.js';
import { getProvider } from '../lib/provider/index.js';
import { screenSize } from '../lib/screen.js';
import type { Photo } from '../lib/types.js';
import { Icon } from './primitives.js';

/** Only the centre slide ever holds a player, so one id is enough. */
const VIDEO_ID = 'chip-video';
const TRACK_GUTTER = 16;

export interface VideoPlayback {
  /** The video this state belongs to; undefined when the centre item is a photo. */
  id?: string;
  /** Playable URL, resolved when the user first presses play. */
  src: string | null;
  playing: boolean;
  /** True once the first frame is up, so the poster can stay until then. */
  shown: boolean;
  ended: boolean;
  /** Seconds. */
  current: number;
  duration: number;
  error: string | null;
  toggle: () => void;
  seek: (fraction: number) => void;
  /** Event handlers for the <video> element. */
  on: {
    firstframe: (e: { detail: { duration: number } }) => void;
    playing: () => void;
    paused: () => void;
    timeupdate: (e: { detail: { current: number; duration: number } }) => void;
    ended: () => void;
    error: (e: { detail: { errorCode: number; errorMsg: string } }) => void;
  };
}

function invoke(
  method: 'play' | 'pause' | 'seek',
  params?: { position: number },
  fail?: (msg: string) => void,
) {
  lynx
    .createSelectorQuery()
    .select(`#${VIDEO_ID}`)
    .invoke({
      method,
      params,
      fail: (res) => {
        console.warn(`video ${method} failed`, JSON.stringify(res));
        const data = res.data as
          | { msg?: string; errorMsg?: string }
          | undefined;
        fail?.(data?.msg ?? data?.errorMsg ?? 'Playback failed');
      },
    })
    .exec();
}

/**
 * Playback state for the viewer's centre item. Nothing is loaded until the
 * user presses play; paging to another item drops the player.
 */
export function useVideo(photo: Photo | undefined): VideoPlayback {
  const id = photo?.mediaType === 'video' ? photo.id : undefined;
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState(false);
  const [ended, setEnded] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // A new centre item starts from its poster.
  useEffect(() => {
    setSrc(null);
    setPlaying(false);
    setShown(false);
    setEnded(false);
    setCurrent(0);
    setDuration((photo?.durationMs ?? 0) / 1000);
    setError(null);
  }, [id]);

  // First play: the element mounts with its source, then gets told to play.
  useEffect(() => {
    if (src) invoke('play', undefined, setError);
  }, [src]);

  const toggle = useCallback(() => {
    if (!id) return;
    setError(null);
    if (!src) {
      getProvider()
        .getVideoUri(id)
        .then(setSrc)
        .catch((e: Error) => setError(e.message));
      return;
    }
    if (playing) {
      invoke('pause', undefined, setError);
      return;
    }
    if (ended) {
      invoke('seek', { position: 0 });
      setEnded(false);
      setCurrent(0);
    }
    invoke('play', undefined, setError);
  }, [id, src, playing, ended]);

  const seek = useCallback(
    (fraction: number) => {
      if (!src || duration <= 0) return;
      const position = Math.max(0, Math.min(1, fraction)) * duration;
      invoke('seek', { position });
      setCurrent(position);
      setEnded(false);
    },
    [src, duration],
  );

  return {
    id,
    src,
    playing,
    shown,
    ended,
    current,
    duration,
    error,
    toggle,
    seek,
    on: {
      firstframe: (e) => {
        setShown(true);
        if (e.detail.duration > 0) setDuration(e.detail.duration);
      },
      playing: () => {
        setShown(true);
        setPlaying(true);
        setEnded(false);
      },
      paused: () => setPlaying(false),
      timeupdate: (e) => {
        if (Number.isFinite(e.detail.current)) setCurrent(e.detail.current);
        if (e.detail.duration > 0) setDuration(e.detail.duration);
      },
      ended: () => {
        setPlaying(false);
        setEnded(true);
      },
      error: (e) => {
        console.warn('video error', e.detail.errorCode, e.detail.errorMsg);
        setPlaying(false);
        setError("This video can't be played");
      },
    },
  };
}

/** The player itself, laid over the poster inside the centre slide. */
export function VideoSurface({ video }: { video: VideoPlayback }) {
  if (!video.src) return null;
  return (
    // Lynx <video> has no <track> child; personal library clips carry no captions.
    // biome-ignore lint/a11y/useMediaCaption: not supported by the Lynx element
    <video
      id={VIDEO_ID}
      src={video.src}
      object-fit="contain"
      mode="latest"
      timeupdate-interval={0.25}
      bindfirstframe={video.on.firstframe}
      bindplaying={video.on.playing}
      bindpaused={video.on.paused}
      bindtimeupdate={video.on.timeupdate}
      bindended={video.on.ended}
      binderror={video.on.error}
      style={{
        position: 'absolute',
        left: '0',
        top: '0',
        width: '100%',
        height: '100%',
        // The player is black until its first frame; keep the poster showing until then.
        opacity: video.shown ? '1' : '0',
      }}
    />
  );
}

/**
 * Play/pause and a seek bar over the stage. A sibling of the deck, so its taps
 * never toggle the viewer chrome. Hidden while playing with the chrome away.
 */
export function VideoControls({
  video,
  top,
  bottom,
  width,
  chrome,
}: {
  video: VideoPlayback;
  /** Stage edges, in px from the screen top / bottom. */
  top: number;
  bottom: number;
  width: number;
  chrome: boolean;
}) {
  if (!video.id || (video.playing && !chrome)) return null;
  const trackWidth = width - TRACK_GUTTER * 2;
  const middle = top + (screenSize().height - top - bottom) / 2;
  const fraction = video.duration > 0 ? video.current / video.duration : 0;
  return (
    <>
      <view
        className="col center"
        style={{
          position: 'absolute',
          left: `${width / 2 - 32}px`,
          top: `${middle - 32}px`,
          width: '64px',
          height: '64px',
          backgroundColor: 'var(--bg)',
          border: '1px solid var(--line-strong)',
        }}
        bindtap={video.toggle}
        accessibility-label={video.playing ? 'Pause' : 'Play'}
      >
        <Icon name={video.playing ? 'pause' : 'play'} size={26} />
      </view>

      <view
        className="col"
        style={{
          position: 'absolute',
          left: '0',
          right: '0',
          bottom: `${bottom}px`,
          padding: `10px ${TRACK_GUTTER}px 12px`,
          backgroundColor: 'var(--frost)',
        }}
      >
        <view className="row" style={{ marginBottom: '8px' }}>
          <text className="kicker" style={{ color: 'var(--fg)' }}>
            {durationLabel(video.current * 1000)}
          </text>
          <view className="grow" />
          <text
            className="kicker"
            style={{ color: video.error ? 'var(--danger)' : 'var(--muted)' }}
          >
            {video.error ?? durationLabel(video.duration * 1000)}
          </text>
        </view>
        {/* Seek: a tall hit area around a hairline track. */}
        <view
          style={{ height: '18px', justifyContent: 'center' }}
          bindtap={(e: { detail: { x: number } }) =>
            video.seek((e.detail.x - TRACK_GUTTER) / trackWidth)
          }
        >
          <view
            style={{ height: '2px', backgroundColor: 'var(--line-strong)' }}
          >
            <view
              style={{
                width: `${Math.round(fraction * 1000) / 10}%`,
                height: '100%',
                backgroundColor: 'var(--fg)',
              }}
            />
          </view>
        </view>
      </view>
    </>
  );
}
