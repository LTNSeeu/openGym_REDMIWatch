/* 扫描 src 下 .ux/.js 中出现的非 ASCII 字符，对照 Vela 默认字体 MiSans 的 cmap 检查是否有字形，
 * 避免界面出现 Vela 缺字形导致的豆腐块 ▯（实测 ⚙ U+2699、⌫ U+232B、✗ U+2717 均缺失）。
 * 用法：node scripts/check-glyphs.mjs <字体 ttf 路径...>
 * 不带参数时使用 emu-v4-shots/fonts-tmp 下从模拟器 /font 拉出的 MiSans 字体。
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'node:url'

const APP_ROOT = fileURLToPath(new URL('../', import.meta.url))
const SRC = path.join(APP_ROOT, 'src')
const fontArgs = process.argv.slice(2)
const fonts = fontArgs.length ? fontArgs : ['MiSans-Regular.ttf', 'MiSans-Medium.ttf', 'MiSans-Semibold.ttf', 'MiSans-Demibold.ttf']
  .map(f => path.join(APP_ROOT, 'emu-v4-shots', 'fonts-tmp', f)).filter(p => fs.existsSync(p))
if (!fonts.length) {
  console.log('未找到字体文件。请先从模拟器拉取：adb -s emulator-5554 pull /font/MiSans-Regular.ttf <dir>（同时可拉 Medium/Semibold/Demibold），再把路径作为参数传入本脚本。')
  process.exit(0)
}

function cmapCoverage(buf) {
  const numTables = buf.readUInt16BE(4)
  let cmapOff = -1
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16
    const tag = buf.toString('ascii', rec, rec + 4)
    if (tag === 'cmap') { cmapOff = buf.readUInt32BE(rec + 8); break }
  }
  if (cmapOff < 0) return new Set()
  const set = new Set()
  const n = buf.readUInt16BE(cmapOff + 2)
  for (let i = 0; i < n; i++) {
    const off = cmapOff + buf.readUInt32BE(cmapOff + 4 + i * 8 + 4)
    const fmt = buf.readUInt16BE(off)
    if (fmt === 4) {
      const segX2 = buf.readUInt16BE(off + 6)
      const segs = segX2 / 2
      const endBase = off + 14
      const startBase = endBase + segX2 + 2
      const deltaBase = startBase + segX2
      const rangeBase = deltaBase + segX2
      for (let s = 0; s < segs; s++) {
        const end = buf.readUInt16BE(endBase + s * 2)
        const start = buf.readUInt16BE(startBase + s * 2)
        const delta = buf.readInt16BE(deltaBase + s * 2)
        const ro = buf.readUInt16BE(rangeBase + s * 2)
        if (start === 0xFFFF) continue
        for (let c = start; c <= end && c !== 0xFFFF; c++) {
          let g = 0
          if (ro === 0) g = (c + delta) & 0xFFFF
          else {
            const addr = rangeBase + s * 2 + ro + (c - start) * 2
            g = buf.readUInt16BE(addr)
            if (g !== 0) g = (g + delta) & 0xFFFF
          }
          if (g !== 0) set.add(c)
        }
      }
    } else if (fmt === 12) {
      const groups = buf.readUInt32BE(off + 12)
      for (let g = 0; g < groups; g++) {
        const base = off + 16 + g * 12
        const start = buf.readUInt32BE(base)
        const end = buf.readUInt32BE(base + 4)
        for (let c = start; c <= end; c++) set.add(c)
      }
    }
  }
  return set
}

const charset = new Set()
function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name)
    if (f.isDirectory()) walk(full)
    else if (/\.(ux|js)$/.test(f.name)) {
      const raw = fs.readFileSync(full, 'utf8')
      // .ux 连 <script> 里的界面文案也一起扫（如 ✗ 只在脚本拼串里出现）
      for (const ch of raw) {
        const c = ch.codePointAt(0)
        if (c > 0x7E) charset.add(c)
      }
    }
  }
}
walk(SRC)

const cover = []
for (const f of fonts) cover.push(cmapCoverage(fs.readFileSync(f)))
console.log('fonts used:', fonts.length, ' non-ascii chars in src:', charset.size)
const missing = []
for (const c of Array.from(charset).sort((a, b) => a - b)) {
  // 任一字重缺字形都算不安全（同一段文字可能落在任意字重上）
  const lack = fonts.map((f, i) => cover[i].has(c) ? null : path.basename(f)).filter(Boolean)
  if (lack.length) missing.push([c, lack])
}
for (const [c, lack] of missing) console.log('MISSING', 'U+' + c.toString(16).toUpperCase().padStart(4, '0'), String.fromCodePoint(c), 'in', lack.join(','))
if (!missing.length) console.log('all covered')