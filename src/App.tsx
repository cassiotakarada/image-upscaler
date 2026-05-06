import UpscalerPanel from './components/Upscaler';
import styles from './App.module.css';

export default function App() {
  return (
    <div className={styles.shell}>
      <header className={styles.banner}>
        <div className={styles.bannerInner}>
          <h1 className={styles.appName}>Image Upscaler</h1>
          <p className={styles.tagline}>
            Browser-only AI image super-resolution. No image leaves your device.
          </p>
        </div>
      </header>

      <main className={styles.main}>
        <UpscalerPanel />
      </main>

      <footer className={styles.footer}>
        <p>Demo project. Not for clinical use.</p>
      </footer>
    </div>
  );
}
