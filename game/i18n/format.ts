export type Params = Record<string, number | string>
export type Template = string | ((params: Params) => string)

export function formatter(locale: string) {
  const formats = new Map<string, Intl.NumberFormat>()
  let rules: Intl.PluralRules | undefined

  function compile(text: string): Template {
    if (!text.includes('{')) return text
    const parts: (string | ((params: Params) => string))[] = []
    let offset = 0
    for (const match of text.matchAll(/\{(\w+)(?:,\s*(number|percent))?\}/g)) {
      const [token, key, style] = match
      parts.push(text.slice(offset, match.index))
      offset = match.index + token.length
      const format = style
        ? (formats.get(style) ??
          new Intl.NumberFormat(locale, { style: style === 'percent' ? 'percent' : 'decimal' }))
        : undefined
      if (format) formats.set(style!, format)
      parts.push((params) => {
        const value = params[key!]
        if (value === undefined) return token
        return format ? format.format(Number(value)) : String(value)
      })
    }
    parts.push(text.slice(offset))
    return (params) => {
      let result = ''
      for (const part of parts) result += typeof part === 'string' ? part : part(params)
      return result
    }
  }
  function plural(forms: Record<string, string>): Template {
    const variants: Record<string, Template> = {}
    for (const [category, value] of Object.entries(forms)) variants[category] = compile(value)
    rules ??= new Intl.PluralRules(locale)
    return (params) => {
      const n = Number(params.count)
      const selected = (n === 0 ? variants.zero : undefined) ?? variants[rules!.select(n)] ?? variants.other!
      return typeof selected === 'string' ? selected : selected(params)
    }
  }
  return { compile, plural }
}
