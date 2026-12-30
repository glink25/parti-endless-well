import { keys } from './magic'
import { colors } from './spells'
const glyphs = [
  'M3 21 7 9 15 3 23 11 28 21 22 27H9Z M7 9 14 15 23 11 M14 15 12 25 M14 15 24 22',
  'M16 29C2 26 6 14 11 10L12 16Q18 10 15 3Q24 7 22 16L26 12Q31 25 16 29ZM16 29Q10 24 17 17Q23 25 16 29Z',
  'M16 2V30M4 9 28 23M4 23 28 9M12 5 16 9 20 5M12 27 16 23 20 27M5 14 10 12 9 7M23 25 22 20 27 18M5 18 10 20 9 25M23 7 22 12 27 14',
  'M16 28C1 25 4 9 4 9Q14 11 16 18Q18 11 28 9C28 9 31 25 16 28ZM16 28V16M12 9 16 3 20 9 16 15ZM10 18 16 25 22 18',
  'M20 2 5 19H15L12 30 27 12H17Z',
  'M16 2C13 9 5 15 6 21C8 32 25 32 26 21C27 15 19 9 16 2ZM11 20Q12 25 17 24',
  'M16 3Q20 7 27 7V15Q26 24 16 29Q6 24 5 15V7Q12 7 16 3ZM16 10 20 16 16 22 12 16Z',
]
const paths: Record<string, string> = {
  杖: 'M4 28 19 13M14 5 17 14 26 17 29 4Z M22 7 25 10 21 12Z M10 17 15 22',
  戒: 'M8 9 12 4H20L24 9 16 16Z M11 12A9 9 0 1 0 21 12M13 16A5 5 0 1 0 19 16',
  袍: 'M12 4 4 9 2 18 8 20 11 14 7 28H25L21 14 24 20 30 18 28 9 20 4 16 11Z M10 18H22M16 11V27',
  卷: 'M6 5H24Q31 5 28 11H23V8 24Q23 28 19 28H6Q1 28 3 22H18Q21 22 19 28M6 5V22M10 11H19M10 16H16',
  珠: 'M16 2 28 10 25 24 16 30 7 24 4 10Z M4 10 16 14 28 10M16 14V30M10 8 16 5',
  币: 'M16 2A14 14 0 1 0 16 30A14 14 0 1 0 16 2M16 7 23 16 16 25 9 16Z',
  书: 'M16 8Q10 4 3 6V25Q11 23 16 27 21 23 29 25V6Q22 4 16 8V27M7 11 12 12M7 16 12 17M20 12 25 11',
  包: 'M11 7V4H21V7M5 13Q5 7 11 7H21Q27 7 27 13V27H5ZM5 13 16 18 27 13M13 17V21H19V17',
  铺: 'M4 14 7 4H25L29 14Q25 20 21 14Q16 20 12 14Q8 20 4 14ZM7 17V27H25V17M13 27V20H19V27',
  锤: 'M4 26 18 12 21 15 7 29ZM12 7 18 2 30 14 24 20Z',
}
const glints = [
  'M8 10 15 5 20 10',
  'M13 25Q14 21 17 19L19 24',
  'M16 11 20 16 16 21 12 16Z',
  'M8 14 14 20 13 23',
  'M16 11 12 16 17 16',
  'M10 17 12 13',
  'M10 10 15 8 10 17',
]
export function icon(key: string) {
  const i = keys.indexOf(key),
    c = colors[key] ?? (key === '币' ? '#ffd16f' : 'currentColor')
  if (i < 0 && !paths[key]) return ''
  return (
    '<svg aria-hidden="true" class="icon" style="color:' +
    c +
    '" viewBox="0 0 32 32"><path d="' +
    (glyphs[i] ?? paths[key]) +
    '"/>' +
    (i < 0 ? '' : '<path class="shine" d="' + glints[i] + '"/>') +
    '</svg>'
  )
}
export const formula = (code: string) =>
  '<span class="formula" aria-label="' + code + '">' + [...code].map(icon).join('') + '</span>'
