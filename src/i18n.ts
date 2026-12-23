export type T2 = readonly [string, string]
export let lang: 0 | 1 = 0
export function setLang(l: 0 | 1) { lang = l; if (typeof document !== 'undefined') document.documentElement.lang = l ? 'en' : 'tr' }
export const t = (s: T2) => s[lang]
export const L = (tr: string, en: string) => (lang ? en : tr)
export const num = (n: number) => Math.round(n).toLocaleString(lang ? 'en-US' : 'tr-TR')
