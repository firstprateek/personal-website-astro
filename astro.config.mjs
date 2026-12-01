// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import { SITE } from './src/site.config.ts';
import { codeThemeDark, codeThemeLight } from './src/lib/shiki-theme.ts';
import { satteri } from '@astrojs/markdown-satteri';
import baseLinks from './src/lib/base-links.mjs';

const base = new URL(SITE.url).pathname;

// A build must make no network requests at all. Astro's anonymous telemetry is
// the only thing that would, and it is only switchable by environment
// variable, so it is set here — in the repo, and on every platform — rather
// than relying on each machine or CI runner to export it.
process.env.ASTRO_TELEMETRY_DISABLED = '1';

/**
 * Fonts are declared with the `local` provider rather than `npm`, on purpose.
 *
 * The `npm` provider parses exactly one Fontsource CSS entry file (`index.css`
 * by default) and returns whatever @font-face rules it finds. It ignores the
 * `weights`, `styles` and `subsets` keys entirely, so `weights: [400, 600]`
 * silently yielded 400-only, and `subsets: ['latin']` still shipped cyrillic,
 * greek and vietnamese. It also rewrites every src to a jsDelivr URL.
 *
 * The `local` provider takes the exact woff2 files instead: latin only, one
 * declaration per face, resolved from node_modules with no CDN in the path.
 * Astro still computes the metric-override fallbacks from the file itself.
 */
const serifFile = (v) => `@fontsource/source-serif-4/files/source-serif-4-latin-${v}.woff2`;

// fetch/beacon targets: the stats Worker and the contact Worker (either may be
// unset, as in the fixture config).
const connectSources = [
  "'self'",
  ...[SITE.stats.endpoint, SITE.contact.endpoint].filter(Boolean).map((u) => new URL(u).origin),
];

export default defineConfig({
  site: SITE.url,
  // A project site on GitHub Pages lives under /<repo>/; a custom domain at /.
  // Deriving base from the url keeps the two from ever disagreeing.
  base,
  vite: {
    // Replaced with a literal so Rollup can eliminate the unused branch of the
    // media glob in src/lib/content.ts — see the comment there.
    define: {
      __INCLUDE_FIXTURES__: JSON.stringify(process.env.INCLUDE_FIXTURES === '1'),
    },
  },
  devToolbar: { enabled: false },
  // GitHub Pages cannot send headers, so Astro emits the policy as a <meta>
  // tag with hashes for every inline script and style it renders. frame-ancestors,
  // report-uri and sandbox are ignored in a meta tag, so they are left out.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "media-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-src https://challenges.cloudflare.com",
        // Shiki writes colours as style="--shiki-light:..." on code tokens. Astro
        // cannot hash style attributes, so they are allowed on attributes only;
        // style elements stay on hashes, and attribute styles cannot run script.
        `connect-src ${connectSources.join(' ')}`,
      ],
      styleDirective: {
        resources: [
          { resource: "'self'", kind: 'element' },
          { resource: "'unsafe-inline'", kind: 'attribute' },
        ],
      },
      scriptDirective: { resources: ["'self'", 'https://challenges.cloudflare.com'] },
    },
  },
  build: {
    // Provably no render-blocking stylesheet: inline every one, not just <4kB.
    inlineStylesheets: 'always',
  },
  markdown: {
    processor: satteri({ hastPlugins: [baseLinks(base)] }),
    shikiConfig: {
      // Patched theme objects, not names: token colours cannot be corrected
      // from CSS because defaultColor:false emits no scope classes.
      themes: { light: codeThemeLight, dark: codeThemeDark },
      // Emits only --shiki-light / --shiki-dark custom properties. Without this
      // the light colour is written as an inline `color:`, which outranks any
      // author stylesheet and would force !important on every dark rule.
      defaultColor: false,
      // Wrapping is applied per-language by the transformer below, not
      // globally, so `diff` can opt out of it.
      wrap: false,
      transformers: [
        {
          pre(node) {
            // Diff blocks must not wrap. A wrapped `+` line continues on the
            // next visual line with no gutter marker, so the continuation
            // reads as a `-` line. Left unwrapped they scroll instead, which
            // also makes Shiki's tabindex meaningful.
            if (this.options.lang === 'diff') return;

            // Everything else wraps, and therefore never scrolls — so the
            // tabindex Shiki adds for scrollable regions is a dead tab stop.
            node.properties.style +=
              'white-space:pre-wrap;word-wrap:break-word;';
            delete node.properties.tabindex;
          },
        },
      ],
    },
  },
  fonts: [
    {
      // Three faces, not four: bold-italic is dropped on the client's call, to
      // save 21.5 KB of a face that prose essentially never uses.
      name: 'Source Serif 4',
      cssVariable: '--font-serif',
      provider: fontProviders.local(),
      // Empty on purpose: the metric-matched fallbacks are hand-declared in
      // global.css. Astro's own are wrong for the italic — see the note there.
      // With no fallbacks, --font-serif is just the webfont name, so the
      // stylesheet owns the whole chain.
      fallbacks: [],
      options: {
        variants: [
          { weight: 400, style: 'normal', src: [serifFile('400-normal')] },
          { weight: 400, style: 'italic', src: [serifFile('400-italic')] },
          { weight: 600, style: 'normal', src: [serifFile('600-normal')] },
        ],
      },
    },
    {
      name: 'JetBrains Mono',
      cssVariable: '--font-mono',
      provider: fontProviders.local(),
      fallbacks: ['ui-monospace', 'SFMono-Regular', 'monospace'],
      options: {
        variants: [
          {
            weight: 400,
            style: 'normal',
            src: ['@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'],
          },
        ],
      },
    },
  ],
});
