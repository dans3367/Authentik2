// Every v2 page loads this for the navigation menu.

// Every value goes in as text, so typed drafts are never parsed as markup.
export function element(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}

const menu = document.querySelector('.menu')
const setMenu = open => menu.setAttribute('aria-expanded', open)
const menuOpen = () => menu.getAttribute('aria-expanded') === 'true'
menu.onclick = () => setMenu(!menuOpen())
document.addEventListener('click', event => {
  if (event.target.closest('a') || !event.target.closest('.bar')) setMenu(false)
})
document.addEventListener('focusin', event => {
  if (!event.target.closest('.bar')) setMenu(false)
})
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !menuOpen()) return
  setMenu(false)
  menu.focus()
})
