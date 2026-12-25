#!/usr/bin/env node
/**
 * Generate Figma-grade AstroBox cover (1200x800, <600KB) and store-style
 * preview cards featuring an authentic REDMI Watch 5 silhouette (ultra-narrow
 * 2mm symmetrical bezel, dark aluminum alloy mid-frame, centered knurled
 * stainless-steel rotating crown, 2.5D curved glass edge, and integrated
 * tapered fluororubber straps).
 *
 * Usage:
 *   node watch-app/scripts/make-astrobox-media.mjs
 *   node watch-app/scripts/make-astrobox-media.mjs --single
 *   node watch-app/scripts/make-astrobox-media.mjs --apply
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const COVER_W = 1200;
const COVER_H = 800;
const COVER_MAX_BYTES = 600_000;
const PREVIEW_W = 1000;
const PREVIEW_H = 1080;

function parseArgs(argv) {
  const opts = {
    config: path.join(__dirname, 'astrobox-media.config.json'),
    outDir: path.join(REPO_ROOT, 'watch-app', 'dist', 'astrobox-media'),
    apply: false,
    coverOnly: false,
    previewsOnly: false,
    single: false,
    browser: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') {
      opts.apply = true;
      opts.outDir = path.join(REPO_ROOT, 'media');
    } else if (arg === '--cover-only') {
      opts.coverOnly = true;
    } else if (arg === '--previews-only') {
      opts.previewsOnly = true;
    } else if (arg === '--single') {
      opts.single = true;
    } else if (arg === '--config' && argv[i + 1]) {
      opts.config = path.resolve(argv[++i]);
    } else if (arg === '--out-dir' && argv[i + 1]) {
      opts.outDir = path.resolve(argv[++i]);
    } else if (arg === '--browser' && argv[i + 1]) {
      opts.browser = argv[++i];
    } else if (arg === '--help' || arg === '-h') {
      console.log(`Usage: node watch-app/scripts/make-astrobox-media.mjs [options]

Options:
  --apply            Write outputs directly to media/ (default: watch-app/dist/astrobox-media/)
  --config <path>    Custom config JSON (default: watch-app/scripts/astrobox-media.config.json)
  --out-dir <path>   Custom output directory
  --cover-only       Render cover.png (and 240x160 feed check) only
  --previews-only    Render preview cards only
  --single           Single-watch cover layout (smaller PNG size, cleaner at 240x160)
  --browser <path>   Explicit path to Chrome or Edge executable
`);
      process.exit(0);
    }
  }
  return opts;
}

function findBrowser(explicitPath) {
  if (explicitPath) {
    if (!fs.existsSync(explicitPath)) {
      throw new Error(`Specified browser not found: ${explicitPath}`);
    }
    return explicitPath;
  }
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Chrome or Microsoft Edge. Pass --browser <path>.');
}

function readWatchVersion() {
  try {
    const manifestPath = path.join(REPO_ROOT, 'watch-app', 'src', 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    return manifest.versionName || '1.1.0';
  } catch {
    return '1.1.0';
  }
}

function resolveRepoPath(relOrAbs) {
  if (!relOrAbs) return null;
  return path.isAbsolute(relOrAbs) ? relOrAbs : path.join(REPO_ROOT, relOrAbs);
}

function toDataUri(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`Image file not found: ${filePath}`);
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === '.jpg' || ext === '.jpeg'
      ? 'image/jpeg'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.svg'
          ? 'image/svg+xml'
          : 'image/png';
  const b64 = fs.readFileSync(filePath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function strapSvg(position) {
  const isTop = position === 'top';
  const id = isTop ? 'strapTop' : 'strapBottom';
  // Smooth concave Bezier flare matching REDMI Watch 5 integrated fluororubber strap
  const d = isTop
    ? 'M 66,0 L 254,0 C 256,48 268,92 306,136 L 14,136 C 52,92 64,48 66,0 Z'
    : 'M 14,0 L 306,0 C 268,44 256,88 254,136 L 66,136 C 64,88 52,44 14,0 Z';
  return `
    <svg class="rw5-strap-svg rw5-strap-${position}" viewBox="0 0 320 136" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${id}Horiz" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#9ca2ac" />
          <stop offset="16%" stop-color="#cfd4dc" />
          <stop offset="38%" stop-color="#e8ebef" />
          <stop offset="50%" stop-color="#f2f4f7" />
          <stop offset="62%" stop-color="#e8ebef" />
          <stop offset="84%" stop-color="#cfd4dc" />
          <stop offset="100%" stop-color="#9ca2ac" />
        </linearGradient>
        <linearGradient id="${id}Vert" x1="0%" y1="${isTop ? '0%' : '100%'}" x2="0%" y2="${isTop ? '100%' : '0%'}">
          <stop offset="0%" stop-color="#0b0c0f" stop-opacity="0.28" />
          <stop offset="55%" stop-color="#ffffff" stop-opacity="0.02" />
          <stop offset="86%" stop-color="#000000" stop-opacity="0.10" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0.34" />
        </linearGradient>
        <linearGradient id="${id}MaskGrad" x1="0%" y1="${isTop ? '0%' : '100%'}" x2="0%" y2="${isTop ? '100%' : '0%'}">
          <stop offset="0%" stop-color="#000000" />
          <stop offset="18%" stop-color="#888888" />
          <stop offset="52%" stop-color="#ffffff" />
          <stop offset="100%" stop-color="#ffffff" />
        </linearGradient>
        <mask id="${id}Mask">
          <rect x="0" y="0" width="320" height="136" fill="url(#${id}MaskGrad)" />
        </mask>
        <clipPath id="${id}Clip">
          <path d="${d}" />
        </clipPath>
      </defs>
      <g mask="url(#${id}Mask)" clip-path="url(#${id}Clip)">
        <path d="${d}" fill="url(#${id}Horiz)" />
        <path d="${d}" fill="url(#${id}Vert)" />
      </g>
    </svg>`;
}

function watchMarkup({ screenUri, sizeClass, showStraps = true, showCrown = true }) {
  return `
    <div class="rw5-unit ${sizeClass}">
      ${showStraps ? strapSvg('top') : ''}
      <div class="rw5-body">
        ${showCrown ? `<div class="rw5-crown-neck"></div><div class="rw5-crown"></div>` : ''}
        <div class="rw5-aluminum">
          <div class="rw5-glass">
            <div class="rw5-screen">
              <img src="${screenUri}" alt="REDMI Watch 5 screen" />
            </div>
          </div>
        </div>
      </div>
      ${showStraps ? strapSvg('bottom') : ''}
    </div>`;
}

function sharedCss() {
  return `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #0b0c0f;
      font-family: "MiSans", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
      color: #f6f4ec;
      -webkit-font-smoothing: antialiased;
    }
    .stage {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background:
        radial-gradient(circle at 75% 50%, rgba(255, 166, 84, 0.22) 0%, rgba(255, 138, 56, 0.07) 33%, rgba(11, 12, 15, 0) 64%),
        radial-gradient(circle at 12% 88%, rgba(84, 128, 255, 0.10) 0%, rgba(11, 12, 15, 0) 44%),
        linear-gradient(135deg, #121419 0%, #0a0b0e 58%, #11100e 100%);
    }
    .grid-overlay {
      position: absolute;
      inset: 0;
      background-image:
        linear-gradient(rgba(255, 255, 255, 0.025) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
      background-size: 40px 40px;
      mask-image: radial-gradient(ellipse 75% 75% at 62% 50%, #000 28%, transparent 100%);
      -webkit-mask-image: radial-gradient(ellipse 75% 75% at 62% 50%, #000 28%, transparent 100%);
      pointer-events: none;
    }

    /* Authentic REDMI Watch 5 Silver Gray (皎月银) Silhouette */
    .rw5-unit {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .rw5-strap-svg {
      display: block;
      width: 306px;
      height: 130px;
      position: relative;
      z-index: 1;
      filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.45));
    }
    .rw5-strap-top {
      margin-bottom: -22px;
    }
    .rw5-strap-bottom {
      margin-top: -22px;
    }

    .rw5-body {
      position: relative;
      z-index: 2;
    }

    /* Centered knurled stainless-steel rotating crown (Silver Gray) */
    .rw5-crown-neck {
      position: absolute;
      right: -4px;
      top: 50%;
      transform: translateY(-50%);
      width: 6px;
      height: 36px;
      background: linear-gradient(180deg, #7f8590 0%, #eef1f5 50%, #7f8590 100%);
      z-index: 1;
    }
    .rw5-crown {
      position: absolute;
      right: -16px;
      top: 50%;
      transform: translateY(-50%);
      width: 14px;
      height: 56px;
      border-radius: 3px 6px 6px 3px;
      background:
        repeating-linear-gradient(
          180deg,
          rgba(255, 255, 255, 0.72) 0px,
          rgba(255, 255, 255, 0.72) 1.5px,
          rgba(62, 68, 78, 0.52) 1.5px,
          rgba(62, 68, 78, 0.52) 4px
        ),
        linear-gradient(90deg, #adb3bd 0%, #f5f7fa 45%, #9ca2ad 100%);
      box-shadow:
        3px 4px 12px rgba(0, 0, 0, 0.55),
        inset -1px 0 1px rgba(255, 255, 255, 0.75),
        inset 0 1px 1px rgba(255, 255, 255, 0.85);
      z-index: 2;
    }

    /* Slim sandblasted + diamond-cut Silver Gray aluminum alloy mid-frame */
    .rw5-aluminum {
      position: relative;
      z-index: 3;
      padding: 6px;
      border-radius: 79px;
      background: linear-gradient(146deg, #f7f9fc 0%, #cdd2da 18%, #9ea4af 46%, #d9dee6 76%, #f9fbfe 100%);
      box-shadow:
        0 30px 64px rgba(0, 0, 0, 0.75),
        0 10px 22px rgba(0, 0, 0, 0.55),
        0 0 84px rgba(255, 166, 84, 0.14),
        inset 0 1.5px 2px rgba(255, 255, 255, 0.92),
        inset 0 -1.5px 2.5px rgba(52, 58, 68, 0.55);
    }

    /* Ultra-narrow ~2mm uniform 2.5D curved black glass bezel */
    .rw5-glass {
      position: relative;
      padding: 10px;
      border-radius: 73px;
      background: #030304;
      box-shadow:
        inset 0 0 0 1.5px rgba(255, 255, 255, 0.14),
        inset 0 3px 6px rgba(255, 255, 255, 0.08),
        inset 0 -3px 8px rgba(255, 255, 255, 0.05);
    }

    /* 432x514 AMOLED display with subtle 2.5D perimeter gloss */
    .rw5-screen {
      position: relative;
      overflow: hidden;
      border-radius: 63px;
      background: #000;
    }
    .rw5-screen img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .rw5-screen::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: 63px;
      background:
        linear-gradient(180deg, rgba(255, 255, 255, 0.09) 0%, transparent 7%),
        linear-gradient(135deg, rgba(255, 255, 255, 0.055) 0%, transparent 32%);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
      pointer-events: none;
    }
  `;
}

function buildCoverHtml({ brand, version, iconUri, primaryUri, secondaryUri }) {
  const chipsHtml = (brand.chips || [])
    .slice(0, 4)
    .map(
      (chip) => `
      <div class="chip">
        <span class="chip-dot"></span>
        <span>${escapeHtml(chip)}</span>
      </div>`
    )
    .join('');

  const secondaryHtml = secondaryUri
    ? `
      <div class="watch-secondary">
        ${watchMarkup({ screenUri: secondaryUri, sizeClass: 'size-secondary', showStraps: false, showCrown: false })}
      </div>`
    : '';

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <style>
    ${sharedCss()}
    .cover-stage {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 56px 76px 56px 82px;
    }
    .left-col {
      position: relative;
      z-index: 4;
      width: 530px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .brand-row {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .brand-icon {
      width: 54px;
      height: 54px;
      border-radius: 16px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
      object-fit: cover;
    }
    .device-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 9px 18px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #d9d6cc;
    }
    .device-pill .ver {
      color: #ffb36d;
      font-weight: 700;
    }
    .title {
      font-size: 132px;
      font-weight: 800;
      line-height: 1.04;
      letter-spacing: 0.02em;
      background: linear-gradient(180deg, #ffffff 15%, #e8e2d2 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.45));
      margin-top: 6px;
    }
    .subtitle {
      font-size: 38px;
      font-weight: 700;
      line-height: 1.28;
      color: #ffb36d;
      letter-spacing: 0.02em;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 8px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 10px 18px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.055);
      border: 1px solid rgba(255, 255, 255, 0.11);
      font-size: 20px;
      font-weight: 600;
      color: #edeae0;
    }
    .chip-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: #ffb36d;
      box-shadow: 0 0 10px rgba(255, 179, 109, 0.75);
    }
    .footer-note {
      margin-top: 26px;
      font-size: 19px;
      font-weight: 500;
      color: #93948e;
      letter-spacing: 0.02em;
    }
    .right-col {
      position: relative;
      z-index: 2;
      width: 520px;
      height: 800px;
      display: flex;
      align-items: center;
      justify-content: flex-end;
    }
    .watch-secondary {
      position: absolute;
      left: -26px;
      top: 192px;
      transform: rotate(-7deg) scale(0.76);
      transform-origin: center center;
      opacity: 0.80;
      filter: brightness(0.84) saturate(0.92);
      z-index: 1;
    }
    .size-secondary .rw5-screen {
      width: 392px;
      height: 466px;
    }
    .watch-primary {
      position: relative;
      z-index: 2;
      margin-right: 12px;
    }
    .size-primary .rw5-screen {
      width: 396px;
      height: 471px;
    }
  </style>
</head>
<body>
  <div class="stage cover-stage">
    <div class="grid-overlay"></div>
    <div class="left-col">
      <div class="brand-row">
        ${iconUri ? `<img class="brand-icon" src="${iconUri}" alt="icon" />` : ''}
        <div class="device-pill">
          <span>${escapeHtml(brand.device || 'REDMI WATCH 5')}</span>
          <span class="ver">v${escapeHtml(version)}</span>
        </div>
      </div>
      <div class="title">${escapeHtml(brand.name || '开炼')}</div>
      <div class="subtitle">${escapeHtml(brand.subtitle || '抬腕记组 · 离线力量训练')}</div>
      <div class="chips">${chipsHtml}</div>
      <div class="footer-note">${escapeHtml(brand.footer || '')}</div>
    </div>
    <div class="right-col">
      ${secondaryHtml}
      <div class="watch-primary">
        ${watchMarkup({ screenUri: primaryUri, sizeClass: 'size-primary', showStraps: true, showCrown: true })}
      </div>
    </div>
  </div>
</body>
</html>`;
}

function escapeMultiline(str = '') {
  return escapeHtml(str).replaceAll('\n', '<br />');
}

function matteWatchMarkup({ screenUri, sizeClass, showTopStrap = true, showBottomStrap = true }) {
  return `
    <div class="m-watch ${sizeClass}">
      ${showTopStrap ? '<div class="m-strap m-strap-top"></div>' : ''}
      <div class="m-body">
        <div class="m-crown"></div>
        <div class="m-bezel">
          <div class="m-inner">
            <div class="m-screen">
              <img src="${screenUri}" alt="REDMI Watch 5 模拟器实机截图" />
            </div>
          </div>
        </div>
      </div>
      ${showBottomStrap ? '<div class="m-strap m-strap-bottom"></div>' : ''}
    </div>`;
}

function buildPreviewHtml({ item, captureUri, index, total }) {
  const stepLabel = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  const layout = item.layout || 'center';

  let bodyHtml = '';
  if (layout === 'split-left') {
    const callouts = (item.callouts || [])
      .map(
        (c, idx) => `
        <div class="callout-item">
          <div class="callout-head">
            <span class="num-dot">${idx + 1}</span>
            <span class="callout-title">${escapeHtml(c.title)}</span>
          </div>
          <div class="callout-desc">${escapeMultiline(c.desc)}</div>
        </div>`
      )
      .join('');
    bodyHtml = `
      <div class="split-row">
        <div class="callout-col">${callouts}</div>
        <div class="watch-col">
          ${matteWatchMarkup({ screenUri: captureUri, sizeClass: 'mw-split', showTopStrap: true, showBottomStrap: true })}
        </div>
      </div>`;
  } else if (layout === 'zoom-bottom') {
    bodyHtml = `
      <div class="zoom-wrap">
        ${matteWatchMarkup({ screenUri: captureUri, sizeClass: 'mw-zoom', showTopStrap: true, showBottomStrap: true })}
      </div>`;
  } else if (layout === 'cards-bottom') {
    const steps = (item.steps || [])
      .map(
        (s, idx) => `
        <div class="step-card">
          <div class="step-top">
            <span class="num-dot sm">${idx + 1}</span>
            <span class="step-title">${escapeHtml(s.title)}</span>
          </div>
          <div class="step-desc">${escapeHtml(s.desc)}</div>
        </div>`
      )
      .join('');
    bodyHtml = `
      <div class="cards-layout">
        <div class="cards-watch-wrap">
          ${matteWatchMarkup({ screenUri: captureUri, sizeClass: 'mw-cards', showTopStrap: true, showBottomStrap: false })}
        </div>
        <div class="step-cards-row">${steps}</div>
      </div>`;
  } else {
    bodyHtml = `
      <div class="center-wrap">
        ${matteWatchMarkup({ screenUri: captureUri, sizeClass: 'mw-center', showTopStrap: true, showBottomStrap: true })}
      </div>`;
  }

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #090b08;
      font-family: "MiSans", "HarmonyOS Sans SC", "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
      color: #ffffff;
      -webkit-font-smoothing: antialiased;
    }
    .p-stage {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      align-items: center;
      background:
        radial-gradient(circle at 50% 62%, rgba(188, 240, 48, 0.14) 0%, rgba(140, 190, 32, 0.05) 36%, rgba(9, 11, 8, 0) 68%),
        linear-gradient(180deg, #10140d 0%, #090b08 55%, #070906 100%);
    }
    .top-accent {
      width: 100%;
      height: 5px;
      background: linear-gradient(90deg, #9dd61c 0%, #c6f432 50%, #9dd61c 100%);
      flex: 0 0 auto;
    }
    .p-header {
      width: 100%;
      padding: 52px 56px 0;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      position: relative;
      z-index: 4;
      flex: 0 0 auto;
    }
    .step-label {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.24em;
      color: #c6f432;
      font-variant-numeric: tabular-nums;
    }
    .p-title {
      font-size: 56px;
      font-weight: 800;
      line-height: 1.22;
      color: #ffffff;
      letter-spacing: 0.01em;
    }
    .p-subtitle {
      font-size: 24px;
      font-weight: 500;
      line-height: 1.4;
      color: #9ba394;
    }

    /* Clean Matte REDMI Watch 5 Hardware Frame (zero glass overlay over screen) */
    .m-watch {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .m-strap {
      width: 60%;
      height: 74px;
      background: linear-gradient(90deg, #9da2aa 0%, #cfd3d9 22%, #e4e7ec 50%, #cfd3d9 78%, #9da2aa 100%);
      position: relative;
      z-index: 1;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
    }
    .m-strap-top {
      border-radius: 26px 26px 0 0;
      margin-bottom: -16px;
      background:
        linear-gradient(180deg, rgba(255, 255, 255, 0.18) 0%, rgba(0, 0, 0, 0.16) 100%),
        linear-gradient(90deg, #9da2aa 0%, #cfd3d9 22%, #e4e7ec 50%, #cfd3d9 78%, #9da2aa 100%);
    }
    .m-strap-bottom {
      border-radius: 0 0 26px 26px;
      margin-top: -16px;
      background:
        linear-gradient(0deg, rgba(0, 0, 0, 0.24) 0%, rgba(0, 0, 0, 0.08) 100%),
        linear-gradient(90deg, #9da2aa 0%, #cfd3d9 22%, #e4e7ec 50%, #cfd3d9 78%, #9da2aa 100%);
    }
    .m-body {
      position: relative;
      z-index: 2;
    }
    .m-crown {
      position: absolute;
      right: -13px;
      top: 50%;
      transform: translateY(-50%);
      width: 14px;
      height: 68px;
      border-radius: 3px 6px 6px 3px;
      background:
        repeating-linear-gradient(
          180deg,
          rgba(255, 255, 255, 0.52) 0px,
          rgba(255, 255, 255, 0.52) 2px,
          rgba(55, 60, 68, 0.55) 2px,
          rgba(55, 60, 68, 0.55) 5px
        ),
        linear-gradient(90deg, #a8aeb7 0%, #e4e8ee 48%, #9096a0 100%);
      box-shadow: 3px 4px 12px rgba(0, 0, 0, 0.55);
      z-index: 1;
    }
    .m-bezel {
      position: relative;
      z-index: 2;
      padding: 12px;
      border-radius: 88px;
      background: linear-gradient(155deg, #d7dbe0 0%, #b7bcc4 48%, #9ca2ab 100%);
      box-shadow:
        0 28px 64px rgba(0, 0, 0, 0.72),
        0 8px 20px rgba(0, 0, 0, 0.45),
        inset 0 1px 2px rgba(255, 255, 255, 0.65),
        inset 0 -1px 2px rgba(40, 44, 52, 0.45);
    }
    .m-inner {
      padding: 16px;
      border-radius: 76px;
      background: #040405;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
    }
    .m-screen {
      overflow: hidden;
      border-radius: 60px;
      background: #000000;
    }
    .m-screen img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    /* Layout 1: Centered full watch (1:1 native 432x514 pixels) */
    .center-wrap {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding-bottom: 18px;
    }
    .mw-center .m-screen {
      width: 432px;
      height: 514px;
    }
    .mw-center .m-strap {
      height: 70px;
    }

    /* Layout 2: Split left callouts + right watch */
    .split-row {
      flex: 1;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 64px 24px 64px;
      gap: 72px;
    }
    .callout-col {
      width: 256px;
      display: flex;
      flex-direction: column;
      gap: 38px;
    }
    .callout-item {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .callout-head {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .num-dot {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      background: #c6f432;
      color: #0b0e07;
      font-size: 19px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: 0 0 auto;
    }
    .num-dot.sm {
      width: 28px;
      height: 28px;
      font-size: 16px;
    }
    .callout-title {
      font-size: 29px;
      font-weight: 800;
      color: #ffffff;
    }
    .callout-desc {
      padding-left: 48px;
      font-size: 20px;
      line-height: 1.5;
      color: #9ba394;
    }
    .watch-col {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .mw-split .m-screen {
      width: 410px;
      height: 488px;
    }
    .mw-split .m-strap {
      height: 62px;
    }

    /* Layout 3: Larger hero watch centered cleanly with balanced straps */
    .zoom-wrap {
      flex: 1;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px 0 28px;
    }
    .mw-zoom .m-screen {
      width: 472px;
      height: 562px;
      border-radius: 66px;
    }
    .mw-zoom .m-bezel {
      border-radius: 96px;
    }
    .mw-zoom .m-inner {
      border-radius: 84px;
    }
    .mw-zoom .m-strap {
      height: 52px;
    }

    /* Layout 4: Watch + 3 clean bottom feature cards (zero overlap on screen) */
    .cards-layout {
      flex: 1;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 42px;
      padding: 30px 44px 36px;
    }
    .cards-watch-wrap {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .mw-cards .m-screen {
      width: 396px;
      height: 471px;
      border-radius: 56px;
    }
    .mw-cards .m-bezel {
      padding: 10px;
      border-radius: 80px;
    }
    .mw-cards .m-inner {
      padding: 14px;
      border-radius: 70px;
    }
    .mw-cards .m-strap {
      height: 56px;
    }
    .step-cards-row {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 18px;
      position: relative;
      z-index: 4;
    }
    .step-card {
      background: rgba(24, 28, 22, 0.92);
      border: 1px solid rgba(198, 244, 50, 0.16);
      border-radius: 22px;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
    }
    .step-top {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .step-title {
      font-size: 24px;
      font-weight: 800;
      color: #ffffff;
    }
    .step-desc {
      font-size: 18px;
      line-height: 1.4;
      color: #9ba394;
    }
  </style>
</head>
<body>
  <div class="p-stage">
    <div class="top-accent"></div>
    <div class="p-header">
      <div class="step-label">${stepLabel}</div>
      <div class="p-title">${escapeMultiline(item.title || '')}</div>
      <div class="p-subtitle">${escapeHtml(item.subtitle || '')}</div>
    </div>
    ${bodyHtml}
  </div>
</body>
</html>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Losslessly strip opaque alpha channel (RGBA -> RGB) and recompress at zlib level 9. */
function optimizeOpaquePng(filePath) {
  const raw = fs.readFileSync(filePath);
  if (raw.length < 33 || raw.toString('hex', 0, 8) !== '89504e470d0a1a0a') return;

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatParts = [];

  let offset = 8;
  while (offset + 12 <= raw.length) {
    const len = raw.readUInt32BE(offset);
    const type = raw.toString('ascii', offset + 4, offset + 8);
    const data = raw.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }

  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) return;
  const srcBpp = colorType === 6 ? 4 : 3;
  const srcStride = width * srcBpp;
  const inflated = zlib.inflateSync(Buffer.concat(idatParts));

  // Unfilter scanlines into flat RGB buffer
  const prev = new Uint8Array(srcStride);
  const curr = new Uint8Array(srcStride);
  const rgbStride = width * 3;
  const filtered = Buffer.alloc(height * (1 + rgbStride));
  const prevRgb = new Uint8Array(rgbStride);
  const currRgb = new Uint8Array(rgbStride);

  let inPos = 0;
  let outPos = 0;
  for (let y = 0; y < height; y += 1) {
    const f = inflated[inPos++];
    for (let x = 0; x < srcStride; x += 1) {
      const v = inflated[inPos++];
      const a = x >= srcBpp ? curr[x - srcBpp] : 0;
      const b = prev[x];
      const c = x >= srcBpp ? prev[x - srcBpp] : 0;
      let recon = v;
      if (f === 1) recon = (v + a) & 0xff;
      else if (f === 2) recon = (v + b) & 0xff;
      else if (f === 3) recon = (v + ((a + b) >> 1)) & 0xff;
      else if (f === 4) recon = (v + paeth(a, b, c)) & 0xff;
      curr[x] = recon;
    }

    if (srcBpp === 4) {
      for (let i = 0, j = 0; i < srcStride; i += 4, j += 3) {
        currRgb[j] = curr[i];
        currRgb[j + 1] = curr[i + 1];
        currRgb[j + 2] = curr[i + 2];
      }
    } else {
      currRgb.set(curr);
    }

    // Apply Paeth filter (type 4) for strong gradient compression
    filtered[outPos++] = 4;
    for (let x = 0; x < rgbStride; x += 1) {
      const a = x >= 3 ? currRgb[x - 3] : 0;
      const b = prevRgb[x];
      const c = x >= 3 ? prevRgb[x - 3] : 0;
      filtered[outPos++] = (currRgb[x] - paeth(a, b, c)) & 0xff;
    }

    prev.set(curr);
    prevRgb.set(currRgb);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2; // RGB (no alpha)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(filtered, { level: 9 });
  const outPng = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);

  if (outPng.length < raw.length) {
    fs.writeFileSync(filePath, outPng);
  }
}

function renderHtmlToPng({ browser, html, width, height, outputPath, tempDir, name }) {
  const htmlPath = path.join(tempDir, `${name}.html`);
  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const fileUrl = pathToFileURL(htmlPath).href;
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${width},${height}`,
    `--screenshot=${outputPath}`,
    fileUrl,
  ];
  execFileSync(browser, args, { stdio: 'pipe' });
  optimizeOpaquePng(outputPath);
}

function renderThumbnailCheck({ browser, coverPath, outputPath, tempDir }) {
  const coverUri = toDataUri(coverPath);
  const html = `<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;background:#000;"><img src="${coverUri}" style="display:block;width:240px;height:160px;" /></body></html>`;
  renderHtmlToPng({
    browser,
    html,
    width: 240,
    height: 160,
    outputPath,
    tempDir,
    name: 'thumb-240',
  });
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const browser = findBrowser(opts.browser);
  const config = JSON.parse(fs.readFileSync(opts.config, 'utf8'));
  const version = readWatchVersion();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astrobox-media-'));

  try {
    const iconPath = config.brand?.icon ? resolveRepoPath(config.brand.icon) : null;
    const iconUri = iconPath && fs.existsSync(iconPath) ? toDataUri(iconPath) : '';

    const results = [];

    if (!opts.previewsOnly && config.cover) {
      const primaryUri = toDataUri(resolveRepoPath(config.cover.primary));
      const secondaryPath =
        !opts.single && config.cover.secondary ? resolveRepoPath(config.cover.secondary) : null;
      const secondaryUri = secondaryPath && fs.existsSync(secondaryPath) ? toDataUri(secondaryPath) : '';

      const coverOut = path.join(opts.outDir, config.cover.output || 'cover.png');
      const coverHtml = buildCoverHtml({
        brand: config.brand || {},
        version,
        iconUri,
        primaryUri,
        secondaryUri,
      });

      renderHtmlToPng({
        browser,
        html: coverHtml,
        width: COVER_W,
        height: COVER_H,
        outputPath: coverOut,
        tempDir,
        name: 'cover',
      });

      const coverBytes = fs.statSync(coverOut).size;
      const coverStatus = coverBytes <= COVER_MAX_BYTES ? 'OK' : 'OVER 600KB LIMIT';
      results.push({ file: coverOut, dims: `${COVER_W}x${COVER_H}`, bytes: coverBytes, status: coverStatus });

      const thumbOut = path.join(
        opts.apply ? path.join(REPO_ROOT, 'watch-app', 'dist', 'astrobox-media') : opts.outDir,
        'cover-feed-240.png'
      );
      renderThumbnailCheck({ browser, coverPath: coverOut, outputPath: thumbOut, tempDir });
      results.push({ file: thumbOut, dims: '240x160', bytes: fs.statSync(thumbOut).size, status: 'THUMB CHECK' });
    }

    if (!opts.coverOnly && Array.isArray(config.previews)) {
      for (let i = 0; i < config.previews.length; i += 1) {
        const item = config.previews[i];
        const captureUri = toDataUri(resolveRepoPath(item.capture));
        const outPath = path.join(opts.outDir, item.output || `preview-${i + 1}.png`);
        const html = buildPreviewHtml({
          item,
          captureUri,
          index: i,
          total: config.previews.length,
        });
        renderHtmlToPng({
          browser,
          html,
          width: PREVIEW_W,
          height: PREVIEW_H,
          outputPath: outPath,
          tempDir,
          name: `preview-${i + 1}`,
        });
        results.push({
          file: outPath,
          dims: `${PREVIEW_W}x${PREVIEW_H}`,
          bytes: fs.statSync(outPath).size,
          status: 'OK',
        });
      }
    }

    console.log(`Browser: ${browser}`);
    console.log(`Version: v${version}`);
    for (const r of results) {
      const kb = (r.bytes / 1024).toFixed(1);
      console.log(`- ${path.relative(REPO_ROOT, r.file)} (${r.dims}, ${kb} KB) [${r.status}]`);
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main();
