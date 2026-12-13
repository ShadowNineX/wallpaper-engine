---
title: Running on the desktop
description: Test a web wallpaper in the native Windows host. Check offline assets, input, scaling, storage, pausing and Chromium DevTools.
---

The [Aether playground](../../examples/aether/) simulates Wallpaper Engine events.
The Windows desktop also changes how Chromium loads files, delivers input and
renders each frame. Check those behaviors in the applied wallpaper.

## Prepare a desktop build

1. Run `bun x vite build`. Keep the output in a dedicated folder with
   `index.html`, `project.json` and every asset the wallpaper needs offline.
2. Use `base: './'` in Vite so generated asset URLs resolve next to the HTML.
   Keep fonts, scripts and fallback images inside the project. Load user-selected
   files through [file and directory properties](../../guides/files-and-directories/).
3. Open the project in Wallpaper Engine and choose **File → Apply Wallpaper**.
   Reapply it after each rebuild.

Use the [Workshop workflow](../../build/workshop-workflow/) to preserve the
editor's preview and publication details. The desktop host runs web wallpapers
on Windows. Android supports other wallpaper formats.

## Check the runtime

| Area | What to test |
| --- | --- |
| Input | Move the cursor across other windows, then left-click the desktop. Avoid requiring keyboard input, scrolling, touch or secondary buttons. A release can arrive without a press. |
| Navigation | Keep view state in memory. URL changes and embedded pages are blocked. Use `scrollIntoView()` for in-page navigation. |
| Storage | Prefix each `localStorage` key with a project identifier. Wallpapers share storage on a monitor. Another display and the screensaver have their own stores. |
| Audio | Start quietly. Native autoplay can begin immediately, and playback rules can mute output without notifying the page. |
| Effects | Keep your transforms and filters on an inner element. Wallpaper Engine uses the document root for flip and color adjustments. |

The browser editor and simulator use frames outside the deployed wallpaper.
Production builds of the plugin omit them. See the [web wallpaper environment](https://docs.wallpaperengine.io/en/web/first/environment.html)
for the full set of browser restrictions.

## Respect the display settings

Size a full-screen canvas in CSS pixels and resize it with the viewport. In
**High Performance** mode the host reduces the viewport and reports a pixel
ratio of two. Multiplying by that ratio would undo the user's choice.

```ts
const canvas = document.querySelector('canvas')!;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

window.addEventListener('resize', resize);
resize();
```

Start at 30 FPS until `applyGeneralProperties` supplies the user's limit.
Use [the frame limiter](../../helpers/files-led-and-frames/) and stop background
work in `setPaused`. Resume with a fresh time baseline. **Stop (free memory)**
unloads the page, so initialization must also work from scratch.

## Inspect the applied wallpaper

Open Wallpaper Engine's **Settings → General → Developers → Open Devtools**.
Choose the corresponding wallpaper if you have multiple displays. Inspect the
console and performance timeline, then reconnect after reapplying.

These are [Chromium's developer tools](https://docs.wallpaperengine.io/en/web/debug/debug.html).
The [WE Devtools panel](../../devtools/simulation/) sends simulated events during
development. Use both to investigate a difference between the browser and the desktop.
