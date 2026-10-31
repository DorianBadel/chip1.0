import { pluginQRCode } from '@lynx-js/qrcode-rsbuild-plugin';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';
import { defineConfig } from '@lynx-js/rspeedy';
import { pluginTypeCheck } from '@rsbuild/plugin-type-check';

export default defineConfig({
  // `web` adds a browser build + the `/__web_preview` host page on the dev server,
  // which is how the UI gets exercised without a device (mock photo library).
  environments: {
    lynx: {},
    web: {},
  },
  server: {
    // The web preview is cross-origin isolated (COEP), so the mock library's
    // sample photos are proxied through the dev server to stay same-origin.
    proxy: {
      '/mockimg': {
        target: 'https://picsum.photos',
        changeOrigin: true,
        followRedirects: true,
        pathRewrite: { '^/mockimg': '' },
      },
      '/mockvideo': {
        target: 'https://interactive-examples.mdn.mozilla.net',
        changeOrigin: true,
        followRedirects: true,
        pathRewrite: { '^/mockvideo': '/media/cc0-videos' },
      },
    },
  },
  plugins: [
    pluginQRCode({
      schema(url) {
        // We use `?fullscreen=true` to open the page in LynxExplorer in full screen mode
        return `${url}?fullscreen=true`;
      },
    }),
    pluginReactLynx(),
    pluginTypeCheck(),
  ],
});
