import { useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { money, product } from './collection'
import { Flat, Icon } from './ui'
import type { Store } from './main'
import {
  cancelOrderById,
  createSampleOrder,
  ensureOrderTracking,
  getOrderStage,
  getTimelineStep,
  loadOrders,
  setOrderTrackingStep,
  type OrderReceipt,
  type OrderStage,
  type TrackingStepIndex,
} from './ordersStore'
import { PackageTrackerMap } from './PackageTrackerMap'

type Filter = 'all' | OrderStage

const TIMELINE_STEPS = ['Placed', 'Sorting Hub', 'In Transit', 'Delivered'] as const

export function OrdersPage() {
  const { addMany } = useOutletContext<Store>()
  const [searchParams, setSearchParams] = useSearchParams()
  const [orders, setOrders] = useState<OrderReceipt[]>(loadOrders)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const param = searchParams.get('track')
    const initial = loadOrders()
    const target = param || initial[0]?.orderId
    return target ? { [target]: true } : {}
  })
  const [trackingId, setTrackingId] = useState<string | null>(() => {
    const param = searchParams.get('track')
    if (param) return param
    const initial = loadOrders()
    const firstActive = initial.find((o) => getOrderStage(o) !== 'cancelled')
    return firstActive?.orderId || null
  })
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)

  const counts = useMemo(() => {
    const result = { all: orders.length, active: 0, delivered: 0, cancelled: 0 }
    for (const order of orders) {
      result[getOrderStage(order)] += 1
    }
    return result
  }, [orders])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return orders.filter((order) => {
      if (filter !== 'all' && getOrderStage(order) !== filter) return false
      if (!term) return true
      if (order.orderId.toLowerCase().includes(term)) return true
      if (order.paymentMethod.toLowerCase().includes(term)) return true
      if (order.city.toLowerCase().includes(term)) return true
      if (order.tracking?.trackingNumber.toLowerCase().includes(term)) return true
      return order.items.some(
        (item) =>
          item.name.toLowerCase().includes(term) || item.color.toLowerCase().includes(term),
      )
    })
  }, [orders, filter, query])

  function handleReorder(order: OrderReceipt) {
    const validItems = order.items
      .filter((item) => product(item.id)?.sizes.includes(item.size))
      .map((item) => ({ id: item.id, size: item.size, qty: item.qty }))
    if (validItems.length > 0) addMany(validItems)
  }

  function handleCancel(orderId: string) {
    const updated = cancelOrderById(orderId)
    setOrders(updated)
    if (trackingId === orderId) setTrackingId(null)
    setConfirmCancelId(null)
  }

  function handleUpdateTrackingStep(
    orderId: string,
    step: TrackingStepIndex,
    locationLabel?: string,
  ) {
    const updated = setOrderTrackingStep(orderId, step, locationLabel)
    setOrders(updated)
  }

  function handleToggleTrack(orderId: string) {
    const next = trackingId === orderId ? null : orderId
    setTrackingId(next)
    if (next) {
      setSearchParams({ track: next }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  function handleTrySample() {
    const updated = createSampleOrder()
    setOrders(updated)
    const created = updated[0]
    if (created) {
      setExpandedIds((prev) => ({ ...prev, [created.orderId]: true }))
      setTrackingId(created.orderId)
      setSearchParams({ track: created.orderId }, { replace: true })
    }
  }

  return (
    <section className="orders-page">
      <div className="orders-heading">
        <div>
          <h1>My Orders</h1>
          <p className="muted">
            {orders.length} {orders.length === 1 ? 'order' : 'orders'} · Live package map &amp;
            local receipts
          </p>
        </div>
        <Link to="/shop" className="arrow">
          Continue shopping <Icon name="upRight" />
        </Link>
      </div>

      {orders.length > 0 && (
        <div className="orders-toolbar">
          <div className="orders-tabs" role="tablist" aria-label="Filter orders">
            {(
              [
                ['all', 'All'],
                ['active', 'Active'],
                ['delivered', 'Delivered'],
                ['cancelled', 'Cancelled'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={filter === key ? 'orders-tab active' : 'orders-tab'}
                onClick={() => setFilter(key)}
              >
                {label} <span className="price">{counts[key]}</span>
              </button>
            ))}
          </div>
          <input
            type="search"
            className="orders-search"
            placeholder="Search order ID, tracking #, or city"
            aria-label="Search orders by ID, tracking number, city, or item"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      {orders.length === 0 ? (
        <div className="orders-empty-card">
          <h2>No orders yet</h2>
          <p className="muted">
            Once you complete checkout, your Helan Queen Boutique orders, interactive package
            location map, and printable receipts will appear here.
          </p>
          <div className="orders-empty-actions">
            <Link to="/shop" className="solid row empty-cta">
              Explore the collection <Icon name="right" />
            </Link>
            <button type="button" className="order-secondary-btn" onClick={handleTrySample}>
              Preview sample order tracking
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="orders-empty-card">
          <h2>No matching orders</h2>
          <p className="muted">Try another search term or switch the order status filter.</p>
          <button
            type="button"
            className="upi-save-btn"
            onClick={() => {
              setFilter('all')
              setQuery('')
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="orders-cards">
          {filtered.map((order) => {
            const stage = getOrderStage(order)
            const step = getTimelineStep(order)
            const isOpen = Boolean(expandedIds[order.orderId])
            const isTracking = trackingId === order.orderId && stage !== 'cancelled'
            const confirmingCancel = confirmCancelId === order.orderId
            const tracking = ensureOrderTracking(order)

            return (
              <article
                key={order.orderId}
                className={stage === 'cancelled' ? 'order-card is-cancelled' : 'order-card'}
              >
                <div className="order-card-head">
                  <div>
                    <div className="order-card-title">
                      <strong>Order #{order.orderId}</strong>
                      <span className="order-stage-text">{order.status}</span>
                    </div>
                    <p className="muted order-card-meta">
                      {order.createdAt} · {tracking.trackingNumber} · {order.city} ·{' '}
                      {order.paymentMethod}
                      {order.upiRef ? ' · Ref ' + order.upiRef : ''}
                    </p>
                  </div>
                  <div className="order-card-total">
                    <span className="price">{money(order.total)} USD</span>
                    <button
                      type="button"
                      className="underline order-toggle-btn"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setExpandedIds((prev) => ({
                          ...prev,
                          [order.orderId]: !isOpen,
                        }))
                      }
                    >
                      {isOpen ? 'Hide details' : 'More details'}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="order-collapsible-body">

                {stage !== 'cancelled' && (
                  <div className="order-timeline" aria-label="Order progress">
                    {TIMELINE_STEPS.map((label, idx) => (
                      <div
                        key={label}
                        className={idx <= step ? 'timeline-step done' : 'timeline-step'}
                      >
                        <span className="timeline-dot" aria-hidden="true" />
                        <span className="timeline-label">{label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {isTracking && (
                  <PackageTrackerMap order={order} onUpdateStep={handleUpdateTrackingStep} />
                )}

                <div className="order-items-strip">
                  {order.items.map((item) => {
                    const p = product(item.id)
                    return (
                      <div className="order-item-row" key={item.id + item.size}>
                        <div className="order-item-thumb">
                          {p ? (
                            <Flat p={p} lazy />
                          ) : (
                            <span className="thumb-fallback" aria-hidden="true">
                              HQ
                            </span>
                          )}
                        </div>
                        <div className="order-item-info">
                          {p ? (
                            <Link to={'/product/' + p.id} className="order-item-link">
                              {item.name}
                            </Link>
                          ) : (
                            <span>{item.name}</span>
                          )}
                          <p className="muted">
                            {item.color} · Size {item.size} · Qty {item.qty}
                          </p>
                        </div>
                        <span className="price">{money(item.qty * item.unitPrice)}</span>
                      </div>
                    )
                  })}
                </div>

                  <div className="order-details-panel">
                    <div className="order-details-grid">
                      <div>
                        <h3>Delivery</h3>
                        <p>{order.customerName}</p>
                        <p className="muted">
                          {order.city}, {order.postalCode}
                        </p>
                        <p className="muted">Tracking: {tracking.trackingNumber}</p>
                        {order.giftWrap && (
                          <p className="muted">Complimentary lavender ribbon wrapping included</p>
                        )}
                      </div>
                      <div>
                        <h3>Payment</h3>
                        <p>{order.paymentMethod}</p>
                        {order.upiPayeeId && (
                          <p className="muted">Paid to: {order.upiPayeeId}</p>
                        )}
                        {order.upiRef && <p className="muted">UTR Ref: {order.upiRef}</p>}
                      </div>
                      <div>
                        <h3>Summary</h3>
                        <div className="detail-sum-row">
                          <span>Subtotal</span>
                          <span className="price">{money(order.subtotal)}</span>
                        </div>
                        {order.discount > 0 && (
                          <div className="detail-sum-row">
                            <span>Discount</span>
                            <span className="price">−{money(order.discount)}</span>
                          </div>
                        )}
                        <div className="detail-sum-row">
                          <span>Shipping</span>
                          <span className="price">
                            {order.shipping === 0 ? 'Complimentary' : money(order.shipping)}
                          </span>
                        </div>
                        <div className="detail-sum-row detail-sum-total">
                          <span>Total</span>
                          <span className="price">{money(order.total)} USD</span>
                        </div>
                      </div>
                    </div>
                  </div>

                <div className="order-card-actions">
                  {stage !== 'cancelled' && (
                    <button
                      type="button"
                      className={isTracking ? 'order-secondary-btn is-active' : 'upi-save-btn'}
                      aria-expanded={isTracking}
                      onClick={() => handleToggleTrack(order.orderId)}
                    >
                      {isTracking ? 'Hide package map' : 'Track package'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="order-secondary-btn"
                    onClick={() => handleReorder(order)}
                  >
                    Buy again
                  </button>
                  <button
                    type="button"
                    className="order-secondary-btn"
                    onClick={() => {
                      setExpandedIds((prev) => ({ ...prev, [order.orderId]: true }))
                      window.setTimeout(() => window.print(), 100)
                    }}
                  >
                    Print receipt
                  </button>
                  {stage === 'active' &&
                    (confirmingCancel ? (
                      <div className="cancel-confirm-inline">
                        <span className="muted">Cancel this order?</span>
                        <button
                          type="button"
                          className="order-cancel-confirm"
                          onClick={() => handleCancel(order.orderId)}
                        >
                          Yes, cancel
                        </button>
                        <button
                          type="button"
                          className="underline"
                          onClick={() => setConfirmCancelId(null)}
                        >
                          Keep order
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="underline order-cancel-trigger"
                        onClick={() => setConfirmCancelId(order.orderId)}
                      >
                        Cancel order
                      </button>
                    ))}
                </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
