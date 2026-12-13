import { templateCompilerOptions } from "@tresjs/core";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { wallpaperEnginePlugin } from "wallpaper-engine/plugin";
import { properties } from "./src/wallpaper.ts";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [
    vue({
      ...templateCompilerOptions,
    }),
    wallpaperEnginePlugin({
      title: "Aether // Reactive Desktop",
      metadataFile: mode === "playground" ? undefined : "metadata.json",
      projectLink: mode === "portable" || mode === "playground" ? undefined : {
        name: "aether-reactive-desktop",
      },
      schemeColor: "#5994ff",
      properties,
    }),
  ],
}));
