import { useLayoutEffect, type RefObject } from 'react'
import { animate, stagger, type AnimationPlaybackControls } from 'framer-motion'

const ease = [0.2, 0.75, 0.18, 1] as const
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

function openingAssets() {
  const images = Array.from(document.images).filter((image) => {
    if (image.matches('.swapper img + img')) return false
    const rect = image.getBoundingClientRect()
    return rect.width > 0 && rect.top < innerHeight && rect.bottom > 0
  })
  return Promise.allSettled([
    document.fonts.load('500 24px "Cormorant Garamond"'),
    document.fonts.load('500 16px "DM Sans"'),
    ...images.map((image) => {
      image.loading = 'eager'
      return image.decode()
    }),
  ])
}

function revealBoutique(intro: HTMLElement) {
  const parts = Array.from(intro.children)
  return animate([
    [
      parts,
      { opacity: [0, 1], transform: ['translateY(12px)', 'translateY(0px)'] },
      { duration: 0.45, delay: stagger(0.08), ease },
    ],
  ])
}

function liftIntro(intro: HTMLElement) {
  return animate(
    intro,
    { clipPath: ['inset(0% 0% 0% 0%)', 'inset(0% 0% 100% 0%)'], opacity: [1, 0.96] },
    { duration: 0.52, ease },
  )
}

function sequence() {
  const active = new Set<AnimationPlaybackControls>()
  const play = (control: AnimationPlaybackControls & { finished: Promise<unknown> }) => {
    active.add(control)
    control.finished.then(() => active.delete(control))
  }
  function rise(elements: Element[], delay = 0, interval = 0.04, distance = 14) {
    if (!elements.length) return
    play(
      animate(
        elements,
        {
          opacity: [0, 1],
          transform: ['translateY(' + distance + 'px)', 'translateY(0px)'],
        },
        { duration: 0.42, ease, delay: stagger(interval, { startDelay: delay }) },
      ),
    )
  }
  function wipe(elements: Element[], delay = 0, interval = 0.07) {
    if (!elements.length) return
    const mask = animate(
      elements,
      {
        clipPath: ['inset(0% 0% 100% 0%)', 'inset(0% 0% 0% 0%)'],
      },
      { duration: 0.58, delay: stagger(interval, { startDelay: delay }), ease },
    )
    play(mask)
    mask.finished.then(() =>
      elements.forEach((el) => {
        if (el instanceof HTMLElement) el.style.removeProperty('clip-path')
      }),
    )
  }
  const finish = () => {
    active.forEach((animation) => animation.complete())
    active.clear()
  }
  return { rise, wipe, finish }
}

function choreograph(opening: boolean) {
  const { rise, wipe, finish } = sequence()
  const all = (selector: string) => Array.from(document.querySelectorAll(selector))
  if (opening)
    rise(
      all('header > :not(nav), header nav > *').filter((el) => el.getClientRects().length),
      0,
      0.035,
      -8,
    )
  else wipe(all('.cover h1'))

  rise(all('.cover-intro span'), opening ? 0.04 : 0.08, 0.04, 10)
  wipe(all('.portrait'), 0.14, 0.08)
  rise(all('.category'), 0.42, 0.07, 18)
  rise(all('.caption > *'), 0.46, 0.04, 8)

  const entrances = new Map<Element, () => void>()
  function scene(selector: string, start: (node: Element, index: number) => void) {
    all(selector).forEach((el, i) => entrances.set(el, () => start(el, i)))
  }
  function lines(selector: string, delay = 0, interval = 0.045) {
    scene(selector, (el) => rise(Array.from(el.children), delay, interval))
  }
  scene('.about h1,.book h1,.shop h1,.checkout h1,.empty h1', (el) => wipe([el]))
  scene('.book > .row p,.empty > a,.closing-link,.pull,.team figcaption', (el) => rise([el], 0.06))
  lines('.contents,.filters nav,.section-heading,.chapter-label,.pick-title', 0.04)
  scene('.filters label', (el) => rise([el], 0.1))
  scene('.card', (el, i) => {
    const columns = innerWidth <= 1000 ? 2 : el.parentElement!.classList.contains('trio') ? 3 : 4
    rise([el], 0.04 * (i % columns), 0, 18)
  })
  scene(
    '.film,.book > img,.spreads img:not(.triptych > img),.materials > img,.about figure img,.stage',
    (el) => wipe([el]),
  )
  scene('.gallery-nav', (el) => rise([el], 0.18))
  scene('.triptych', (el) => wipe(Array.from(el.children), 0, 0.06))
  scene('.spreads p,.spreads figcaption', (el) => rise([el], 0.07))
  lines('.poster-type,.accessories > div,.studio-intro > div,.pick-grid', 0.06, 0.055)
  lines(
    '.about-lead article,.product > section:not(.gallery),.checkout > div > div,.checkout article',
    0.04,
    0.035,
  )
  lines('.chapter-columns article,.cloth-notes article,.team-columns article')
  lines('.workbench article,.diary-title,.diary figcaption,.notes-heading')
  scene('.workbench figcaption,.notes-spread', (el) => rise([el], 0.08))
  lines('.foot-top,footer > .row')
  scene('footer .wordmark', (el) => wipe([el]))

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entrances.get(entry.target)?.()
        observer.unobserve(entry.target)
        entrances.delete(entry.target)
      }
    },
    { rootMargin: '0px 0px 4% 0px' },
  )

  for (const [el, start] of entrances) {
    const rect = el.getBoundingClientRect()
    if (rect.top < innerHeight && rect.bottom > 0) start()
    else observer.observe(el)
  }
  return () => {
    observer.disconnect()
    entrances.clear()
    finish()
  }
}

export function useStorefrontMotion(path: string) {
  useLayoutEffect(() => {
    const intro = document.getElementById('intro')
    let dispose: (() => void) | undefined
    let reveal: AnimationPlaybackControls | undefined
    let curtain: AnimationPlaybackControls | undefined
    let cancelled = false
    let timeout: number | undefined
    const skip = () => {
      cancelled = true
      clearTimeout(timeout)
      curtain?.cancel()
      intro?.remove()
      dispose?.()
    }
    if (reduced.matches || !('IntersectionObserver' in window)) {
      skip()
      return
    }
    if (!intro) dispose = choreograph(false)
    else {
      const open = async () => {
        reveal = revealBoutique(intro)
        await Promise.race([
          Promise.all([
            openingAssets(),
            reveal.finished,
            new Promise((r) => window.setTimeout(r, 850)),
          ]),
          new Promise((resolve) => {
            timeout = window.setTimeout(resolve, 2400)
          }),
        ])
        clearTimeout(timeout)
        if (cancelled || !intro.isConnected) return
        curtain = liftIntro(intro)
        await curtain.finished
        if (cancelled) return
        intro.remove()
        dispose = choreograph(true)
      }
      open().catch(skip)
    }
    reduced.addEventListener('change', skip)
    return () => {
      cancelled = true
      clearTimeout(timeout)
      reveal?.cancel()
      curtain?.cancel()
      dispose?.()
      reduced.removeEventListener('change', skip)
    }
  }, [path])
}

export function useDrawerMotion(
  ref: RefObject<HTMLDialogElement | null>,
  placement: 'right' | 'top' = 'right',
) {
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog || reduced.matches) return
    const { rise, finish } = sequence()
    const slide = animate(
      dialog,
      {
        transform:
          placement === 'top'
            ? ['translateY(-100%)', 'translateY(0%)']
            : ['translateX(100%)', 'translateX(0%)'],
      },
      { duration: 0.3, ease },
    )
    const content = dialog.querySelectorAll(
      '.drawer-title, .menu a, .drawer > input, .result, .information > *, .bag-empty > *, .bag-lines .line, .subtotal > *',
    )
    rise(Array.from(content).slice(0, 10), 0.05, 0.022, placement === 'top' ? -9 : 9)
    const complete = () => {
      slide.complete()
      finish()
    }
    reduced.addEventListener('change', complete)
    return () => {
      reduced.removeEventListener('change', complete)
      complete()
    }
  }, [ref, placement])
}
