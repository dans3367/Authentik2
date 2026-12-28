// Every main site page loads this for the navigation menu and footer.

if (document.querySelector('footer .wordmark')) import('./footer.js')

// Every value goes in as text, so typed drafts are never parsed as markup.
export function element(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}

// Observe the words separately because they stack on small screens.
if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= 0.15) entry.target.dataset.visible = 'true'
      else if (!entry.isIntersecting) entry.target.dataset.visible = 'false'
    }
  }, { threshold: [0, 0.15] })
  for (const word of document.querySelectorAll('.signoff svg')) {
    word.dataset.visible = 'false'
    reveal.observe(word)
  }
}

// Away from the top of the page, the logo is only its symbol. The ad pages have no bar.
const bar = document.querySelector('.bar')
if (bar) {
  const shrinkLogo = () => bar.classList.toggle('scrolled', scrollY > 8)
  addEventListener('scroll', shrinkLogo, { passive: true })
  shrinkLogo()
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

// Retain deep links when switching languages, including ?show=appointments#tour.
const language = document.querySelector('.language')
if (language) {
  const syncLanguageLink = () => {
    language.search = location.search
    language.hash = location.hash
  }
  syncLanguageLink()
  addEventListener('hashchange', syncLanguageLink)
  addEventListener('popstate', syncLanguageLink)
  language.addEventListener('click', syncLanguageLink)
}
