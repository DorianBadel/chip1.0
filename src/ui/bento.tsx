import type { ReactNode } from '@lynx-js/react';

import { Icon } from './primitives.js';

/**
 * Bento primitives in the croc idiom: cells are bordered rectangles that share
 * hairlines (negative margins collapse adjacent borders). A cell is an optional
 * image area on top and a caption strip below; text never sits on a photo.
 */

export function Bento({ children }: { children: ReactNode }) {
  return <view className="bento">{children}</view>;
}

export function BentoRow({ children }: { children: ReactNode }) {
  return <view className="bento-row">{children}</view>;
}

export function BentoCell({
  children,
  flex = 1,
  onTap,
  onLongPress,
  cover,
  coverHeight = 120,
  kicker,
  count,
  caption,
  arrow,
  accent,
  style,
}: {
  children?: ReactNode;
  flex?: number;
  onTap?: () => void;
  onLongPress?: () => void;
  /** Photo shown above the caption. */
  cover?: string;
  coverHeight?: number;
  kicker?: string;
  count?: number | string;
  caption?: string;
  arrow?: boolean;
  /** Colour token for the count (e.g. 'danger' for a non-empty trash). */
  accent?: string;
  style?: Record<string, string>;
}) {
  return (
    <view
      className="bento-cell"
      style={{ flex: String(flex), ...style }}
      bindtap={onTap}
      bindlongpress={onLongPress}
    >
      {cover !== undefined ? (
        <view className="bento-cover" style={{ height: `${coverHeight}px` }}>
          {cover ? (
            <image
              src={cover}
              mode="aspectFill"
              style={{ width: '100%', height: '100%' }}
            />
          ) : null}
        </view>
      ) : null}
      {children}
      {kicker || count != null || caption ? (
        <view
          className="bento-caption"
          style={cover === undefined ? { borderTopWidth: '0px' } : undefined}
        >
          <view className="col grow">
            {kicker ? (
              <text className="kicker" style={{ marginBottom: '6px' }}>
                {kicker}
              </text>
            ) : null}
            {count != null ? (
              <text
                className="bento-count"
                style={accent ? { color: `var(--${accent})` } : undefined}
              >
                {String(count)}
              </text>
            ) : null}
            {caption ? (
              <text className="label" style={{ marginTop: '4px' }}>
                {caption}
              </text>
            ) : null}
          </view>
          {arrow ? <Icon name="arrow" size={16} color="muted" /> : null}
        </view>
      ) : null}
    </view>
  );
}
