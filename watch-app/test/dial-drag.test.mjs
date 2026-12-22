import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DRAG_START_PX,
  DRAG_STEP_PX,
  readTouchPoint,
  startDialDrag,
  moveDialDrag
} from '../src/js/dial-drag.js'

test('readTouchPoint：兼容 touches / changedTouches / clientY / pageY', () => {
  assert.deepEqual(readTouchPoint({ touches: [{ clientX: 120, clientY: 240 }] }), { x: 120, y: 240 })
  assert.deepEqual(readTouchPoint({ changedTouches: [{ pageX: 80, pageY: 300 }] }), { x: 80, y: 300 })
  assert.equal(readTouchPoint({}), null)
})

test('dial-drag：死区内不误触发、上拖加格、下拖减格、横向右滑自动取消', () => {
  let st = startDialDrag('weight', { touches: [{ clientX: 200, clientY: 200 }] })
  assert.ok(st)
  // 小于死区（DRAG_START_PX）不激活
  let r = moveDialDrag(st, { touches: [{ clientX: 200, clientY: 200 - (DRAG_START_PX - 2) }] })
  assert.equal(r.activated, false)
  assert.equal(r.steps, 0)
  assert.equal(r.state.active, false)

  // 向上拖一格：激活并 +1
  r = moveDialDrag(r.state, { touches: [{ clientX: 200, clientY: 200 - DRAG_STEP_PX - 2 }] })
  assert.equal(r.activated, true)
  assert.equal(r.steps, 1)

  // 继续向上拖两格：+2
  r = moveDialDrag(r.state, { touches: [{ clientX: 200, clientY: 200 - DRAG_STEP_PX * 3 - 4 }] })
  assert.equal(r.steps, 2)

  // 向下拖一格：-1
  const curY = r.state.lastY
  r = moveDialDrag(r.state, { touches: [{ clientX: 200, clientY: curY + DRAG_STEP_PX + 2 }] })
  assert.equal(r.steps, -1)

  // 横向右滑大于纵向位移时直接取消拖拽
  const h = startDialDrag('reps', { touches: [{ clientX: 40, clientY: 300 }] })
  const hr = moveDialDrag(h, { touches: [{ clientX: 40 + DRAG_START_PX + 10, clientY: 304 }] })
  assert.equal(hr.cancelled, true)
  assert.equal(hr.state, null)
})
