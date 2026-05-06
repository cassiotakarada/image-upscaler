import { useRef, useState, useCallback, useEffect, type ChangeEvent } from 'react';
import type { ImageDimensions } from '../types';
import styles from './ImagePanel.module.css';

interface Props {
  label: string;
  src: string | null;
  dimensions: ImageDimensions | null;
}

export default function ImagePanel({ label, src, dimensions }: Props) {
  const [zoom, setZoom] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setZoom(1); }, [src]);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setZoom((prev) => Math.min(8, Math.max(0.25, prev - e.deltaY * 0.001)));
  }, []);

  const handleSlider = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setZoom(Number(e.target.value));
  }, []);

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <span className={styles.label}>{label}</span>
        {dimensions && (
          <span className={styles.dimensions}>{dimensions.width} × {dimensions.height}</span>
        )}
        {src && (
          <div className={styles.zoomControl}>
            <label htmlFor={`zoom-${label}`} className={styles.zoomLabel}>Zoom</label>
            <input
              id={`zoom-${label}`}
              type="range" min="0.25" max="8" step="0.05"
              value={zoom} onChange={handleSlider}
              className={styles.zoomSlider}
            />
            <span className={styles.zoomValue}>{zoom.toFixed(1)}×</span>
          </div>
        )}
      </div>

      <div ref={containerRef} className={styles.viewport} onWheel={handleWheel}>
        {src ? (
          <div className={styles.imageWrapper} style={{ transform: `scale(${zoom})` }}>
            <img src={src} alt={label} className={styles.image} draggable={false} />
          </div>
        ) : (
          <div className={styles.empty}>
            <svg className={styles.emptyIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="M21 15l-5-5L5 21" />
            </svg>
            <span>No image</span>
          </div>
        )}
      </div>
    </div>
  );
}
