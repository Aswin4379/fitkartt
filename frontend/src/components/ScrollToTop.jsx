import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Resets viewport scroll to the very top (x: 0, y: 0) on every route transition
 * across both desktop and mobile browsers, bypassing smooth-scroll delay.
 */
export const forceScrollTop = () => {
  if (typeof window === 'undefined') return
  const htmlEl = document.documentElement
  const bodyEl = document.body
  const prevBehavior = htmlEl.style.scrollBehavior

  htmlEl.style.scrollBehavior = 'auto'
  window.scrollTo(0, 0)
  htmlEl.scrollTop = 0
  if (bodyEl) bodyEl.scrollTop = 0

  const rootEl = document.getElementById('root')
  if (rootEl && rootEl.scrollTop) rootEl.scrollTop = 0

  requestAnimationFrame(() => {
    window.scrollTo(0, 0)
    htmlEl.scrollTop = 0
    if (bodyEl) bodyEl.scrollTop = 0
    htmlEl.style.scrollBehavior = prevBehavior
  })
}

export default function ScrollToTop() {
  const { pathname, search, hash } = useLocation()

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }

    if (hash) {
      const targetId = hash.replace('#', '')
      const targetEl = document.getElementById(targetId)
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }

    forceScrollTop()
  }, [pathname, search, hash])

  return null
}
