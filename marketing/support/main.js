import { t } from '../i18n/locale.js'
import '../common.js'

const address = document.querySelector('a[href^="mailto:"]')
const copy = document.querySelector('#copy')
const feedback = document.querySelector('.contact-support [role=status]')
let timeout

copy.hidden = false
copy.onclick = async () => {
  clearTimeout(timeout)
  try {
    await navigator.clipboard.writeText(address.textContent.trim())
    feedback.textContent = t('Email address copied', 'Dirección de correo copiada')
    timeout = setTimeout(() => {
      feedback.textContent = ''
    }, 3000)
  } catch {
    window.getSelection().selectAllChildren(address)
    feedback.textContent = t('Copy the selected address manually.', 'Copia manualmente la dirección seleccionada.')
  }
}
