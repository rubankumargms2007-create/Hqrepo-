import { StrictMode, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  Link,
  Outlet,
  RouterProvider,
  ScrollRestoration,
  useLocation,
} from 'react-router-dom'
import { Home, Lookbook } from './editorial'
import { Checkout, Missing, ProductPage, Shop } from './store'
import { categories, categoryPath, money, searchPieces, product, type Product } from './collection'
import { ASSET_BASE, Flat, Icon, Wordmark } from './ui'
import './styles.css'
import './editorial.css'
import { useStorefrontMotion, useDrawerMotion } from './motion'
import { About } from './about'
import { OrdersPage } from './orders'

type Panel = 'Search' | 'Bag' | 'Menu' | 'Shop' | 'Size guide' | 'Shipping & returns' | 'Privacy'
type Item = { id: string; size: string; qty: number }
type Line = Item & { p: Product }
export type Store = {
  open: (name: Panel) => void
  add: (p: Product, size: string) => void
  addMany: (entries: Item[]) => void
  clearBag: () => void
  lines: Line[]
  total: number
}
const bagKey = 'helanqueen.bag.v1'

// Early global listeners for Google Maps quota/auth errors (Case A Demo Key)
;(window as Window & { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'))
}
const origConsoleError = console.error
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args)
  const msg = args.map((a) => String(a)).join(' ')
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'))
  }
}
function getBag(): Item[] {
  try {
    const raw = JSON.parse(localStorage.getItem(bagKey) || '[]')
    return raw.filter(
      (i: Item) =>
        product(i.id)?.sizes.includes(i.size) && Number.isSafeInteger(i.qty) && i.qty > 0,
    )
  } catch {
    return []
  }
}

function App() {
  const [panel, open] = useState<Panel | null>(null)
  const [bag, setBag] = useState(getBag)
  const [storageError, setError] = useState(false)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false)

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true)
    window.addEventListener('gmp-quota-exceeded', onQuota)
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota)
  }, [])
  const lines = bag.map((i) => ({ ...i, p: product(i.id)! }))
  const total = lines.reduce((n, i) => n + i.qty * i.p.price, 0)
  const count = lines.reduce((n, i) => n + i.qty, 0)
  const location = useLocation()
  useStorefrontMotion(location.pathname)
  const main = useRef<HTMLElement>(null)
  const key = useRef(location.key)
  useLayoutEffect(() => {
    const path = location.pathname
    const id = path.split('/').at(-1)
    const item = path.startsWith('/product/') ? product(id) : undefined
    const label =
      item?.name ||
      categories.find((c) => categoryPath(c) === path) ||
      (
        {
          '/': "Women's Boutique",
          '/about': 'Our Boutique',
          '/lookbook': 'Lavender Grace — Lookbook',
          '/orders': 'My Orders',
          '/checkout': 'Checkout & Payment',
        } as Record<string, string>
      )[path] ||
      'Page unavailable'
    document.title = label + ' — Helan Queen Boutique'
    const description =
      item?.description ||
      (path === '/about'
        ? 'Step inside Helan Queen Boutique, an exclusive women’s atelier devoted to sculpted outerwear, satin silhouettes, and fine knitwear.'
        : path === '/lookbook'
          ? 'Lavender Grace presents refined women’s silhouettes for Autumn Winter 2026 from Helan Queen Boutique.'
          : 'Discover ' +
            label +
            ' from Helan Queen Boutique — curated exclusively for women, Autumn Winter 2026.')
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description)
    if (item) {
      document
        .querySelector('meta[property="og:image"]')
        ?.setAttribute('content', ASSET_BASE + item.id + '.webp')
    }
    if (key.current !== location.key) {
      open(null)
      main.current?.focus({ preventScroll: true })
      key.current = location.key
    }
  }, [location])

  useEffect(() => {
    try {
      localStorage.setItem(bagKey, JSON.stringify(bag))
    } catch {
      setError(true)
    }
  }, [bag])

  function add(p: Product, size: string) {
    const index = bag.findIndex((i) => i.id === p.id && i.size === size)
    if (index < 0) setBag([...bag, { id: p.id, size, qty: 1 }])
    else change(index, bag[index].qty + 1)
    open('Bag')
  }
  function change(index: number, qty: number) {
    setBag(bag.map((item, i) => (i === index ? { ...item, qty } : item)).filter((i) => i.qty > 0))
  }
  function clearBag() {
    setBag([])
  }
  function addMany(entries: Item[]) {
    setBag((prev) => {
      const next = prev.map((item) => ({ ...item }))
      for (const entry of entries) {
        if (!product(entry.id)?.sizes.includes(entry.size) || !Number.isSafeInteger(entry.qty) || entry.qty <= 0) {
          continue
        }
        const existing = next.find((i) => i.id === entry.id && i.size === entry.size)
        if (existing) existing.qty += entry.qty
        else next.push({ ...entry })
      }
      return next
    })
    open('Bag')
  }
  return (
    <>
      <a className="skip" href="#main">
        Jump to main content
      </a>
      {mapsQuotaExceeded && (
        <div className="gmp-quota-banner" role="alert">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <header>
        <Link to="/" className="mark" aria-label="Helan Queen Boutique home">
          <img src="/mark.svg" alt="" width="34" height="22" />
          <span>Helan Queen</span>
        </Link>
        <button className="mobile" onClick={() => open('Menu')}>
          <Icon name="menu" />
          Menu
        </button>
        <nav aria-label="Primary">
          <button aria-expanded={panel === 'Shop'} onClick={() => open('Shop')}>
            Shop <Icon name="plus" />
          </button>
          <Link to="/lookbook">Lookbook</Link>
          <Link to="/orders">Orders</Link>
          <Link to="/about">About</Link>
        </nav>
        <div className="header-actions">
          <button className="search" onClick={() => open('Search')} aria-label="Search">
            <Icon name="search" />
            <span>Search</span>
          </button>
          <button className="bag" onClick={() => open('Bag')}>
            Bag ({count})
          </button>
        </div>
      </header>
      <main id="main" tabIndex={-1} ref={main}>
        <div key={location.pathname} className="page">
          <Outlet context={{ open, add, addMany, clearBag, lines, total } satisfies Store} />
        </div>
      </main>
      <footer>
        <div className="foot-top">
          <Link to="/" className="foot-brand" aria-label="Helan Queen Boutique home">
            <img src="/mark.svg" alt="" width="44" height="28" />
          </Link>
          <div>
            {categories.map((c) => (
              <Link key={c} to={categoryPath(c)}>
                {c}
              </Link>
            ))}
          </div>
          <div>
            <Link to="/lookbook">Lookbook</Link>
            <Link to="/orders">My Orders</Link>
            <Link to="/about">About</Link>
            <button onClick={() => open('Size guide')}>Size guide</button>
          </div>
          <div>
            <button onClick={() => open('Shipping & returns')}>Shipping &amp; returns</button>
            <button onClick={() => open('Privacy')}>Privacy</button>
          </div>
          <button
            className="arrow"
            onClick={() => {
              window.scrollTo({
                top: 0,
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? 'instant'
                  : 'smooth',
              })
              document.querySelector<HTMLAnchorElement>('.mark')?.focus({ preventScroll: true })
            }}
          >
            Return to top <Icon name="up" />
          </button>
        </div>
        <Link to="/" aria-label="Helan Queen Boutique home" className="foot-wordmark-link">
          <Wordmark compact />
        </Link>
        <div className="row foot-meta">
          <span>© 2026 Helan Queen Boutique · Women’s Ready-to-Wear &amp; Accessories</span>
          <span>United States (USD $)</span>
        </div>
      </footer>
      {panel && (
        <Drawer
          key={panel}
          title={panel}
          placement={panel === 'Shop' ? 'top' : 'right'}
          close={() => open(null)}
        >
          {panel === 'Search' ? (
            <Search />
          ) : panel === 'Bag' ? (
            <>
              {storageError && (
                <p role="alert">Browser storage is blocked. Your bag will clear on page reload.</p>
              )}
              {lines.length === 0 ? (
                <div className="bag-empty">
                  <p>Your boutique bag is empty.</p>
                  <Link to="/shop" className="solid row">
                    Browse the collection <Icon name="right" />
                  </Link>
                </div>
              ) : (
                <>
                  <div className="bag-lines">
                    {lines.map(({ p, qty, size }, i) => (
                      <div className="line" key={p.id + size}>
                        <Link to={'/product/' + p.id}>
                          <Flat p={p} />
                        </Link>
                        <div>
                          <Link to={'/product/' + p.id}>{p.name}</Link>
                          <p>
                            {p.color} · {size}
                          </p>
                          <div className="stepper">
                            <button
                              aria-label={'Decrease ' + p.name + ' quantity'}
                              disabled={qty === 1}
                              onClick={() => change(i, qty - 1)}
                            >
                              <Icon name="minus" />
                            </button>
                            <span aria-live="polite">{qty}</span>
                            <button
                              aria-label={'Increase ' + p.name + ' quantity'}
                              onClick={() => change(i, qty + 1)}
                            >
                              <Icon name="plus" />
                            </button>
                          </div>
                        </div>
                        <div>
                          <span className="price">{money(qty * p.price)}</span>
                          <button className="underline" onClick={() => change(i, 0)}>
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="subtotal">
                    <div className="row" aria-live="polite">
                      Subtotal <span className="price">{money(total)} USD</span>
                    </div>
                    <Link className="solid row" to="/checkout">
                      Proceed to payment <Icon name="right" />
                    </Link>
                    <button className="underline" onClick={() => open(null)}>
                      Continue browsing
                    </button>
                  </div>
                </>
              )}
            </>
          ) : panel === 'Shop' || panel === 'Menu' ? (
            <nav className="menu" aria-label="Browse">
              {categories.map((c) => (
                <Link key={c} className="row" to={categoryPath(c)}>
                  {c}
                  <Icon name="upRight" />
                </Link>
              ))}
              {panel === 'Menu' && (
                <>
                  <Link to="/lookbook">Lookbook</Link>
                  <Link to="/orders">My Orders</Link>
                  <Link to="/about">About</Link>
                </>
              )}
            </nav>
          ) : panel === 'Size guide' ? (
            <div className="information">
              <p>
                Measure your body in centimeters before selecting a size. Choose outerwear and
                knitwear by chest width, and tailored trousers or denim by waist.
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Size</th>
                    <th>Chest</th>
                    <th>Waist</th>
                  </tr>
                </thead>
                <tbody>
                  {['XS', 'S', 'M', 'L', 'XL'].map((s, i) => (
                    <tr key={s}>
                      <th>{s}</th>
                      <td>
                        {80 + i * 8}–{87 + i * 8}
                      </td>
                      <td>
                        {60 + i * 8}–{67 + i * 8}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                Between measurements? Size up for a relaxed boutique drape. All accessories are
                produced in one universal size.
              </p>
            </div>
          ) : panel === 'Privacy' ? (
            <div className="information">
              <p>
                Your shopping bag and non-sensitive order receipts stay stored locally in your
                browser. Card numbers, expiry dates, and CVV codes are never saved or sent to any
                server.
              </p>
              <p>
                This boutique storefront runs locally with no tracking cookies or third-party
                analytics.
              </p>
            </div>
          ) : (
            <div className="information">
              <p>
                Complimentary shipping is included on orders of $200 or more, along with signature
                cream tissue and lavender ribbon gift wrapping. Standard shipping is $18.
              </p>
              <p>
                Payments on this site are simulated for demonstration—supporting Card, UPI, and Cash
                on Delivery previews without real charges.
              </p>
            </div>
          )}
        </Drawer>
      )}
      <ScrollRestoration />
    </>
  )
}

function Drawer({
  title,
  placement = 'right',
  close,
  children,
}: {
  title: string
  placement?: 'right' | 'top'
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => dialog.close()
  }, [])
  useDrawerMotion(ref, placement)
  return (
    <dialog
      ref={ref}
      className={placement === 'top' ? 'drawer-top' : undefined}
      aria-labelledby="drawer-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="drawer">
        <div className="row drawer-title">
          <h2 id="drawer-title">{title}</h2>
          <button aria-label="Close" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function Search() {
  const [query, set] = useState('')
  const matches = searchPieces(query)
  return (
    <>
      <input
        type="search"
        placeholder="Search garments, colors, or styles"
        aria-label="Search garments, colors, or styles"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      <p role="status">
        {!query
          ? 'Women’s collection (12 pieces)'
          : matches.length
            ? matches.length + (matches.length === 1 ? ' match' : ' matches')
            : 'No matches found. Try searching for “coat”, “skirt”, or “cream”.'}
      </p>
      {matches.map((p) => (
        <Link className="line result" key={p.id} to={'/product/' + p.id}>
          <Flat p={p} />
          <div>
            {p.name}
            <p>
              {p.category} · {p.color}
            </p>
          </div>
          <span className="price">{money(p.price)}</span>
        </Link>
      ))}
    </>
  )
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: 'shop/:category?', element: <Shop /> },
      { path: 'product/:id', element: <ProductPage /> },
      { path: 'lookbook', element: <Lookbook /> },
      { path: 'about', element: <About /> },
      { path: 'orders', element: <OrdersPage /> },
      { path: 'checkout', element: <Checkout /> },
      { path: '*', element: <Missing /> },
    ],
  },
])
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
