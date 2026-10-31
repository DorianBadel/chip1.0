declare module '@lynx-js/types' {
  interface GlobalProps {
    /** System-bar insets in CSS px, pushed by the Android host (see `useInsets`). */
    insets?: {
      top: number;
      bottom: number;
      left: number;
      right: number;
      /** IME height; 0 while the keyboard is closed. */
      keyboard: number;
    };
    /** Current window size in CSS px, pushed by the Android host (see `screenSize`). */
    viewport?: { width: number; height: number };
    /** System light/dark mode, pushed by the host (see `useTheme`). */
    theme?: 'light' | 'dark';
  }
}

// This export makes the file a module
export {};
