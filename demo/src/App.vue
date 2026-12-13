<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  type CSSProperties,
} from "vue";
import type {
  WallpaperMediaPlaybackState,
  WallpaperPropertyListenerOf,
  WallpaperMediaPropertiesEvent,
} from "wallpaper-engine";
import {
  createAudioAnalyzer,
  createFpsLimiter,
  toFileUrl,
  wallpaperColorToHex,
} from "wallpaper-engine/helpers";
import ClockPanel from "./components/ClockPanel.vue";
import GeneratedShaderBackground from "./components/GeneratedShaderBackground.vue";
import MediaPanel from "./components/MediaPanel.vue";
import SourceFooter from "./components/SourceFooter.vue";
import SystemHeader from "./components/SystemHeader.vue";
import { properties } from "./wallpaper";

type PropertyUpdate = Parameters<
  NonNullable<WallpaperPropertyListenerOf<typeof properties>["applyUserProperties"]>
>[0];
type BackgroundSource =
  | "generated"
  | "image"
  | "video"
  | "randomimage"
  | "imagegallery"
  | "randomvideo"
  | "videogallery";
type VisualStyle = "bars" | "wave" | "ring" | "off";
type ClockFormat = "twelve" | "twentyfour";

interface Particle {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  phase: number;
}

interface PrismSpark {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  size: number;
  life: number;
  maxLife: number;
  colorIndex: 0 | 1;
}
type RgbColor = [number, number, number];

const backgroundColor = ref(
  wallpaperColorToHex(properties.backgroundcolor.value),
);
const accentColor = ref(wallpaperColorToHex(properties.accentcolor.value));
const glowColor = ref(wallpaperColorToHex(properties.glowcolor.value));
const animationSpeed = ref(properties.animationspeed.value);
const particleDensity = ref(properties.particledensity.value);
const visualSensitivity = ref(properties.visualsensitivity.value);
const visualStyle = ref<VisualStyle>(
  properties.visualstyle.value as VisualStyle,
);
const showClock = ref(properties.showclock.value);
const clockFormat = ref<ClockFormat>(
  properties.clockformat.value as ClockFormat,
);
const showSeconds = ref(properties.showseconds.value);
const showMedia = ref(properties.showmedia.value);
const useMediaColors = ref(properties.usemediacolors.value);
const backgroundSource = ref<BackgroundSource>(
  properties.backgroundsource.value as BackgroundSource,
);
const customImage = ref(properties.customimage.value);
const customVideo = ref(properties.customvideo.value);
const randomImageDirectory = ref(properties.randomimages.value);
const randomVideoDirectory = ref(properties.randomvideos.value);
const galleryInterval = ref(properties.galleryinterval.value);

const randomImage = ref("");
const randomVideo = ref("");
const imageGallery = ref<string[]>([]);
const videoGallery = ref<string[]>([]);
const galleryIndex = ref(0);

const mediaEnabled = ref<boolean | null>(null);
const mediaTitle = ref("");
const mediaArtist = ref("");
const mediaSubtitle = ref("");
const mediaAlbum = ref("");
const mediaAlbumArtist = ref("");
const mediaGenres = ref("");
const mediaContentType = ref<"music" | "video" | "image" | "">("music");
const mediaThumbnail = ref("");
const mediaPrimary = ref("");
const mediaSecondary = ref("");
const mediaTertiary = ref("");
const mediaText = ref("");
const mediaHighContrast = ref("");
const playbackState = ref<WallpaperMediaPlaybackState | undefined>(
  globalThis.wallpaperMediaIntegration?.PLAYBACK_STOPPED,
);
const timelinePosition = ref(0);
const timelineDuration = ref(0);
let mediaIdentity: string | undefined;

const showDebugInfo = import.meta.env.DEV;
const now = ref(new Date());
const hostPaused = ref(false);
const previewPaused = ref(false);
const paused = computed(() => hostPaused.value || previewPaused.value);
const fpsLimit = ref(30);
const measuredFps = ref(0);
const lastFrameDelta = ref(0);
const audioRmsVolume = ref(0);
const audioDecayingPeakVolume = ref(0);
const audioBeat = ref(0);
const audioBpm = ref(0);
const canvas = ref<HTMLCanvasElement | null>(null);
const backgroundVideo = ref<HTMLVideoElement | null>(null);
const rawAudio = new Float32Array(128);
const smoothedAudio = new Float32Array(128);
const audioAnalyzer = createAudioAnalyzer({
  sensitivity: 0.65,
  eventCooldown: 0.13,
  peakDecayPerSecond: 1.5,
});
const particles: Particle[] = [];
const prismSparks: PrismSpark[] = [];
const PRISM_BAR_COUNT = 56;
let previousAudioCallbackTime: number | undefined;
let pendingPrismBurst = 0;
let animationRunning = false;
let fpsSampleStart = 0;
let renderedFrames = 0;
let previousGalleryChange = 0;
let clockTimer: ReturnType<typeof setInterval> | undefined;

const effectiveAccent = computed(() =>
  showMedia.value && useMediaColors.value && mediaPrimary.value
    ? mediaPrimary.value
    : accentColor.value,
);
const effectiveGlow = computed(() =>
  showMedia.value && useMediaColors.value && mediaSecondary.value
    ? mediaSecondary.value
    : glowColor.value,
);

const activePath = computed(() => {
  switch (backgroundSource.value) {
    case "image":
      return customImage.value;
    case "video":
      return customVideo.value;
    case "randomimage":
      return randomImage.value;
    case "imagegallery": {
      const files = imageGallery.value;
      return files.length > 0
        ? (files[galleryIndex.value % files.length] ?? "")
        : "";
    }
    case "randomvideo":
      return randomVideo.value;
    case "videogallery": {
      const files = videoGallery.value;
      return files.length > 0
        ? (files[galleryIndex.value % files.length] ?? "")
        : "";
    }
    default:
      return "";
  }
});

const sourceUrl = computed(() => toFileUrl(activePath.value));
const sourceFailed = ref(false);
const activeUrl = computed(() => sourceFailed.value ? "" : sourceUrl.value);
watch([sourceUrl, backgroundSource], () => {
  sourceFailed.value = false;
});

function handleSourceError(event: Event): void {
  const media = event.currentTarget as HTMLImageElement | HTMLVideoElement;
  if (media.isConnected && media.src === sourceUrl.value) {
    sourceFailed.value = true;
  }
}
const isVideoBackground = computed(
  () =>
    backgroundSource.value === "video" ||
    backgroundSource.value === "randomvideo" ||
    backgroundSource.value === "videogallery",
);
const isImageBackground = computed(
  () => activeUrl.value !== "" && !isVideoBackground.value,
);
const isRandomSource = computed(
  () =>
    backgroundSource.value === "randomimage" ||
    backgroundSource.value === "randomvideo",
);
const isGallerySource = computed(
  () =>
    backgroundSource.value === "imagegallery" ||
    backgroundSource.value === "videogallery",
);
const usesGeneratedBackground = computed(
  () => backgroundSource.value === "generated" || activeUrl.value === "",
);
const canShuffleSource = computed(() => {
  if (typeof globalThis.wallpaperRequestRandomFileForProperty !== "function")
    return false;
  return backgroundSource.value === "randomimage"
    ? randomImage.value !== ""
    : randomVideo.value !== "";
});
const canAdvanceGallery = computed(() => {
  const files =
    backgroundSource.value === "videogallery"
      ? videoGallery.value
      : imageGallery.value;
  return files.length > 1;
});

const hasMedia = computed(
  () => mediaTitle.value !== "" || mediaArtist.value !== "",
);
const mediaLinked = computed(() => mediaEnabled.value ?? hasMedia.value);

const wallpaperStyle = computed<CSSProperties>(() => ({
  "--wallpaper-bg": backgroundColor.value,
  "--wallpaper-accent": effectiveAccent.value,
  "--wallpaper-glow": effectiveGlow.value,
  "--media-text": mediaText.value || "#f8fafc",
  background: [
    `radial-gradient(circle at 20% 18%, ${effectiveAccent.value}38, transparent 38%)`,
    `radial-gradient(circle at 78% 72%, ${effectiveGlow.value}30, transparent 42%)`,
    `linear-gradient(145deg, ${backgroundColor.value}, #03050c 72%)`,
  ].join(", "),
}));
const mediaCardStyle = computed<CSSProperties>(() => ({
  "--card-primary": mediaPrimary.value || effectiveAccent.value,
  "--card-secondary": mediaSecondary.value || effectiveGlow.value,
  "--card-tertiary": mediaTertiary.value || backgroundColor.value,
  "--card-contrast": mediaHighContrast.value || "#ffffff",
}));

const randomFileRequests = { randomimages: 0, randomvideos: 0 };

function requestRandomFile(
  propertyName?: "randomimages" | "randomvideos",
): void {
  let target = propertyName;
  if (!target) {
    target = "randomimages";
    if (backgroundSource.value === "randomvideo") target = "randomvideos";
  }
  if (typeof globalThis.wallpaperRequestRandomFileForProperty !== "function")
    return;
  const directory = target === "randomimages"
    ? randomImageDirectory.value
    : randomVideoDirectory.value;
  if (!directory) return;
  const requestedProperty = target;
  const requestId = ++randomFileRequests[requestedProperty];
  globalThis.wallpaperRequestRandomFileForProperty(target, (name, filePath) => {
    if (name !== requestedProperty || requestId !== randomFileRequests[requestedProperty])
      return;
    if (name === "randomimages") randomImage.value = filePath;
    if (name === "randomvideos") randomVideo.value = filePath;
  });
}

function advanceGallery(): void {
  const files =
    backgroundSource.value === "videogallery"
      ? videoGallery.value
      : imageGallery.value;
  if (files.length > 1)
    galleryIndex.value = (galleryIndex.value + 1) % files.length;
  previousGalleryChange = performance.now();
}

function getDirectoryFilesTarget(propertyName: string) {
  if (propertyName === "imagegallery") return imageGallery;
  if (propertyName === "videogallery") return videoGallery;
  return undefined;
}

function updateDirectoryFiles(
  propertyName: string,
  changedFiles: string[],
): void {
  const target = getDirectoryFilesTarget(propertyName);
  if (!target) return;
  // The host sends files in folder order. Sorting opaque blob URLs shuffles them.
  const wasEmpty = target.value.length === 0;
  target.value = [...new Set([...target.value, ...changedFiles])];
  if (propertyName === backgroundSource.value) {
    galleryIndex.value %= Math.max(1, target.value.length);
    if (wasEmpty) previousGalleryChange = performance.now();
  }
}

function removeDirectoryFiles(
  propertyName: string,
  removedFiles: string[],
): void {
  const target = getDirectoryFilesTarget(propertyName);
  if (!target) return;
  const removed = new Set(removedFiles);
  target.value = target.value.filter((path) => !removed.has(path));
  if (propertyName === backgroundSource.value)
    galleryIndex.value %= Math.max(1, target.value.length);
}

/**
 * Particle placement is cosmetic and never used for security-sensitive work.
 */
function randomUnit(): number {
  return Math.random(); // NOSONAR
}

function ensureParticles(): void {
  const target = Math.max(0, Math.round(particleDensity.value));
  while (particles.length < target) {
    particles.push({
      x: randomUnit(),
      y: randomUnit(),
      radius: 0.45 + randomUnit() * 1.8,
      speed: 0.006 + randomUnit() * 0.016,
      drift: (randomUnit() - 0.5) * 0.012,
      phase: randomUnit() * Math.PI * 2,
    });
  }
  if (particles.length > target) particles.length = target;
}

function parseHex(color: string): [number, number, number] {
  const match = color.match(/^#([\da-f]{6})$/i);
  if (!match?.[1]) return [120, 160, 255];
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function ensurePrismContrast(color: RgbColor): RgbColor {
  const minimumLuminance = 170;
  const peak = Math.max(...color);
  const saturationScale = peak > 0 ? Math.max(1, 190 / peak) : 0;
  const saturated: RgbColor =
    peak > 0
      ? [
          Math.min(255, Math.round(color[0] * saturationScale)),
          Math.min(255, Math.round(color[1] * saturationScale)),
          Math.min(255, Math.round(color[2] * saturationScale)),
        ]
      : [minimumLuminance, minimumLuminance, minimumLuminance];
  const luminance =
    saturated[0] * 0.2126 +
    saturated[1] * 0.7152 +
    saturated[2] * 0.0722;
  if (luminance >= minimumLuminance) return saturated;

  const whiteMix = (minimumLuminance - luminance) / (255 - luminance);
  return saturated.map((channel) =>
    Math.round(channel + (255 - channel) * whiteMix),
  ) as RgbColor;
}

function resizeCanvas(): void {
  const element = canvas.value;
  if (!element) return;
  const rect = element.getBoundingClientRect();
  // Wallpaper Engine's High Performance setting already scales the viewport.
  element.width = Math.max(1, Math.round(rect.width));
  element.height = Math.max(1, Math.round(rect.height));
}

function getUiScale(width: number, height: number): number {
  return Math.min(4, Math.max(0.75, Math.min(width, height) / 1_080));
}

function processAudioFrame(
  data: ArrayLike<number>,
  time = performance.now(),
): void {
  const deltaSeconds =
    previousAudioCallbackTime === undefined
      ? undefined
      : Math.max(0, (time - previousAudioCallbackTime) / 1_000);
  previousAudioCallbackTime = time;
  audioAnalyzer.process(data, deltaSeconds);

  audioRmsVolume.value = audioAnalyzer.rmsVolume;
  audioDecayingPeakVolume.value = audioAnalyzer.decayingPeakVolume;
  audioBeat.value = audioAnalyzer.beat;
  audioBpm.value = Math.round(audioAnalyzer.bpm);

  if (visualStyle.value !== "bars" || audioAnalyzer.kick === 0) return;
  pendingPrismBurst = Math.max(
    pendingPrismBurst,
    Math.min(1, audioAnalyzer.kick * visualSensitivity.value),
  );
}

function clearPrismSparks(resetAnalyzer = false): void {
  prismSparks.length = 0;
  pendingPrismBurst = 0;
  if (!resetAnalyzer) return;
  audioAnalyzer.reset();
  previousAudioCallbackTime = undefined;
  rawAudio.fill(0);
  smoothedAudio.fill(0);
  audioRmsVolume.value = 0;
  audioDecayingPeakVolume.value = 0;
  audioBeat.value = 0;
  audioBpm.value = 0;
}

function createMediaIdentity(event: WallpaperMediaPropertiesEvent): string {
  return JSON.stringify([
    event.contentType,
    event.title.trim().toLowerCase(),
    event.artist.trim().toLowerCase(),
    event.subTitle?.trim().toLowerCase() ?? "",
    event.albumTitle?.trim().toLowerCase() ?? "",
  ]);
}

function sampleAudio(index: number, time: number): number {
  const real = Math.min(
    1,
    (smoothedAudio[index] ?? 0) * visualSensitivity.value,
  );
  const idle = 0.018 + Math.sin(time * 0.0018 + index * 0.34) * 0.008;
  return Math.max(real, idle);
}

function samplePrismBarLevel(index: number, time: number): number {
  const audioIndex = Math.round((index / (PRISM_BAR_COUNT - 1)) * 63);
  const mirrorIndex = 127 - audioIndex;
  return Math.sqrt(
    (sampleAudio(audioIndex, time) + sampleAudio(mirrorIndex, time)) / 2,
  );
}

function drawBarsVisualizer(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  accent: RgbColor,
  glow: RgbColor,
): void {
  const uiScale = getUiScale(width, height);
  const count = PRISM_BAR_COUNT;
  const floor = height * 0.92;
  const span = width * 0.72;
  const start = (width - span) / 2;
  const slot = span / count;
  for (let index = 0; index < count; index++) {
    const level = samplePrismBarLevel(index, time);
    const barHeight = 5 * uiScale + level * height * 0.19;
    const barWidth = Math.max(1, slot * 0.54);
    const x = start + index * slot;
    const y = floor - barHeight;
    const alpha = 0.52 + level * 0.45;
    const [r, g, b] = index % 2 === 0 ? accent : glow;
    context.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    context.fillRect(x, y, barWidth, barHeight);
    context.fillStyle = `rgba(255, 255, 255, ${0.16 + level * 0.22})`;
    context.fillRect(
      x,
      y,
      barWidth,
      Math.min(barHeight, Math.max(1, uiScale * 1.5)),
    );
  }
}

function spawnPrismSparks(
  width: number,
  height: number,
  time: number,
  intensity: number,
): void {
  const uiScale = getUiScale(width, height);
  const count = PRISM_BAR_COUNT;
  const floor = height * 0.92;
  const span = width * 0.72;
  const start = (width - span) / 2;
  const slot = span / count;
  const burstSize = Math.min(
    96 - prismSparks.length,
    Math.round(6 + intensity * 18),
  );

  for (let index = 0; index < burstSize; index++) {
    const barIndex = Math.floor(randomUnit() * count);
    const level = samplePrismBarLevel(barIndex, time);
    const barHeight = 5 * uiScale + level * height * 0.19;
    const direction = (barIndex / (count - 1) - 0.5) * 2;
    const life = 0.28 + randomUnit() * 0.42;

    prismSparks.push({
      x: start + (barIndex + 0.27) * slot,
      y: floor - barHeight,
      velocityX: (direction * 45 + (randomUnit() - 0.5) * 70) * uiScale,
      velocityY:
        -(80 + randomUnit() * 180) * (0.7 + intensity * 0.6) * uiScale,
      size: (1 + randomUnit() * 2.4) * uiScale,
      life,
      maxLife: life,
      colorIndex: randomUnit() < 0.5 ? 0 : 1,
    });
  }
}

function drawPrismSparks(
  context: CanvasRenderingContext2D,
  deltaSeconds: number,
  uiScale: number,
  accent: RgbColor,
  glow: RgbColor,
): void {
  const step = Math.min(0.05, Math.max(0, deltaSeconds));

  for (let index = prismSparks.length - 1; index >= 0; index--) {
    const spark = prismSparks[index];
    if (!spark) continue;
    spark.life -= step;
    if (spark.life <= 0) {
      const last = prismSparks.pop();
      if (last && index < prismSparks.length) prismSparks[index] = last;
      continue;
    }

    spark.x += spark.velocityX * step;
    spark.y += spark.velocityY * step;
    spark.velocityY += 180 * uiScale * step;

    const alpha = (spark.life / spark.maxLife) ** 2;
    const [r, g, b] = spark.colorIndex === 0 ? accent : glow;
    context.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    context.lineWidth = Math.max(uiScale * 0.75, spark.size * 0.45);
    context.beginPath();
    context.moveTo(
      spark.x - spark.velocityX * step * 1.8,
      spark.y - spark.velocityY * step * 1.8,
    );
    context.lineTo(spark.x, spark.y);
    context.stroke();

    if (alpha < 0.42) continue;
    const flare = spark.size * (0.8 + alpha * 1.7);
    context.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
    context.lineWidth = Math.max(uiScale * 0.5, spark.size * 0.3);
    context.beginPath();
    context.moveTo(spark.x - flare, spark.y);
    context.lineTo(spark.x + flare, spark.y);
    context.moveTo(spark.x, spark.y - flare);
    context.lineTo(spark.x, spark.y + flare);
    context.stroke();
  }
}

function drawWaveVisualizer(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  accent: RgbColor,
  glow: RgbColor,
): void {
  const uiScale = getUiScale(width, height);
  const floor = height * 0.88;
  const gradient = context.createLinearGradient(
    width * 0.12,
    0,
    width * 0.88,
    0,
  );
  gradient.addColorStop(0, `rgba(${glow.join(",")}, 0)`);
  gradient.addColorStop(0.22, `rgba(${glow.join(",")}, 0.58)`);
  gradient.addColorStop(0.72, `rgba(${accent.join(",")}, 0.72)`);
  gradient.addColorStop(1, `rgba(${accent.join(",")}, 0)`);
  context.strokeStyle = gradient;
  context.lineWidth = 1.5 * uiScale;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  let previousX = 0;
  let previousY = floor;
  for (let index = 0; index <= 96; index++) {
    const ratio = index / 96;
    const audioIndex = Math.min(63, Math.floor(ratio * 64));
    let level = 0;
    for (let offset = -2; offset <= 2; offset++) {
      const band = Math.max(0, Math.min(63, audioIndex + offset));
      level +=
        (sampleAudio(band, time) + sampleAudio(127 - band, time)) / 10;
    }
    const x = ratio * width;
    const y =
      floor -
      Math.sin(ratio * Math.PI * 7 + time * 0.0014) *
        (5 * uiScale + level * height * 0.085);
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.quadraticCurveTo(
        previousX,
        previousY,
        (previousX + x) / 2,
        (previousY + y) / 2,
      );
    }
    previousX = x;
    previousY = y;
  }
  context.lineTo(width, previousY);
  context.stroke();
}

function drawRingVisualizer(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  accent: RgbColor,
  glow: RgbColor,
): void {
  const uiScale = getUiScale(width, height);
  const centerX = width * 0.5;
  const centerY = height * 0.46;
  const radius = Math.min(width, height) * 0.2;
  for (let index = 0; index < 72; index++) {
    const angle = (index / 72) * Math.PI * 2 - Math.PI / 2;
    const audioIndex = Math.min(127, Math.floor((index / 72) * 128));
    const level = Math.sqrt(sampleAudio(audioIndex, time));
    const extension = 3 * uiScale + level * Math.min(width, height) * 0.055;
    const [r, g, b] = index < 36 ? accent : glow;
    context.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.25 + level * 0.65})`;
    context.lineWidth = 1.5 * uiScale;
    context.beginPath();
    context.moveTo(
      centerX + Math.cos(angle) * radius,
      centerY + Math.sin(angle) * radius,
    );
    context.lineTo(
      centerX + Math.cos(angle) * (radius + extension),
      centerY + Math.sin(angle) * (radius + extension),
    );
    context.stroke();
  }
}

function drawVisualizer(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  accent: RgbColor,
  glow: RgbColor,
): void {
  if (visualStyle.value === "off") return;
  context.lineCap = "round";
  context.globalCompositeOperation = "lighter";
  if (visualStyle.value === "bars") {
    drawBarsVisualizer(context, width, height, time, accent, glow);
    return;
  }
  if (visualStyle.value === "wave") {
    drawWaveVisualizer(context, width, height, time, accent, glow);
    return;
  }
  drawRingVisualizer(context, width, height, time, accent, glow);
}

function smoothAudioFrame(): void {
  // The host stops callbacks entirely when audio recording is turned off.
  if (previousAudioCallbackTime !== undefined && performance.now() - previousAudioCallbackTime > 500) {
    clearPrismSparks(true);
  }
  for (let index = 0; index < 128; index++) {
    const current = smoothedAudio[index] ?? 0;
    smoothedAudio[index] = current + ((rawAudio[index] ?? 0) - current) * 0.18;
  }
}

function drawSceneParticles(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  deltaSeconds: number,
  accent: RgbColor,
  glow: RgbColor,
): void {
  const uiScale = getUiScale(width, height);
  const bass = sampleAudio(4, time) + sampleAudio(68, time);
  context.globalCompositeOperation = "lighter";
  for (const particle of particles) {
    particle.y -= particle.speed * animationSpeed.value * deltaSeconds;
    particle.x +=
      (particle.drift + Math.sin(time * 0.00035 + particle.phase) * 0.004) *
      animationSpeed.value *
      deltaSeconds;
    if (particle.y < -0.03) {
      particle.y = 1.03;
      particle.x = randomUnit();
    }
    if (particle.x < -0.03) particle.x = 1.03;
    if (particle.x > 1.03) particle.x = -0.03;
    const pulse =
      0.65 + Math.sin(time * 0.001 + particle.phase) * 0.2 + bass * 0.18;
    const [r, g, b] = particle.phase > Math.PI ? accent : glow;
    context.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.max(0.08, pulse * 0.34)})`;
    context.beginPath();
    context.arc(
      particle.x * width,
      particle.y * height,
      particle.radius * uiScale * (1 + bass * 0.22),
      0,
      Math.PI * 2,
    );
    context.fill();
  }
}

function drawPrismEffects(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  deltaSeconds: number,
  accent: RgbColor,
  glow: RgbColor,
): void {
  const uiScale = getUiScale(width, height);
  if (visualStyle.value === "bars") {
    if (pendingPrismBurst > 0) {
      spawnPrismSparks(width, height, time, pendingPrismBurst);
      pendingPrismBurst = 0;
    }
    drawPrismSparks(context, deltaSeconds, uiScale, accent, glow);
    return;
  }
  if (prismSparks.length > 0 || pendingPrismBurst > 0) clearPrismSparks();
}

function drawScene(time: number, deltaSeconds: number): void {
  const element = canvas.value;
  if (!element) return;
  const context = element.getContext("2d");
  if (!context) return;
  const { width, height } = element;
  context.clearRect(0, 0, width, height);

  smoothAudioFrame();
  ensureParticles();

  const accent = parseHex(effectiveAccent.value);
  const glow = parseHex(effectiveGlow.value);
  const visualAccent =
    visualStyle.value === "bars" ? ensurePrismContrast(accent) : accent;
  const visualGlow =
    visualStyle.value === "bars" ? ensurePrismContrast(glow) : glow;
  drawSceneParticles(
    context,
    width,
    height,
    time,
    deltaSeconds,
    accent,
    glow,
  );
  drawVisualizer(context, width, height, time, visualAccent, visualGlow);
  drawPrismEffects(
    context,
    width,
    height,
    time,
    deltaSeconds,
    visualAccent,
    visualGlow,
  );
  context.globalCompositeOperation = "source-over";
}

function resetFpsMeasurement(time = performance.now()): void {
  if (!showDebugInfo) return;
  fpsSampleStart = time;
  renderedFrames = 0;
  measuredFps.value = 0;
  lastFrameDelta.value = 0;
}

function renderAnimationFrame(deltaSeconds: number): void {
  const time = performance.now();
  if (showDebugInfo) {
    lastFrameDelta.value = deltaSeconds;
    renderedFrames += 1;

    const sampleDuration = time - fpsSampleStart;
    if (sampleDuration >= 1_000) {
      measuredFps.value = Math.round((renderedFrames * 1_000) / sampleDuration);
      fpsSampleStart = time;
      renderedFrames = 0;
    }
  }

  drawScene(time, deltaSeconds);
  if (
    isGallerySource.value &&
    time - previousGalleryChange >= galleryInterval.value * 1_000
  ) {
    advanceGallery();
  }
}

const animationLoop = createFpsLimiter(renderAnimationFrame);
animationLoop.setLimit(fpsLimit.value);

function startAnimation(force = false): void {
  if (paused.value || (animationRunning && !force)) return;
  animationRunning = true;
  previousGalleryChange = performance.now();
  resetFpsMeasurement(previousGalleryChange);
  animationLoop.start();
}

function stopAnimation(): void {
  if (!animationRunning) return;
  animationLoop.stop();
  animationRunning = false;
  resetFpsMeasurement();
}

function startClock(): void {
  clearInterval(clockTimer);
  now.value = new Date();
  clockTimer = globalThis.setInterval(() => {
    now.value = new Date();
  }, 1000);
}

function stopClock(): void {
  clearInterval(clockTimer);
  clockTimer = undefined;
}

function resumeWallpaper(): void {
  if (paused.value) return;
  resizeCanvas();
  startAnimation(true);
  startClock();
  backgroundVideo.value?.play().catch(() => undefined);
}

function handleVisibilityChange(): void {
  if (document.visibilityState === "visible") resumeWallpaper();
}

// Scrolling the docs back into view must respect a pause set in WE Devtools.
if (import.meta.env.MODE === "playground") {
  const onPreviewPause = (event: Event) => {
    previewPaused.value = (event as CustomEvent<boolean>).detail;
  };
  document.addEventListener("aether:pause", onPreviewPause);
  onBeforeUnmount(() => document.removeEventListener("aether:pause", onPreviewPause));
}

watch(paused, (value) => {
  if (value) {
    clearPrismSparks(true);
    stopAnimation();
    stopClock();
    backgroundVideo.value?.pause();
    return;
  }
  resumeWallpaper();
}, { flush: "sync" });

function applyColorAndMotionProperties(values: PropertyUpdate): void {
  if (values.backgroundcolor) {
    backgroundColor.value = wallpaperColorToHex(values.backgroundcolor.value);
  }
  if (values.accentcolor) {
    accentColor.value = wallpaperColorToHex(values.accentcolor.value);
  }
  if (values.glowcolor) {
    glowColor.value = wallpaperColorToHex(values.glowcolor.value);
  }
  if (values.animationspeed) {
    animationSpeed.value = values.animationspeed.value;
  }
  if (values.particledensity) {
    particleDensity.value = values.particledensity.value;
  }
  if (values.visualsensitivity) {
    visualSensitivity.value = values.visualsensitivity.value;
  }
  if (values.visualstyle) {
    visualStyle.value = values.visualstyle.value as VisualStyle;
    if (visualStyle.value !== "bars") clearPrismSparks();
  }
}

function applyOverlayProperties(values: PropertyUpdate): void {
  if (values.showclock) showClock.value = values.showclock.value;
  if (values.clockformat) {
    clockFormat.value = values.clockformat.value as ClockFormat;
  }
  if (values.showseconds) showSeconds.value = values.showseconds.value;
  if (values.showmedia) showMedia.value = values.showmedia.value;
  if (values.usemediacolors) {
    useMediaColors.value = values.usemediacolors.value;
  }
}

function applyBackgroundProperties(values: PropertyUpdate): void {
  if (values.customimage) customImage.value = values.customimage.value;
  if (values.customvideo) customVideo.value = values.customvideo.value;
  if (values.galleryinterval) {
    galleryInterval.value = values.galleryinterval.value;
  }

  if (values.randomimages) {
    randomFileRequests.randomimages++;
    randomImageDirectory.value = values.randomimages.value;
    randomImage.value = "";
  }
  // The host can deliver fetchall entries before the folder property. File
  // callbacks own membership, including incremental refreshes of the same path.
  if (values.imagegallery?.value === "") {
    imageGallery.value = [];
    if (backgroundSource.value === "imagegallery") galleryIndex.value = 0;
  }
  if (values.randomvideos) {
    randomFileRequests.randomvideos++;
    randomVideoDirectory.value = values.randomvideos.value;
    randomVideo.value = "";
  }
  if (values.videogallery?.value === "") {
    videoGallery.value = [];
    if (backgroundSource.value === "videogallery") galleryIndex.value = 0;
  }
  if (values.backgroundsource) {
    backgroundSource.value = values.backgroundsource.value as BackgroundSource;
    galleryIndex.value = 0;
    previousGalleryChange = performance.now();
  }
}

function refreshRandomBackground(values: PropertyUpdate): void {
  if (
    (values.randomimages || values.backgroundsource) &&
    backgroundSource.value === "randomimage" &&
    randomImageDirectory.value
  ) {
    requestRandomFile("randomimages");
  }
  if (
    (values.randomvideos || values.backgroundsource) &&
    backgroundSource.value === "randomvideo" &&
    randomVideoDirectory.value
  ) {
    requestRandomFile("randomvideos");
  }
}

function applyUserPropertyUpdate(values: PropertyUpdate): void {
  applyColorAndMotionProperties(values);
  applyOverlayProperties(values);
  applyBackgroundProperties(values);
  refreshRandomBackground(values);
}

// Register host listeners immediately. Wallpaper Engine may deliver startup
// events before mounted hooks and only sends changed properties thereafter.
if (typeof globalThis.wallpaperRegisterAudioListener === "function") {
  globalThis.wallpaperRegisterAudioListener((data) => {
    if (paused.value) return;
    processAudioFrame(data);
    for (let index = 0; index < 128; index++) {
      const sample = data[index] ?? 0;
      rawAudio[index] = Number.isFinite(sample)
        ? Math.max(0, Math.min(1, sample))
        : 0;
    }
  });
}

globalThis.wallpaperPropertyListener = {
  applyUserProperties(rawProperties) {
    applyUserPropertyUpdate(rawProperties);
  },
  applyGeneralProperties(values) {
    if (values.fps === undefined) return;
    fpsLimit.value = Math.max(0, values.fps);
    animationLoop.setLimit(fpsLimit.value);
    resetFpsMeasurement();
  },
  setPaused(value) {
    hostPaused.value = value;
  },
  userDirectoryFilesAddedOrChanged: updateDirectoryFiles,
  userDirectoryFilesRemoved: removeDirectoryFiles,
} satisfies WallpaperPropertyListenerOf<typeof properties>;

function clearMediaArtwork(): void {
  mediaThumbnail.value = "";
  mediaPrimary.value = "";
  mediaSecondary.value = "";
  mediaTertiary.value = "";
  mediaText.value = "";
  mediaHighContrast.value = "";
}

if (typeof globalThis.wallpaperRegisterMediaStatusListener === "function") {
  globalThis.wallpaperRegisterMediaStatusListener((event) => {
    const statusChanged = mediaEnabled.value !== event.enabled;
    mediaEnabled.value = event.enabled;
    if (statusChanged) {
      mediaIdentity = undefined;
      clearPrismSparks(true);
    }
    if (event.enabled) return;
    mediaTitle.value = "";
    mediaArtist.value = "";
    mediaSubtitle.value = "";
    mediaAlbum.value = "";
    mediaAlbumArtist.value = "";
    mediaGenres.value = "";
    clearMediaArtwork();
    timelinePosition.value = 0;
    timelineDuration.value = 0;
    playbackState.value =
      globalThis.wallpaperMediaIntegration?.PLAYBACK_STOPPED;
  });
}

if (typeof globalThis.wallpaperRegisterMediaPropertiesListener === "function") {
  globalThis.wallpaperRegisterMediaPropertiesListener((event) => {
    const nextMediaIdentity = createMediaIdentity(event);
    if (
      mediaIdentity !== undefined
      && mediaIdentity !== nextMediaIdentity
    ) {
      clearPrismSparks(true);
    }
    mediaIdentity = nextMediaIdentity;
    mediaTitle.value = event.title ?? "";
    mediaArtist.value = event.artist ?? "";
    mediaSubtitle.value = event.subTitle ?? "";
    mediaAlbum.value = event.albumTitle ?? "";
    mediaAlbumArtist.value = event.albumArtist ?? "";
    mediaGenres.value = event.genres ?? "";
    mediaContentType.value = event.contentType;
  });
}

if (typeof globalThis.wallpaperRegisterMediaThumbnailListener === "function") {
  globalThis.wallpaperRegisterMediaThumbnailListener((event) => {
    if (!event.thumbnail || event.thumbnail.endsWith(",")) {
      clearMediaArtwork();
      return;
    }
    mediaThumbnail.value = event.thumbnail;
    mediaPrimary.value = event.primaryColor ?? "";
    mediaSecondary.value = event.secondaryColor ?? "";
    mediaTertiary.value = event.tertiaryColor ?? "";
    mediaText.value = event.textColor ?? "";
    mediaHighContrast.value = event.highContrastColor ?? "";
  });
}

if (typeof globalThis.wallpaperRegisterMediaPlaybackListener === "function") {
  globalThis.wallpaperRegisterMediaPlaybackListener((event) => {
    playbackState.value = event.state;
  });
}

if (typeof globalThis.wallpaperRegisterMediaTimelineListener === "function") {
  globalThis.wallpaperRegisterMediaTimelineListener((event) => {
    timelinePosition.value = Math.max(0, event.position ?? 0);
    timelineDuration.value = Math.max(0, event.duration ?? 0);
  });
}

watch([activeUrl, isVideoBackground, paused], async () => {
  await nextTick();
  const video = backgroundVideo.value;
  if (!video) return;
  if (paused.value) video.pause();
  else await video.play().catch(() => undefined);
});

watch(particleDensity, ensureParticles);

onMounted(() => {
  ensureParticles();
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("focus", resumeWallpaper);
  window.addEventListener("pageshow", resumeWallpaper);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  if (!paused.value) {
    startClock();
    startAnimation();
  }
});

onBeforeUnmount(() => {
  stopAnimation();
  stopClock();
  window.removeEventListener("resize", resizeCanvas);
  window.removeEventListener("focus", resumeWallpaper);
  window.removeEventListener("pageshow", resumeWallpaper);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});
</script>

<template>
  <div class="wallpaper" :style="wallpaperStyle">
    <GeneratedShaderBackground
      v-if="usesGeneratedBackground"
      :background="backgroundColor"
      :accent="effectiveAccent"
      :glow="effectiveGlow"
      :base-accent="accentColor"
      :base-glow="glowColor"
      :analyzer="audioAnalyzer"
      :sensitivity="visualSensitivity"
      :animation-speed="animationSpeed"
      :paused="paused"
      :fps-limit="fpsLimit"
    />
    <img
      v-if="isImageBackground"
      :key="activeUrl"
      class="source-layer source-image"
      :src="activeUrl"
      alt=""
      draggable="false"
      aria-hidden="true"
      @error="handleSourceError"
    />
    <video
      v-if="isVideoBackground && activeUrl"
      ref="backgroundVideo"
      :key="activeUrl"
      class="source-layer source-video"
      :src="activeUrl"
      muted
      loop
      :autoplay="!paused"
      playsinline
      inert
      aria-hidden="true"
      @error="handleSourceError"
    />
    <p v-if="showDebugInfo && sourceFailed" class="source-error system-pill" role="status">
      Couldn’t load the background. Choose another file or check its format.
    </p>
    <div
      class="source-scrim"
      :class="{ 'is-generated': usesGeneratedBackground }"
    />
    <template v-if="!usesGeneratedBackground">
      <div class="aurora aurora-a" />
      <div class="aurora aurora-b" />
    </template>
    <div class="grain" />
    <canvas ref="canvas" class="ambient-canvas" inert aria-hidden="true">
      Decorative audio visualization.
    </canvas>

    <SystemHeader
      :show-debug-info="showDebugInfo"
      :media-linked="mediaLinked"
      :fps-limit="fpsLimit"
      :measured-fps="measuredFps"
      :last-frame-delta="lastFrameDelta"
      :audio-rms-volume="audioRmsVolume"
      :audio-decaying-peak-volume="audioDecayingPeakVolume"
      :audio-beat="audioBeat"
      :audio-bpm="audioBpm"
    />

    <main class="stage">
      <ClockPanel
        :show="showClock"
        :now="now"
        :format="clockFormat"
        :show-seconds="showSeconds"
      />
      <MediaPanel
        :show="showMedia"
        :card-style="mediaCardStyle"
        :title="mediaTitle"
        :artist="mediaArtist"
        :subtitle="mediaSubtitle"
        :album="mediaAlbum"
        :album-artist="mediaAlbumArtist"
        :genres="mediaGenres"
        :content-type="mediaContentType"
        :thumbnail="mediaThumbnail"
        :playback-state="playbackState"
        :timeline-position="timelinePosition"
        :timeline-duration="timelineDuration"
        :bpm="audioBpm"
      />
    </main>

    <SourceFooter
      v-if="isRandomSource || isGallerySource"
      :class="{ 'is-preview': showDebugInfo }"
      :random-source="isRandomSource"
      :gallery-source="isGallerySource"
      :can-shuffle="canShuffleSource"
      :can-advance="canAdvanceGallery"
      @shuffle="requestRandomFile()"
      @advance="advanceGallery"
    />
  </div>
</template>
