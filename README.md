# QuickScan PDF

An Android-friendly, offline-capable Progressive Web App (PWA) document scanner inspired by CamScanner. Everything runs locally in your browser—no account, backend server, or uploads required.

## Features

- **Camera & Hardware Capture**: Live camera stream with edge detection overlay plus native phone camera (`capture="environment"`) and gallery batch import in natural numeric order.
- **4-Corner Perspective Crop**: Auto-crop on capture, batch auto-crop all pages, interactive corner adjustment with a 2.6× magnifying loupe, and 90° rotation.
- **Document Enhancement Filters**: *No Shadow*, *Magic Pro*, *Document Clear*, *Black & White*, *Grayscale*, *Color Boost*, and *Original*, plus brightness/contrast sliders.
- **Target-Size PDF Compression**: Multi-pass JPEG compression and resolution optimization targeting **500 KB, 1 MB, 2 MB, 3 MB, 5 MB**, or a **Custom Size** while preserving readability (tested up to 100+ pages).
- **Local Persistence & PWA Install**: Saves documents locally in IndexedDB and installs cleanly on Android & iOS with offline support.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Deploying

Since QuickScan PDF is a pure client-side Vite React PWA (`dist/`), you can deploy it directly to **Vercel**, **Netlify**, or **Cloudflare Pages** by connecting your GitHub repository with:

- **Build command:** `npm run build`
- **Output directory:** `dist`
