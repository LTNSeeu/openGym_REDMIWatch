/* v4 UX 改造模拟器走查驱动（redmi_watch，与真机同为 Vela 引擎）。
 * 用法：
 *   node scripts\emu-v4.mjs fresh            杀旧实例 → 起模拟器 → 装 dist\release-<version> rpk → 启动一次 → 截图 home
 *   node scripts\emu-v4.mjs do <动作...>      附着已运行实例执行动作（不重启应用）：
 *       shot:<tag>                 截图（按已有截图数顺序编号）
 *       tap:<x>,<y>[:<tag>]        点按 220ms + 等 700ms，可带截图
 *       hold:<x>,<y>,<ms>[:<tag>]  长按
 *       wait:<ms>                  等待
 *       stable:<tag>[,tries]       两帧一致即视为静态页，截图
 *       wheel:<dy>:<n>[:<tag>]     注入 n 次滚轮（表冠）
 *       swipe:<x1>,<y1>,<x2>,<y2>[:<tag>]  触摸滑动（右滑返回）
 *       key:<key>[:<tag>]          发键盘事件（如 GoBack）
 *       logcat                     打印最近日志尾部
 * 截图输出 watch-app\emu-v4-shots\（可用 EMU_SHOTS 覆盖）。
 * 注意：每个模拟器实例只 startApp 一次（README 已踩坑：反复 startApp 会进坏状态）。 */
import { createRequire } from 'module'
import { execSync } from 'child_process'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { fileURLToPath } from 'node:url'

const APP_ROOT = fileURLToPath(new URL('../', import.meta.url))
const PKG_ROOT = process.env.AIOT_PKG || 'F:/Program/GymSets'
const OUT = process.env.EMU_SHOTS || path.join(APP_ROOT, 'emu-v4-shots')
const manifest = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'src', 'manifest.json'), 'utf8'))
const PKG = manifest.package
const VER = manifest.versionName
const RPK = process.env.EMU_RPK || path.join(APP_ROOT, 'dist', 'release-' + VER, PKG + '.debug.' + VER + '.rpk')
const mode = process.argv[2] || 'do'
const actions = process.argv.slice(3)
const sleep = ms => new Promise(r => setTimeout(r, ms))

if (mode === 'fresh') {
  try { execSync('adb emu kill', { stdio: 'ignore' }) } catch (e) { }
  try { execSync('taskkill /f /im MuMuNxDevice.exe', { stdio: 'ignore' }) } catch (e) { }
  try { execSync('taskkill /f /im qemu-system-armel.exe', { stdio: 'ignore' }) } catch (e) { }
  if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true })
}
fs.mkdirSync(OUT, { recursive: true })

const require = createRequire(PKG_ROOT + '/node_modules/@aiot-toolkit/emulator/package.json')
const { VvdManager } = require('@aiot-toolkit/emulator')
const logLines = []
const mgr = new VvdManager({ sdkHome: path.join(os.homedir(), '.vela', 'sdk') })
const { emulatorInstance, getAgent } = await mgr.startVvd({
  vvdName: 'redmi_watch',
  stdoutCallback: line => logLines.push(String(line)),
  stderrCallback: line => logLines.push(String(line))
})
const agent = await getAgent()
await agent.waitForReady()
console.log('[emu] grpc ready, connected =', agent.connected)

let shotNo = fs.readdirSync(OUT).filter(f => f.endsWith('.png')).length
async function shot(tag) {
  shotNo++
  const buf = await agent.getScreenshot()
  const p = path.join(OUT, String(shotNo).padStart(2, '0') + '-' + tag + '.png')
  fs.writeFileSync(p, Buffer.from(buf))
  console.log('[shot]', path.basename(p))
}
async function tap(x, y, hold) {
  await agent.sendMouse({ x, y, buttons: 1 })
  await sleep(hold || 220)
  await agent.sendMouse({ x, y, buttons: 0 })
  console.log('[tap]', x, y)
  await sleep(750)
}
async function wheel(dy, n) {
  for (let i = 0; i < n; i++) {
    await new Promise(resolve => {
      let done = false
      const finish = e => { if (!done) { done = true; if (e) console.log('[wheel-err]', e.message || e); resolve() } }
      try {
        const call = agent.client.injectWheel(agent.authMate, finish)
        call.write({ dx: 0, dy: dy, display: 0 })
        call.end()
      } catch (e) { finish(e) }
      setTimeout(() => finish(null), 600)
    })
    await sleep(120)
  }
  console.log('[wheel]', dy, 'x', n)
  await sleep(500)
}
async function swipe(x1, y1, x2, y2) {
  const steps = 8
  const send = touches => new Promise(res => agent.client.sendTouch({ touches, display: 0 }, agent.authMate, () => res()))
  await send([{ x: x1, y: y1, identifier: 1, pressure: 100 }])
  for (let i = 1; i <= steps; i++) {
    const x = Math.round(x1 + (x2 - x1) * i / steps)
    const y = Math.round(y1 + (y2 - y1) * i / steps)
    await sleep(25)
    await send([{ x, y, identifier: 1, pressure: 100 }])
  }
  await sleep(40)
  await send([])
  console.log('[swipe]', x1, y1, '->', x2, y2)
  await sleep(700)
}
// 鼠标按住拖动（模拟 Vela 滚动/右滑返回手势）
async function drag(x1, y1, x2, y2, steps) {
  steps = steps || 16
  await agent.sendMouse({ x: x1, y: y1, buttons: 1 })
  await sleep(60)
  for (let i = 1; i <= steps; i++) {
    await sleep(22)
    await agent.sendMouse({ x: Math.round(x1 + (x2 - x1) * i / steps), y: Math.round(y1 + (y2 - y1) * i / steps), buttons: 1 })
  }
  await sleep(80)
  await agent.sendMouse({ x: x2, y: y2, buttons: 0 })
  console.log('[drag]', x1, y1, '->', x2, y2)
  await sleep(700)
}
async function key(name) {
  await new Promise(resolve => {
    let done = false
    const finish = e => { if (!done) { done = true; if (e) console.log('[key-err]', e.message || e); resolve() } }
    try {
      agent.client.sendKey({ codeType: 'XKB', eventType: 'KEYPRESS', key: name }, agent.authMate, finish)
    } catch (e) { finish(e) }
    setTimeout(() => finish(null), 600)
  })
  console.log('[key]', name)
  await sleep(700)
}
async function stable(tag, tries) {
  tries = tries || 15
  let prev = null
  for (let i = 0; i < tries; i++) {
    const buf = Buffer.from(await agent.getScreenshot())
    if (prev && buf.equals(prev)) break
    prev = buf
    await sleep(400)
  }
  await shot(tag)
}
async function logcat() {
  try {
    const r = await new Promise((res, rej) => agent.client.getLogcat({}, agent.authMate, (e, d) => e ? rej(e) : res(d)))
    const s = String((r && r.log) || JSON.stringify(r))
    console.log(s.slice(-3000))
  } catch (e) { console.log('[logcat-err]', e.message || e) }
}

if (mode === 'fresh') {
  await emulatorInstance.pushAndInstall(RPK, PKG)
  console.log('[emu] install done:', RPK)
  await sleep(1500)
  await emulatorInstance.startApp(PKG)
  await sleep(5000)
  await shot('fresh-home')
} else {
  for (const a of actions) {
    const ci = a.indexOf(':')
    const cmd = ci < 0 ? a : a.slice(0, ci)
    const rest = ci < 0 ? '' : a.slice(ci + 1)
    const parts = rest.split(':')
    const arg = parts[0] || ''
    const tag = parts[1] || ''
    if (cmd === 'shot') await shot(rest || 'shot')
    else if (cmd === 'wait') await sleep(Number(arg))
    else if (cmd === 'tap') { const [x, y] = arg.split(',').map(Number); await tap(x, y); if (tag) await shot(tag) }
    else if (cmd === 'hold') { const [x, y, ms] = arg.split(',').map(Number); await tap(x, y, ms); if (tag) await shot(tag) }
    else if (cmd === 'stable') { const [t, tries] = arg.split(','); await stable(t, Number(tries || 15)) }
    else if (cmd === 'wheel') { const [dy, n] = arg.split(',').map(Number); await wheel(dy, n || 1); if (tag) await shot(tag) }
    else if (cmd === 'swipe') { const [x1, y1, x2, y2] = arg.split(',').map(Number); await swipe(x1, y1, x2, y2); if (tag) await shot(tag) }
    else if (cmd === 'drag') { const [x1, y1, x2, y2] = arg.split(',').map(Number); await drag(x1, y1, x2, y2); if (tag) await shot(tag) }
    else if (cmd === 'key') { await key(arg); if (tag) await shot(tag) }
    else if (cmd === 'logcat') await logcat()
    else console.log('[skip]', a)
  }
}
console.log('[done] shots at', OUT)
process.exit(0)