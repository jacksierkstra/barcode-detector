// What both benchmarks do with their results.
import { byId, copyButton, element } from './dom.ts'
import { issueUrl } from './issue.ts'

const text = element('code', { id: 'issue-text' })
const link = element('a', { id: 'issue', className: 'button', target: '_blank', rel: 'noopener', textContent: 'Open an issue on GitHub' })

/** Fills the part of the page for sharing the results. */
function addShare(): void {
  const pre = element('pre', { tabIndex: 0, ariaLabel: 'Text of the issue' })
  pre.append(text)
  const code = element('div', { className: 'code' })
  code.append(pre, copyButton(() => text.textContent ?? ''))
  const button = element('p')
  button.append(link)
  byId('share', HTMLElement).append(
    element('h3', { textContent: 'Share them' }),
    element('p', { textContent: 'This opens a new issue on GitHub with the text below, which also names your browser. Nothing is sent until you submit it there. If the form is empty, copy the text.' }),
    button,
    code,
  )
}
addShare()

/** Only some browsers tell the model; the visitor can fill it in. */
export async function modelOf(): Promise<string> {
  const { userAgentData } = navigator as Navigator & { userAgentData?: { getHighEntropyValues(hints: string[]): Promise<{ model?: string }> } }
  const values = await userAgentData?.getHighEntropyValues(['model']).catch(() => undefined)
  return values?.model ?? ''
}

export function rowOf(tag: 'th' | 'td', cells: (string | Node)[]): HTMLElement {
  const row = element('tr')
  row.append(...cells.map((content) => {
    const cell = element(tag)
    cell.append(content)
    return cell
  }))
  return row
}

/** Shows the results, with `body` as the text of an issue that can be opened. */
export function showResults(lines: string[], title: string, body: string): void {
  byId('summary', HTMLElement).replaceChildren(...lines.map((textContent) => element('li', { textContent })))
  text.textContent = body
  link.href = issueUrl(title, body)
  const results = byId('results-panel', HTMLElement)
  results.hidden = false
  results.scrollIntoView()
}
