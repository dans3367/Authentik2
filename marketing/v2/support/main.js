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
    feedback.textContent = 'Email address copied'
    timeout = setTimeout(() => { feedback.textContent = '' }, 3000)
  } catch {
    window.getSelection().selectAllChildren(address)
    feedback.textContent = 'Copy the selected address manually.'
  }
}
