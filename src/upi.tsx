import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import { Icon } from './ui'

export type MerchantUpi = {
  upiId: string
  payeeName: string
}

const MERCHANT_UPI_KEY = 'helanqueen.merchantUpi.v1'
const DEFAULT_PAYEE_NAME = 'Helan Queen Boutique'
const USD_TO_INR = 84
const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/

export function isValidUpiId(value: string) {
  return UPI_ID_REGEX.test(value.trim())
}

export function loadMerchantUpi(): MerchantUpi | null {
  try {
    const raw = JSON.parse(localStorage.getItem(MERCHANT_UPI_KEY) || 'null')
    if (raw && typeof raw.upiId === 'string' && isValidUpiId(raw.upiId)) {
      return {
        upiId: raw.upiId.trim(),
        payeeName:
          typeof raw.payeeName === 'string' && raw.payeeName.trim()
            ? raw.payeeName.trim().slice(0, 60)
            : DEFAULT_PAYEE_NAME,
      }
    }
    return null
  } catch {
    return null
  }
}

export function saveMerchantUpi(config: MerchantUpi | null) {
  try {
    if (!config) localStorage.removeItem(MERCHANT_UPI_KEY)
    else localStorage.setItem(MERCHANT_UPI_KEY, JSON.stringify(config))
  } catch {
    // Ignore storage errors gracefully
  }
}

export function buildUpiUri(config: MerchantUpi, amountInr: number, note: string) {
  const safeAmount = Math.max(1, Math.round(amountInr)).toFixed(2)
  const params = [
    'pa=' + encodeURIComponent(config.upiId.trim()),
    'pn=' + encodeURIComponent(config.payeeName.trim()),
    'am=' + encodeURIComponent(safeAmount),
    'cu=INR',
    'tn=' + encodeURIComponent(note.slice(0, 50)),
  ]
  return 'upi://pay?' + params.join('&')
}

export function UpiPaymentPanel({
  totalUsd,
  merchantUpi,
  onSaveMerchantUpi,
  utrRef,
  onUtrChange,
  error,
}: {
  totalUsd: number
  merchantUpi: MerchantUpi | null
  onSaveMerchantUpi: (config: MerchantUpi | null) => void
  utrRef: string
  onUtrChange: (value: string) => void
  error?: string
}) {
  const [editing, setEditing] = useState(!merchantUpi)
  const [draftId, setDraftId] = useState(merchantUpi?.upiId || '')
  const [draftName, setDraftName] = useState(merchantUpi?.payeeName || DEFAULT_PAYEE_NAME)
  const [bindError, setBindError] = useState('')
  const [copied, setCopied] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)

  const amountInr = Math.max(1, Math.round(totalUsd * USD_TO_INR))
  const upiUri = useMemo(() => {
    if (!merchantUpi) return ''
    return buildUpiUri(merchantUpi, amountInr, 'Helan Queen Boutique order')
  }, [merchantUpi, amountInr])

  useEffect(() => {
    let active = true
    if (!upiUri) {
      setQrDataUrl(null)
      return
    }
    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#22192d',
        light: '#fffdf9',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {
        if (active) setQrDataUrl(null)
      })
    return () => {
      active = false
    }
  }, [upiUri])

  function handleBind() {
    const cleanId = draftId.trim()
    const cleanName = draftName.trim() || DEFAULT_PAYEE_NAME
    if (!isValidUpiId(cleanId)) {
      setBindError('Enter a valid UPI ID (e.g., yourname@okaxis or shop@ybl).')
      return
    }
    const next = { upiId: cleanId, payeeName: cleanName.slice(0, 60) }
    saveMerchantUpi(next)
    onSaveMerchantUpi(next)
    setBindError('')
    setEditing(false)
  }

  function handleUnbind() {
    saveMerchantUpi(null)
    onSaveMerchantUpi(null)
    setDraftId('')
    setDraftName(DEFAULT_PAYEE_NAME)
    setBindError('')
    setEditing(true)
  }

  async function handleCopy() {
    if (!merchantUpi) return
    try {
      await navigator.clipboard.writeText(merchantUpi.upiId)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  if (editing || !merchantUpi) {
    return (
      <div className="upi-bind-box">
        <div className="row upi-bind-head">
          <strong>Bind your receiving UPI ID</strong>
          {merchantUpi && (
            <button type="button" className="underline" onClick={() => setEditing(false)}>
              Cancel
            </button>
          )}
        </div>
        <p className="muted method-note">
          Save your UPI ID to generate a scannable payment QR code and direct UPI app link for
          every order. Stored locally in your browser.
        </p>
        <div className="field-grid">
          <label className="field field-full">
            <span>Receiving UPI ID</span>
            <input
              type="text"
              autoComplete="off"
              placeholder="yourname@okaxis"
              value={draftId}
              onChange={(e) => {
                setDraftId(e.target.value)
                setBindError('')
              }}
            />
          </label>
          <label className="field field-full">
            <span>Account / Boutique name</span>
            <input
              type="text"
              autoComplete="off"
              placeholder={DEFAULT_PAYEE_NAME}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
            />
          </label>
        </div>
        {bindError && <small className="field-error">{bindError}</small>}
        {error && <small className="field-error">{error}</small>}
        <div className="upi-bind-actions">
          <button type="button" className="upi-save-btn" onClick={handleBind}>
            Save &amp; bind UPI ID
          </button>
          {merchantUpi && (
            <button type="button" className="underline" onClick={handleUnbind}>
              Remove saved UPI
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="upi-active-box">
      <div className="upi-qr-card">
        <div className="upi-qr-frame">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={'UPI payment QR code for ' + merchantUpi.upiId}
              width="220"
              height="220"
            />
          ) : (
            <span className="upi-qr-loading">Generating QR…</span>
          )}
        </div>
        <div className="upi-details">
          <p className="upi-payee">{merchantUpi.payeeName}</p>
          <p className="upi-amount price">
            ₹{amountInr.toLocaleString('en-IN')} INR
            <span className="muted"> (≈ ${totalUsd.toLocaleString('en-US')} USD)</span>
          </p>
          <div className="upi-id-row">
            <span className="upi-id-text">{merchantUpi.upiId}</span>
            <button type="button" className="upi-copy-btn" onClick={handleCopy}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="upi-app-actions">
            <a className="upi-launch-btn" href={upiUri}>
              Open UPI App <Icon name="upRight" />
            </a>
            <button
              type="button"
              className="underline upi-change-btn"
              onClick={() => {
                setDraftId(merchantUpi.upiId)
                setDraftName(merchantUpi.payeeName)
                setEditing(true)
              }}
            >
              Change UPI ID
            </button>
          </div>
          <p className="muted upi-apps-note">
            Scan or pay with Google Pay · PhonePe · Paytm · BHIM
          </p>
        </div>
      </div>

      <label className="field field-full upi-utr-field">
        <span>UPI Transaction / UTR Reference (optional)</span>
        <input
          type="text"
          autoComplete="off"
          placeholder="e.g., 436120987654"
          value={utrRef}
          onChange={(e) => onUtrChange(e.target.value.slice(0, 32))}
        />
        {error && <small className="field-error">{error}</small>}
      </label>
    </div>
  )
}
