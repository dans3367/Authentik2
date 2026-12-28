export const spanish = document.documentElement.lang === 'es'
export const locale = spanish ? 'es-US' : 'en-US'
export const t = (en, es) => spanish ? es : en
