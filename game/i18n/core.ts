import { formatter, type Params, type Template } from './format'
import type { Messages } from './types'

export function createTranslator(
  locale: string,
  messages: Messages,
  fallback?: Messages,
  warn?: (key: string) => void,
) {
  const table = new Map<string, Template>()
  const missing = new Set<string>()
  const fallbackKeys = new Set<string>()
  function load(source: Messages, language: string) {
    const { compile, plural } = formatter(language)
    function visit(group: Messages, prefix: string) {
      for (const [id, value] of Object.entries(group)) {
        const key = prefix + id
        if (language !== locale) fallbackKeys.add(key)
        else fallbackKeys.delete(key)
        if (typeof value === 'string') table.set(key, compile(value))
        else if (
          typeof value.other === 'string' &&
          Object.keys(value).every((k) => ['zero', 'one', 'two', 'few', 'many', 'other'].includes(k))
        )
          table.set(key, plural(value as Record<string, string>))
        else visit(value as Messages, key + '.')
      }
    }
    visit(source, '')
  }
  if (fallback) load(fallback, 'zh-CN')
  load(messages, locale)
  return (key: string, params?: Params) => {
    const entry = table.get(key)
    if (warn && (entry === undefined || fallbackKeys.has(key)) && !missing.has(key)) {
      missing.add(key)
      warn(key)
    }
    if (entry === undefined) return key
    return typeof entry === 'string' ? entry : entry(params ?? {})
  }
}
