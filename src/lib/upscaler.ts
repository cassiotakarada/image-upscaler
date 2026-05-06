import Upscaler from 'upscaler';
import * as tf from '@tensorflow/tfjs';
import type { ScaleFactor, ModelQuality, PatchSize } from '../types';

type UpscalerInstance = InstanceType<typeof Upscaler>;
type CacheKey = `${ScaleFactor}-${ModelQuality}`;

const webglCache = new Map<CacheKey, UpscalerInstance>();
const cpuCache   = new Map<CacheKey, UpscalerInstance>();

function activeCache(): Map<CacheKey, UpscalerInstance> {
  return tf.getBackend() === 'cpu' ? cpuCache : webglCache;
}

async function getModelDefinition(scale: ScaleFactor, quality: ModelQuality) {
  switch (quality) {
    case 'slim':
      switch (scale) {
        case 2: return (await import('@upscalerjs/esrgan-slim/2x')).default;
        case 3: return (await import('@upscalerjs/esrgan-slim/3x')).default;
        case 4: return (await import('@upscalerjs/esrgan-slim/4x')).default;
      }
      break;
    case 'medium':
      switch (scale) {
        case 2: return (await import('@upscalerjs/esrgan-medium/2x')).default;
        case 3: return (await import('@upscalerjs/esrgan-medium/3x')).default;
        case 4: return (await import('@upscalerjs/esrgan-medium/4x')).default;
      }
      break;
    case 'thick':
      switch (scale) {
        case 2: return (await import('@upscalerjs/esrgan-thick/2x')).default;
        case 3: return (await import('@upscalerjs/esrgan-thick/3x')).default;
        case 4: return (await import('@upscalerjs/esrgan-thick/4x')).default;
      }
      break;
  }
}

async function getUpscalerInstance(
  scale: ScaleFactor,
  quality: ModelQuality,
  onModelLoading?: () => void,
): Promise<UpscalerInstance> {
  const key: CacheKey = `${scale}-${quality}`;
  const cache = activeCache();
  const hit = cache.get(key);
  if (hit) return hit;

  onModelLoading?.();

  const model = await getModelDefinition(scale, quality);
  const instance = new Upscaler({ model });
  await instance.ready;

  cache.set(key, instance);
  return instance;
}

function isShaderError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('shader') ||
    msg.includes('link') ||
    msg.includes('webgl') ||
    msg.includes('program')
  );
}

async function switchToCpu(): Promise<void> {
  await tf.setBackend('cpu');
  await tf.ready();
}

function stretchContrast(image: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;

  let lo = 255, hi = 0;
  for (let i = 0; i < d.length; i += 4) {
    const v = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }

  const range = hi - lo || 1;
  for (let i = 0; i < d.length; i += 4) {
    d[i]     = Math.round(((d[i]     - lo) / range) * 255);
    d[i + 1] = Math.round(((d[i + 1] - lo) / range) * 255);
    d[i + 2] = Math.round(((d[i + 2] - lo) / range) * 255);
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

function applyUnsharpMask(tensor: tf.Tensor3D, strength: number): tf.Tensor3D {
  return tf.tidy(() => {
    const channels = tensor.shape[2];
    const g = [1, 2, 1, 2, 4, 2, 1, 2, 1].map((v) => v / 16);
    const filterData: number[] = [];
    for (let h = 0; h < 3; h++) {
      for (let w = 0; w < 3; w++) {
        for (let c = 0; c < channels; c++) {
          filterData.push(g[h * 3 + w]);
        }
      }
    }
    const filter  = tf.tensor4d(filterData, [3, 3, channels, 1]);
    const batch   = tensor.expandDims(0) as tf.Tensor4D;
    const blurred = (
      tf.depthwiseConv2d(batch, filter, 1, 'same') as tf.Tensor4D
    ).squeeze([0]) as tf.Tensor3D;

    const detail    = tf.sub(tensor, blurred);
    const sharpened = tf.add(tensor, tf.mul(detail, strength));
    return sharpened.clipByValue(0, 255) as tf.Tensor3D;
  });
}

async function tensorToDataUrl(tensor: tf.Tensor3D): Promise<string> {
  const [height, width] = tensor.shape;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const normalized = tf.div(tensor, 255) as tf.Tensor3D;
  try {
    await tf.browser.toPixels(normalized, canvas);
  } finally {
    normalized.dispose();
  }

  return canvas.toDataURL('image/png');
}

export interface UpscaleOptions {
  scale: ScaleFactor;
  quality: ModelQuality;
  sharpen: number;
  contrastStretch: boolean;
  patchSize: PatchSize;
  onModelLoading?: () => void;
  onProgress?: (amount: number) => void;
  onCpuFallback?: () => void;
}

export async function upscaleImage(
  image: HTMLImageElement,
  { scale, quality, sharpen, contrastStretch, patchSize, onModelLoading, onProgress, onCpuFallback }: UpscaleOptions,
): Promise<string> {
  const progressOpts = onProgress
    ? { progress: (amount: number) => onProgress(amount) }
    : {};

  const patchOpts = patchSize !== null
    ? { patchSize, padding: 2, awaitNextFrame: true }
    : {};

  const input: HTMLImageElement | HTMLCanvasElement = contrastStretch
    ? stretchContrast(image)
    : image;

  let upscaler = await getUpscalerInstance(scale, quality, onModelLoading);

  let tensor: tf.Tensor3D;
  try {
    tensor = await upscaler.upscale(input, { output: 'tensor', ...progressOpts, ...patchOpts });
  } catch (err) {
    if (!isShaderError(err)) throw err;

    onCpuFallback?.();
    await switchToCpu();

    upscaler = await getUpscalerInstance(scale, quality, onModelLoading);
    tensor = await upscaler.upscale(input, { output: 'tensor', ...progressOpts, ...patchOpts });
  }

  try {
    if (sharpen > 0) {
      const sharpened = applyUnsharpMask(tensor, sharpen);
      tensor.dispose();
      tensor = sharpened;
    }
    return await tensorToDataUrl(tensor);
  } finally {
    tensor.dispose();
  }
}
