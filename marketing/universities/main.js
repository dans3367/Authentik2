import '../common.js'
import { t } from '../i18n/locale.js'

const audiences = document.querySelectorAll('.audiences button')
const feedback = document.querySelector('.copy [role=status]')
for (const audience of audiences) {
  audience.onclick = () => {
    for (const option of audiences) {
      option.setAttribute('aria-pressed', option === audience)
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== audience
    }
    feedback.textContent = ''
  }
}

document.querySelector('#copy').onclick = async () => {
  const article = document.querySelector('.letter article:not([hidden])')
  const lines = article.querySelectorAll('h3, p:not(.sender)')
  try {
    await navigator.clipboard.writeText([...lines].map(line => line.textContent).join('\n\n'))
    feedback.textContent = t('Text copied', 'Texto copiado')
  } catch {
    const selection = getSelection()
    const range = document.createRange()
    range.setStartBefore(lines[0])
    range.setEndAfter(lines[lines.length - 1])
    selection.removeAllRanges()
    selection.addRange(range)
    feedback.textContent = t('Copy the selected text manually.', 'Copia manualmente el texto seleccionado.')
  }
}
