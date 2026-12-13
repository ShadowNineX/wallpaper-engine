---
title: Files & Directories
description: Handle file properties, on-demand and fetch-all directories, native paths, and simulator object URLs safely.
---

Wallpaper Engine and the development simulator expose the same callbacks but cannot expose local files in the same way. Normalize a received path at the point where it becomes a browser URL.

```ts
import { toFileUrl } from 'wallpaper-engine/helpers';

image.src = toFileUrl(properties.background.value);
```

`toFileUrl()` converts raw native paths such as `C:/Wallpapers/image.png` and the host's encoded file-property form such as `C%3A/Wallpapers/cover%20%23.jpg` to browser file URLs. It preserves empty strings, root-relative paths, and existing `http:`, `https:`, `data:`, `blob:`, or `file:` URLs. Raw directory callbacks can include literal percent text in filenames, so pass the original host value to the helper without decoding it first.

## File properties

```ts
const background = fileProperty({
  text: 'Background image',
  value: '',
  fileType: 'image',
});
```

`fileType: 'image' | 'video'` asks the editor and simulator to filter selectable files. The runtime wrapper is `{ value: string }`.

| Environment | Value shape | Browser use |
| --- | --- | --- |
| Wallpaper Engine | Native filesystem path | Pass through `toFileUrl()` to add `file:///` |
| Development simulator | Local `blob:` object URL | Pass through `toFileUrl()`; it remains unchanged |

The simulator does not upload the selected file or disclose its filesystem path. The browser creates a page-local object URL. The simulator revokes URLs when selections are replaced or cleared and on page unload; application code must not persist those URLs across reloads.

:::note[Object URL ownership]
If your own code creates an object URL, your code owns `URL.revokeObjectURL()`. Do not revoke a simulator-owned URL while simulator state still references it.
:::

## Directory modes

A directory property requires one delivery mode:

```ts
const randomImages = directoryProperty({
  text: 'Random images',
  value: '',
  fileType: 'image',
  mode: 'ondemand',
});

const gallery = directoryProperty({
  text: 'Gallery',
  value: '',
  fileType: 'image',
  mode: 'fetchall',
});
```

In either mode the property callback can supply the selected directory path. Set up collection handlers immediately because file events may arrive first. Route files through the callbacks for that mode.

| Mode | Request | Delivery | Application state |
| --- | --- | --- | --- |
| `ondemand` | `wallpaperRequestRandomFileForProperty(key, callback)` | One property name and file path | Current random file |
| `fetchall` | No request | `userDirectoryFilesAddedOrChanged` and `userDirectoryFilesRemoved` | Collection keyed by property name |

### `ondemand`: request one file

```ts
function requestRandomImage(): void {
  window.wallpaperRequestRandomFileForProperty(
    'randomimages',
    (propertyName, filePath) => {
      if (propertyName !== 'randomimages' || !filePath)
        return;
      randomImage.src = toFileUrl(filePath);
    },
  );
}
```

The reply is asynchronous. Request after the directory property becomes non-empty and whenever the application wants another random file. An empty path means no file is currently available; handle it without constructing a URL.

The [native host](https://docs.wallpaperengine.io/web/ai-reference.md) shuffles
through the folder before repeating files. The simulator makes an independent
random pick on each request, so it can return the same file twice in a row.

### `fetchall`: maintain a collection

The [native listener](https://docs.wallpaperengine.io/en/web/api/propertylistener.html)
can receive several batches of paths before the directory property arrives.
The simulator sends the property first on selection. Keep the collection
independent of the property callback and deduplicate by original path.

```ts
const filesByProperty = new Map<string, Set<string>>();

window.wallpaperPropertyListener = {
  userDirectoryFilesAddedOrChanged(propertyName, changedFiles) {
    const files = filesByProperty.get(propertyName) ?? new Set<string>();
    for (const path of changedFiles) files.add(path);
    filesByProperty.set(propertyName, files);
  },
  userDirectoryFilesRemoved(propertyName, removedFiles) {
    const files = filesByProperty.get(propertyName);
    if (!files)
      return;
    for (const path of removedFiles) files.delete(path);
  },
};
```

Convert a path with `toFileUrl()` only when assigning it to an image, video, or fetch operation. Keeping native paths as collection identities lets removal callbacks match the original values.

## Lifecycle

```text
selection changes
  ├─ file property ───────────────→ partial user-property callback → render URL
  ├─ ondemand directory selected ─→ request random file → callback → render URL
  └─ fetchall directory selected ─→ add/change callbacks → collection
                                      remove callbacks → collection cleanup
```

In the simulator, changing a local file or directory selection also revokes obsolete `blob:` URLs. On the host, Wallpaper Engine owns native-path availability.

## Filtering

Set `fileType` explicitly. Wallpaper Engine defaults to images while the
simulator can admit both media types when the filter is missing.

| Selection | Native image extensions | Native video extensions |
| --- | --- | --- |
| File | `.jpg`, `.jpeg`, `.jfif`, `.png`, `.bmp`, `.gif`, `.svg`, `.webp` | `.webm`, `.ogg`, `.ogv` |
| Directory | `.jpg`, `.jpeg`, `.png`, `.apng`, `.bmp`, `.gif`, `.svg`, `.webp` | `.webm`, `.ogv` |

The simulator shares one list for both pickers. It includes `.pnga` and
`.ogg` in directory mode and misses `.jfif` and `.apng`. Test files in the
desktop host. A selectable file can still fail to decode. For video, prefer
WebM with VP8, VP9 or AV1 and show a fallback if playback fails.

For official host semantics, see Wallpaper Engine's [custom property documentation](https://docs.wallpaperengine.io/en/web/customization/properties.html).

## Source

Property contracts live in [`src/types/project.ts`](https://github.com/ShadowNineX/wallpaper-engine/blob/main/packages/wallpaper-engine/src/types/project.ts), host callbacks in [`src/types/window.ts`](https://github.com/ShadowNineX/wallpaper-engine/blob/main/packages/wallpaper-engine/src/types/window.ts), and normalization in [`src/helpers.ts`](https://github.com/ShadowNineX/wallpaper-engine/blob/main/packages/wallpaper-engine/src/helpers.ts).

## Next steps

Use [Host Listeners](../host-listeners/) to centralize callback ownership and [Files, LED & Frames](../../helpers/files-led-and-frames/) for the exact `toFileUrl()` contract.
