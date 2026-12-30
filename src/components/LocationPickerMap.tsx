import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Compass,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Satellite,
  ShieldCheck,
} from 'lucide-react';
import type { CampusCoordinatesConfig, CampusLandmark } from '../types/campus';
import { formatCoords, parseCoordinatePair } from '../utils/locationUtils';
import {
  createCampusCenterIcon,
  createLandmarkIcon,
  createRoadLabelsOverlay,
  createSatelliteLayer,
  createStreetLayer,
  getLandmarkVisualGroup,
  LANDMARK_GROUP_META,
  type MapBaseLayer,
} from '../utils/mapLayers';

interface LocationPickerMapProps {
  campusConfig: CampusCoordinatesConfig;
  landmarks: CampusLandmark[];
  selectedLat: number | null;
  selectedLng: number | null;
  onSelectLocation: (lat: number, lng: number, source: 'map-click' | 'marker-drag' | 'gps' | 'landmark') => void;
  onPickLandmark?: (landmark: CampusLandmark) => void;
}

function createDraggableIssueIcon(): L.DivIcon {
  return L.divIcon({
    className: 'campus-sentinel-issue-pin',
    html: `<div style="position:relative;width:32px;height:40px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 10px rgba(16,23,53,0.45));cursor:grab;">
      <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 1C8.268 1 2 7.268 2 15C2 25.5 16 39 16 39C16 39 30 25.5 30 15C30 7.268 23.732 1 16 1Z" fill="#51258F" stroke="#D4AF67" stroke-width="2.5"/>
        <circle cx="16" cy="15" r="5.5" fill="#F7F3EA"/>
      </svg>
    </div>`,
    iconSize: [32, 40],
    iconAnchor: [16, 39],
    popupAnchor: [0, -34],
  });
}

export function LocationPickerMap({
  campusConfig,
  landmarks,
  selectedLat,
  selectedLng,
  onSelectLocation,
  onPickLandmark,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.LayerGroup | null>(null);
  const centerLayerRef = useRef<L.LayerGroup | null>(null);
  const landmarkLayerRef = useRef<L.LayerGroup | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelectLocation);

  const [baseLayer, setBaseLayer] = useState<MapBaseLayer>('satellite');
  const [showRoadLabels, setShowRoadLabels] = useState(true);
  const [locating, setLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  }, [onSelectLocation]);

  // Initialize Leaflet map centered on JCE Belagavi (default Satellite View, zoom 18)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [campusConfig.centerLat, campusConfig.centerLng],
      zoom: campusConfig.zoom || 18,
      maxZoom: 20,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    const initialBase = createSatelliteLayer();
    initialBase.addTo(map);
    baseLayerRef.current = initialBase;

    const initialLabels = createRoadLabelsOverlay();
    initialLabels.addTo(map);
    labelsLayerRef.current = initialLabels;

    centerLayerRef.current = L.layerGroup().addTo(map);
    landmarkLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onSelectRef.current(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6)),
        'map-click',
      );
      setGpsStatus({ kind: 'info', text: 'Location selected on map. Drag the pin to fine-tune.' });
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);
    const timer = window.setTimeout(() => map.invalidateSize(), 180);

    return () => {
      window.clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      labelsLayerRef.current = null;
      centerLayerRef.current = null;
      landmarkLayerRef.current = null;
      markerRef.current = null;
    };
  }, [campusConfig.centerLat, campusConfig.centerLng, campusConfig.zoom]);

  // Switch between Satellite Imagery (Esri) and Street Map (OpenStreetMap)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    const nextBase = baseLayer === 'satellite' ? createSatelliteLayer() : createStreetLayer();
    nextBase.addTo(map);
    nextBase.bringToBack();
    baseLayerRef.current = nextBase;

    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }
    if (baseLayer === 'satellite' && showRoadLabels) {
      const nextLabels = createRoadLabelsOverlay();
      nextLabels.addTo(map);
      labelsLayerRef.current = nextLabels;
    }
  }, [baseLayer, showRoadLabels]);

  // Keep center reference marker in sync
  useEffect(() => {
    const layer = centerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const centerMarker = L.marker([campusConfig.centerLat, campusConfig.centerLng], {
      icon: createCampusCenterIcon(),
      zIndexOffset: -100,
    });
    const popup = document.createElement('div');
    popup.style.padding = '10px 12px';
    popup.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
    const label = document.createElement('div');
    label.textContent = 'Official Campus Center';
    label.style.fontSize = '10px';
    label.style.fontWeight = '700';
    label.style.color = '#51258F';
    const title = document.createElement('div');
    title.textContent = campusConfig.campusName;
    title.style.fontSize = '12px';
    title.style.fontWeight = '600';
    title.style.color = '#101735';
    title.style.marginTop = '2px';
    const coords = document.createElement('div');
    coords.textContent = formatCoords(campusConfig.centerLat, campusConfig.centerLng);
    coords.style.fontSize = '10px';
    coords.style.fontFamily = 'IBM Plex Mono, monospace';
    coords.style.color = '#4b5563';
    coords.style.marginTop = '3px';
    popup.append(label, title, coords);
    centerMarker.bindPopup(popup);
    centerMarker.addTo(layer);
  }, [campusConfig.campusName, campusConfig.centerLat, campusConfig.centerLng]);

  // Render admin-verified campus landmarks, readable labels, and building outlines
  useEffect(() => {
    const layer = landmarkLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    landmarks.forEach((lm) => {
      if (!parseCoordinatePair(lm.latitude, lm.longitude)) return;

      const group = getLandmarkVisualGroup(lm.type);
      const meta = LANDMARK_GROUP_META[group];

      if (lm.outline && lm.outline.length >= 3) {
        const poly = L.polygon(
          lm.outline.map((pt) => [pt.lat, pt.lng] as [number, number]),
          {
            color: '#D4AF67',
            weight: 2,
            fillColor: meta.bg,
            fillOpacity: 0.24,
            interactive: false,
          },
        );
        poly.addTo(layer);
      }

      const m = L.marker([lm.latitude, lm.longitude], {
        icon: createLandmarkIcon(lm.type),
        zIndexOffset: 100,
      });

      m.bindTooltip(lm.name, {
        permanent: true,
        direction: 'bottom',
        offset: [0, 2],
        className: 'campus-landmark-label',
      });

      const popup = document.createElement('div');
      popup.style.padding = '10px 12px';
      popup.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      const badge = document.createElement('div');
      badge.textContent = `Verified · ${lm.type}`;
      badge.style.fontSize = '10px';
      badge.style.fontWeight = '600';
      badge.style.color = '#51258F';
      const name = document.createElement('div');
      name.textContent = lm.name;
      name.style.fontSize = '12px';
      name.style.fontWeight = '600';
      name.style.color = '#101735';
      name.style.marginTop = '2px';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Select this location';
      btn.style.marginTop = '6px';
      btn.style.padding = '4px 8px';
      btn.style.borderRadius = '6px';
      btn.style.background = '#51258F';
      btn.style.color = '#F7F3EA';
      btn.style.fontSize = '10px';
      btn.style.fontWeight = '600';
      btn.style.border = 'none';
      btn.style.cursor = 'pointer';
      btn.onclick = () => {
        onSelectRef.current(lm.latitude, lm.longitude, 'landmark');
        onPickLandmark?.(lm);
        setGpsStatus({ kind: 'info', text: `Selected verified landmark: ${lm.name}.` });
        mapRef.current?.closePopup();
      };
      popup.append(badge, name, btn);
      m.bindPopup(popup);
      m.addTo(layer);
    });
  }, [landmarks, onPickLandmark]);

  // Sync draggable issue marker with selectedLat/selectedLng
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const pair = parseCoordinatePair(selectedLat, selectedLng);
    if (!pair) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const marker = L.marker([pair.lat, pair.lng], {
        draggable: true,
        icon: createDraggableIssueIcon(),
        zIndexOffset: 500,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onSelectRef.current(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6)),
          'marker-drag',
        );
        setGpsStatus({ kind: 'info', text: 'Pin repositioned. Coordinates updated.' });
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([pair.lat, pair.lng]);
    }
  }, [selectedLat, selectedLng]);

  const handleUseCurrentLocation = () => {
    setGpsStatus(null);
    if (!navigator.geolocation) {
      setGpsStatus({
        kind: 'error',
        text: 'Geolocation is not supported by this browser. Click directly on the map instead.',
      });
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onSelectRef.current(lat, lng, 'gps');
        mapRef.current?.flyTo([lat, lng], 18, { duration: 0.7 });
        setGpsStatus({
          kind: 'info',
          text: `Current location captured (±${Math.round(pos.coords.accuracy)} m). Drag the pin to adjust if needed.`,
        });
        setLocating(false);
      },
      (err) => {
        setGpsStatus({
          kind: 'error',
          text:
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied. Click on the map to place the exact issue pin.'
              : 'Unable to retrieve your current location. Click on the map to choose the spot.',
        });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleReturnToCenter = () => {
    mapRef.current?.flyTo(
      [campusConfig.centerLat, campusConfig.centerLng],
      campusConfig.zoom || 18,
      { duration: 0.6 },
    );
  };

  const selectedPair = parseCoordinatePair(selectedLat, selectedLng);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#51258F]/35 bg-[#EAE2F5]/45 hover:bg-[#EAE2F5] text-xs font-semibold text-[#30145E] transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {locating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" />
            )}
            {locating ? 'Getting Location...' : 'Use My Current Location'}
          </button>
          <button
            type="button"
            onClick={handleReturnToCenter}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#101735]/15 bg-[#F7F3EA] hover:border-[#D4AF67] text-xs font-semibold text-[#101735] transition-colors whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5 text-[#51258F]" />
            Return to Campus Center
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#101735]/15 bg-[#F7F3EA] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setBaseLayer('satellite')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                baseLayer === 'satellite'
                  ? 'bg-[#101735] text-[#D4AF67]'
                  : 'text-[#101735]/70 hover:text-[#101735]'
              }`}
            >
              <Satellite className="w-3 h-3" />
              Satellite
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('street')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                baseLayer === 'street'
                  ? 'bg-[#101735] text-[#D4AF67]'
                  : 'text-[#101735]/70 hover:text-[#101735]'
              }`}
            >
              <MapIcon className="w-3 h-3" />
              Street
            </button>
          </div>
          {baseLayer === 'satellite' && (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#101735]/75 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={showRoadLabels}
                onChange={(e) => setShowRoadLabels(e.target.checked)}
                className="accent-[#51258F]"
              />
              Labels
            </label>
          )}
        </div>
      </div>

      <p className="text-[11px] font-medium text-[#101735]/65">
        Click map or drag the pin to mark the exact issue location. Switch between Satellite and Street view if needed.
      </p>

      <div className="rounded-xl overflow-hidden border border-[#101735]/15 bg-[#EAE2F5]">
        <div ref={containerRef} className="w-full h-[290px] sm:h-[340px]" />
        <div className="px-3.5 py-2.5 bg-[#101735] text-[#EAE2F5] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#D4AF67] shrink-0" />
            {selectedPair ? (
              <span className="font-mono text-[#D4AF67] tabular-nums">
                {formatCoords(selectedPair.lat, selectedPair.lng)}
              </span>
            ) : (
              <span className="text-[#EAE2F5]/80">
                No location selected yet — click the map to place a marker
              </span>
            )}
          </span>
          <span className="inline-flex items-center gap-3 text-[10px] text-[#EAE2F5]/75">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#101735] border-2 border-[#D4AF67]" />
              JCE Center
            </span>
            {landmarks.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#D4AF67]" />
                {landmarks.length} verified
              </span>
            )}
          </span>
        </div>
      </div>

      {gpsStatus && (
        <p
          className={`text-[11px] font-medium ${
            gpsStatus.kind === 'error' ? 'text-[#991B1B]' : 'text-[#167C80]'
          }`}
        >
          {gpsStatus.text}
        </p>
      )}
    </div>
  );
}
