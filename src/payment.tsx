import { useState, type FormEvent } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { money } from './collection'
import { Flat, Icon } from './ui'
import type { Store } from './main'
import { loadMerchantUpi, UpiPaymentPanel, type MerchantUpi } from './upi'
import {
  addOrder,
  loadOrders,
  type OrderReceipt,
  type PaymentMethod,
} from './ordersStore'

const FREE_SHIPPING_THRESHOLD = 200
const STANDARD_SHIPPING = 18

function formatCardNumber(value: string) {
  return value
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim()
}

function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return digits.slice(0, 2) + '/' + digits.slice(2)
}

function isFutureExpiry(value: string) {
  const match = /^(\d{2})\/(\d{2})$/.exec(value.trim())
  if (!match) return false
  const month = Number(match[1])
  const year = 2000 + Number(match[2])
  if (month < 1 || month > 12) return false
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  return year > currentYear || (year === currentYear && month >= currentMonth)
}

export function Checkout() {
  const { lines, total: subtotal, open, clearBag } = useOutletContext<Store>()

  const [pastOrders, setPastOrders] = useState<OrderReceipt[]>(loadOrders)
  const [confirmed, setConfirmed] = useState<OrderReceipt | null>(null)
  const [processing, setProcessing] = useState(false)

  // Shipping form state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [giftWrap, setGiftWrap] = useState(true)

  // Promo code state
  const [promoInput, setPromoInput] = useState('')
  const [appliedPromo, setAppliedPromo] = useState<'QUEEN10' | 'LAVENDER' | null>(null)
  const [promoMessage, setPromoMessage] = useState('')

  // Payment method state (card details kept strictly in React memory during submission, never stored)
  const [method, setMethod] = useState<PaymentMethod>('Card')
  const [cardHolder, setCardHolder] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [cardExpiry, setCardExpiry] = useState('')
  const [cardCvv, setCardCvv] = useState('')
  const [merchantUpi, setMerchantUpi] = useState<MerchantUpi | null>(loadMerchantUpi)
  const [upiRef, setUpiRef] = useState('')

  const [errors, setErrors] = useState<Record<string, string>>({})

  const discount =
    appliedPromo === 'QUEEN10'
      ? Math.round(subtotal * 0.1)
      : appliedPromo === 'LAVENDER' && subtotal >= 150
        ? 25
        : 0
  const discountedSubtotal = Math.max(0, subtotal - discount)
  const shipping = discountedSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING
  const grandTotal = discountedSubtotal + shipping

  function applyPromo() {
    const code = promoInput.trim().toUpperCase()
    if (!code) {
      setPromoMessage('Enter a promo code to apply.')
      return
    }
    if (code === 'QUEEN10') {
      setAppliedPromo('QUEEN10')
      setPromoMessage('QUEEN10 applied — 10% boutique discount.')
      return
    }
    if (code === 'LAVENDER') {
      if (subtotal < 150) {
        setAppliedPromo(null)
        setPromoMessage('LAVENDER requires a subtotal of $150 or more.')
        return
      }
      setAppliedPromo('LAVENDER')
      setPromoMessage('LAVENDER applied — $25 off your order.')
      return
    }
    setAppliedPromo(null)
    setPromoMessage('Code not recognized. Try QUEEN10 or LAVENDER.')
  }

  function validateForm() {
    const next: Record<string, string> = {}
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.'
    if (phone.replace(/\D/g, '').length < 8) next.phone = 'Enter a valid phone number.'
    if (address.trim().length < 6) next.address = 'Enter your full street address.'
    if (city.trim().length < 2) next.city = 'Enter your city.'
    if (postalCode.trim().length < 4) next.postalCode = 'Enter a valid postal code.'

    if (method === 'Card') {
      if (cardHolder.trim().length < 2) next.cardHolder = 'Enter the name on the card.'
      const rawDigits = cardNumber.replace(/\D/g, '')
      if (rawDigits.length < 13 || rawDigits.length > 16) {
        next.cardNumber = 'Enter a valid 13–16 digit demo card number.'
      }
      if (!isFutureExpiry(cardExpiry)) next.cardExpiry = 'Enter a valid future expiry (MM/YY).'
      if (!/^\d{3,4}$/.test(cardCvv.trim())) next.cardCvv = 'Enter a 3 or 4 digit security code.'
    } else if (method === 'UPI') {
      if (!merchantUpi) {
        next.upi = 'Bind and save your receiving UPI ID above before confirming payment.'
      } else if (upiRef.trim() && !/^[a-zA-Z0-9-]{6,32}$/.test(upiRef.trim())) {
        next.upi = 'Enter a valid alphanumeric transaction reference (6–32 characters) or leave blank.'
      }
    }

    setErrors(next)
    return Object.keys(next).length === 0
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (processing || lines.length === 0) return
    if (!validateForm()) return

    setProcessing(true)
    const snapshot: OrderReceipt = {
      orderId: 'HQ-' + Math.floor(1000 + Math.random() * 9000),
      createdAt: new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
      customerName: fullName.trim(),
      city: city.trim(),
      postalCode: postalCode.trim(),
      paymentMethod: method,
      upiPayeeId: method === 'UPI' ? merchantUpi?.upiId : undefined,
      upiRef: method === 'UPI' && upiRef.trim() ? upiRef.trim() : undefined,
      giftWrap,
      items: lines.map(({ p, size, qty }) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        size,
        qty,
        unitPrice: p.price,
      })),
      subtotal,
      discount,
      shipping,
      total: grandTotal,
      status:
        method === 'Cash on Delivery'
          ? 'Confirmed — Pay on delivery'
          : method === 'UPI'
            ? 'Confirmed — Awaiting UPI verification'
            : 'Confirmed — Preparing shipment',
    }

    window.setTimeout(() => {
      // Clear sensitive in-memory payment fields right away
      setCardNumber('')
      setCardExpiry('')
      setCardCvv('')
      setUpiRef('')
      setCardHolder('')

      const updated = addOrder(snapshot)
      setPastOrders(updated)
      setConfirmed(snapshot)
      clearBag()
      setProcessing(false)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }, 950)
  }

  if (confirmed) {
    return (
      <section className="checkout payment-page">
        <div className="receipt-panel">
          <div className="receipt-head">
            <p className="kicker">Helan Queen Boutique · Order Receipt</p>
            <h1>Order #{confirmed.orderId} Confirmed</h1>
            <p className="muted">
              {confirmed.createdAt} · {confirmed.status}
            </p>
          </div>

          <div className="receipt-grid">
            <div>
              <h3>Delivery</h3>
              <p>{confirmed.customerName}</p>
              <p className="muted">
                {confirmed.city}, {confirmed.postalCode}
              </p>
              {confirmed.giftWrap && (
                <p className="muted">Complimentary lavender ribbon gift wrapping included</p>
              )}
            </div>
            <div>
              <h3>Payment</h3>
              <p>{confirmed.paymentMethod}</p>
              {confirmed.upiPayeeId ? (
                <p className="muted">
                  Payee: {confirmed.upiPayeeId}
                  {confirmed.upiRef ? ' · Ref ' + confirmed.upiRef : ''}
                </p>
              ) : (
                <p className="muted">Demo checkout — no real charge was made</p>
              )}
            </div>
          </div>

          <div className="receipt-items">
            {confirmed.items.map((item) => (
              <div className="receipt-row" key={item.id + item.size}>
                <span>
                  {item.name} · {item.color} · {item.size} × {item.qty}
                </span>
                <span className="price">{money(item.qty * item.unitPrice)}</span>
              </div>
            ))}
          </div>

          <div className="receipt-totals">
            <div className="row">
              <span>Subtotal</span>
              <span className="price">{money(confirmed.subtotal)}</span>
            </div>
            {confirmed.discount > 0 && (
              <div className="row">
                <span>Boutique discount</span>
                <span className="price">−{money(confirmed.discount)}</span>
              </div>
            )}
            <div className="row">
              <span>Shipping</span>
              <span className="price">
                {confirmed.shipping === 0 ? 'Complimentary' : money(confirmed.shipping)}
              </span>
            </div>
            <div className="row receipt-grand">
              <span>Total</span>
              <span className="price">{money(confirmed.total)} USD</span>
            </div>
          </div>

          <div className="receipt-actions">
            <Link to={'/orders?track=' + encodeURIComponent(confirmed.orderId)} className="solid row">
              Track package <Icon name="right" />
            </Link>
            <Link to="/orders" className="upi-save-btn">
              View my orders
            </Link>
            <Link to="/shop" className="order-secondary-btn">
              Continue shopping
            </Link>
            <button
              className="arrow underline"
              type="button"
              onClick={() => window.print()}
            >
              Print receipt <Icon name="upRight" />
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (!lines.length) {
    return (
      <section className="checkout payment-page">
        <div className="empty">
          <h1>Your bag is empty</h1>
          <p className="muted">Add pieces from our women’s collection before proceeding to payment.</p>
          <Link to="/shop" className="solid row empty-cta">
            Explore the collection <Icon name="right" />
          </Link>
        </div>
        {pastOrders.length > 0 && (
          <div className="past-orders">
            <div className="row">
              <h2>Recent Orders</h2>
              <Link to="/orders" className="arrow">
                View all orders <Icon name="upRight" />
              </Link>
            </div>
            <div className="orders-list">
              {pastOrders.map((order) => (
                <div className="order-item" key={order.orderId}>
                  <div>
                    <strong>Order #{order.orderId}</strong>
                    <p className="muted">
                      {order.createdAt} · {order.paymentMethod} · {order.items.length}{' '}
                      {order.items.length === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  <div className="order-item-right">
                    <span className="price">{money(order.total)} USD</span>
                    <span className="muted">{order.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    )
  }

  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - discountedSubtotal)

  return (
    <section className="checkout payment-page">
      <div className="payment-heading">
        <h1>Checkout &amp; Payment</h1>
        <p className="muted">
          Demo storefront payment — no real card is charged and card details are never stored.
        </p>
      </div>

      <div className="payment-layout">
        <form className="payment-form" onSubmit={handleSubmit} noValidate>
          <div className="pay-card">
            <h2>Shipping Details</h2>
            <div className="field-grid">
              <label className="field field-full">
                <span>Full name</span>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="Priya Nair"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                {errors.fullName && <small className="field-error">{errors.fullName}</small>}
              </label>
              <label className="field">
                <span>Email address</span>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {errors.email && <small className="field-error">{errors.email}</small>}
              </label>
              <label className="field">
                <span>Phone number</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  placeholder="+1 555 234 5678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                {errors.phone && <small className="field-error">{errors.phone}</small>}
              </label>
              <label className="field field-full">
                <span>Street address</span>
                <input
                  type="text"
                  autoComplete="street-address"
                  placeholder="24 Lavender Lane, Apt 4B"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
                {errors.address && <small className="field-error">{errors.address}</small>}
              </label>
              <label className="field">
                <span>City</span>
                <input
                  type="text"
                  autoComplete="address-level2"
                  placeholder="New York"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
                {errors.city && <small className="field-error">{errors.city}</small>}
              </label>
              <label className="field">
                <span>Postal code</span>
                <input
                  type="text"
                  autoComplete="postal-code"
                  placeholder="10012"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                />
                {errors.postalCode && <small className="field-error">{errors.postalCode}</small>}
              </label>
            </div>
            <label className="gift-toggle">
              <input
                type="checkbox"
                checked={giftWrap}
                onChange={(e) => setGiftWrap(e.target.checked)}
              />
              <span>Include complimentary cream tissue &amp; lavender ribbon wrapping</span>
            </label>
          </div>

          <div className="pay-card">
            <h2>Payment Method</h2>
            <div className="method-tabs" role="tablist" aria-label="Payment method">
              {(['Card', 'UPI', 'Cash on Delivery'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={method === option}
                  className={method === option ? 'method-tab active' : 'method-tab'}
                  onClick={() => {
                    setMethod(option)
                    setErrors({})
                  }}
                >
                  {option}
                </button>
              ))}
            </div>

            {method === 'Card' && (
              <div className="field-grid">
                <label className="field field-full">
                  <span>Name on card</span>
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder="Priya Nair"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                  />
                  {errors.cardHolder && <small className="field-error">{errors.cardHolder}</small>}
                </label>
                <label className="field field-full">
                  <span>Card number (demo only)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                  />
                  {errors.cardNumber && <small className="field-error">{errors.cardNumber}</small>}
                </label>
                <label className="field">
                  <span>Expiry (MM/YY)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="08/28"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                  />
                  {errors.cardExpiry && <small className="field-error">{errors.cardExpiry}</small>}
                </label>
                <label className="field">
                  <span>CVV</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    placeholder="123"
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                  {errors.cardCvv && <small className="field-error">{errors.cardCvv}</small>}
                </label>
              </div>
            )}

            {method === 'UPI' && (
              <UpiPaymentPanel
                totalUsd={grandTotal}
                merchantUpi={merchantUpi}
                onSaveMerchantUpi={setMerchantUpi}
                utrRef={upiRef}
                onUtrChange={setUpiRef}
                error={errors.upi}
              />
            )}

            {method === 'Cash on Delivery' && (
              <div className="cod-note">
                <p>
                  Pay <strong className="price">{money(grandTotal)} USD</strong> in cash or via UPI
                  when your boutique parcel arrives.
                </p>
                <p className="muted">
                  Please ensure your phone number and delivery address above are accurate for
                  courier verification.
                </p>
              </div>
            )}

            <button className="solid row pay-submit" type="submit" disabled={processing}>
              <span>
                {processing
                  ? 'Confirming order…'
                  : method === 'Cash on Delivery'
                    ? `Place Order · ${money(grandTotal)} USD`
                    : method === 'UPI'
                      ? `Confirm UPI Order · ₹${Math.round(grandTotal * 84).toLocaleString('en-IN')}`
                      : `Pay ${money(grandTotal)} USD`}
              </span>
              <Icon name="right" />
            </button>
            <p className="payment-disclaimer muted">
              Simulated checkout for Helan Queen Boutique. Do not enter real bank or card
              credentials; no actual payment is processed.
            </p>
          </div>
        </form>

        <aside className="pay-card pay-summary" aria-label="Order summary">
          <div className="row summary-head">
            <h2>Order Summary</h2>
            <button type="button" className="underline" onClick={() => open('Bag')}>
              Edit bag
            </button>
          </div>

          <div className="summary-lines">
            {lines.map(({ p, size, qty }) => (
              <div className="line" key={p.id + size}>
                <Flat p={p} />
                <div>
                  <Link to={'/product/' + p.id}>{p.name}</Link>
                  <p>
                    {p.color} · {size} · Qty {qty}
                  </p>
                </div>
                <span className="price">{money(qty * p.price)}</span>
              </div>
            ))}
          </div>

          <div className="promo-box">
            <div className="promo-row">
              <input
                type="text"
                placeholder="Promo code"
                aria-label="Promo code"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
              />
              <button type="button" className="promo-apply" onClick={applyPromo}>
                Apply
              </button>
            </div>
            <p className="muted promo-hint">
              {promoMessage || 'Try QUEEN10 (10% off) or LAVENDER ($25 off $150+).'}
            </p>
          </div>

          <div className="summary-totals">
            <div className="row">
              <span>Subtotal</span>
              <span className="price">{money(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="row summary-discount">
                <span>Discount ({appliedPromo})</span>
                <span className="price">−{money(discount)}</span>
              </div>
            )}
            <div className="row">
              <span>Shipping</span>
              <span className="price">{shipping === 0 ? 'Complimentary' : money(shipping)}</span>
            </div>
            {remainingForFreeShipping > 0 && (
              <p className="muted shipping-hint">
                Add <span className="price">{money(remainingForFreeShipping)}</span> more for
                complimentary shipping.
              </p>
            )}
            <div className="row summary-grand">
              <span>Total</span>
              <span className="price">{money(grandTotal)} USD</span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
