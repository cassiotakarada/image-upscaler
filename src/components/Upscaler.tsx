import {
  useState,
  useCallback,
  useRef,
  type ChangeEvent,
} from 'react';
import type { ScaleFactor, ModelQuality, PatchSize, UpscaleStatus, ImageDimensions } from '../types';
import { MAX_DIMENSION, MODEL_QUALITY_INFO, PATCH_SIZE_OPTIONS } from '../types';
import { upscaleImage } from '../lib/upscaler';
import ImagePanel from './ImagePanel';
import styles from './Upscaler.module.css';

interface OriginalImage {
  src: string;
  dimensions: ImageDimensions;
  element: HTMLImageElement;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
}

export default function UpscalerPanel() {
  const [original, setOriginal] = useState<OriginalImage | null>(null);
  const [scale, setScale] = useState<ScaleFactor>(2);
  const [quality, setQuality] = useState<ModelQuality>('medium');
  const [sharpen, setSharpen] = useState<number>(0.8);
  const [contrastStretch, setContrastStretch] = useState(false);
  const [patchSize, setPatchSize] = useState<PatchSize>(32);
  const [status, setStatus] = useState<UpscaleStatus>({ kind: 'idle' });
  const [progress, setProgress] = useState<number>(0);
  const [cpuFallback, setCpuFallback] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadOriginal = useCallback(async (src: string) => {
    try {
      const img = await loadImage(src);
      if (img.naturalWidth > MAX_DIMENSION || img.naturalHeight > MAX_DIMENSION) {
        setStatus({ kind: 'error', message: `Image exceeds ${MAX_DIMENSION}×${MAX_DIMENSION} px.` });
        return;
      }
      setOriginal({ src, dimensions: { width: img.naturalWidth, height: img.naturalHeight }, element: img });
      setStatus({ kind: 'idle' });
    } catch (err) {
      console.error(err);
      setStatus({ kind: 'error', message: 'Could not load the image.' });
    }
  }, []);

  const handleFileChange = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadOriginal(await readFileAsDataUrl(file));
    e.target.value = '';
  }, [loadOriginal]);

  const handleUpscale = useCallback(async () => {
    if (!original) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setProgress(0);
    setCpuFallback(false);
    const start = performance.now();

    try {
      const result = await upscaleImage(original.element, {
        scale, quality, sharpen, contrastStretch, patchSize,
        onModelLoading: () => setStatus({ kind: 'loading-model' }),
        onProgress: (amount) => { setStatus({ kind: 'processing' }); setProgress(Math.round(amount * 100)); },
        onCpuFallback: () => { setCpuFallback(true); setStatus({ kind: 'loading-model' }); },
      });

      if (controller.signal.aborted) return;
      const img = await loadImage(result);
      setStatus({ kind: 'done', result: { src: result, dimensions: { width: img.naturalWidth, height: img.naturalHeight }, elapsedMs: performance.now() - start } });
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error('Upscaling failed:', err);
      setStatus({ kind: 'error', message: err instanceof Error ? `Upscaling failed: ${err.message}` : 'Upscaling failed. See console for details.' });
    }
  }, [original, scale, quality, sharpen, contrastStretch, patchSize]);

  const handleDownload = useCallback(() => {
    if (status.kind !== 'done') return;
    const a = document.createElement('a');
    a.href = status.result.src;
    a.download = `upscaled-${quality}-${scale}x.png`;
    a.click();
  }, [status, scale, quality]);

  const isProcessing = status.kind === 'loading-model' || status.kind === 'processing';
  const currentPatchOption = PATCH_SIZE_OPTIONS.find((o) => o.value === patchSize);

  return (
    <div className={styles.container}>

      <aside className={styles.sidebar}>

        <div className={styles.section}>
          <label className={styles.fileLabel} htmlFor="file-input">
            Upload image
          </label>
          <input id="file-input" type="file" accept="image/png,image/jpeg"
            onChange={handleFileChange} className={styles.fileInput} disabled={isProcessing} />
        </div>

        <div className={styles.section}>
          <span className={styles.sectionLabel}>Scale</span>
          <div className={styles.scaleToggle}>
            {([2, 3, 4] as ScaleFactor[]).map((s) => (
              <button
                key={s}
                className={`${styles.scaleBtn} ${scale === s ? styles.scaleBtnActive : ''}`}
                onClick={() => setScale(s)}
                disabled={isProcessing}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className={styles.section}>
          <span className={styles.sectionLabel}>Model</span>
          <select id="quality-select" className={styles.select} value={quality}
            onChange={(e) => setQuality(e.target.value as ModelQuality)} disabled={isProcessing}>
            {(Object.keys(MODEL_QUALITY_INFO) as ModelQuality[]).map((q) => (
              <option key={q} value={q}>{MODEL_QUALITY_INFO[q].label}</option>
            ))}
          </select>
          <span className={styles.hint}>{MODEL_QUALITY_INFO[quality].description}</span>
        </div>

        <div className={styles.section}>
          <span className={styles.sectionLabel}>Tiling</span>
          <select id="patch-select" className={styles.select}
            value={patchSize ?? 'full'}
            onChange={(e) => { const v = e.target.value; setPatchSize(v === 'full' ? null : Number(v) as PatchSize); }}
            disabled={isProcessing}>
            {PATCH_SIZE_OPTIONS.map((o) => (
              <option key={String(o.value)} value={o.value ?? 'full'}>{o.label}</option>
            ))}
          </select>
          <span className={styles.hint}>{currentPatchOption?.description}</span>
        </div>

        <div className={styles.section}>
          <span className={styles.sectionLabel}>Sharpen</span>
          <div className={styles.sliderRow}>
            <input id="sharpen-range" type="range" min="0" max="2" step="0.1"
              value={sharpen} onChange={(e) => setSharpen(Number(e.target.value))}
              disabled={isProcessing} className={styles.slider} />
            <span className={styles.sliderValue}>{sharpen === 0 ? 'off' : sharpen.toFixed(1)}</span>
          </div>
        </div>

        <div className={styles.section}>
          <label className={styles.checkRow} htmlFor="contrast-stretch">
            <input id="contrast-stretch" type="checkbox" checked={contrastStretch}
              onChange={(e) => setContrastStretch(e.target.checked)}
              disabled={isProcessing} className={styles.checkbox} />
            <span className={styles.checkText}>Stretch contrast</span>
          </label>
          <span className={styles.hint}>X-ray pre-processing</span>
        </div>

        <div className={styles.sidebarFooter}>
          <button className={styles.upscaleBtn} onClick={() => void handleUpscale()}
            disabled={!original || isProcessing}>
            {isProcessing ? 'Processing…' : 'Upscale'}
          </button>

          {status.kind === 'done' && (
            <button className={styles.downloadBtn} onClick={handleDownload}>
              Download result
            </button>
          )}

          <div className={styles.statusBar}>
            {status.kind === 'idle' && !original && (
              <span className={styles.statusIdle}>Upload an image to get started.</span>
            )}
            {status.kind === 'idle' && original && (
              <span className={styles.statusIdle}>Ready — press Upscale to run.</span>
            )}
            {status.kind === 'loading-model' && (
              <span className={styles.statusInfo}>
                <span className={styles.spinner} aria-hidden="true" />
                {cpuFallback ? 'WebGL failed — retrying on CPU…' : 'Loading model…'}
              </span>
            )}
            {status.kind === 'processing' && (
              <span className={styles.statusInfo}>
                <span className={styles.spinner} aria-hidden="true" />
                {cpuFallback ? `CPU — ${progress}%` : `Processing… ${progress}%`}
              </span>
            )}
            {status.kind === 'done' && (
              <span className={styles.statusSuccess}>
                Done in {formatMs(status.result.elapsedMs)}{cpuFallback ? ' · CPU' : ''}
              </span>
            )}
            {status.kind === 'error' && (
              <span className={styles.statusError}>{status.message}</span>
            )}
          </div>
        </div>
      </aside>

      <div className={styles.workspace}>
        <div className={styles.panels}>
          <ImagePanel label="Original" src={original?.src ?? null} dimensions={original?.dimensions ?? null} />
          <ImagePanel label="Upscaled"
            src={status.kind === 'done' ? status.result.src : null}
            dimensions={status.kind === 'done' ? status.result.dimensions : null} />
        </div>
      </div>

    </div>
  );
}
