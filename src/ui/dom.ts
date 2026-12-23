type Kid = Node | string | null | undefined | false
/** h('div.sinif', {onclick, html, ...}, ...çocuklar) */
export function h<K extends string>(sel: K, props: Record<string, unknown> | null = null, ...kids: (Kid | Kid[])[]): HTMLElement {
  const [tag, ...cls] = sel.split('.'); if (!/^[a-z0-9]*$/.test(tag)) throw new Error('geçersiz etiket: ' + sel) // Chrome hoş görür, WebKit durur
  const e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ')
  for (const k in props ?? {}) { const v = props![k]; if (v === undefined || v === null || v === false) continue; if (k === 'html') e.innerHTML = v as string; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'style') e.style.cssText = v as string; else e.setAttribute(k, v === true ? '' : String(v)) }
  for (const k of kids.flat()) if (k) e.append(k); return e
}
export const icon = (svg: string, cls = '') => h('i.ic' + (cls ? '.' + cls : ''), { html: svg })
export const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
/** Değişmediyse DOM'a dokunma */
export function set(e: HTMLElement, v: string) { if (e.textContent !== v) e.textContent = v }
export function btn(cls: string, label: string, svg: string | null, fn: () => void, aria?: string) { return h('button.' + cls, { onclick: fn, 'aria-label': aria ?? label, type: 'button' }, svg ? icon(svg) : null, label ? h('span', null, label) : null) }
