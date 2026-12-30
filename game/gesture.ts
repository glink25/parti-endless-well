import type { Body } from './shared'
function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
// Anticipation peaks before release, then momentum carries the limbs through the strike.
export function gesture(
  kind: string,
  intro?: number,
  unit?: Pick<Body, 'job' | 'releaseAt' | 'windup' | 'dash' | 'guardHits'>,
  clock = 0,
) {
  const entering = intro !== undefined
  const job = unit?.job
  const at = job?.at ?? unit?.releaseAt ?? clock - 1000
  const duration = job?.a.cast ?? unit?.windup ?? 1
  const phase = entering ? intro : 1 + (clock - at) / Math.max(1, duration)
  const release = entering ? (phase - 0.68) * 1800 : clock - at
  const ramp = entering ? smooth((phase - 0.06) / 0.49) : smooth(phase / 0.78)
  const lift = ramp * (1 - smooth((release + 145) / 155))
  const thrust = smooth((release + 125) / 130) * (1 - smooth(release / 420))
  const brace = unit?.dash ? 1 : thrust
  const turn = kind === 'mirrorTwins' ? (unit?.guardHits ? -1 : 1) : 1
  const stomp = kind === 'hornKing' && (entering || job?.a.spellId === 'stomp')
  const height =
    kind === 'deepDevourer' && job?.a.form === 'dive'
      ? 28 * lift - 125 * thrust
      : kind === 'deepDevourer' && entering
        ? -145 * (1 - smooth(phase / 0.45)) + 34 * lift
        : kind === 'wellKing' && entering
          ? -55 * (1 - smooth(phase / 0.4)) + 18 * lift
          : kind === 'starWeaver' || kind === 'mirrorTwins'
            ? 32 * lift - 6 * thrust
            : 0
  const twist =
    kind === 'mirrorTwins'
      ? turn * lift * 1.24
      : kind === 'ancientTreeHeart'
        ? -0.48 * lift + 0.24 * thrust
        : kind === 'darkWizard'
          ? -0.34 * lift
          : kind === 'wellKing'
            ? 0.5 * lift
            : 0
  return { lift, thrust, brace, height, twist, rear: stomp ? lift : 0 }
}
export type Gesture = ReturnType<typeof gesture>
