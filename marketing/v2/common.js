// Every v2 page loads this for the navigation menu.

// Every value goes in as text, so typed drafts are never parsed as markup.
export function element(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}

const menu = document.querySelector('.menu')
const groups = document.querySelectorAll('.group')
const closeGroups = target => {
  for (const group of groups) if (!target || !group.contains(target)) group.open = false
}
const setMenu = open => {
  menu.setAttribute('aria-expanded', open)
  if (!open) closeGroups()
}
const menuOpen = () => menu.getAttribute('aria-expanded') === 'true'
menu.onclick = () => setMenu(!menuOpen())
matchMedia('(max-width: 960px)').addEventListener('change', () => setMenu(false))
document.addEventListener('click', event => {
  closeGroups(event.target)
  if (event.target.closest('a') || !event.target.closest('.bar')) setMenu(false)
})
document.addEventListener('focusin', event => {
  // In the small-screen menu, closing a group here would move the next one out from under the pointer.
  if (!menuOpen()) closeGroups(event.target)
  if (!event.target.closest('.bar')) setMenu(false)
})
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return
  const group = [...groups].find(group => group.open)
  if (group) {
    group.open = false
    group.querySelector('summary').focus()
  } else if (menuOpen()) {
    setMenu(false)
    menu.focus()
  }
})
