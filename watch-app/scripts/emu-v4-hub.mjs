// v4 走查专用假 hub：复用 test/fake-hub.mjs 的 S3 契约，另在 127.0.0.1:8766 开本地管理口，
// 用来模拟「手机端开始/结束训练」把快照从 ready.today 翻成 active（或翻回 null），
// 并实时打印手表推来的事件（EVENT）与确认（ACK），供模拟器走查对账。
// 用法：node scripts/emu-v4-hub.mjs [token] [active]
import http from 'node:http'
import { startFakeHub } from '../test/fake-hub.mjs'

const TOKEN = process.argv[2] || '73012598'
const START_ACTIVE = process.argv[3] === 'active'
const NOW = Date.now()

const hub = await startFakeHub({ token: TOKEN, port: 8765, host: '0.0.0.0' })

function baseEntries() {
  return [
    { id: '0001', name: '卧推', mode: 'reps', restSec: 5, best: { w: 15, r: 8 }, sets: [
      { w: 20, r: 8, done: false, warmup: true },
      { w: 40, r: 10, done: false, warmup: false },
      { w: 40, r: 10, done: false, warmup: false },
      { w: 40, r: 10, done: false, warmup: false }
    ] },
    { id: '0002', name: '保加利亚分腿蹲', mode: 'reps', restSec: 5, perSide: true, sets: [
      { w: 20, r: 10, done: false, warmup: false, sides: { L: { w: 20, r: 10, done: false }, R: { w: 20, r: 10, done: false } } },
      { w: 20, r: 10, done: false, warmup: false, sides: { L: { w: 20, r: 10, done: false }, R: { w: 20, r: 10, done: false } } }
    ] },
    { id: '0003', name: '引体向上', mode: 'reps', restSec: 5, group: 'g1', sets: [{ w: 0, r: 8, done: false, warmup: false }] },
    { id: '0004', name: '划船', mode: 'reps', restSec: 5, group: 'g1', sets: [{ w: 30, r: 12, done: false, warmup: false }] },
    { id: '0005', name: '跳绳', mode: 'cardio', restSec: 5, sets: [{ done: false, warmup: false }] },
    { id: '0006', name: '平板支撑', mode: 'time', restSec: 5, sets: [{ sec: 40, done: false, warmup: false }] }
  ]
}
function readySnap() {
  return {
    v: 1, unit: 'kg', restSec: 90, active: null,
    ready: { today: { routineIds: ['r_emu'], name: '模拟器全家桶', entries: baseEntries() }, others: [] }
  }
}
let activeSeq = 0
function activeSnap() {
  // 每次 /start 用新的 wid：手表对已 finish 过的 wid 会按契约拒绝复活（finishedHere）
  activeSeq++
  return {
    v: 1, unit: 'kg', restSec: 90, ready: null,
    active: { id: 'w-v4-' + NOW + '-' + activeSeq, name: '模拟器全家桶', unit: 'kg', cur: 0, restSec: 90, start: Date.now(), entries: baseEntries() }
  }
}
hub.setSnapshot(readySnap())
if (START_ACTIVE) hub.setSnapshot(activeSnap())
console.log('[v4-hub] hub on 0.0.0.0:8765 token=' + TOKEN + ' admin on 127.0.0.1:8766 rev=' + hub.state.rev + (START_ACTIVE ? ' (active)' : ' (ready)'))

// 管理口
const admin = http.createServer((req, res) => {
  const body = JSON.stringify({
    rev: hub.state.rev,
    active: !!(hub.state.snapshot && hub.state.snapshot.active),
    queued: hub.state.queue.length,
    acks: hub.state.ackLog.length
  })
  if (req.url === '/start') {
    hub.setSnapshot(activeSnap())
    console.log('[v4-hub] phone STARTED training → active snap rev=' + hub.state.rev)
  } else if (req.url === '/end') {
    hub.setSnapshot({ v: 1, unit: 'kg', restSec: 90, active: null, ready: null, others: [] })
    console.log('[v4-hub] phone ENDED training → active=null rev=' + hub.state.rev)
  }
  res.writeHead(200, { 'Content-Type': 'application/json', 'Connection': 'close' })
  res.end(body)
})
admin.listen(8766, '127.0.0.1', () => console.log('[v4-hub] admin listening 127.0.0.1:8766'))

// 事件 / ACK 流水
let seen = 0
let seenAcks = 0
setInterval(() => {
  if (hub.state.queue.length > seen) {
    for (const ev of hub.state.queue.slice(seen)) console.log('[v4-hub] EVENT ' + JSON.stringify(ev))
    seen = hub.state.queue.length
  }
  if (hub.state.ackLog.length > seenAcks) {
    for (const a of hub.state.ackLog.slice(seenAcks)) console.log('[v4-hub] ACK ' + JSON.stringify(a))
    seenAcks = hub.state.ackLog.length
  }
}, 400).unref()
setInterval(() => {
  console.log('[v4-hub] status: rev=' + hub.state.rev + ' active=' + !!(hub.state.snapshot && hub.state.snapshot.active) +
    ' queued=' + hub.state.queue.length + ' acks=' + hub.state.ackLog.length + ' calls=' + hub.state.calls.length)
}, 15000).unref()