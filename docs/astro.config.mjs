import process from 'node:process';
import { pathToFileURL } from 'node:url';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

function pagefindMainThreadFallback() {
  const virtualModuleId = 'virtual:starlight/pagefind-config';
  const declaration = 'export const pagefindUserConfig = ';

  return {
    name: 'pagefind-main-thread-fallback',
    enforce: 'post',
    transform(code, id) {
      if (!id.endsWith(virtualModuleId) || !code.startsWith(declaration))
        return;

      const config = code.slice(declaration.length).trim().replace(/;$/, '');
      return `${declaration}{ ...(${config}), noWorker: true };`;
    },
  };
}

export default defineConfig({
  site: 'https://shadowninex.github.io',
  base: process.env.NODE_ENV === 'development' ? '/' : '/wallpaper-engine',
  integrations: [
    starlight({
      title: 'wallpaper-engine',
      description: 'Typed host APIs, Vite tooling, runtime helpers, and a development simulator for Wallpaper Engine web wallpapers.',
      favicon: '/favicon.svg',
      components: { Hero: './src/components/HomeHero.astro' },
      customCss: ['./src/styles/theme.css'],
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/ShadowNineX/wallpaper-engine',
        },
      ],
      editLink: {
        baseUrl: 'https://github.com/ShadowNineX/wallpaper-engine/edit/main/docs/',
      },
      pagefind: true,
      sidebar: [
        {
          label: 'Getting started',
          items: [
            { label: 'Overview', slug: '' },
            { label: 'Installation', slug: 'getting-started/installation' },
            { label: 'Your first wallpaper', slug: 'getting-started/quick-start' },
            { label: 'Devtools', slug: 'devtools/simulation' },
            { label: 'Running on the desktop', slug: 'getting-started/desktop' },
          ],
        },
        {
          label: 'Examples',
          items: [
            { label: 'All examples', slug: 'examples' },
            { label: 'Aether playground', slug: 'examples/aether' },
            { label: 'Audio-Reactive Wallpaper', slug: 'examples/audio-reactive' },
            { label: 'Now-Playing Card', slug: 'examples/now-playing' },
          ],
        },
        {
          label: 'Properties & Host APIs',
          items: [
            { label: 'Property Schemas', slug: 'guides/property-schemas' },
            { label: 'Type Inference', slug: 'guides/type-inference' },
            { label: 'Host Listeners', slug: 'guides/host-listeners' },
            { label: 'Files & Directories', slug: 'guides/files-and-directories' },
            { label: 'Audio', slug: 'guides/audio' },
            { label: 'Media', slug: 'guides/media' },
          ],
        },
        {
          label: 'Runtime Helpers',
          items: [
            { label: 'Helper Overview', slug: 'helpers' },
            { label: 'Colors & Media', slug: 'helpers/colors-and-media' },
            { label: 'Files, LED & Frames', slug: 'helpers/files-led-and-frames' },
          ],
        },
        {
          label: 'Build & Publish',
          items: [
            { label: 'Project Metadata', slug: 'build/project-metadata' },
            { label: 'Project Links', slug: 'build/project-links' },
            { label: 'Workshop Workflow', slug: 'build/workshop-workflow' },
          ],
        },
        { label: 'Troubleshooting', slug: 'troubleshooting' },
        {
          label: 'API Reference',
          items: [
            { label: 'Entry Points', slug: 'reference' },
            { label: 'Root Types', slug: 'reference/root' },
            { label: 'Plugin API', slug: 'reference/plugin' },
            { label: 'Helpers API', slug: 'reference/helpers' },
            { label: 'JavaScript Bridge', slug: 'reference/javascript-bridge' },
            { label: 'Web API Coverage', slug: 'reference/web-api-coverage' },
          ],
        },
      ],
    }),
  ],
  vite: {
    // Pagefind 1.5.2 sends root-relative metadata URLs to its worker, which
    // current Chromium rejects. Its documented main-thread mode avoids that.
    plugins: [pagefindMainThreadFallback(), {
      // Starlight loads Satteri from an isolated Bun dependency tree. Bundling
      // its native loader into the prerender directory loses the sibling binary.
      name: 'externalize-satteri',
      enforce: 'pre',
      apply: 'build',
      async resolveId(id, importer, options) {
        if (id !== 'satteri' || !options.ssr)
          return;
        const resolved = await this.resolve(id, importer, { skipSelf: true });
        if (resolved)
          return { id: pathToFileURL(resolved.id).href, external: true };
      },
    }],
  },
});
