import {
  type ReactNode,
  useEffect,
  useLynxGlobalEventListener,
  useRef,
  useState,
} from '@lynx-js/react';

import './theme/tokens.css';
import './theme/base.css';

import { useInsets } from './lib/screen.js';
import { boot, goBack, hideToast, type Route, useStore } from './lib/store.js';
import { AlbumsScreen } from './screens/AlbumsScreen.js';
import { GridScreen } from './screens/GridScreen.js';
import { HomeScreen } from './screens/HomeScreen.js';
import { PermissionScreen } from './screens/PermissionScreen.js';
import { SettingsScreen } from './screens/SettingsScreen.js';
import { ViewerScreen } from './screens/ViewerScreen.js';
import { setPaletteTheme, useTheme } from './theme/palette.js';
import { ChipLogo, ToastView } from './ui/primitives.js';

/** How long a popped layer stays mounted for its slide-out. Matches `.layer-exit`. */
const EXIT_MS = 190;

type Leaving = { route: Route; seq: number };

function renderRoute(route: Route): ReactNode {
  switch (route.name) {
    case 'home':
      return <HomeScreen />;
    case 'grid':
      return <GridScreen collection={route.collection} />;
    case 'viewer':
      return (
        <ViewerScreen
          collection={route.collection}
          ids={route.ids}
          index={route.index}
        />
      );
    case 'albums':
      return <AlbumsScreen />;
    case 'settings':
      return <SettingsScreen />;
  }
}

export function App() {
  // Follow the system theme; SVG colours resolve against the same palette.
  const theme = useTheme();
  setPaletteTheme(theme);
  const booted = useStore((s) => s.booted);
  const permission = useStore((s) => s.permission);
  const stack = useStore((s) => s.stack);
  const toast = useStore((s) => s.toast);
  const route = stack[stack.length - 1]!;
  const insets = useInsets();

  useEffect(() => {
    void boot();
  }, []);

  // Android back button / back gesture, forwarded by MainActivity.
  useLynxGlobalEventListener('hardwareBack', goBack);

  // A popped route keeps rendering for one slide-out, on top of the stack. It is
  // worked out during render (not in an effect) so the popped layer never drops
  // out for a frame, and it keeps its key so the very same screen instance
  // slides away: no remount, no reloaded photos, no scroll jump.
  const prevStack = useRef(stack);
  const leaving = useRef<Leaving | null>(null);
  const seq = useRef(0);
  if (prevStack.current !== stack) {
    const prev = prevStack.current;
    prevStack.current = stack;
    if (stack.length < prev.length) {
      seq.current += 1;
      leaving.current = { route: prev[prev.length - 1]!, seq: seq.current };
    } else {
      leaving.current = null;
    }
  }
  const leavingSeq = leaving.current?.seq;
  const [, setExited] = useState(0);
  useEffect(() => {
    if (leavingSeq === undefined) return;
    const t = setTimeout(() => {
      if (leaving.current?.seq !== leavingSeq) return;
      leaving.current = null;
      setExited(leavingSeq);
    }, EXIT_MS);
    return () => clearTimeout(t);
  }, [leavingSeq]);

  let body: ReactNode;
  if (!booted) {
    body = (
      <view className="screen">
        <view className="empty">
          <ChipLogo size={56} />
          <text className="kicker" style={{ marginTop: '18px' }}>
            reading your library
          </text>
        </view>
      </view>
    );
  } else if (permission === 'denied' || permission === 'undetermined') {
    body = <PermissionScreen />;
  } else {
    // The route beneath the top one stays mounted, so going back is instant and
    // keeps its scroll position; deeper ones are parked (their thumbnails would
    // otherwise all stay decoded). Only the top layer animates. A parked route
    // that surfaces during a slide-out waits for it to finish before mounting,
    // so its first render doesn't land on the animation.
    const out = leaving.current;
    const keep = out ? stack.length - 1 : stack.length - 2;
    // One JSX site for every layer: ReactLynx compiles each site to its own
    // element type, so a separate one for the leaving layer would remount it.
    const routes = out ? [...stack, out.route] : stack;
    body = routes.map((r, idx) => (
      <view
        key={`${idx}:${r.name}`}
        className={
          idx === stack.length
            ? 'layer layer-exit'
            : idx === 0
              ? 'layer'
              : 'layer layer-enter'
        }
      >
        {idx >= keep ? renderRoute(r) : null}
      </view>
    ));
  }

  return (
    <view
      className={`theme-${theme}`}
      style={{
        width: '100vw',
        height: '100vh',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: 'var(--bg)',
      }}
    >
      {body}
      {toast ? (
        <ToastView
          bottom={insets.bottom + (route.name === 'viewer' ? 116 : 10)}
          text={toast.text}
          actionLabel={toast.action?.label}
          onAction={() => {
            toast.action?.onTap();
            hideToast();
          }}
        />
      ) : null}
    </view>
  );
}
