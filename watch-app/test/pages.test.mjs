// 四个页面的静态验证：脚本能独立加载（语法 + 导入名），模板绑定的每个事件处理都存在，
// 每个跳转 uri 都在 manifest 里登记——防止路径错位（entry/uri 对不上）这类编译期才发现的问题。
import './register.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SRC = path.resolve(HERE, '..', 'src')
const MANIFEST = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'))
const PAGES = Object.entries(MANIFEST.router.pages).map(([key, page]) => [key, page.component])

test('全仓所有 <scroll> 均显式声明 scroll-y 或 scroll-x', () => {
  for (const [key, file] of PAGES) {
    const raw = fs.readFileSync(path.join(SRC, key, file + '.ux'), 'utf8')
    for (const m of raw.matchAll(/<scroll\b[^>]*>/g)) {
      assert.match(m[0], /\bscroll-[xy]="true"/, `${key}/${file}.ux 存在未显式开启方向的 scroll: ${m[0]}`)
    }
  }
})

test('多阶段页面均实现 onBackPress 子层返回拦截', async () => {
  for (const name of ['session', 'session2', 'settings', 'pair', 'spike']) {
    const raw = fs.readFileSync(path.join(SRC, 'pages', name, name + '.ux'), 'utf8')
    assert.match(raw, /\bonBackPress\s*\(/, `pages/${name}/${name}.ux 缺少 onBackPress()`)
  }
})

test('Vela 样式不使用编译器不支持的伪类选择器', () => {
  for (const [key, file] of PAGES) {
    const raw = fs.readFileSync(path.join(SRC, key, file + '.ux'), 'utf8')
    const st = /<style>([\s\S]*?)<\/style>/.exec(raw)
    if (!st) continue
    assert.doesNotMatch(st[1], /:(active|hover|focus)\b/, `${key}/${file}.ux 样式含 Vela 不支持的伪类`)
  }
})

test('Vela 样式红线：无复合/后代选择器、无 gap/box-shadow/calc()/transition/grid，div 显式写 flex-direction', () => {
  for (const [key, file] of PAGES) {
    const raw = fs.readFileSync(path.join(SRC, key, file + '.ux'), 'utf8')
    const tpl = (/<template>([\s\S]*?)<\/template>/.exec(raw) || ['', ''])[1]
    const st = /<style>([\s\S]*?)<\/style>/.exec(raw)
    if (!st) continue
    const css = st[1].replace(/\/\*[\s\S]*?\*\//g, '')
    assert.doesNotMatch(css, /\bgap\s*:|\brow-gap\s*:|\bcolumn-gap\s*:/i, `${key}/${file}.ux 样式用了 gap`)
    assert.doesNotMatch(css, /box-shadow\s*:/i, `${key}/${file}.ux 样式用了 box-shadow`)
    assert.doesNotMatch(css, /calc\s*\(/i, `${key}/${file}.ux 样式用了 calc()`)
    assert.doesNotMatch(css, /transition\s*:|\banimation\s*:/i, `${key}/${file}.ux 样式用了 transition/animation`)
    assert.doesNotMatch(css, /display\s*:\s*grid/i, `${key}/${file}.ux 样式用了 display: grid`)
    const rules = {}
    for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const sel = m[1].trim()
      for (const part of sel.split(',')) {
        const s = part.trim()
        if (!s) continue
        assert.ok(!/\.[\w-]+\.[\w-]+/.test(s), `${key}/${file}.ux 复合选择器不被 Vela 支持: ${s}`)
        assert.ok(!/[\s>+~]/.test(s), `${key}/${file}.ux 后代/兄弟选择器不被 Vela 支持: ${s}`)
        const cls = /^\.([\w-]+)$/.exec(s)
        if (cls) rules[cls[1]] = m[2]
      }
    }
    // 每个 div 的首个静态类必须显式声明 flex-direction（纵向写 column、横向写 row）
    for (const m of tpl.matchAll(/<div\b[^>]*class="([^"]*)"/g)) {
      const first = m[1].split(/\s+/).find(c => c && !/[{}]/.test(c))
      if (!first || !rules[first]) continue
      assert.match(rules[first], /flex-direction\s*:\s*(column|row)/, `${key}/${file}.ux 的 div.${first} 未显式写 flex-direction`)
    }
  }
})

test('Vela 脚本红线：无 ?? / ?. / onlongpress，UI 文案无「步长」「本地存储」', () => {
  const files = []
  for (const [key, file] of PAGES) files.push([key + '/' + file + '.ux', path.join(SRC, key, file + '.ux')])
  for (const f of fs.readdirSync(path.join(SRC, 'js'))) {
    if (f.endsWith('.js')) files.push(['js/' + f, path.join(SRC, 'js', f)])
  }
  for (const [name, full] of files) {
    const raw = fs.readFileSync(full, 'utf8')
    const code = name.endsWith('.ux') ? ((/<script>([\s\S]*?)<\/script>/.exec(raw) || ['', ''])[1]) : raw
    assert.doesNotMatch(code, /\?\?/, `${name} 使用了 Vela 不支持的 ??`)
    assert.doesNotMatch(code, /\?\./, `${name} 使用了 Vela 不支持的 ?.`)
    assert.doesNotMatch(raw, /onlongpress\s*=/, `${name} 使用了危险的长按手势 onlongpress`)
    const copy = name.endsWith('.ux') ? ((/<template>([\s\S]*?)<\/template>/.exec(raw) || ['', ''])[1]) : ''
    assert.doesNotMatch(copy, /步长|本地存储/, `${name} 界面文案仍含「步长」或「本地存储」`)
  }
})

test('训练主屏 v4：session / session2 已移除全屏 picker 与无效表冠 scroll，改为零卡顿上下拖拽调数', () => {
  for (const name of ['session', 'session2']) {
    const raw = fs.readFileSync(path.join(SRC, 'pages', name, name + '.ux'), 'utf8')
    const tpl = (/<template>([\s\S]*?)<\/template>/.exec(raw) || ['', ''])[1]
    const script = (/<script>([\s\S]*?)<\/script>/.exec(raw) || ['', ''])[1]
    assert.doesNotMatch(tpl, /pickerMode|pickerOptions/, `pages/${name} 模板仍残留旧滚轮 picker`)
    assert.doesNotMatch(script, /openPicker|choosePicker/, `pages/${name} 脚本仍残留 openPicker/choosePicker`)
    assert.doesNotMatch(tpl, /crownScroll|crown-scroll|weightWheel|repsWheel/, `pages/${name} 不应残留旧表冠或卡片内 scroll`)
    assert.doesNotMatch(script, /requestFocus\s*\(/, `pages/${name} 不应使用 Vela 不存在的 requestFocus()`)
    assert.doesNotMatch(tpl, /oncrownrotationchanged/, `pages/${name} 不应依赖 div 通用表冠事件`)
    // 训练主屏锁定单屏无 scroll，避免节点重建卡顿；重量/次数数值区绑定直接上下拖拽事件
    const trainTpl = (/<div class="train"[\s\S]*?<!-- ================= 本场动作/.exec(tpl) || [''])[0]
    assert.equal((trainTpl.match(/<scroll\b/g) || []).length, 0, `pages/${name} 训练主屏应无 scroll，保持纯静态零卡顿`)
    assert.match(tpl, /ontouchstart="wTouchStart"[^>]*ontouchmove="onDialTouchMove"/, `pages/${name} 缺少重量卡上下拖拽绑定`)
    assert.match(tpl, /ontouchstart="rTouchStart"[^>]*ontouchmove="onDialTouchMove"/, `pages/${name} 缺少次数卡上下拖拽绑定`)
    assert.match(script, /onDialTouchMove\s*\(/, `pages/${name} 脚本缺少 onDialTouchMove()`)
    assert.match(tpl, /tapWeight/, `pages/${name} 模板缺少重量中央点按`)
    assert.match(script, /guideOpen/, `pages/${name} 脚本缺少操作说明状态`)
  }
  const pending = fs.readFileSync(path.join(SRC, 'pages', 'pending', 'pending.ux'), 'utf8')
  assert.match(pending, /历史记录/, 'pending 页标题应为「历史记录」')
  const settings = fs.readFileSync(path.join(SRC, 'pages', 'settings', 'settings.ux'), 'utf8')
  assert.match(settings, /历史记录/, 'settings 页应含「历史记录」入口')
  assert.match(settings, /操作说明/, 'settings 页应含「操作说明」入口')
})

test('Vela 字体缺字形防豆腐块：界面文案不含 ⚙ / ⌫ / ✗，设置图标用 PNG，退格用文字', () => {
  for (const [key, file] of PAGES) {
    const raw = fs.readFileSync(path.join(SRC, key, file + '.ux'), 'utf8')
    assert.doesNotMatch(raw, /⚙|⌫|✗/, `${key}/${file}.ux 含 Vela 默认字体 MiSans 缺字形的字符（⚙/⌫/✗ 会渲染成豆腐块）`)
  }
  const index = fs.readFileSync(path.join(SRC, 'pages', 'index', 'index.ux'), 'utf8')
  // 真机上字体 ⚙ 是豆腐块、手写 PNG 齿轮也出现花屏，改用纯 div 画的齿轮（无位图、无字形依赖）
  assert.doesNotMatch(index, /<image[^>]*onclick="goSettings"/, '首页设置按钮不应依赖图片（真机花屏）')
  assert.doesNotMatch(index, /ic-settings\.png/, '首页设置按钮不应再引用 ic-settings.png')
  assert.match(index, /<div class="set-btn" onclick="goSettings">[\s\S]*?class="gear"/, '首页设置按钮应为纯 CSS 齿轮 set-btn > gear')
  assert.match(index, /\.set-btn\s*\{[^}]*width:\s*48px;\s*height:\s*48px;\s*border-radius:\s*24px/, '设置按钮应为 48×48 圆形')
  const pair = fs.readFileSync(path.join(SRC, 'pages', 'pair', 'pair.ux'), 'utf8')
  assert.match(pair, /class="erase"[^>]*>退格</, 'pair 页退格键应为文字「退格」')
  const spike = fs.readFileSync(path.join(SRC, 'pages', 'spike', 'spike.ux'), 'utf8')
  assert.match(spike, /class="key act"[^>]*>退格</, 'spike 页退格键应为文字「退格」')
})

test('首页配色对齐 HTML 定稿：同步手机卡默认 #1F2910，仅 phone-live 时亮绿描边 + 亮墨绿底', () => {
  const index = fs.readFileSync(path.join(SRC, 'pages', 'index', 'index.ux'), 'utf8')
  const st = (/<style>([\s\S]*?)<\/style>/.exec(index) || ['', ''])[1]
  const rule = name => {
    const m = new RegExp('^\\s*\\.' + name + '\\s*\\{([^}]*)\\}', 'm').exec(st)
    return m ? m[1] : ''
  }
  assert.match(rule('phone'), /background-color:\s*#1F2910/, '.phone 默认底应为 #1F2910')
  assert.match(rule('phone'), /height:\s*108px/, '.phone 高度应为 108px')
  assert.match(rule('phone-live'), /border:\s*2px solid #C9F73A/, '.phone-live 应为 2px 亮绿描边')
  assert.match(rule('phone-live'), /background-color:\s*#233310/, '.phone-live 内底应为 #233310')
  assert.match(rule('phone-sub'), /color:\s*#C9F73A/, '.phone-sub 文案应为亮绿 #C9F73A')
  assert.match(index, /开炼<\//, '品牌字标主词应为「开炼」')
})

test('页面视觉对齐 HTML v4 定稿：目录页按钮收进 scroll、休息预告卡不吞字、总结页顺序与三列明细、时钟锚定', () => {
  for (const name of ['session', 'session2']) {
    const raw = fs.readFileSync(path.join(SRC, 'pages', name, name + '.ux'), 'utf8')
    const tpl = (/<template>([\s\S]*?)<\/template>/.exec(raw) || ['', ''])[1]
    const script = (/<script>([\s\S]*?)<\/script>/.exec(raw) || ['', ''])[1]
    const css = (/<style>([\s\S]*?)<\/style>/.exec(raw) || ['', ''])[1]
    const rule = cls => {
      const m = new RegExp('^\\s*\\.' + cls + '\\s*\\{([^}]*)\\}', 'm').exec(css)
      return m ? m[1] : ''
    }
    // 目录：跳过/结束按钮在 catalog-list 滚动区内，列表行带序号与 2/4 进度；操作说明入口统一收进「设置 → 操作说明」
    const cat = /<scroll class="catalog-list"[^>]*>([\s\S]*?)<\/scroll>/.exec(tpl)
    assert.ok(cat, name + ' 缺少 catalog-list 滚动区')
    assert.ok(cat[1].indexOf('dir-btns') >= 0, name + ' 目录页按钮行应收进 catalog-list 内')
    assert.doesNotMatch(tpl, /guide-row/, name + ' 目录页不应再有「操作说明」行（已收进 设置 → 操作说明）')
    assert.doesNotMatch(tpl, /action-wide|ex-row-flag/, name + ' 目录页仍残留旧宽按钮/当前角标')
    assert.match(tpl, /<text class="ex-name">\{\{ en\.idx \}\}\. \{\{ en\.name \}\}<\/text>/, name + ' 目录行动作名应带序号前缀')
    if (name === 'session2') {
      assert.ok(cat[1].indexOf('dir-skip') >= 0, 'session2 目录页应有「跳过本组」')
      assert.match(tpl, /dir-skip[\s\S]*?跳过本组/, 'session2 目录页应有「跳过本组」两段确认')
    }
    assert.ok(cat[1].indexOf('dir-end') >= 0, name + ' 目录页应有「结束训练」')
    // 休息预告卡：目标文案单行不截断（无 ellipsis），有氧不再写长句
    assert.doesNotMatch(rule('next-target'), /text-overflow\s*:\s*ellipsis/, name + ' 休息预告卡右侧文案不应截断吞字')
    if (name === 'session2') assert.match(script, /nextSetTxt\s*=\s*'有氧组'/, name + ' 有氧组预告文案应为短词「有氧组」')
    assert.match(css, /\.rest-lab\s*\{[^}]*组间休息|\.rest-t\b/, name + ' 休息页缺少样式')
    assert.match(tpl, /<text class="rest-lab">组间休息<\/text>/, name + ' 休息页左上应为「组间休息」')
    assert.match(tpl, /<text class="end-pill[^"]*" onclick="requestEndTap">\{\{ endConfirm \? '确认结束' : '结束训练' \}\}<\/text>/, name + ' 休息页右上应为两段确认的「结束训练」')
    // 休息页四角防圆角屏遮挡：.rest 加 10/12px 内边距，四角元素收到 x∈[34,398] y∈[32,480]，子块宽度同步收窄 24px
    assert.match(rule('rest'), /padding\s*:\s*10px\s+12px/, name + ' 休息页 .rest 需加 10/12px 内边距避开屏幕四角圆角')
    assert.match(rule('rest-top'), /width\s*:\s*364px/, name + ' 休息页顶栏宽度应随 .rest 内边距收窄为 364px')
    assert.match(rule('rest-actions'), /width\s*:\s*364px/, name + ' 休息页底栏宽度应随 .rest 内边距收窄为 364px')
    assert.match(rule('rest-add'), /width\s*:\s*172px/, name + ' 休息页「+30 秒」按钮宽度应为 172px 落在安全区内')
    assert.match(rule('rest-skip'), /width\s*:\s*172px/, name + ' 休息页「跳过休息」按钮宽度应为 172px 落在安全区内')
    // 总结：hero → 状态条 → 主按钮（已同步时是亮绿大按钮 返回首页）→ 次按钮行 → 动作明细
    const order = ['class="hero"', 'banner-ok', 'sum-btn-ok', 'sum-row', 'detail-title']
    let at = -1
    for (const key of order) {
      const idx = tpl.indexOf(key)
      assert.ok(idx > at, name + ' 总结页顺序应为 核心数据 → 状态条 → 保存/返回主按钮 → 继续/退出 → 动作明细（' + key + '）')
      at = idx
    }
    assert.match(tpl, /<text class="btn-main sum-btn-ok" if="\{\{ saveState === 1 \}\}" onclick="goHome">返回首页<\/text>/, name + ' 已同步后主按钮应为亮绿「返回首页」')
    assert.ok(tpl.indexOf('d-name') > 0 && tpl.indexOf('d-load') > tpl.indexOf('d-name') && tpl.indexOf('d-sets') > tpl.indexOf('d-load'), name + ' 动作明细应为 动作 / 重量×次数 / 组数 三列')
    assert.doesNotMatch(tpl, /detail-line|其他操作|上滑查看/, name + ' 总结页不应残留旧明细行/其他操作/上滑查看字样')
    // 用时锚定本机时钟（防右上角时间乱跳）
    assert.match(script, /elapsedMs\s*\(/, name + ' 缺少本机时钟锚定 elapsedMs()')
    assert.doesNotMatch(script, /fmtClock\(Date\.now\(\)\s*-/, name + ' 右上角用时不应直接用 Date.now() - start 现算')
  }
  const pending = fs.readFileSync(path.join(SRC, 'pages', 'pending', 'pending.ux'), 'utf8')
  assert.match(pending, /class="hist-card"/, '历史记录页应有统一的历史卡片')
  assert.doesNotMatch(pending, /section-title|summary-warn|queue-sub/, '历史记录页不应残留旧分区标题/辅助说明')
  assert.match(pending, /立即同步 \(/, '历史记录页主按钮应带待同步数量')
})

for (const [key, file] of PAGES) {
  test('页面 ' + key + '：脚本可加载、事件绑定与跳转目标都有落点', async () => {
    const raw = fs.readFileSync(path.join(SRC, key, file + '.ux'), 'utf8')
    const sm = /<script>([\s\S]*?)<\/script>/.exec(raw)
    assert.ok(sm, '没有 script 块')

    // 生成模块放在 test/.gen/ 下；.ux 里 '../../js/x' 以 src/pages/<p>/ 为基准，
    // 从 .gen/<p>/ 出发要再上两级才能到 src/js/。
    const genDir = path.join(HERE, '.gen', key)
    fs.mkdirSync(genDir, { recursive: true })
    // Lifecycle tests generate executable modules too; give the static suite a
    // separate filename so concurrent node test processes cannot truncate them.
    const genFile = path.join(genDir, file + '.static.mjs')
    fs.writeFileSync(genFile, sm[1].replace(/\.\.\/\.\.\/js\//g, '../../../../src/js/'))

    const mod = await import('./.gen/' + key + '/' + file + '.static.mjs')
    const comp = mod.default
    assert.ok(comp && typeof comp === 'object')

    // 模板里绑定的每个事件处理都必须是组件方法
    const handlers = new Set()
    for (const m of raw.matchAll(/on(?:click|change|select|longpress)="([A-Za-z_$][\w$]*)/g)) handlers.add(m[1])
    for (const h of handlers) assert.equal(typeof comp[h], 'function', '缺事件处理函数: ' + h)

    // 页面里每个跳转 uri 都必须是 manifest 登记的页面
    for (const m of sm[1].matchAll(/uri:\s*'\/?([\w/]+)'/g)) {
      assert.ok(MANIFEST.router.pages[m[1]], '跳转目标未登记: ' + m[1])
    }
    // manifest 自身：entry 必须是已登记页面，页面文件必须真实存在
    assert.ok(MANIFEST.router.pages[MANIFEST.router.entry], 'entry 未登记: ' + MANIFEST.router.entry)
    for (const [k, v] of Object.entries(MANIFEST.router.pages)) {
      assert.ok(fs.existsSync(path.join(SRC, k, v.component + '.ux')), '页面文件缺失: ' + k + '/' + v.component)
    }
  })
}
