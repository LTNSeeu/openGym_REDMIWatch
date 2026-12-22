// 训练主屏调参卡片原地上下拖拽（零节点重建、零卡顿）：
// 直接监听卡片数值区的 touchstart / touchmove / touchend，
// 向上拖动数值增大（+1 格）、向下拖动数值减小（-1 格），横向滑动自动放行给系统返回。

export const DRAG_START_PX = 12
export const DRAG_STEP_PX = 26

// 从 Vela TouchEvent 读取触点坐标（兼容 touches / changedTouches / 扁平事件对象）
export function readTouchPoint(e) {
  if (!e) return null
  const list = (e.touches && e.touches.length) ? e.touches : (e.changedTouches && e.changedTouches.length ? e.changedTouches : null)
  const pt = list ? list[0] : e
  if (!pt) return null
  const rawX = pt.clientX != null ? pt.clientX : (pt.pageX != null ? pt.pageX : pt.offsetX)
  const rawY = pt.clientY != null ? pt.clientY : (pt.pageY != null ? pt.pageY : pt.offsetY)
  if (rawY == null) return null
  const y = Number(rawY)
  if (isNaN(y)) return null
  const x = rawX != null && !isNaN(Number(rawX)) ? Number(rawX) : 0
  return { x: x, y: y }
}

export function startDialDrag(field, e) {
  const pt = readTouchPoint(e)
  if (!pt) return null
  return {
    field: field === 'reps' ? 'reps' : 'weight',
    startX: pt.x,
    startY: pt.y,
    lastY: pt.y,
    acc: 0,
    active: false,
    moved: false
  }
}

// 处理 touchmove，返回 { state, steps, activated, cancelled }
// steps > 0 表示向上拖（加值），steps < 0 表示向下拖（减值）
export function moveDialDrag(state, e) {
  if (!state) return { state: null, steps: 0, activated: false, cancelled: false }
  const pt = readTouchPoint(e)
  if (!pt) return { state: state, steps: 0, activated: false, cancelled: false }

  let activated = false
  if (!state.active) {
    const dx = Math.abs(pt.x - state.startX)
    const dy = Math.abs(pt.y - state.startY)
    if (dx > DRAG_START_PX && dx > dy) {
      return { state: null, steps: 0, activated: false, cancelled: true }
    }
    if (dy < DRAG_START_PX) {
      return { state: state, steps: 0, activated: false, cancelled: false }
    }
    state.active = true
    state.moved = true
    activated = true
    state.acc = state.startY - pt.y
    state.lastY = pt.y
  } else {
    const dy = state.lastY - pt.y
    // 反向拖动时清零旧方向残留，避免回拉发粘
    if ((state.acc > 0 && dy < 0) || (state.acc < 0 && dy > 0)) state.acc = 0
    state.acc += dy
    state.lastY = pt.y
  }

  let steps = 0
  while (state.acc >= DRAG_STEP_PX) {
    state.acc -= DRAG_STEP_PX
    steps += 1
  }
  while (state.acc <= -DRAG_STEP_PX) {
    state.acc += DRAG_STEP_PX
    steps -= 1
  }
  return { state: state, steps: steps, activated: activated, cancelled: false }
}
