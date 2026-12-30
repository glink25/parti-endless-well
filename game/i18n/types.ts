import type zh from './locales/zh-CN'

export type Plural = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>
export type Messages = { readonly [key: string]: string | Plural | Messages }
export type LanguagePack<T = typeof zh> = {
  [K in keyof T]: T[K] extends string
    ? T[K] extends `${string}{count${'}' | ','}${string}`
      ? string | Plural
      : string
    : LanguagePack<T[K]>
}
type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`
}[keyof T & string]
export type Key = Paths<typeof zh>
type Value<T, K> = K extends `${infer A}.${infer B}` ? Value<T[A & keyof T], B> : T[K & keyof T]
type Fields<S> = S extends `${string}{${infer Field}}${infer Rest}`
  ? (Field extends `${infer Name},${string}`
      ? Record<Name, number>
      : Record<Field, Field extends 'count' ? number : number | string>) &
      Fields<Rest>
  : unknown
type Args<K extends Key> = Fields<Value<typeof zh, K>>
export type Translate = <K extends Key>(
  key: K,
  ...args: unknown extends Args<K> ? [] : [params: Args<K> & Record<string, string | number>]
) => string
