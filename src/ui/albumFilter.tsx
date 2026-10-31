import { useMemo } from '@lynx-js/react';

import {
  albumIcon,
  showAllAlbums,
  toggleAlbumShown,
  useStore,
} from '../lib/store.js';
import { Icon } from './primitives.js';

/**
 * A sideways row of album toggles for the date lists, Favorites and Trash.
 * Each album's photos show while its pill is filled; "All" fills or clears
 * every pill at once. Photos in no album always show.
 */
export function AlbumFilter({ gutter }: { gutter: number }) {
  // Selectors must return stable references; derive the filtered list with useMemo.
  const allAlbums = useStore((s) => s.albums);
  const hidden = useStore((s) => s.hiddenAlbums);
  const albumIcons = useStore((s) => s.albumIcons);
  const albums = useMemo(
    () => allAlbums.filter((a) => a.kind === 'user'),
    [allAlbums],
  );
  if (albums.length === 0) return null;

  const allShown = albums.every((a) => !hidden.includes(a.id));

  return (
    <scroll-view
      scroll-orientation="horizontal"
      scroll-bar-enable={false}
      style={{ height: '44px', flexShrink: '0' }}
    >
      <view
        className="row"
        style={{
          alignItems: 'center',
          height: '44px',
          paddingLeft: `${gutter}px`,
          paddingRight: `${Math.max(0, gutter - 6)}px`,
        }}
      >
        <view
          className={`pill${allShown ? ' pill-accent' : ''}`}
          style={{ marginRight: '6px' }}
          bindtap={() => showAllAlbums(!allShown)}
        >
          <text className="pill-text">All</text>
        </view>
        {albums.map((a) => {
          const on = !hidden.includes(a.id);
          return (
            <view
              key={a.id}
              className={`pill${on ? ' pill-accent' : ''}`}
              style={{ marginRight: '6px' }}
              bindtap={() => toggleAlbumShown(a.id)}
            >
              <Icon
                name={albumIcon(a.id, albumIcons)}
                size={14}
                color={on ? 'bg' : 'fg'}
              />
              <text className="pill-text" style={{ marginLeft: '6px' }}>
                {a.title}
              </text>
            </view>
          );
        })}
      </view>
    </scroll-view>
  );
}
