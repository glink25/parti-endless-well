import { movementDirection } from './controls'
import { sound } from './audio'
import { icon, formula } from './icons'
import { ranks } from './actors'
import type { Hit, Pulse } from './shared'
import './style.css'
import { bestiary, monsterName } from './bestiary'
import { gearNote, notes } from './lore'
import { keys, barriers, scrolls, specials, channel, type Art } from './magic'
import { dist, shopping, type RoomState, type Actions, type Pt, type Item } from './shared'
import { floors, gathering } from './shared'
import { magic, price, refreshPrice } from './items'
import { Vault, colors, costume } from './world'
import { paint, map, floats } from './overlay'
const el = (id: string) => document.getElementById(id)!
const vault = new Vault(),
  field = el('field') as HTMLCanvasElement,
  c = field.getContext('2d')!
let state: RoomState | null = null,
  id = '',
  hand = '',
  panel = '',
  page = 0,
  monsterPage = 0,
  selected = -1,
  html = '',
  shake = 0,
  toast = '',
  expiry = 0,
  lastAim = 0,
  walked = false
let aim: { pointer: number; target: Pt; a: Art } | undefined
let joystick = true
try {
  joystick = sessionStorage.getItem('endless-well.joystick') !== '0'
} catch {
  /* Storage may be disabled in embedded rooms. */
}
function movementTip() {
  return joystick ? 'WASD 或拖动摇杆移动。触屏选好元素后，左下方移动，其他位置瞄准。' : '空手点地移动。'
}
const me = () => state?.party[id]
function send<K extends keyof Actions>(
  name: K,
  ...args: Actions[K] extends null ? [payload?: null] : [payload: Actions[K]]
) {
  void parti.action(name, ...args).catch(() => hint('操作未送达'))
}
function hint(message: string) {
  if (!message.startsWith('发现')) sound.cue('error')
  toast = message
  expiry = performance.now() + 1500
}
function button(label: string, op: string, n = -1, active = false) {
  return (
    '<button class="' +
    (active ? 'on' : '') +
    '" data-op="' +
    op +
    '" data-id="' +
    n +
    '">' +
    label +
    '</button>'
  )
}
function marginNote(note?: string) {
  return note ? `<div class="margin-note">${note}</div>` : ''
}
function describe(i: Item) {
  const quality = ['普通', '优秀', '稀有', '传说'][i.tier]
  const mods = Object.entries(i.mods).map(([key, value]) => {
    const amount = ['多重飞弹', '棱镜', '导电', '碎冰', '强韧', '冰葬', '引燃', '连锁', '风暴核心'].includes(
      key,
    )
      ? value
      : value + '%'
    const labels: Record<string, string> = {
      多重飞弹: '额外飞弹 · 55% 威力',
      棱镜: '附加射线 · 50% 威力',
      龙息: '喷射距离',
      扩域: '场与冲击半径',
      余烬: '火伤爆炸比例',
      导电: '潮湿雷链目标',
      碎冰: '碎冰溅射伤害',
      疾咏: '吟唱缩短',
      轻灵: '施法后调息缩短',
      强韧: '最大生命',
      守护: '护盾量',
      迅捷: '移动速度',
      风暴核心: '龙卷风附魔槽',
      连锁: '雷链跳跃',
      余震: '冲击追加伤害',
      冰葬: '冻杀爆炸',
      引燃: '燃杀爆炸',
      共鸣: '队友元素标记增伤',
      回响: '重复攻击概率',
      蓄能: '射线持续增伤',
      延续: '场持续时间',
      过载: '伤害与所受友伤',
    }
    return `<div class="modifier">${labels[key] ?? key}<strong>+${amount}</strong></div>`
  })
  return `<strong style="color:${ranks[i.tier]}">${quality}　${i.name}</strong>${mods.join('')}`
}
function monsterPages(monsters: string[]) {
  const kind = monsters[monsterPage] ?? monsters[0]
  if (!kind) return '<div class="vacant inspect">还没有足迹。遇见怪物后，全队都能查阅它的习性。</div>'
  const entry = bestiary[kind]!
  const list = monsters.map((k, i) => button(monsterName(k), '辨认', i, k === kind)).join('')
  return `<div class="folio">
    <div class="pane spells" id="beasts">${list}</div>
    <div class="pane rune" id="creature" style="--glow:${colors[entry.mark]}">
      <div class="seal">${icon(entry.mark)}</div>
      <h2>${monsterName(kind)}</h2><em>${entry.attack}</em>
      <p>${entry.habit}</p>
      <h4>应对之策</h4><p>${entry.tactic}</p>
      ${marginNote(entry.note)}
    </div></div>`
}
function codex({ book, monsters }: RoomState) {
  const tabs =
    '<div class="tabs">' +
    button('法术 ' + book.length + '/' + Object.keys(specials).length, '百科', -1, panel === '百科') +
    button('怪物 ' + monsters.length + '/' + Object.keys(bestiary).length, '怪物', -1, panel === '怪物') +
    button('指引', '提示', -1, panel === '提示') +
    '</div>'
  if (panel === '怪物') return tabs + monsterPages(monsters)
  if (panel === '提示') {
    const tips = [
      [
        '包',
        '移动与整备',
        movementTip() + '靠近商人或战利品时打开行囊。战斗中无法换装，翻看行囊和图鉴时战斗仍会继续。',
      ],
      [
        '火',
        '组合元素',
        '点击元素或按 1–7，按顺序组合至多四个元素。点组合条或按退格键撤回最后一个。按 Esc 停步、清空组合并关闭面板。',
      ],
      [
        '雷',
        '瞄准与释放',
        '喷射与射线按住发动，拖动转向。其他法术按住预瞄，松开发动。攻击会误伤队友，造成 40% 伤害。用火岩岩火震出钻地兽，雷火火雷打击高台。',
      ],
      [
        '生',
        '救援',
        formula('生') +
          ' 为自己恢复 20 点生命。<br>' +
          formula('雷生雷') +
          ' 瞄准倒下的队友施放复活术。远征中，清场后队友仍需救援。',
      ],
      [
        '雷',
        '试试元素接力',
        formula('水雷水') +
          ' 卷起怪物后，向旋风喷火、冰或雷。' +
          formula('水盾水') +
          ' 困住敌人后用岩或雷引爆。持有陨石风暴卷轴时，用' +
          formula('火岩火岩') +
          ' 轰击敌群。',
      ],
      [
        '岩',
        '首领失衡',
        '水泡、冰攻和击退都会积累失衡。达到 100 后，首领停止行动 2.6 秒并多受 60% 伤害。前两层击败首领后，在右侧井口集合。',
      ],
      [
        '水',
        '潮湿与燃烧',
        '水能扑灭燃烧。潮湿时雷伤提高 25%，火伤提高 40%。火焰会蒸干水分，冰击则会让湿透的目标冻结。',
      ],
      [
        '冰',
        '寒冷与冻结',
        '寒冷会拖慢怪物。冻结时无法移动，火能解冻，岩击或物理攻击能碎冰，额外造成 20 点岩系基础伤害。',
      ],
      [
        '铺',
        '灯火商行',
        '地图金色小屋标记商店。清场后去右侧出口找掌柜，刷新会更换全队货架。货架全队共用，出发前分好战利品，落下的东西可带不走。',
      ],
      [
        '卷',
        '卷轴',
        '把卷轴留在行囊里，依次选出卷上的元素即可施法。卷轴可反复使用，冷却期间同一配方会施放普通法术。',
      ],
    ]
    return (
      tabs +
      '<div class="tips pane">' +
      tips.map(([mark, title, body]) => `<div><h3>${icon(mark!)}${title}</h3>${body}</div>`).join('') +
      '</div>'
    )
  }
  const code = book[page] ?? book[0]
  if (!code) return tabs
  const a = specials[code]!
  const effects: Record<string, string> = {
    复活: '使范围内倒下的队友复活，恢复 25% 生命。',
    闪现: '向瞄准位置瞬移。',
    消除: '清除范围内的状态和元素积累。',
    加速: '自身移速提高 70%，持续 6 秒。',
    盾: '为自己撑起护盾。吸收比例随伤害类型而变。',
    雨: '全场降雨，清除火焰并持续积累水元素。',
    雪: '全场降雪，持续积累冰元素。',
    墙: '在目标位置升起冰墙。',
    飞弹: '沿瞄准方向发射飞弹，注意避开队友。',
    射线: '按住发射射线，拖动改变方向。',
    喷射: '按住持续喷射，拖动扫过前方。',
    冲击: '在目标位置造成范围冲击。',
    场:
      a.push < 0
        ? '持续牵引范围内的目标。'
        : a.hit.生
          ? '周期性治疗范围内的目标。'
          : a.push
            ? '周期性冲击并推开范围内的目标。'
            : '持续作用于范围内的目标。',
  }
  const details: Record<string, string> = {
    水雷水: '向前卷走敌人和毒雾。用火扩大风圈，冰生成飞刃，雷引出电弧。',
    水盾水: '以水泡困住目标。冰延长控制，岩或雷引爆。首领改为积累失衡。',
    冰水冰: '冻结身边目标。',
    岩岩盾岩: '八根可击碎的地刺环绕落点。',
    雷岩雷: '把附近目标拉向落点。',
    岩火岩: '地震向前推进，震出地下敌人。',
    雷雷水: '最多跳跃四次，潮湿目标承受额外雷伤。',
    岩火火岩: '沿前方裂开火道，遇水凝成岩石。',
    冰岩冰: '延迟炸开并射出八枚冰片。',
    雷水雷: '电球缓慢前行，持续电击。',
    水火水: '喷泉冲起敌人。',
    火生火: '穿透敌群，留下火迹。',
    冰雷冰: '飞出后回旋，可再次命中。',
    岩岩火: '同时发射五枚碎岩。',
    生火火: '三枚火种自动转向敌人。',
    雷雷岩: '高速贯穿敌群。',
    火雷生: '持续照射同一目标逐渐增伤。',
    生岩盾: '受到近身攻击时反击。',
    盾雷盾: '反射飞弹。',
    生水生: '附近队友分享四成治疗。',
    盾冰盾: '短暂无敌，期间不能移动或施法。',
    生水水生: '持续治疗并净化区域内队友。',
    雷盾水: '短距离冲刺并留下电弧。',
    火岩岩火: '召来陨石轰击落点，能把钻地兽震出地面。',
    雷火火雷: '在落点接连降下闪电。瞄准高台中央，雷就能劈到术士。',
    火生: '按住引出一道灼热的射线，随瞄准方向转动。只会烧伤，无法治疗。',
    水冰: '按住喷出冰冷水柱，推开目标，使其逐渐湿透、冻结。',
    水生: '泉水为范围内的目标恢复生命，也会把他们淋湿。',
    火盾火: '在脚下点燃一圈火焰，持续灼伤圈内的目标。',
    水雷: '让落点附近的目标沾水受雷击。湿透的目标会把雷电传给身边的人。',
  }
  const rates = Object.entries(barriers[code] ?? {})
    .map(([k, v]) => (k === '物' ? '物理' : k) + ' ' + Math.round(v * 100) + '%')
    .join('　')
  const stats = [['吟唱', a.cast <= 360 ? '短咒' : a.cast <= 550 ? '平稳' : '长咒']]
  if (a.range) stats.push(['射程', String(a.range)])
  if (a.life) stats.push(['持续', a.life / 1000 + ' 秒'])
  if (a.form === '盾') stats.push(['护盾值', String(a.r)])
  const list = book.map((k, i) => button(icon(k[0]!) + specials[k]!.name, '查阅', i, k === code)).join('')
  const hits = Object.entries(a.hit)
    .map(([k, v]) => icon(k) + k + ' ' + v)
    .join('　')
  return (
    tabs +
    `<div class="folio">
    <div class="pane spells" id="spells">${list}</div>
    <div class="pane rune" style="--glow:${colors[code[0]!]!}">
      <div class="seal">${icon(code[0]!)}</div>
      <h2>${a.name}</h2><em>${a.form}</em>
      <div class="sequence">${formula(code)}</div>
      <p>${details[code] ?? effects[a.form] ?? ''}</p>
      ${rates ? '<div class="hits">吸收比例　' + rates + '</div>' : ''}
      ${hits ? '<div class="hits">基础效果　' + hits + '</div>' : ''}
      <dl>${stats.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
      ${marginNote(notes[code])}
    </div></div>`
  )
}
function sheet() {
  const s = state,
    p = me()
  el('sheet').hidden = !panel
  route.hidden = !!panel
  if (!panel) return
  let out = ''
  if (panel === '设置') {
    out =
      '<h3>移动方式</h3>' +
      button('浮动摇杆', '移动', 1, joystick) +
      button('点地移动', '移动', 0, !joystick) +
      '<p>' +
      movementTip() +
      '</p>'
    if (s?.training) {
      out =
        '<h3>训练场</h3><p>左边的掌柜备足了装备和卷轴。右边的靶子倒下就换张脸，你倒下也会自己站起来。训练所得留在场内。</p>' +
        (s.host === id ? button('结束全队训练', '结束训练') : '由房主结束训练') +
        out
    }
    for (const bus of ['music', 'effects'] as const) {
      out += `<div class="volume">
        <label for="${bus}">${bus === 'music' ? '背景音乐' : '游戏音效'}</label>
        <output for="${bus}"></output>
        <input id="${bus}" type="range" min="0" max="100" step="1">
      </div>`
    }
  } else if (!s || !p) return
  else if (panel === '百科' || panel === '怪物' || panel === '提示') {
    out = codex(s)
  } else {
    const shop = shopping(s, p)
    const near = s.drops
      .filter((d) => dist(d, p) <= 115 && (d.owner === id || !d.owner || d.unlock <= s.clock))
      .map((d) => d.item)
    const equipped = Object.values(p.wear),
      stock = shop ? s.stock : []
    const card = (i?: Item, label = '空位') => {
      if (!i) return '<button disabled class="empty">' + icon(label) + label + '</button>'
      const cost = stock.includes(i) ? price(s, i) : 0
      const info = cost
        ? '<em class="' + (!s.training && cost > p.gold ? 'poor' : '') + '">' + icon('币') + cost + '</em>'
        : ''
      return button(
        '<span class="loot" style="--tier:' +
          ranks[i.tier] +
          '">' +
          icon(i.slot) +
          '<span>' +
          i.name +
          '</span>' +
          info +
          '</span>',
        '选',
        i.id,
        selected === i.id,
      )
    }
    const grid = (xs: (Item | undefined)[]) =>
      '<div class="grid">' + xs.map((x) => card(x)).join('') + '</div>'
    const current = [...near, ...equipped, ...p.bag, ...stock].find((i) => i.id === selected)
    out =
      '<h3 class="shophead">' +
      icon(shop ? '铺' : '包') +
      (shop ? '灯火商行' : near.length ? '拾取' : '行囊') +
      '<em>' +
      icon('币') +
      (s.training ? '∞' : p.gold) +
      '</em></h3>'
    const capacity = s.training ? 18 : 9
    const trade = shop || near.length > 0
    out += '<div class="inventory' + (trade ? ' trade' : '') + '">'
    if (trade) {
      out += '<div class="pane" id="supply">'
      if (near.length) out += '<h4>附近掉落 <em>' + near.length + '</em></h4>' + grid(near)
      if (shop) {
        const greeting = s.training
          ? '「尽管试，账记在靶子头上。出门可得把货留下。」'
          : stock.length
            ? '「灯油只够我守这一摊。给同伴留点好货，尤其是会救你的那位。」'
            : '「最后一件也卖了。你要出手的东西，我倒还收。」'
        out +=
          marginNote('掌柜　' + greeting) +
          (s.training
            ? '<h4>训练场无限供应</h4>'
            : '<h4>全队共用货架</h4>' +
              button('全队刷新 ' + icon('币') + refreshPrice(s), '刷新', s.refresh ?? 0)) +
          (stock.length ? grid(stock) : '本次已售罄')
      }
      out += '</div>'
    }
    out +=
      '<div class="pane" id="pack"><h4>穿戴</h4><div class="grid">' +
      [...'杖袍戒'].map((k) => card(p.wear[k], k)).join('') +
      '</div><h4>行囊 <em>' +
      p.bag.length +
      '/' +
      capacity +
      '</em></h4>' +
      grid(Array.from({ length: capacity }, (_, i) => p.bag[i])) +
      '</div>'
    if (current) {
      const i = current,
        act = (label: string, cost?: number) =>
          button(label + (cost === undefined ? '' : ' ' + icon('币') + cost), label, i.id)
      out +=
        '<div class="inspect" style="--tier:' +
        ranks[i.tier] +
        '"><div class="pane" id="attributes"><h4>' +
        (near.includes(i)
          ? '附近掉落'
          : stock.includes(i)
            ? '共享货架'
            : equipped.includes(i)
              ? '已穿戴'
              : '行囊') +
        '</h4>' +
        icon(i.slot) +
        describe(i)
      const old = p.wear[i.slot]
      if (old && old !== i) out += '<div class="compare">已穿戴　' + describe(old) + '</div>'
      if (i.code) {
        const effects: Record<string, string> = {
          冰雷盾冰: '附近敌人和它们的飞弹减速。',
          岩生盾岩: '全体存活队友减伤六成，持续九秒。',
          雷雷盾雷: '锁定至多五个敌人，各降下三次雷击。',
          火生生火: '十二秒内抵挡一次致死伤害，恢复一半生命。',
          水水岩水: '巨浪推开目标和飞弹。',
          火岩火岩: '连续九颗陨石轰击落点及周围，小心误伤队友。',
          岩岩火火: '延迟轰击并引发三次余震。',
          生雷火冰: '短时间加快吟唱，元素积累翻倍。',
          雷冰生雷: '回到本房间约三秒前的位置和生命状态，落点受阻时失效。',
          减半: '全场敌我各失去一半当前生命。',
          均衡: '全场敌我的生命向各自上限的一半靠拢。残血的守卫也会回血。',
          湮灭: '落点半径 120 内恰有一名生者时，夺去其当前生命的 99%。',
          场: '将半径 340 内的生者拖向中心，持续造成伤害，维持 8 秒。',
        }
        out +=
          '<div>' +
          formula(i.code) +
          ' ' +
          (effects[i.code] ?? effects[scrolls[i.code]!.form]) +
          '</div>留在行囊中，按上方顺序组合元素。冷却 ' +
          scrolls[i.code]!.cooldown! / 1000 +
          ' 秒，期间改施普通法术。' +
          (effects[i.code]
            ? ''
            : scrolls[i.code]!.form === '场'
              ? '友伤 40%。'
              : '巫师只承受应扣生命的 40%，首领每次最多损失生命上限的 15%。')
      }
      out += marginNote(i.code ? notes[i.code] : gearNote(i.slot, i.mods))
      out += '</div><div class="actions">'
      if (
        s.rooms[p.room]?.active &&
        (equipped.includes(i) || (p.bag.includes(i) && '杖袍戒'.includes(i.slot)))
      )
        out += '战斗中无法换装　'
      if (near.includes(i)) out += p.bag.length >= capacity ? '背包已满' : act('拾取')
      else if (stock.includes(i))
        out +=
          p.bag.length >= capacity
            ? '背包已满'
            : !s.training && price(s, i) > p.gold
              ? '还差 ' + (price(s, i) - p.gold) + ' 金币'
              : act('购买', price(s, i))
      else if (equipped.includes(i)) {
        if (!s.rooms[p.room]?.active) out += act('卸下')
      } else {
        if (i.code)
          out += magic(p, i.code, s.clock).scroll
            ? '卷轴已就绪'
            : '冷却 ' + Math.ceil((p.cd[i.code]! - s.clock) / 1000) + ' 秒　'
        if ('杖袍戒'.includes(i.slot) && !s.rooms[p.room]?.active) out += act('穿戴')
        if (shop) out += act('出售', Math.floor(i.value * 0.35))
        out += act('丢弃')
      }
      out += '</div></div>'
    } else {
      out +=
        '<div class="inspect vacant">' +
        icon(shop ? '铺' : '包') +
        (trade || p.bag.length || equipped.length ? '选择物品查看详情' : '行囊里只剩一点井灰') +
        '</div>'
    }
    out += '</div>'
  }
  if (html !== out) {
    const root = el('contents')
    const offsets = !html
      ? []
      : [...root.querySelectorAll<HTMLElement>('.pane[id]')].map((node) => [node.id, node.scrollTop] as const)
    root.parentElement!.classList.toggle('wide', panel !== '设置')
    root.innerHTML = out
    // Keep live values outside the HTML cache so snapshots never interrupt a drag.
    if (panel === '设置') {
      for (const bus of ['music', 'effects'] as const) {
        const slider = el(bus) as HTMLInputElement
        const output = slider.previousElementSibling as HTMLOutputElement
        slider.valueAsNumber = Math.round((sound.levels[bus] * 100) / 3)
        output.value = slider.value + '%'
        slider.oninput = () => {
          output.value = slider.value + '%'
          sound.set(bus, (slider.valueAsNumber * 3) / 100)
        }
        if (bus === 'effects') slider.onchange = () => sound.cue('select')
      }
    }
    for (const [key, offset] of offsets) {
      const node = el(key)
      if (node) node.scrollTop = offset
    }
    html = out
  }
}
function open(name: string) {
  if (!panel && name === '百科') page = 0
  if (name) stopMovement()
  if (name && aim) finish()
  if (panel !== name) {
    html = ''
    sound.cue(!name ? 'close' : name === '背包' ? 'bag' : name === '百科' ? 'book' : 'open')
  }
  panel = name
  document.querySelector('article')!.scrollTop = 0
  selected = -1

  sheet()
}
el('contents').onclick = (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  const op = b.dataset.op!,
    n = Number(b.dataset.id)
  sound.cue(op === '查阅' || op === '辨认' ? 'page' : 'select')
  if (op === '结束训练') {
    open('')
    return send('leaveTraining')
  }
  if (op === '查阅') page = n
  else if (op === '辨认') monsterPage = n
  else if (op === '移动') {
    joystick = n === 1
    try {
      sessionStorage.setItem('endless-well.joystick', joystick ? '1' : '0')
    } catch {
      /* Keep the preference in memory. */
    }
  } else if (op === '百科' || op === '怪物' || op === '提示') open(op)
  else if (op === '选') selected = n
  else {
    if (['穿戴', '卸下'].includes(op) && state?.rooms[me()!.room]?.active) return hint('战斗中无法换装')
    send('item', { op, id: n })
    selected = -1
  }
  sheet()
  if (op === '辨认') el('creature').scrollTop = 0
  if (op === '选' && el('attributes')) el('attributes').scrollTop = 0
}
el('audioSettings').onclick = el('settings').onclick = () => open('设置')
el('start').onclick = () => {
  sound.cue('select')
  send('start', null)
}
el('train').onclick = () => {
  sound.cue('select')
  send('start', 'training')
}
el('book').onclick = () => open('百科')
el('bag').onclick = () => open('背包')
el('close').onclick = () => open('')
function belt() {
  const p = me()
  const scroll = scrolls[hand]
  const wait =
    scroll && p?.bag.some((x) => x.code === hand) && p.cd[hand]! > state!.clock
      ? Math.ceil((p.cd[hand]! - state!.clock) / 1000)
      : 0
  const combo = hand ? formula(hand) + (wait ? '　卷轴 ' + wait + '秒' : '') + '　↶' : ''
  if (el('combo').dataset.code !== combo) {
    el('combo').innerHTML = combo
    el('combo').dataset.code = combo
  }
  Array.from(el('keys').children).forEach((b, i) => {
    const count = hand.split(keys[i]!).length - 1
    b.classList.toggle('on', !!count)
    b.querySelector('sup')!.textContent = count ? String(count) : ''
  })
}
function choose(k: string) {
  if (!me()?.hp || panel || aim || hand.length === 4 || state?.mode !== 'play') return
  hand += k
  sound.element(k, hand.length)
  send('hand', hand)
  belt()
}
function undo() {
  if (aim || !hand) return
  sound.cue('undo')
  hand = hand.slice(0, -1)
  send('hand', hand)
  belt()
}
el('combo').onclick = undo
Array.from(keys).forEach((k, i) => {
  const b = document.createElement('button')
  b.style.setProperty('--c', colors[k]!)
  b.setAttribute('aria-label', k)
  b.setAttribute('aria-keyshortcuts', String(i + 1))
  b.innerHTML = icon(k) + '<sup></sup>'
  b.onpointerdown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    choose(k)
  }
  // Keyboard and assistive activations have no preceding pointer press.
  b.onclick = (e) => {
    if (e.detail === 0) choose(k)
  }
  el('keys').append(b)
})
function world(e: PointerEvent) {
  return vault.pick(e.clientX, e.clientY)
}
const route = el('route') as HTMLCanvasElement
const routeContext = route.getContext('2d')!
const ring = el('stick')
let stick: { pointer: number; x: number; y: number; direction?: Pt } | undefined
const held = new Set<string>()
let keyboard: Pt | undefined
let nextWalk = 0
function changeMovement() {
  nextWalk = 0
  if (!stick?.direction && !keyboard) send('halt')
}
function stopMovement() {
  const moving = stick?.direction || keyboard
  held.clear()
  keyboard = undefined
  stick = undefined
  ring.hidden = true
  if (moving) changeMovement()
}
function steer(e: PointerEvent) {
  if (!stick) return
  const dx = e.clientX - stick.x,
    dy = e.clientY - stick.y
  const length = Math.hypot(dx, dy)
  // Let the base follow long drags so reversing takes only a thumb's travel.
  const scale = 38 / Math.max(38, length)
  stick.x = e.clientX - dx * scale
  stick.y = e.clientY - dy * scale
  ring.style.transform = `translate(${stick.x}px, ${stick.y}px)`
  ring.firstElementChild!.setAttribute('style', `transform: translate(${dx * scale}px, ${dy * scale}px)`)
  if (length < 7) {
    if (stick.direction) {
      delete stick.direction
      changeMovement()
    }
    return
  }
  if (!walked) {
    sound.cue('move')
    walked = true
    belt()
  }
  stick.direction = { x: dx / length, y: dy / length }
}
function drive() {
  const p = me(),
    direction = stick?.direction ?? keyboard
  if (!direction || !p?.hp || aim || p.job || performance.now() < nextWalk) return
  nextWalk = performance.now() + 80
  send('walk', { x: p.x + 105 * direction.x, y: p.y + 105 * direction.y })
}
field.onpointerdown = (e) => {
  const p = me()
  if (aim || !p?.hp || state?.mode !== 'play' || panel || e.button !== 0) return
  e.preventDefault()
  if (
    joystick &&
    !stick &&
    (!hand || (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.55))
  ) {
    field.setPointerCapture(e.pointerId)
    stick = { pointer: e.pointerId, x: e.clientX, y: e.clientY }
    ring.hidden = false
    steer(e)
    return
  }
  const target = world(e)
  if (!hand) {
    if (joystick) return
    sound.cue('move')
    walked = true
    belt()
    send('walk', target)
    return
  }
  if (p.job || p.until > state.clock) return
  field.setPointerCapture(e.pointerId)
  const a = magic(p, hand, state.clock).a
  aim = { pointer: e.pointerId, target, a }
  if (channel(a)) send('cast', { ...target, code: hand })
  else send('halt')
}
field.onpointermove = (e) => {
  if (stick?.pointer === e.pointerId) return steer(e)
  if (aim?.pointer !== e.pointerId) return
  aim.target = world(e)
  if (channel(aim.a) && performance.now() - lastAim > 40) {
    send('aim', aim.target)
    lastAim = performance.now()
  }
}
function finish(e?: PointerEvent) {
  if (!e) stopMovement()
  else if (stick?.pointer === e.pointerId) {
    stick = undefined
    ring.hidden = true
    changeMovement()
  }
  if (!aim || (e && aim.pointer !== e.pointerId)) return
  if (channel(aim.a)) send('release')
  else if (e?.type === 'pointerup' && hand) send('cast', { ...world(e), code: hand })
  if (e?.type !== 'pointerup') send('hand', '')
  aim = undefined
  hand = ''
  belt()
}
field.onpointerup = field.onpointercancel = field.onlostpointercapture = finish
window.onblur = () => finish()
document.onvisibilitychange = () => {
  if (document.hidden) finish()
}
document.oncontextmenu = (e) => e.preventDefault()
window.onkeyup = (e) => {
  if (!held.delete(e.code)) return
  keyboard = movementDirection(held)
  changeMovement()
}
window.onkeydown = (e) => {
  if (e.repeat || state?.mode !== 'play' || (panel && e.key !== 'Escape')) return
  if (joystick && /^Key[WASD]$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey && me()?.hp) {
    e.preventDefault()
    held.add(e.code)
    keyboard = movementDirection(held)
    changeMovement()
  } else if (e.key === 'Escape') {
    finish()
    open('')
    hand = ''
    send('halt')
    send('hand', '')
    belt()
  } else if (e.key === 'Backspace' && !aim) {
    e.preventDefault()
    undo()
  } else if (/^[1-7]$/.test(e.key)) choose(keys[Number(e.key) - 1]!)
}
function readout(id: string, mark: string, text: string) {
  const node = el(id)
  if (node.dataset.text === text) return
  node.dataset.text = text
  node.innerHTML = icon(mark) + text
}
function ui() {
  const s = state,
    p = me()
  if (!s) return
  el('hud').hidden = s.mode !== 'play' || !p
  el('lobby').hidden = s.mode === 'play'
  el('lobby').classList.toggle('defeat', s.mode === 'lost')
  if (s.mode !== 'play') {
    document.querySelector('h1')!.textContent =
      s.mode === 'wait' ? '无尽之井' : s.mode === 'win' ? '三层远征完成' : '远征止步于此'
    el('crew').textContent = Object.values(s.party)
      .filter((x) => x.online)
      .map((x) => x.name)
      .join('　')
    if (s.mode === 'lost') {
      const room = s.rooms[s.current]!
      const cleared = s.rooms.slice(1).filter((r) => r.done).length
      el('crew').textContent =
        floors[s.level]!.name +
        '　' +
        (room.encounter ?? room.label) +
        '　' +
        cleared +
        ' / ' +
        (s.rooms.length - 1)
    }
    if (s.mode === 'win') el('crew').textContent = '最终战利品　' + s.drops.map((d) => d.item.name).join('　')
    el('train').hidden = s.host !== id
    el('start').textContent =
      s.host === id ? (s.mode === 'wait' ? '开始远征' : '再次下井') : '等待房主开启远征'
    el('start').hidden = s.mode === 'lost' && s.host !== id
    ;(el('start') as HTMLButtonElement).disabled = s.host !== id
    return
  }
  if (!p) return
  const portrait = el('audioSettings')
  const robe = p.wear.袍
  portrait.style.color = costume(s, p.id)
  portrait.style.setProperty('--trim', robe ? ranks[robe.tier]! : '#dfa451')
  const shield = Math.ceil(p.armor.reduce((n, x) => n + x.hp, 0))
  el('hp').textContent = Math.ceil(p.hp) + ' / ' + p.max
  readout('shield', '盾', String(shield))
  el('health').style.width = Math.max(0, (100 * p.hp) / p.max) + '%'
  readout('gold', '币', s.training ? '∞' : String(p.gold))
  el('action').textContent = p.job?.a.name ?? (p.until > s.clock ? '调息中' : '')
  const nearby = shopping(s, p) ? '商店' : s.drops.some((d) => dist(p, d) <= 115) ? '拾取' : '背包'
  readout('bag', nearby === '商店' ? '铺' : '包', nearby + ' ' + p.bag.length + (s.training ? '/18' : '/9'))
  readout('book', '书', '图鉴 ' + (s.book.length + s.monsters.length))
  el('vitals').classList.toggle('danger', p.hp <= 30)
  if (hand && !aim) belt()
  const r = s.rooms[s.current]!
  const warning = r.next && r.next - s.clock <= 800 ? '增援来袭' : ''
  const group = gathering(s)
  const progress = s.training
    ? ''
    : r.done && r.label === '首领'
      ? '右侧井口集合 ' + group.ready + '/' + group.total
      : floors[s.level]!.name +
        '　' +
        s.current +
        '/' +
        (s.rooms.length - 1) +
        '　' +
        (r.done ? (s.current ? '向右集合' : '出发') : (r.encounter ?? r.label))
  el('notice').textContent = performance.now() < expiry ? toast : warning || progress
  if (panel) sheet()
}
// Interpolate only the display. The worker owns world coordinates and collision.
let lastFrame = 0
const previous = new Map<string, Pt>()
function display(s: RoomState) {
  const blend = Math.min(1, (performance.now() - lastFrame) / 50)
  function lerp<T extends Pt>(q: T, k: string) {
    const from = previous.get(k)
    return !from || dist(from, q) > 65
      ? q
      : { ...q, x: from.x + (q.x - from.x) * blend, y: from.y + (q.y - from.y) * blend }
  }
  return {
    ...s,
    party: Object.fromEntries(Object.entries(s.party).map(([k, p]) => [k, lerp(p, k)])),
    units: s.units.map((p) => lerp(p, p.id)),
    fx: s.fx.map((f) => lerp(f, 'fx' + f.id)),
  }
}
parti.onState((s) => {
  if (state && s.mode === 'play' && state.mode === 'play' && s.book.length > state.book.length)
    hint('发现法术　' + specials[s.book.at(-1)!]!.name)
  else if (state?.mode === 'play' && s.mode === 'play' && s.monsters.length > state.monsters.length) {
    const fresh = s.monsters.slice(state.monsters.length)
    hint(
      '发现怪物　' +
        (fresh.length > 2
          ? monsterName(fresh[0]!) + '等 ' + fresh.length + ' 种'
          : fresh.map(monsterName).join('、')),
    )
  }
  const reset = state?.mode !== s.mode || s.level !== state.level
  if (!reset && state && s.clock !== state.clock) {
    const old = display(state)
    previous.clear()
    for (const u of [...old.units, ...Object.values(old.party)]) previous.set(u.id, { x: u.x, y: u.y })
    for (const f of old.fx) previous.set('fx' + f.id, { x: f.x, y: f.y })
    lastFrame = performance.now()
  } else if (reset) previous.clear()
  sound.sync(s, state, parti.playerId ?? '')
  state = s
  id = parti.playerId ?? ''
  if (reset) {
    monsterPage = 0
    floats.length = 0
    expiry = 0
    if (s.training) {
      toast = '训练场　左侧商人备有装备和卷轴' + (s.host === id ? '，在设置中结束训练' : '')
      expiry = performance.now() + 4500
    }
  }
  if (reset || !me()?.hp) {
    stopMovement()
    hand = ''
    aim = undefined
    if (panel !== '设置' || s.mode !== 'wait') open('')
    belt()
  }
  ui()
})
parti.onEvent('pulse', (raw) => {
  const v = raw as Pulse
  sound.spell(v.code, v.form, v.from)
  vault.pulses.push({ ...v, start: performance.now() / 1000 })
})
parti.onEvent('hit', (raw) => {
  const f = raw as Hit
  if (!vault.visible(f)) return
  sound.hit(f, state, id)
  vault.hits.unshift({ ...f, start: performance.now() / 1000 })
  vault.burst(f, f.n < 0 ? '生' : f.blocked ? '盾' : f.element)
  floats.push({ ...f, end: performance.now() + 800 })
  if (f.id === id && f.n > 0) {
    if (f.n >= 35) shake = 6
    el('health').animate([{ filter: 'brightness(2.5)' }, { filter: 'none' }], { duration: 220 })
  }
})
parti.ready()
function frame() {
  drive()
  const w = innerWidth,
    h = innerHeight,
    d = Math.min(devicePixelRatio, 2),
    shown = state?.mode === 'play' ? display(state) : state,
    p = shown?.party[id]
  if (field.width !== Math.round(w * d) || field.height !== Math.round(h * d)) {
    field.width = Math.round(w * d)
    field.height = Math.round(h * d)
  }
  vault.draw(shown, p, w, h, aim ? 0 : shake, aim)
  shake *= 0.8
  c.setTransform(d, 0, 0, d, 0, 0)
  c.clearRect(0, 0, w, h)
  if (shown?.mode === 'play' && p) {
    paint(c, vault, shown, p, w, h)
    if (!panel) map(routeContext, shown, p, d)
  }
  requestAnimationFrame(frame)
}
frame()
