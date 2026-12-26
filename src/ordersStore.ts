export type PaymentMethod = 'Card' | 'UPI' | 'Cash on Delivery'

export type ReceiptItem = {
  id: string
  name: string
  color: string
  size: string
  qty: number
  unitPrice: number
}

export type OrderStage = 'active' | 'delivered' | 'cancelled'

export type TrackingStepIndex = 0 | 1 | 2 | 3 | 4

export type TrackingCheckpoint = {
  step: TrackingStepIndex
  label: string
  location: string
  time: string
}

export type TrackingInfo = {
  trackingNumber: string
  carrier: string
  step: TrackingStepIndex
  originQuery: string
  updatedAt: string
  checkpoints: TrackingCheckpoint[]
}

export type OrderReceipt = {
  orderId: string
  createdAt: string
  customerName: string
  city: string
  postalCode: string
  paymentMethod: PaymentMethod
  upiPayeeId?: string
  upiRef?: string
  giftWrap: boolean
  items: ReceiptItem[]
  subtotal: number
  discount: number
  shipping: number
  total: number
  status: string
  cancelled?: boolean
  delivered?: boolean
  tracking?: TrackingInfo
}

export const TRACKING_STAGES: ReadonlyArray<{
  step: TrackingStepIndex
  label: string
  statusText: string
  progress: number
}> = [
  { step: 0, label: 'Atelier', statusText: 'Order placed', progress: 0 },
  { step: 1, label: 'Sorting Hub', statusText: 'At sorting hub', progress: 0.28 },
  { step: 2, label: 'In Transit', statusText: 'In transit', progress: 0.56 },
  { step: 3, label: 'Out for Delivery', statusText: 'Out for delivery', progress: 0.84 },
  { step: 4, label: 'Delivered', statusText: 'Delivered', progress: 1 },
]

const ORDERS_KEY = 'helanqueen.orders.v1'

function formatNow(): string {
  return new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function defaultOriginForPayment(paymentMethod: PaymentMethod): string {
  return paymentMethod === 'UPI' ? 'Bengaluru, Karnataka, India' : 'New York, NY, USA'
}

export function createTrackingInfo(
  orderId: string,
  city: string,
  paymentMethod: PaymentMethod,
): TrackingInfo {
  const originQuery = defaultOriginForPayment(paymentMethod)
  const suffix = orderId.replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase() || '202601'
  const now = formatNow()
  return {
    trackingNumber: 'HQB-' + suffix,
    carrier: 'Helan Queen Courier',
    step: 1,
    originQuery,
    updatedAt: now,
    checkpoints: [
      {
        step: 0,
        label: 'Packed at boutique atelier',
        location: originQuery,
        time: now,
      },
      {
        step: 1,
        label: 'Arrived at regional sorting hub',
        location: `En route to ${city || 'destination'}`,
        time: now,
      },
    ],
  }
}

export function ensureOrderTracking(order: OrderReceipt): TrackingInfo {
  if (order.tracking && Array.isArray(order.tracking.checkpoints)) {
    return order.tracking
  }
  const base = createTrackingInfo(order.orderId, order.city, order.paymentMethod)
  const stage = getOrderStage(order)
  if (stage === 'delivered') {
    return {
      ...base,
      step: 4,
      checkpoints: [
        ...base.checkpoints,
        { step: 2, label: 'Departed sorting hub', location: 'In transit', time: order.createdAt },
        {
          step: 3,
          label: 'Out for delivery',
          location: order.city || 'Destination area',
          time: order.createdAt,
        },
        {
          step: 4,
          label: 'Delivered to recipient',
          location: `${order.city}${order.postalCode ? ' ' + order.postalCode : ''}`.trim(),
          time: order.createdAt,
        },
      ],
    }
  }
  return base
}

export function loadOrders(): OrderReceipt[] {
  try {
    const raw = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw
      .filter(
        (order): order is OrderReceipt =>
          Boolean(order) &&
          typeof order.orderId === 'string' &&
          Array.isArray(order.items) &&
          typeof order.total === 'number',
      )
      .slice(0, 20)
  } catch {
    return []
  }
}

export function saveOrders(orders: OrderReceipt[]) {
  try {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders.slice(0, 20)))
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function addOrder(order: OrderReceipt): OrderReceipt[] {
  const withTracking: OrderReceipt = {
    ...order,
    tracking: order.tracking ?? createTrackingInfo(order.orderId, order.city, order.paymentMethod),
  }
  const next = [withTracking, ...loadOrders()].slice(0, 20)
  saveOrders(next)
  return next
}

export function cancelOrderById(orderId: string): OrderReceipt[] {
  const next = loadOrders().map((order) =>
    order.orderId === orderId && !order.delivered
      ? { ...order, cancelled: true, status: 'Cancelled' }
      : order,
  )
  saveOrders(next)
  return next
}

export function setOrderTrackingStep(
  orderId: string,
  targetStep: TrackingStepIndex,
  locationLabel?: string,
): OrderReceipt[] {
  const now = formatNow()
  const next = loadOrders().map((order) => {
    if (order.orderId !== orderId || getOrderStage(order) === 'cancelled') return order
    const current = ensureOrderTracking(order)
    const stageMeta = TRACKING_STAGES[targetStep]
    const labelMap: Record<TrackingStepIndex, string> = {
      0: 'Packed at boutique atelier',
      1: 'Arrived at regional sorting hub',
      2: 'In transit along delivery corridor',
      3: 'Out for local delivery',
      4: 'Delivered to recipient',
    }
    const existing = current.checkpoints.filter((c) => c.step < targetStep)
    const updatedCheckpoint: TrackingCheckpoint = {
      step: targetStep,
      label: labelMap[targetStep],
      location:
        locationLabel ||
        (targetStep === 0
          ? current.originQuery
          : targetStep === 4
            ? `${order.city}${order.postalCode ? ' ' + order.postalCode : ''}`.trim()
            : `Transit checkpoint toward ${order.city}`),
      time: now,
    }
    const isDelivered = targetStep === 4
    return {
      ...order,
      delivered: isDelivered,
      status: stageMeta.statusText,
      tracking: {
        ...current,
        step: targetStep,
        updatedAt: now,
        checkpoints: [...existing, updatedCheckpoint],
      },
    }
  })
  saveOrders(next)
  return next
}

export function createSampleOrder(): OrderReceipt[] {
  const orderId = 'HQ-' + Math.floor(100000 + Math.random() * 900000)
  const sample: OrderReceipt = {
    orderId,
    createdAt: formatNow(),
    customerName: 'Sample Guest',
    city: 'Chennai',
    postalCode: '600001',
    paymentMethod: 'UPI',
    giftWrap: true,
    items: [
      {
        id: 'gust',
        name: 'Gust Sculpted Jacket',
        color: 'Vermilion',
        size: 'S',
        qty: 1,
        unitPrice: 245,
      },
    ],
    subtotal: 245,
    discount: 0,
    shipping: 0,
    total: 245,
    status: 'In transit',
    tracking: {
      ...createTrackingInfo(orderId, 'Chennai', 'UPI'),
      step: 2,
      checkpoints: [
        {
          step: 0,
          label: 'Packed at boutique atelier',
          location: 'Bengaluru, Karnataka, India',
          time: formatNow(),
        },
        {
          step: 1,
          label: 'Arrived at regional sorting hub',
          location: 'Bengaluru Dispatch Hub',
          time: formatNow(),
        },
        {
          step: 2,
          label: 'In transit along delivery corridor',
          location: 'En route to Chennai',
          time: formatNow(),
        },
      ],
    },
  }
  return addOrder(sample)
}

export function getOrderStage(order: OrderReceipt): OrderStage {
  if (order.cancelled || order.status.toLowerCase().includes('cancel')) return 'cancelled'
  if (order.delivered || order.tracking?.step === 4 || order.status.toLowerCase().includes('deliver')) {
    return 'delivered'
  }
  return 'active'
}

export function getTimelineStep(order: OrderReceipt): number {
  const stage = getOrderStage(order)
  if (stage === 'cancelled') return -1
  if (stage === 'delivered') return 3
  if (order.tracking) {
    if (order.tracking.step >= 4) return 3
    if (order.tracking.step >= 2) return 2
    if (order.tracking.step === 1) return 1
    return 0
  }
  const lower = order.status.toLowerCase()
  if (lower.includes('ship') || lower.includes('transit')) return 2
  if (lower.includes('prepar') || lower.includes('awaiting') || lower.includes('delivery')) return 1
  return 0
}
