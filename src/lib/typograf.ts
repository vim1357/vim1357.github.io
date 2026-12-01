/**
 * Общее правило для всего сайта: предлоги, союзы и частицы не остаются
 * в конце строки. Пробелы заменяются на неразрывные прямо в DOM, поэтому
 * новые тексты писать можно как обычно.
 */
const NBSP = ' '

// Приклеиваются к следующему слову.
const BEFORE_NEXT = [
  // предлоги
  'в', 'во', 'без', 'до', 'из', 'изо', 'из-за', 'из-под', 'к', 'ко', 'на', 'над', 'надо', 'о', 'об',
  'обо', 'от', 'ото', 'по', 'под', 'подо', 'при', 'про', 'с', 'со', 'у', 'за', 'для', 'через',
  'между', 'перед', 'около', 'после', 'вне', 'кроме', 'вместо',
  // союзы
  'и', 'а', 'но', 'да', 'или', 'либо', 'что', 'как', 'чтобы', 'если', 'то', 'зато', 'когда', 'пока',
  'хотя', 'где',
  // частицы
  'не', 'ни', 'вот', 'уж', 'даже', 'лишь',
]

// Приклеиваются к предыдущему слову.
const AFTER_PREVIOUS = ['же', 'ли', 'ль', 'бы', 'б', 'ж']

const before = new RegExp(`(?<=^|[\\s(«„"])(${BEFORE_NEXT.join('|')}) +`, 'giu')
const after = new RegExp(` +(?=(?:${AFTER_PREVIOUS.join('|')})(?![\\p{L}\\p{N}-]))`, 'giu')

export const typograf = (text: string) => text.replace(before, `$1${NBSP}`).replace(after, NBSP)

const SKIP = 'script, style, textarea, input, code, pre, [contenteditable="true"]'

function fix(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.parentElement?.closest(SKIP)) return
    const text = node.nodeValue ?? ''
    const next = typograf(text)
    // Пишем только при изменении, иначе наблюдатель зациклится.
    if (next !== text) node.nodeValue = next
    return
  }
  node.childNodes.forEach(fix)
}

export function installTypograf(root: HTMLElement = document.body) {
  fix(root)
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData') fix(record.target)
      else record.addedNodes.forEach(fix)
    }
  }).observe(root, { subtree: true, childList: true, characterData: true })
}
