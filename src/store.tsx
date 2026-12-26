import { useState } from 'react'
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import {
  categories,
  categoryPath,
  money,
  outfits,
  pieces,
  product,
  selectPieces,
  type Product,
} from './collection'
import { Flat, Grid, Gallery, Heading, Icon, Photo } from './ui'
import type { Store } from './main'

export function Missing() {
  return (
    <section className="empty">
      <h1>Page unavailable</h1>
      <Link to="/shop" className="arrow">
        Explore the lineup <Icon name="right" />
      </Link>
    </section>
  )
}

export function Shop() {
  const { category } = useParams()
  const [params, set] = useSearchParams()
  const title = categories.find(
    (c) => categoryPath(c) === (category ? '/shop/' + category : '/shop'),
  )
  if (!title) return <Missing />
  const items = pieces.filter((p) => !category || p.category.toLowerCase() === category)
  const sort = params.get('sort')
  if (sort === 'asc' || sort === 'desc')
    items.sort((a, b) => (sort === 'asc' ? 1 : -1) * (a.price - b.price))
  return (
    <section className="shop">
      <h1>{title}</h1>
      <div className="filters row">
        <nav aria-label="Collection">
          {categories.map((c) => (
            <Link key={c} to={categoryPath(c)} aria-current={title === c ? 'page' : undefined}>
              {c}
            </Link>
          ))}
        </nav>
        <label>
          {sort === 'asc' ? 'Lowest first' : sort === 'desc' ? 'Highest first' : 'Order by'}{' '}
          <Icon name="down" />
          <select
            aria-label="Sort by"
            value={sort || ''}
            onChange={(e) => set(e.target.value ? { sort: e.target.value } : {})}
          >
            <option value="">Curated</option>
            <option value="asc">Price: lowest first</option>
            <option value="desc">Price: highest first</option>
          </select>
        </label>
      </div>
      <Grid items={items} />
    </section>
  )
}

export function ProductPage() {
  const { id } = useParams()
  const p = product(id)
  return p ? <ProductView key={id} p={p} /> : <Missing />
}

function ProductView({ p }: { p: Product }) {
  const { open, add } = useOutletContext<Store>()
  const look = outfits.findIndex((ids) => ids.includes(p.id))
  const many = p.sizes.length > 1
  const [size, choose] = useState(many ? '' : p.sizes[0])
  const [error, warn] = useState(false)
  return (
    <>
      <div className="product">
        <Gallery
          label={p.name + ' imagery'}
          slides={[
            <Flat p={p} />,
            <Photo frame={p.frame} sizes="(max-width:740px) 100vw,55vw" eager />,
          ]}
        />
        <section>
          <Link className="arrow breadcrumb" to={categoryPath(p.category)}>
            <Icon name="left" />
            {p.category}
          </Link>
          <h1>{p.name}</h1>
          <div className="row">
            <span>{p.color}</span>
            <span className="price">{money(p.price)} USD</span>
          </div>
          <p>{p.description}</p>
          {many && (
            <div className="row">
              Sizing
              <button className="underline" onClick={() => open('Size guide')}>
                Fit chart
              </button>
            </div>
          )}
          <div className="sizes" role="group" aria-label="Select size">
            {many
              ? p.sizes.map((s) => (
                  <button
                    key={s}
                    aria-pressed={size === s}
                    onClick={() => {
                      choose(s)
                      warn(false)
                    }}
                  >
                    {s}
                  </button>
                ))
              : 'One size'}
          </div>
          {error && (
            <p className="error" role="alert">
              Pick a size before adding to bag.
            </p>
          )}
          <button className="solid row" onClick={() => (size ? add(p, size) : warn(true))}>
            Add to bag <Icon name="plus" />
          </button>
          <details>
            <summary>
              Fabric &amp; fit
              <Icon name="plus" />
            </summary>
            <p>{p.detail}</p>
            {['gust', 'drop', 'bias'].includes(p.id) && (
              <Link className="arrow" to={'/about#study-' + p.id}>
                Explore textile study <Icon name="upRight" />
              </Link>
            )}
          </details>
          <button className="service row" onClick={() => open('Shipping & returns')}>
            Shipping &amp; returns
            <Icon name="upRight" />
          </button>
        </section>
      </div>
      <Heading title="Styled with" to={'/lookbook#look-' + (look + 1)}>
        View lookbook
      </Heading>
      <Grid items={selectPieces((outfits[look] || []).filter((id) => id !== p.id))} />
    </>
  )
}

export { Checkout } from './payment'
