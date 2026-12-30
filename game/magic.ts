export const keys = '岩火冰生雷水盾'
export type Values = Record<string, number>
export type Art = {
  name: string
  form: string
  cast: number
  rest: number
  range: number
  r: number
  life: number
  hit: Values
  charge: Values
  push: number
  speed: number
  delay: number
  period: number
  mods?: Values
  bounce: number
}
export function art(
  name: string,
  form: string,
  cast: number,
  rest: number,
  range = 0,
  r = 0,
  life = 0,
  hit: Values = {},
  charge: Values = {},
  push = 0,
  speed = 0,
  delay = 0,
): Art {
  return {
    name,
    form,
    cast,
    rest,
    range,
    r,
    life,
    hit,
    charge,
    push,
    speed,
    delay,
    period: form === '喷射' ? 150 : form === '射线' ? 140 : form === '场' ? 350 : 0,
    bounce: 0,
  }
}
export const specials: Record<string, Art> = {
  雷生雷: art('复活术', '复活', 650, 520, 520, 150),
  雷盾雷: art('瞬间移动', '闪现', 280, 220, 600),
  生冰盾: art('消除术', '消除', 520, 380, 520, 150),
  雷盾火: art('加速', '加速', 360, 280),
  水生: art('生命之泉', '场', 420, 360, 460, 130, 700, { 生: 35 }, { 水: 100 }),
  生雷生: art('连锁治疗', '场', 520, 420, 460, 165, 700, { 生: 32 }),
  生盾生盾: art('生命屏障', '场', 650, 500, 460, 145, 6500, { 生: 6 }),
  火生: art('生命烈焰', '射线', 420, 360, 820, 14, 5000, { 火: 9 }, { 火: 45 }),
  水冰: art('冻结水流', '射线', 420, 360, 760, 16, 5000, { 冰: 7, 水: 2 }, { 水: 45, 冰: 45 }, 70),
  火火: art('烈焰喷射', '喷射', 320, 320, 280, 70, 4200, { 火: 40 }, { 火: 90 }),
  岩火: art('熔岩弹', '飞弹', 430, 380, 860, 20, 2400, { 岩: 34, 火: 26 }, { 火: 70 }, 190, 430),
  岩冰: art('碎冰岩弹', '飞弹', 430, 380, 900, 18, 2400, { 岩: 40, 冰: 18 }, { 冰: 70 }, 240, 480),
  冰冰岩: art('寒冰长矛', '飞弹', 520, 460, 1050, 12, 2600, { 冰: 52 }, { 冰: 90 }, 0, 620),
  火岩岩火: art(
    '陨石',
    '冲击',
    850,
    650,
    720,
    125,
    500,
    { 火: 16, 岩: 20, 物: 6 },
    { 火: 60 },
    290,
    0,
    700,
  ),
  水雷: art('导电水链', '冲击', 500, 430, 620, 130, 350, { 雷: 42, 水: 4 }, { 水: 100, 雷: 85 }),
  水岩水: art('潮汐冲击', '场', 500, 420, 460, 135, 4200, { 水: 30 }, { 水: 100 }, 280),
  雷火火雷: art('雷击术', '场', 760, 520, 460, 145, 3000, { 雷: 24 }, { 雷: 60 }),
  火水: art('蒸汽云', '场', 420, 360, 460, 125, 5500, { 火: 18, 水: 3 }, { 水: 25 }),
  冰盾盾冰: art('冰墙', '墙', 620, 520, 460, 110, 6500),
  雷水雷盾: art('雷暴领域', '场', 700, 520, 460, 155, 6000, { 雷: 12 }, { 雷: 42 }),
  岩盾雷岩: art('重力井', '场', 720, 560, 460, 170, 4200, { 岩: 35 }, {}, -120),
  火盾火: art('火焰环', '场', 450, 360, 0, 135, 5000, { 火: 8 }, { 火: 40 }),
  火水水火: art('全场降雨', '雨', 900, 700, 0, 0, 8000),
  水冰冰水: art('暴风雪', '雪', 900, 700, 0, 0, 10000),
}
export const barriers: Record<string, Values> = {
  盾岩: { 物: 0.75, 岩: 0.8, 火: 0.25, 冰: 0.25, 雷: 0.25, 水: 0.25 },
  盾火: { 物: 0.25, 火: 0.9, 冰: 0.35 },
  盾冰: { 物: 0.25, 冰: 0.9, 火: 0.2 },
  盾雷: { 物: 0.25, 雷: 0.9, 水: 0.35 },
  盾水: { 物: 0.25, 水: 0.9, 火: 0.35 },
}
for (const [code, name] of Object.entries({
  盾岩: '岩石',
  盾火: '火焰',
  盾冰: '寒冰',
  盾雷: '接地',
  盾水: '流水',
}))
  specials[code] = art(name + '护盾', '盾', 300, 360, 0, code === '盾岩' ? 95 : 75)
export const scrolls: Record<string, Art> = {
  雷生盾火: art('超新星爆发', '减半', 650, 700),
  岩盾冰生: art('均衡术', '均衡', 650, 650),
  岩冰生: art('湮灭术', '湮灭', 650, 760, 620, 120),
  盾岩岩盾: { ...art('黑洞', '场', 650, 760, 680, 340, 8000, { 纯: 8 }, {}, -160), period: 500 },
}
export function base(code: string): Art {
  if (specials[code]) return specials[code]!
  if (code === '生') return art('生命治愈', '自疗', 180, 260)
  const n = code.length,
    end = code.at(-1),
    rest = 240 + 45 * n,
    hit: Values = {},
    charge: Values = {}
  const count = (k: string) => code.split(k).length - 1
  for (const [k, v] of Object.entries({ 火: 8, 冰: 6, 雷: 7, 水: 5, 岩: 10 }))
    if (count(k)) hit[k] = v * count(k)
  if (hit.岩) hit.物 = 3 * count('岩')
  for (const [k, v] of Object.entries({ 火: 30, 冰: 45, 雷: 28, 水: 38 }))
    if (count(k)) charge[k] = v * count(k)
  const push = (hit.岩 ? 180 + 55 * count('岩') : 0) + (hit.水 ? 120 + 35 * count('水') : 0)
  if (end === '盾') {
    if (!hit.岩) return art('个人护盾', '盾', 180 + 70 * n, rest, 0, 55 + 20 * n)
    const shape = code.replace(/[岩盾]/g, '').at(-1),
      ms = 430 + 120 * n
    if (!shape || shape === '冰') return art((shape || '岩') + '墙', '墙', ms, rest, 430, 44, 9000)
    return shape === '生'
      ? art('治疗场', '场', ms, rest, 430, 105, 6500, { 生: 10 + 4 * n })
      : art(shape + '场', '场', ms, rest, 430, 105, 6500, hit, charge, push)
  }
  if (end === '岩')
    return art('飞弹', '飞弹', 320 + 110 * n, rest, 920, 16 + 2 * n, 2400, hit, charge, push, 460)
  if (end === '生')
    return art(
      '射线',
      '射线',
      260 + 120 * n,
      rest,
      820,
      14,
      5000,
      Object.keys(hit).length ? hit : { 生: 12 * count('生') },
      charge,
      hit.水 ? 80 : push,
    )
  return art('喷射', '喷射', 40 + 120 * n, rest, 230 + 15 * n, 60, 5000, hit, charge, push)
}
export const channel = (a: Art) => ['射线', '喷射'].includes(a.form)
