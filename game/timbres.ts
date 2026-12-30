// Render short textures once. Dense clusters of grains cost one playback voice.
export const rate = 24000
export const lengths = {
  W: .58, F: .57, T: 1.15, R: .68, I: .82, L: 1, S: .77,
  halve: 2.25, balance: 2.4, annihilate: 1.45, blackHole: 2.2,
  inhale: .88, steam: 1, seaWave: 1.3, arc: .28, fracture: .32, lava: .82,
}
export type Texture = keyof typeof lengths
export function renderTexture(name: Texture, random = Math.random) {
  const duration = lengths[name]
  const data = new Float32Array(Math.ceil(duration * rate))
  const tau = 2 * Math.PI
  // Exponentially swept resonator or a band of turbulent noise. Attack and
  // decay are independent so a reverse swell can end in a sharp cutoff.
  function grain(t: number, len: number, from: number, to: number, amp: number,
    attack = .002, noise = false, decay = 5) {
    const start = Math.round(t * rate), size = Math.round(len * rate)
    const ratio = (to / from) ** (1 / size)
    let frequency = from, phase = 0, slow = 0, fast = 0
    for (let i = 0; i < size && start + i < data.length; i++) {
      const time = i / rate
      const envelope = Math.min(1, time / attack, (size - i) / 90) *
        Math.exp(-decay * Math.max(0, time - attack) / len)
      let sample: number
      if (noise) {
        const x = random() * 2 - 1
        const a = Math.min(.96, frequency * tau / rate)
        fast += a * (x - fast)
        slow += a * .23 * (x - slow)
        sample = (fast - slow) / Math.sqrt(a)
      } else {
        phase += tau * frequency / rate
        sample = Math.sin(phase)
      }
      const j = start + i
      data[j] = data[j]! + sample * envelope * amp
      frequency *= ratio
    }
  }
  const hiss = (t: number, len: number, f: number, end: number, gain: number, attack = .002, decay = 5) =>
    grain(t, len, f, end, gain, attack, true, decay)
  function bubbles(t: number, span: number, count: number) {
    for (let i = 0; i < count; i++) {
      const f = 310 + random() ** 2 * 1650
      grain(t + random() * span, .03 + 32 / f, f, f * 1.72, .11 + random() * .23, .004)
    }
  }
  function cracks(t: number, span: number, count: number) {
    for (let i = 0; i < count; i++) {
      const at = t + random() * span
      hiss(at, .01 + random() * .043, 1800 + random() * 4700, 370, .15 + random() * .52)
    }
  }
  function impact(t: number, scale: number) {
    grain(t, .5, 162 * scale, 35 * scale, .88)
    hiss(t, .56, 640 * scale, 64, 1.65)
  }
  switch (name) {
    case 'W':
      hiss(0, .52, 530, 3200, .79, .11, 3)
      grain(0, .14, 243, 620, .54, .012)
      bubbles(.02, .44, 32)
      break
    case 'F':
      hiss(0, .56, 1500, 118, 1.65, .044, 3)
      for (let i = 0; i < 8; i++) hiss(i * .052, .15, 220 + random() * 440, 80, .69, .03)
      cracks(.015, .46, 27)
      break
    case 'T':
      cracks(0, .066, 12)
      hiss(.024, .23, 6500, 180, 1.9)
      impact(.056, .89)
      for (let i = 0; i < 6; i++) hiss(.11 * i + .11, .53, 190 + random() * 180, 58, 1.3 - i * .16, .053)
      break
    case 'arc':
      for (const t of [0,.024,.092,.143]) {
        hiss(t, .074, 6100, 530, .92)
        grain(t, .064, 1780, 96, .39)
      }
      break
    case 'R':
      impact(0, .78)
      for (let i = 0; i < 9; i++) {
        const t = .055 + random() * .45
        hiss(t, .108, 920, 137, .72)
        grain(t, .081, 160 + random() * 180, 95, .25)
      }
      break
    case 'I':
    case 'fracture':
      cracks(0, .11, 9)
      for (let i = 0; i < 13; i++) {
        const f = [1090, 1655, 2580, 3514, 4810][i % 5]! * (1 + random() * .04)
        grain(random() * duration * .44, duration * .63, f, f * .984, .3 / (1 + i * .12))
      }
      break
    case 'L':
      for (const [i, f] of [392, 587, 784, 988].entries()) {
        grain(i * .095, .67, f * .98, f, .31, .085)
        grain(i * .095, .68, f + 3, f + 4, .18, .13)
      }
      break
    case 'S':
      hiss(0, .12, 3400, 640, .91)
      for (const f of [261, 527, 842, 1374, 2240]) grain(.01, .73, f, f, 105 / f)
      grain(.06, .43, 110, 220, .38, .12)
      break
    case 'halve': // supernova
      hiss(0, .29, 220, 5600, 1.12, .275)
      grain(0, .29, 146, 1760, .49, .28)
      impact(.32, 1.37)
      hiss(.32, 1.91, 4200, 91, 1.68, .009, 3)
      for (const f of [98,147,294,588]) grain(.36, 1.87, f, f * .96, .32, .115)
      cracks(.39, .75, 34)
      break
    case 'balance':
      for (const f of [220, 330, 440]) {
        grain(0, .94, f * .5, f, .32, .79)
        grain(0, .94, f * 2, f, .32, .79)
        grain(.94, 1.45, f, f, .47, .016, false, 3)
        grain(.94, 1.31, f * 3.01, f * 3, .115)
      }
      break
    case 'annihilate':
      hiss(0, .38, 3900, 110, 1.15, .36)
      for (const f of [783, 1193, 1850]) grain(0, .38, f, 56, .35, .36)
      hiss(.38, .032, 6600, 430, 1.82)
      // Leave a hole before the distant aftershock.
      grain(.69, .73, 104, 31, .65)
      hiss(.69, .64, 320, 72, .65)
      break
    case 'blackHole':
    case 'inhale':
      for (let i = 0; i < (name === 'blackHole' ? 7 : 3); i++) {
        const t = i * .245
        grain(t, .73, 290, 36, .5, .21)
        hiss(t, .68, 1550, 98, .72, .2)
      }
      grain(0, duration, 83, 40, .48, .12, false, 1.3)
      break
    case 'steam':
      hiss(0, .97, 1850, 7500, .89, .115, 3)
      bubbles(0, .32, 15)
      break
    case 'seaWave':
      hiss(0, 1.24, 245, 3100, 1.26, .43, 4)
      bubbles(.36, .72, 42)
      break
    case 'lava':
      impact(0, .94)
      bubbles(.08, .42, 10)
      cracks(.04, .7, 29)
      hiss(.05, .72, 720, 95, 1.04, .09)
      break
  }
  let peak = .001
  for (const x of data) peak = Math.max(peak, Math.abs(x))
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i]! * 1.65 / peak)
  return data
}
