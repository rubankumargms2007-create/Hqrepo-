import { useEffect, useMemo, useRef, useState } from 'react'
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps'
import {
  ensureOrderTracking,
  TRACKING_STAGES,
  type OrderReceipt,
  type TrackingStepIndex,
} from './ordersStore'

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined

type LatLng = { lat: number; lng: number }

type ResolvedPoint = {
  location: LatLng
  address: string
  name: string
}

type ActiveWindow = 'origin' | 'package' | 'destination' | null

// In-memory session cache (plain object to avoid shadowing global Map)
const geocodeCache: Record<string, ResolvedPoint> = {}

function isQuotaError(err: unknown): boolean {
  if (!err) return false
  const text = err instanceof Error ? err.message : String(err)
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceeded') ||
    text.includes('OverQuota') ||
    text.includes('429')
  )
}

function triggerQuotaBanner() {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'))
}

function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

function formatDuration(ms: number): string {
  const totalMins = Math.max(1, Math.round(ms / 60000))
  const hours = Math.floor(totalMins / 60)
  const mins = totalMins % 60
  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    const remH = hours % 24
    return remH > 0 ? `${days}d ${remH}h` : `${days}d`
  }
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  return `${totalMins} min`
}

function toLatLng(point: google.maps.LatLng | google.maps.LatLngLiteral): LatLng {
  if (typeof (point as google.maps.LatLng).lat === 'function') {
    const ll = point as google.maps.LatLng
    return { lat: ll.lat(), lng: ll.lng() }
  }
  return point as LatLng
}

function interpolateOnPath(path: LatLng[], progress: number): { point: LatLng; splitIndex: number } {
  if (path.length === 0) return { point: { lat: 0, lng: 0 }, splitIndex: 0 }
  if (path.length === 1 || progress <= 0) return { point: path[0], splitIndex: 0 }
  if (progress >= 1) return { point: path[path.length - 1], splitIndex: path.length - 1 }
  const scaled = progress * (path.length - 1)
  const idx = Math.floor(scaled)
  const frac = scaled - idx
  const a = path[idx]
  const b = path[Math.min(idx + 1, path.length - 1)]
  return {
    point: {
      lat: a.lat + (b.lat - a.lat) * frac,
      lng: a.lng + (b.lng - a.lng) * frac,
    },
    splitIndex: idx,
  }
}

function PackageIconSvg() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" />
      <path d="m3 7 9 5 9-5" />
      <path d="M12 22V12" />
    </svg>
  )
}

type TrackerMapInnerProps = {
  originQuery: string
  destinationQuery: string
  customDestLatLng: LatLng | null
  step: TrackingStepIndex
  orderId: string
  trackingNumber: string
  onRouteMeta: (meta: {
    distanceKm: number
    remainingKm: number
    remainingDuration: string
    originLabel: string
    destinationLabel: string
    currentLabel: string
    isGeodesic: boolean
    loading: boolean
    error: string | null
  }) => void
}

function TrackerMapInner({
  originQuery,
  destinationQuery,
  customDestLatLng,
  step,
  orderId,
  trackingNumber,
  onRouteMeta,
}: TrackerMapInnerProps) {
  const map = useMap()
  const placesLib = useMapsLibrary('places')
  const routesLib = useMapsLibrary('routes')

  const [originPt, setOriginPt] = useState<ResolvedPoint | null>(null)
  const [destPt, setDestPt] = useState<ResolvedPoint | null>(null)
  const [routePath, setRoutePath] = useState<LatLng[]>([])
  const [distanceMeters, setDistanceMeters] = useState<number>(0)
  const [durationMillis, setDurationMillis] = useState<number>(0)
  const [isGeodesic, setIsGeodesic] = useState(false)
  const [resolving, setResolving] = useState(true)
  const [routeError, setRouteError] = useState<string | null>(null)
  const [activeWindow, setActiveWindow] = useState<ActiveWindow>('package')

  const [originMarkerRef, originMarker] = useAdvancedMarkerRef()
  const [packageMarkerRef, packageMarker] = useAdvancedMarkerRef()
  const [destMarkerRef, destMarker] = useAdvancedMarkerRef()

  const polylinesRef = useRef<google.maps.Polyline[]>([])
  const lastPlaceKeyRef = useRef<string | null>(null)
  const lastRouteKeyRef = useRef<string | null>(null)
  const placeInFlightRef = useRef<{ key: string; promise: Promise<[ResolvedPoint | null, ResolvedPoint | null]> } | null>(null)
  const routeInFlightRef = useRef<{
    key: string
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>
  } | null>(null)
  const onRouteMetaRef = useRef(onRouteMeta)

  useEffect(() => {
    onRouteMetaRef.current = onRouteMeta
  })

  const customDestKey = customDestLatLng
    ? `${customDestLatLng.lat.toFixed(5)},${customDestLatLng.lng.toFixed(5)}`
    : ''
  const placeRequestKey = `${originQuery}|${destinationQuery}|${customDestKey}`

  // Step 1: Resolve real origin & destination coordinates via Places API (New)
  useEffect(() => {
    if (!placesLib) return
    if (lastPlaceKeyRef.current === placeRequestKey && originPt && destPt) {
      return
    }

    let cancelled = false

    async function searchOne(query: string): Promise<ResolvedPoint | null> {
      const normalized = query.trim().toLowerCase()
      if (!normalized) return null
      if (geocodeCache[normalized]) return geocodeCache[normalized]
      const { places } = await placesLib!.Place.searchByText({
        textQuery: query,
        fields: ['location', 'formattedAddress', 'displayName'],
        maxResultCount: 1,
      })
      const first = places?.[0]
      if (!first?.location) return null
      const resolved: ResolvedPoint = {
        location: toLatLng(first.location),
        address: first.formattedAddress || query,
        name: first.displayName || query,
      }
      geocodeCache[normalized] = resolved
      return resolved
    }

    const resolveBoth = (): Promise<[ResolvedPoint | null, ResolvedPoint | null]> => {
      if (placeInFlightRef.current?.key === placeRequestKey) {
        return placeInFlightRef.current.promise
      }
      const originPromise = searchOne(originQuery)
      const destPromise: Promise<ResolvedPoint | null> = customDestLatLng
        ? Promise.resolve({
            location: customDestLatLng,
            address: 'Your current location',
            name: 'Current device location',
          })
        : searchOne(destinationQuery)
      const combined = Promise.all([originPromise, destPromise])
      placeInFlightRef.current = { key: placeRequestKey, promise: combined }
      return combined
    }

    setResolving(true)
    setRouteError(null)

    resolveBoth()
      .then(([orig, dest]) => {
        if (cancelled) return
        if (placeInFlightRef.current?.key === placeRequestKey) {
          placeInFlightRef.current = null
        }
        lastPlaceKeyRef.current = placeRequestKey
        if (!orig || !dest) {
          setResolving(false)
          setRouteError('Unable to locate the origin or destination on Google Maps.')
          return
        }
        setOriginPt(orig)
        setDestPt(dest)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (placeInFlightRef.current?.key === placeRequestKey) {
          placeInFlightRef.current = null
        }
        lastPlaceKeyRef.current = placeRequestKey
        setResolving(false)
        if (isQuotaError(err)) {
          triggerQuotaBanner()
        }
        setRouteError('Unable to resolve package locations right now. Please try again later.')
      })

    return () => {
      cancelled = true
    }
  }, [placesLib, placeRequestKey, originQuery, destinationQuery, customDestKey])

  const originCoordKey = originPt ? `${originPt.location.lat.toFixed(5)},${originPt.location.lng.toFixed(5)}` : ''
  const destCoordKey = destPt ? `${destPt.location.lat.toFixed(5)},${destPt.location.lng.toFixed(5)}` : ''
  const routeRequestKey = originCoordKey && destCoordKey ? `${originCoordKey}->${destCoordKey}` : ''

  // Step 2: Compute driving route via modern Routes API (Route.computeRoutes)
  useEffect(() => {
    if (!routesLib || !map || !originPt || !destPt || !routeRequestKey) return
    if (lastRouteKeyRef.current === routeRequestKey && routePath.length > 0) {
      setResolving(false)
      return
    }

    let cancelled = false

    const fetchRoute = () => {
      if (routeInFlightRef.current?.key === routeRequestKey) {
        return routeInFlightRef.current.promise
      }
      const promise = routesLib.Route.computeRoutes({
        origin: originPt.location,
        destination: destPt.location,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      })
      routeInFlightRef.current = { key: routeRequestKey, promise }
      return promise
    }

    setResolving(true)
    setRouteError(null)

    fetchRoute()
      .then((res) => {
        if (cancelled) return
        if (routeInFlightRef.current?.key === routeRequestKey) {
          routeInFlightRef.current = null
        }
        lastRouteKeyRef.current = routeRequestKey
        const primary = res.routes?.[0]
        if (!primary || !primary.path || primary.path.length < 2) {
          // Graceful fallback to geodesic arc (e.g. island or transoceanic route)
          const fallbackPath = [originPt.location, destPt.location]
          setRoutePath(fallbackPath)
          setDistanceMeters(Math.round(haversineKm(originPt.location, destPt.location) * 1000))
          setDurationMillis(0)
          setIsGeodesic(true)
          setResolving(false)
          const bounds = new google.maps.LatLngBounds()
          bounds.extend(originPt.location)
          bounds.extend(destPt.location)
          map.fitBounds(bounds, 56)
          return
        }
        const pts = primary.path.map(toLatLng)
        setRoutePath(pts)
        setDistanceMeters(primary.distanceMeters ?? Math.round(haversineKm(originPt.location, destPt.location) * 1000))
        setDurationMillis(primary.durationMillis ?? 0)
        setIsGeodesic(false)
        setResolving(false)
        if (primary.viewport) {
          map.fitBounds(primary.viewport, 56)
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (routeInFlightRef.current?.key === routeRequestKey) {
          routeInFlightRef.current = null
        }
        lastRouteKeyRef.current = routeRequestKey
        if (isQuotaError(err)) {
          triggerQuotaBanner()
          setRouteError('Google Maps route quota reached.')
          setResolving(false)
          return
        }
        // Geodesic fallback if driving route is not computable between two cities
        const fallbackPath = [originPt.location, destPt.location]
        setRoutePath(fallbackPath)
        setDistanceMeters(Math.round(haversineKm(originPt.location, destPt.location) * 1000))
        setDurationMillis(0)
        setIsGeodesic(true)
        setResolving(false)
        const bounds = new google.maps.LatLngBounds()
        bounds.extend(originPt.location)
        bounds.extend(destPt.location)
        map.fitBounds(bounds, 56)
      })

    return () => {
      cancelled = true
    }
  }, [routesLib, map, routeRequestKey])

  const progress = TRACKING_STAGES[step].progress
  const { point: packagePoint, splitIndex } = useMemo(
    () => interpolateOnPath(routePath, progress),
    [routePath, progress],
  )

  // Step 3: Render completed (royal lavender) and remaining (soft lavender) polylines in useRef
  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null))
    polylinesRef.current = []

    if (!map || routePath.length < 2) return

    const created: google.maps.Polyline[] = []
    if (isGeodesic) {
      const fullArc = new google.maps.Polyline({
        path: [routePath[0], routePath[routePath.length - 1]],
        geodesic: true,
        strokeColor: '#c3ace0',
        strokeOpacity: 0.75,
        strokeWeight: 3,
        map,
      })
      created.push(fullArc)

      if (progress > 0) {
        const doneArc = new google.maps.Polyline({
          path: [routePath[0], packagePoint],
          geodesic: true,
          strokeColor: '#6d4c96',
          strokeOpacity: 0.95,
          strokeWeight: 4,
          map,
        })
        created.push(doneArc)
      }
    } else {
      const completedPath = [...routePath.slice(0, splitIndex + 1), packagePoint]
      const remainingPath = [packagePoint, ...routePath.slice(splitIndex + 1)]

      if (remainingPath.length >= 2) {
        created.push(
          new google.maps.Polyline({
            path: remainingPath,
            strokeColor: '#b79fd6',
            strokeOpacity: 0.75,
            strokeWeight: 4,
            map,
          }),
        )
      }
      if (completedPath.length >= 2 && progress > 0) {
        created.push(
          new google.maps.Polyline({
            path: completedPath,
            strokeColor: '#6d4c96',
            strokeOpacity: 1,
            strokeWeight: 5,
            map,
          }),
        )
      }
    }

    polylinesRef.current = created

    return () => {
      created.forEach((p) => p.setMap(null))
    }
  }, [map, routePath, splitIndex, packagePoint.lat, packagePoint.lng, progress, isGeodesic])

  // Notify parent summary metrics cleanly
  useEffect(() => {
    const distanceKm = distanceMeters / 1000
    const remainingKm = Math.max(0, distanceKm * (1 - progress))
    const remainingDuration =
      step === 4
        ? 'Delivered'
        : durationMillis > 0
          ? formatDuration(durationMillis * (1 - progress))
          : 'Air / regional freight'
    const currentLabel =
      step === 0
        ? originPt?.name || originQuery
        : step === 4
          ? destPt?.name || destinationQuery
          : isGeodesic
            ? `${Math.round(progress * 100)}% of journey to ${destPt?.name || destinationQuery}`
            : `Transit corridor · ${Math.round(progress * 100)}% complete`

    onRouteMetaRef.current({
      distanceKm,
      remainingKm,
      remainingDuration,
      originLabel: originPt?.address || originQuery,
      destinationLabel: destPt?.address || destinationQuery,
      currentLabel,
      isGeodesic,
      loading: resolving,
      error: routeError,
    })
  }, [
    distanceMeters,
    durationMillis,
    progress,
    step,
    originPt,
    destPt,
    originQuery,
    destinationQuery,
    isGeodesic,
    resolving,
    routeError,
  ])

  const defaultCenter = originPt?.location || { lat: 12.9716, lng: 77.5946 }

  return (
    <>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={defaultCenter}
        defaultZoom={6}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        {originPt && (
          <AdvancedMarker
            ref={originMarkerRef}
            position={originPt.location}
            title={`Dispatch hub: ${originPt.address}`}
            onClick={() => setActiveWindow('origin')}
          >
            <Pin background="#4e356f" borderColor="#22192d" glyphColor="#fffdf9" scale={0.9} />
          </AdvancedMarker>
        )}

        {destPt && (
          <AdvancedMarker
            ref={destMarkerRef}
            position={destPt.location}
            title={`Destination: ${destPt.address}`}
            onClick={() => setActiveWindow('destination')}
          >
            <Pin background="#fffdf9" borderColor="#6d4c96" glyphColor="#6d4c96" scale={0.95} />
          </AdvancedMarker>
        )}

        {routePath.length > 0 && (
          <AdvancedMarker
            ref={packageMarkerRef}
            position={packagePoint}
            zIndex={40}
            title={`Package ${trackingNumber}`}
            onClick={() => setActiveWindow('package')}
          >
            <div className={step === 4 ? 'tracker-pkg-marker delivered' : 'tracker-pkg-marker'}>
              <span className="tracker-pkg-pulse" aria-hidden="true" />
              <span className="tracker-pkg-dot">
                <PackageIconSvg />
              </span>
            </div>
          </AdvancedMarker>
        )}

        {activeWindow === 'origin' && originPt && originMarker && (
          <InfoWindow anchor={originMarker} onCloseClick={() => setActiveWindow(null)}>
            <div className="tracker-infowindow">
              <strong>Boutique Dispatch Hub</strong>
              <p>{originPt.address}</p>
            </div>
          </InfoWindow>
        )}

        {activeWindow === 'destination' && destPt && destMarker && (
          <InfoWindow anchor={destMarker} onCloseClick={() => setActiveWindow(null)}>
            <div className="tracker-infowindow">
              <strong>Delivery Destination</strong>
              <p>{destPt.address}</p>
            </div>
          </InfoWindow>
        )}

        {activeWindow === 'package' && routePath.length > 0 && packageMarker && (
          <InfoWindow anchor={packageMarker} onCloseClick={() => setActiveWindow(null)}>
            <div className="tracker-infowindow">
              <strong>
                {trackingNumber} · {TRACKING_STAGES[step].statusText}
              </strong>
              <p>Order #{orderId}</p>
              <p>{Math.round(progress * 100)}% along route</p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {resolving && (
        <div className="tracker-map-overlay" role="status">
          Locating package route on Google Maps…
        </div>
      )}
    </>
  )
}

export type PackageTrackerProps = {
  order: OrderReceipt
  onUpdateStep: (orderId: string, step: TrackingStepIndex, locationLabel?: string) => void
}

export function PackageTrackerMap({ order, onUpdateStep }: PackageTrackerProps) {
  const tracking = ensureOrderTracking(order)
  const destinationQuery = `${order.city}${order.postalCode ? ' ' + order.postalCode : ''}`.trim() || 'Chennai'

  const [customDestLatLng, setCustomDestLatLng] = useState<LatLng | null>(null)
  const [geoMessage, setGeoMessage] = useState<string | null>(null)
  const [meta, setMeta] = useState({
    distanceKm: 0,
    remainingKm: 0,
    remainingDuration: 'Calculating…',
    originLabel: tracking.originQuery,
    destinationLabel: destinationQuery,
    currentLabel: TRACKING_STAGES[tracking.step].statusText,
    isGeodesic: false,
    loading: true,
    error: null as string | null,
  })

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setGeoMessage('Location services are unavailable in this browser.')
      return
    }
    setGeoMessage('Requesting your location…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomDestLatLng({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        })
        setGeoMessage('Route destination updated to your current location.')
      },
      () => {
        setGeoMessage('Location access was declined. Showing order city instead.')
      },
      { enableHighAccuracy: false, timeout: 8000 },
    )
  }

  const canAdvance = tracking.step < 4
  const nextStep = Math.min(4, tracking.step + 1) as TrackingStepIndex

  return (
    <div className="tracker-shell">
      <div className="tracker-header">
        <div>
          <p className="tracker-kicker">
            {tracking.carrier} · Tracking {tracking.trackingNumber}
          </p>
          <h3 className="tracker-title">{TRACKING_STAGES[tracking.step].statusText}</h3>
          <p className="muted tracker-sub">
            {meta.currentLabel} · Simulated route preview
          </p>
        </div>
        <div className="tracker-header-actions">
          <button
            type="button"
            className="order-secondary-btn"
            onClick={handleUseCurrentLocation}
          >
            {customDestLatLng ? 'Refresh my location' : 'Use my location'}
          </button>
          {customDestLatLng && (
            <button
              type="button"
              className="underline tracker-reset-link"
              onClick={() => {
                setCustomDestLatLng(null)
                setGeoMessage(null)
              }}
            >
              Reset to order city
            </button>
          )}
        </div>
      </div>

      {geoMessage && (
        <p className="muted tracker-geo-note" role="status">
          {geoMessage}
        </p>
      )}

      <div className="tracker-stats">
        <div>
          <span className="tracker-stat-label">Remaining distance</span>
          <strong className="price">
            {meta.loading
              ? '—'
              : tracking.step === 4
                ? '0 km'
                : `${meta.remainingKm.toFixed(1)} km`}
          </strong>
        </div>
        <div>
          <span className="tracker-stat-label">Estimated transit</span>
          <strong className="price">{meta.loading ? '—' : meta.remainingDuration}</strong>
        </div>
        <div>
          <span className="tracker-stat-label">Total route</span>
          <strong className="price">
            {meta.loading ? '—' : `${meta.distanceKm.toFixed(1)} km`}
          </strong>
        </div>
        <div>
          <span className="tracker-stat-label">Destination</span>
          <strong className="tracker-stat-text">{meta.destinationLabel}</strong>
        </div>
      </div>

      <div className="tracker-map-frame">
        {!MAPS_API_KEY ? (
          <div className="tracker-map-empty">
            Google Maps API key is not configured yet. Enable Google Maps to view live package
            locations.
          </div>
        ) : meta.error ? (
          <div className="tracker-map-empty">{meta.error}</div>
        ) : (
          <APIProvider apiKey={MAPS_API_KEY} libraries={['places', 'routes', 'marker']}>
            <TrackerMapInner
              originQuery={tracking.originQuery}
              destinationQuery={destinationQuery}
              customDestLatLng={customDestLatLng}
              step={tracking.step}
              orderId={order.orderId}
              trackingNumber={tracking.trackingNumber}
              onRouteMeta={setMeta}
            />
          </APIProvider>
        )}
      </div>

      <div className="tracker-controls">
        <div className="tracker-step-bar" role="group" aria-label="Select package transit stage">
          {TRACKING_STAGES.map((stage) => (
            <button
              key={stage.step}
              type="button"
              className={
                stage.step === tracking.step
                  ? 'tracker-step-btn active'
                  : stage.step < tracking.step
                    ? 'tracker-step-btn passed'
                    : 'tracker-step-btn'
              }
              onClick={() =>
                onUpdateStep(
                  order.orderId,
                  stage.step,
                  stage.step === 0
                    ? meta.originLabel
                    : stage.step === 4
                      ? meta.destinationLabel
                      : `En route to ${meta.destinationLabel}`,
                )
              }
            >
              {stage.label}
            </button>
          ))}
        </div>
        {canAdvance && (
          <button
            type="button"
            className="upi-save-btn"
            onClick={() =>
              onUpdateStep(
                order.orderId,
                nextStep,
                nextStep === 4 ? meta.destinationLabel : `En route to ${meta.destinationLabel}`,
              )
            }
          >
            Simulate next scan: {TRACKING_STAGES[nextStep].label}
          </button>
        )}
      </div>

      <div className="tracker-checkpoints">
        <h4>Scan history</h4>
        <ul>
          {[...tracking.checkpoints].reverse().map((cp, idx) => (
            <li key={`${cp.step}-${idx}`}>
              <span className="checkpoint-dot" aria-hidden="true" />
              <div className="checkpoint-body">
                <strong>{cp.label}</strong>
                <p className="muted">
                  {cp.location} · {cp.time}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
