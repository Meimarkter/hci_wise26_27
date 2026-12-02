/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { iwsdkDev } from '@iwsdk/vite-plugin-dev';
import { type Plugin, defineConfig } from 'vite';
import { terminiRelay } from './server/termini-relay-plugin';

/**
 * iwsdk.config.json injects the XR emulator (IWER) into the static build so the
 * GitHub Pages version runs in a desktop browser. The plugin injects it into
 * every HTML entry; the moderator page has no XR and should not download it.
 * Must come after iwsdkDev() so its injected <script> tag is already present.
 */
const emulatorOnlyInApp = (): Plugin => ({
  name: 'termini-emulator-only-in-app',
  apply: 'build',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, ctx) =>
      ctx.path.endsWith('moderator.html')
        ? html.replace(/<script[^>]*src="\/@iwer-injection-runtime"[^>]*><\/script>\s*/u, '')
        : html,
  },
});

export default defineConfig({
  plugins: [iwsdkDev(), emulatorOnlyInApp(), terminiRelay()],
  server: { host: '0.0.0.0', port: 8081, open: false },
  build: {
    outDir: 'dist',
    sourcemap: process.env.NODE_ENV !== 'production',
    target: 'esnext',
    rollupOptions: {
      input: { main: './index.html', moderator: './moderator.html' },
    },
  },
  esbuild: { target: 'esnext' },
  // @drawcall/uikitml otherwise pulls a second three/@pmndrs/uikit graph
  // (its own three vs the app's super-three alias). Duplicate Component classes break
  // instanceof checks → "Only pmndrs/uikit components can be added as children".
  resolve: {
    dedupe: [
      'three',
      '@pmndrs/uikit',
      '@pmndrs/uikit-horizon',
      '@pmndrs/uikit-lucide',
    ],
  },
  optimizeDeps: {
    exclude: ['@babylonjs/havok'],
    include: [
      'three',
      '@pmndrs/uikit',
      '@pmndrs/uikit-horizon',
      '@pmndrs/uikit-lucide',
      '@drawcall/uikitml',
    ],
    esbuildOptions: { target: 'esnext' },
  },
  publicDir: 'public',
  base: './',
});
