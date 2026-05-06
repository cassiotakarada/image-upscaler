# Image Upscaler

Browser-only AI image super-resolution. No image leaves your device.

## Requirements

- [Node.js](https://nodejs.org) 18 or later
- npm 9 or later (comes with Node.js)

## Running locally

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev
```

Open **http://localhost:5173** in your browser.

## Building for production

```bash
npm run build      # outputs to /dist
npm run preview    # serves the /dist build locally
```

## Controls

| Control | Description |
|---|---|
| **Upload image** | Accepts PNG or JPEG up to 1024×1024 px |
| **Scale** | Output multiplier — 2×, 3×, or 4× |
| **Model** | Network size: Fastest (~5 MB), Balanced (~15 MB), Thick (~40 MB). Downloaded once and cached by the browser. |
| **Tiling** | Splits the image into patches before inference so the browser stays responsive. 32 px is the safest default. |
| **Sharpen** | Unsharp mask applied after upscaling. 0 = off, higher = crisper edges. |
| **Stretch contrast** | Histogram stretch applied before the model — remaps the darkest and brightest pixels to 0–255. Useful for flat, low-contrast X-rays. |

## Notes

- All inference runs in the browser via TensorFlow.js (WebGL backend). Nothing is uploaded to any server.
- If the **Thick** model triggers a WebGL shader error on your GPU, the app automatically retries on the CPU backend. CPU inference is slower but will complete.
- Input images are capped at 1024×1024 px.
- Accepted formats: PNG, JPEG.

## Stack

- React 18 + TypeScript (strict mode)
- Vite 8
- TensorFlow.js — WebGL backend
- UpscalerJS + ESRGAN (Slim / Medium / Thick)
- CSS Modules
