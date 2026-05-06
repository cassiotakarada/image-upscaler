export type ScaleFactor = 2 | 3 | 4;

export type ModelQuality = 'slim' | 'medium' | 'thick';

export interface ModelQualityInfo {
  label: string;
  description: string;
}

export const MODEL_QUALITY_INFO: Record<ModelQuality, ModelQualityInfo> = {
  slim:   { label: 'Fastest', description: 'Quick inference, softer upscale — good for previews (~5 MB)'               },
  medium: { label: 'Balanced', description: 'Better edge and texture recovery, moderate speed (~15 MB)'                 },
  thick:  { label: 'Thick',   description: 'Sharpest result, heaviest model — may need CPU fallback (~40 MB)'           },
};

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface UpscaleResult {
  src: string;
  dimensions: ImageDimensions;
  elapsedMs: number;
}

export type UpscaleStatus =
  | { kind: 'idle' }
  | { kind: 'loading-model' }
  | { kind: 'processing' }
  | { kind: 'done'; result: UpscaleResult }
  | { kind: 'error'; message: string };

export const MAX_DIMENSION = 1024;

export type PatchSize = null | 32 | 64 | 128;

export const PATCH_SIZE_OPTIONS: { value: PatchSize; label: string; description: string }[] = [
  { value: 32,   label: '32 px tiles',  description: 'Many small patches — never freezes, slowest overall'         },
  { value: 64,   label: '64 px tiles',  description: 'Splits image into ~20 patches — browser stays responsive'   },
  { value: 128,  label: '128 px tiles', description: 'Fewer patches, slightly faster — may stutter briefly'        },
  { value: null, label: 'Full image',   description: 'Single inference pass — fastest but browser will freeze'     },
];
