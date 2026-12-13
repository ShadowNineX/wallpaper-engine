import { readFile, readdir, writeFile, copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const demo = new URL("../", import.meta.url);
const output = new URL("../docs/public/aether/", demo);
const read = (file) => readFile(new URL(file, demo), "utf8");
const write = (file, data) => writeFile(new URL(file, output), data);

// Only the documentation build ships the simulator. The two module scripts run
// in document order so the runtime is ready before Aether registers listeners.
await build({
  root: fileURLToPath(demo),
  mode: "playground",
  build: { outDir: fileURLToPath(output), emptyOutDir: true },
  plugins: [{
    name: "aether-docs",
    transformIndexHtml: () => [
      { tag: "script", attrs: { src: "./config.js", "data-role": "runtime" }, injectTo: "head-prepend" },
      { tag: "script", attrs: { type: "module", src: "./client.js" }, injectTo: "head-prepend" },
    ],
  }],
});

const { title, general } = JSON.parse(await readFile(new URL("project.json", output), "utf8"));
const config = {
  title,
  properties: general.properties,
  localization: general.localization ?? {},
  supportsAudioProcessing: general.supportsaudioprocessing ?? false,
};
await copyFile(
  new URL("./devtools/client.js", import.meta.resolve("wallpaper-engine/plugin")),
  new URL("client.js", output),
);
await write("config.js", `window.__WE_DEVTOOLS_ROLE__ = document.currentScript.dataset.role;
window.__WE_DEVTOOLS_FRONTEND_URL__ = new URL("./devtools.html", document.currentScript.src).href;
window.__WE_DEVTOOLS_CONFIG__ = ${JSON.stringify(config)};
`);
await write("devtools.html", `<!doctype html>
<html lang="en"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wallpaper Engine Devtools</title>
<script src="./config.js" data-role="frontend"></script>
<script type="module" src="./client.js"></script>
</head><body></body></html>`);

// The editor receives only public source files. Keep the workspace, local
// settings, Workshop metadata and the compiled simulator out of its payload.
const { dependencies, devDependencies } = JSON.parse(await read("package.json"));
const { version } = JSON.parse(await read("../packages/wallpaper-engine/package.json"));
const manifest = {
  name: "aether",
  private: true,
  type: "module",
  scripts: { dev: "vite --mode playground", build: "vite build --mode playground" },
  dependencies: { ...dependencies, "wallpaper-engine": version },
  devDependencies: {
    "@vitejs/plugin-vue": devDependencies["@vitejs/plugin-vue"],
    vite: devDependencies.vite,
  },
};
const files = {
  "package.json": JSON.stringify(manifest, null, 2),
  "tsconfig.json": JSON.stringify({
    compilerOptions: {
      target: "ESNext",
      module: "ESNext",
      moduleResolution: "Bundler",
      allowImportingTsExtensions: true,
      noEmit: true,
      strict: true,
      types: ["vite/client"],
    },
    include: ["src/**/*", "vite.config.ts"],
  }, null, 2),
};
const sources = await readdir(new URL("src/", demo), { recursive: true });
for (const path of sources.filter((path) => /\.(vue|ts|css)$/.test(path)).sort()) {
  const name = `src/${path.replaceAll("\\", "/")}`;
  files[name] = await read(name);
}
for (const name of ["index.html", "vite.config.ts", "public/favicon.svg"]) {
  files[name] = await read(name);
}
await write("files.json", JSON.stringify(files));
