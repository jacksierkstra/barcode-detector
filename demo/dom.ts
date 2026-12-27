/** The element with this id, which has to be of this class. */
export function byId<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id)
  if (!(found instanceof type)) throw new Error(`the page has no ${type.name} #${id}`)
  return found
}

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, properties: Partial<HTMLElementTagNameMap[K]> = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), properties)
}

export function copyButton(text: () => string): HTMLButtonElement {
  const button = element('button', { type: 'button', className: 'copy', textContent: 'Copy' })
  button.addEventListener('click', async () => {
    button.textContent = await navigator.clipboard.writeText(text()).then(() => 'Copied', () => 'Not allowed')
    setTimeout(() => (button.textContent = 'Copy'), 1500)
  })
  return button
}
