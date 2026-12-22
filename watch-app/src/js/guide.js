// 训练「操作说明」（v4）：首次进入训练页自动弹出一次，之后收在训练页 ⋯ 更多 与 设置 → 操作说明。
// 文案统一采用健身自然表达（「增减幅度」），不出现开发术语。
import { sGet, sSet } from './store'

export const GUIDE_SEEN_KEY = 'guideSeen'

export const GUIDE_CARDS = [
  { n: '1', title: '上下拖拽调数', body: '在「重量」或「次数」数值上直接上下拖动，即可原地连续微调；也可点两侧大按钮。' },
  { n: '2', title: '切换增减幅度', body: '选中重量后再点一次中央，即可在每次加减 2.5 kg 与 0.5 kg 之间切换。' },
  { n: '3', title: '快速切动作与返回', body: '点左上进度条可直达任意动作；所有子页面均支持从左缘右滑返回。' }
]

export async function hasSeenGuide() {
  return (await sGet(GUIDE_SEEN_KEY, '')) === '1'
}

export function markGuideSeen() {
  return sSet(GUIDE_SEEN_KEY, '1')
}