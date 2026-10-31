import { type ReactNode, useEffect, useState } from '@lynx-js/react';

import { screenSize, useInsets } from '../lib/screen.js';
import { resolveColor } from '../theme/palette.js';
import { CHIP_LOGO, type IconName, icons } from './icons.js';

/* --------------------------------- Icon --------------------------------- */

/**
 * `<svg>` renders in its own context on every platform, so `currentColor` and
 * `var()` never inherit. The colour is resolved to a hex value and baked into
 * the SVG source instead.
 */
export function Icon({
  name,
  size = 22,
  color = 'fg',
  className,
}: {
  name: IconName;
  size?: number;
  color?: string;
  className?: string;
}) {
  const hex = resolveColor(color);
  return (
    <svg
      className={className}
      content={icons[name].split('currentColor').join(hex)}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}

/** The mark. Gold by default; pass `color` for a monochrome variant. */
export function ChipLogo({
  size = 28,
  color = 'chip',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg
      content={CHIP_LOGO.split('currentColor').join(resolveColor(color))}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}

/* ------------------------------- IconButton ------------------------------ */

export function IconButton({
  name,
  onTap,
  color,
  bordered,
  label,
  size = 22,
}: {
  name: IconName;
  onTap: () => void;
  color?: string;
  bordered?: boolean;
  label?: string;
  size?: number;
}) {
  return (
    <view
      className={`iconbtn${bordered ? ' iconbtn-bordered' : ''}`}
      bindtap={onTap}
      accessibility-label={label ?? name}
    >
      <Icon name={name} color={color} size={size} />
    </view>
  );
}

/* --------------------------------- Button -------------------------------- */

export function Button({
  children,
  onTap,
  variant = 'default',
  block,
  icon,
  disabled,
}: {
  children: string;
  onTap: () => void;
  variant?: 'default' | 'primary' | 'accent' | 'danger' | 'ghost';
  block?: boolean;
  icon?: IconName;
  disabled?: boolean;
}) {
  const cls = ['btn'];
  if (variant !== 'default') cls.push(`btn-${variant}`);
  if (block) cls.push('btn-block');
  if (disabled) cls.push('btn-disabled');
  const iconColor =
    variant === 'primary'
      ? 'bg'
      : variant === 'accent'
        ? 'onAccent'
        : variant === 'danger'
          ? 'danger'
          : 'fg';
  return (
    <view className={cls.join(' ')} bindtap={disabled ? undefined : onTap}>
      {icon ? (
        <view style={{ marginRight: '8px' }}>
          <Icon name={icon} size={16} color={iconColor} />
        </view>
      ) : null}
      <text className="btn-text">{children}</text>
    </view>
  );
}

/* ------------------------------- Segmented ------------------------------- */

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: Array<[string, string]>;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <view className="seg">
      {options.map(([v, l], i) => (
        <view
          key={v}
          className={`seg-item${i === 0 ? ' seg-item-first' : ''}${v === value ? ' seg-item-on' : ''}`}
          bindtap={() => onChange(v)}
        >
          <text className="seg-text">{l}</text>
        </view>
      ))}
    </view>
  );
}

/* ---------------------------------- Pill --------------------------------- */

export function Pill({
  children,
  accent,
  onTap,
}: {
  children: string;
  accent?: boolean;
  onTap?: () => void;
}) {
  return (
    <view className={`pill${accent ? ' pill-accent' : ''}`} bindtap={onTap}>
      <text className="pill-text">{children}</text>
    </view>
  );
}

/* ---------------------------------- Link --------------------------------- */

export function Link({
  children,
  onTap,
  color = 'fg',
}: {
  children: string;
  onTap?: () => void;
  color?: string;
}) {
  return (
    <view className="row" bindtap={onTap}>
      <text className="link" style={{ color: resolveColor(color) }}>
        {children}
      </text>
      <view style={{ marginLeft: '6px' }}>
        <Icon name="arrowRight" size={14} color={color} />
      </view>
    </view>
  );
}

/* --------------------------------- TopBar -------------------------------- */

export function TopBar({
  title,
  onBack,
  right,
}: {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <view className="topbar">
      {onBack ? (
        <IconButton name="back" onTap={onBack} label="Back" />
      ) : (
        <view style={{ width: '12px' }} />
      )}
      <text className="topbar-title">{title ?? ''}</text>
      {right}
    </view>
  );
}

/* ---------------------------------- Sheet -------------------------------- */

/** .sheet-head's height plus its bottom margin. */
const SHEET_HEAD = 60;
/** Air between the status bar and the top of the tallest sheet. */
const SHEET_TOP_GAP = 16;
/** If the body is never measured, the sheet shows anyway after this long, at this height (scrolling). */
const SHEET_MEASURE_MS = 120;
const SHEET_FALLBACK_H = 360;
/** Below this much body room (landscape + keyboard) the head scrolls away with the body. */
const SHEET_MIN_BODY = 96;
let sheetSeq = 0;

/**
 * Bottom sheet. It sits on the keyboard when one is open (the nav bar is then
 * behind the keyboard), otherwise above the nav bar, and never runs under the
 * status bar: everything below the head scrolls once it doesn't fit. When even
 * that leaves too little room (a landscape keyboard), the head joins the
 * scrolling part and the sheet scrolls past it, so the body stays reachable.
 */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useInsets();
  /** Natural height of the body; 0 until the first layout. */
  const [contentH, setContentH] = useState(0);
  const [unmeasured, setUnmeasured] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setUnmeasured(true), SHEET_MEASURE_MS);
    return () => clearTimeout(t);
  }, []);
  const [scrollId] = useState(() => `sheet-body-${++sheetSeq}`);
  const padBottom = (insets.keyboard > 0 ? 0 : insets.bottom) + 8;
  /** Height between the status bar and the keyboard / nav bar. */
  const room = Math.max(
    0,
    screenSize().height - insets.top - padBottom - insets.keyboard,
  );
  const tight = room - SHEET_TOP_GAP - SHEET_HEAD < SHEET_MIN_BODY;
  const maxH = tight ? room : room - SHEET_TOP_GAP - SHEET_HEAD;
  useEffect(() => {
    if (!tight) return;
    // Start at the body: the head is just above, a scroll away.
    const t = setTimeout(() => {
      lynx
        .createSelectorQuery()
        .select(`#${scrollId}`)
        .invoke({
          method: 'scrollTo',
          params: { offset: SHEET_HEAD, smooth: false },
          fail: () => {},
        })
        .exec();
    }, 60);
    return () => clearTimeout(t);
  }, [tight, scrollId]);
  const head = (
    <view className="sheet-head">
      <text className="sheet-title">{title ?? ''}</text>
      <IconButton name="close" onTap={onClose} label="Close" size={18} />
    </view>
  );
  return (
    <view className="overlay">
      <view className="sheet-backdrop" bindtap={onClose} />
      <view
        className="sheet"
        style={{
          left: `${insets.left}px`,
          right: `${insets.right}px`,
          bottom: `${insets.keyboard}px`,
          paddingBottom: `${padBottom}px`,
          // Hidden for the one frame before the body has been measured.
          opacity: contentH > 0 || unmeasured ? '1' : '0',
        }}
      >
        {tight ? null : head}
        {/* A Lynx scroll-view needs a definite height, so the body is measured and the view sized to fit, up to maxH. */}
        <scroll-view
          id={scrollId}
          scroll-orientation="vertical"
          scroll-bar-enable={false}
          style={{
            height: `${Math.min(contentH > 0 ? contentH : unmeasured ? SHEET_FALLBACK_H : 0, maxH)}px`,
            flexShrink: '0',
          }}
        >
          <view
            style={{ display: 'flex', flexDirection: 'column' }}
            bindlayoutchange={(e: { detail: { height: number } }) =>
              setContentH(Math.ceil(e.detail.height))
            }
          >
            {/* Same slot either way, so the children (and a focused input) never remount. */}
            {tight ? head : null}
            {children}
          </view>
        </scroll-view>
      </view>
    </view>
  );
}

/* ---------------------------------- Toast -------------------------------- */

export function ToastView({
  text,
  actionLabel,
  onAction,
  bottom,
}: {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Distance from the bottom edge, so the toast can sit above an action bar. Defaults to just above the nav bar. */
  bottom?: number;
}) {
  const insets = useInsets();
  return (
    <view
      className="toast"
      style={{
        bottom: `${(bottom ?? insets.bottom + 10) + insets.keyboard}px`,
        marginLeft: `${insets.left}px`,
        marginRight: `${insets.right}px`,
      }}
    >
      <text className="toast-text">{text}</text>
      {actionLabel ? (
        <text className="toast-action" bindtap={onAction}>
          {actionLabel}
        </text>
      ) : null}
    </view>
  );
}

/* ------------------------------ Safe areas ------------------------------- */

/**
 * A full-screen route. Keeps its content off a side nav bar or cutout and,
 * unless `bleed`, starts it below the status bar. Every screen uses this, so a
 * new one is safe without its own inset arithmetic.
 */
export function Screen({
  children,
  bleed,
}: {
  children: ReactNode;
  /** The screen draws under the status bar itself (e.g. the viewer). */
  bleed?: boolean;
}) {
  const insets = useInsets();
  return (
    <view
      className="screen"
      style={{
        paddingLeft: `${insets.left}px`,
        paddingRight: `${insets.right}px`,
      }}
    >
      {bleed ? null : <SafeTop />}
      {children}
    </view>
  );
}

/**
 * The scrolling body of a screen. A Lynx scroll-view lays its children out in
 * one line and only scrolls as far as they reach, so everything goes into a
 * single column whose bottom padding clears the nav bar: the last item can
 * always be scrolled into view.
 */
export function ScrollBody({ children }: { children: ReactNode }) {
  const insets = useInsets();
  return (
    <scroll-view
      scroll-orientation="vertical"
      scroll-bar-enable={false}
      style={{ flex: '1' }}
    >
      <view
        style={{
          display: 'flex',
          flexDirection: 'column',
          paddingBottom: `${insets.bottom + 16}px`,
        }}
      >
        {children}
      </view>
    </scroll-view>
  );
}

/** Air SafeTop leaves between the status bar and a screen's top bar. */
export const SAFE_TOP_GAP = 14;
/** .topbar's height. */
export const TOPBAR_H = 52;

/** Spacer under the status bar, leaving the screen's top bar some air. */
export function SafeTop() {
  const insets = useInsets();
  return (
    <view
      style={{ height: `${insets.top + SAFE_TOP_GAP}px`, flexShrink: '0' }}
    />
  );
}

/** Spacer above the navigation bar at the end of a screen. */
export function SafeBottom() {
  const insets = useInsets();
  return <view style={{ height: `${insets.bottom + 4}px`, flexShrink: '0' }} />;
}

/* --------------------------------- Divider ------------------------------- */

export function Divider() {
  return <view className="hr" />;
}
