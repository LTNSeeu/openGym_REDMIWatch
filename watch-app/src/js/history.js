// 手表本地训练历史（v4）：每场训练一行摘要，供「历史记录」页读取。
// 独立于待同步队列：整场记录补投成功、被 ack 移出队列后，本地仍保留最近若干场供回看；
// 有上限裁剪，避免把有限的手表存储撑爆。JSON 读写失败按 store.js 约定回退默认值。
import { getJSON, readQueue, setJSON } from './store'

export const HISTORY_KEY = 'trainingHistory'
export const HISTORY_MAX = 30

export async function readHistory() {
  const list = await getJSON(HISTORY_KEY, [])
  return Array.isArray(list) ? list.filter(x => x && typeof x === 'object') : []
}

// 新增或覆盖同 id 的一场（保存失败后重试会再次进来，按 id 去重）。最新一场排最前。
export async function addHistory(rec) {
  if (!rec || !rec.id) return false
  const list = await readHistory()
  const entry = {
    id: String(rec.id),
    name: rec.name || '训练',
    date: rec.date || '',
    at: Number(rec.at) || 0,
    sets: Math.max(0, Math.round(Number(rec.sets) || 0)),
    vol: Math.max(0, Math.round(Number(rec.vol) || 0)),
    unit: rec.unit || 'kg',
    synced: rec.synced === true,
    source: rec.source || ''
  }
  const rest = list.filter(x => x.id !== entry.id)
  rest.unshift(entry)
  return setJSON(HISTORY_KEY, rest.slice(0, HISTORY_MAX))
}

// 队列补投成功后对账：本地历史里标着待同步的记录，若两个待发队列里都已经没有它，改记为已同步。
// 只做 false → true（不回退）；任一队列读不出来就放弃本轮，避免误标。
export async function reconcileHistory() {
  let list, pending, hubQueue
  try {
    list = await readHistory()
    pending = await readQueue('pending')
    hubQueue = await readQueue('hubQueue')
  } catch (e) { return false }
  const waiting = new Set()
  ;(pending || []).forEach(w => { if (w && w.id) waiting.add(String(w.id)) })
  ;(hubQueue || []).forEach(ev => { if (ev && ev.wid) waiting.add(String(ev.wid)) })
  let changed = false
  const next = list.map(rec => {
    if (rec.synced || waiting.has(String(rec.id))) return rec
    changed = true
    return { ...rec, synced: true }
  })
  if (!changed) return false
  await setJSON(HISTORY_KEY, next)
  return true
}