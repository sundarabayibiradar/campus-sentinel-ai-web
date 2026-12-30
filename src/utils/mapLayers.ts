import L from 'leaflet';
import type { LandmarkType } from '../types/campus';

export type MapBaseLayer = 'satellite' | 'street';

/**
 * High-resolution satellite imagery (Esri World Imagery) with proper attribution.
 * No API key required; respects maxNativeZoom 19 and safely overzooms to 20.
 */
export function createSatelliteLayer(): L.TileLayer {
  return L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      attribution:
        'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      maxZoom: 20,
      maxNativeZoom: 19,
    },
  );
}

/**
 * Transparent road & boundary label overlay paired optionally with Satellite imagery.
 */
export function createRoadLabelsOverlay(): L.LayerGroup {
  const group = L.layerGroup();
  L.tileLayer(
    'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 20,
      maxNativeZoom: 19,
      opacity: 0.72,
    },
  ).addTo(group);
  L.tileLayer(
    'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 20,
      maxNativeZoom: 19,
      opacity: 0.85,
    },
  ).addTo(group);
  return group;
}

/**
 * Standard OpenStreetMap street tile layer with proper attribution.
 */
export function createStreetLayer(): L.TileLayer {
  return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 20,
    maxNativeZoom: 19,
  });
}

export type LandmarkVisualGroup =
  | 'building'
  | 'facility'
  | 'entrance'
  | 'parking'
  | 'pathway';

export function getLandmarkVisualGroup(type: LandmarkType): LandmarkVisualGroup {
  switch (type) {
    case 'Gate / Entrance':
      return 'entrance';
    case 'Parking':
      return 'parking';
    case 'Road / Pathway':
      return 'pathway';
    case 'Facility':
    case 'Ground / Sports':
    case 'Other':
      return 'facility';
    case 'Academic Building':
    case 'Department':
    case 'Library':
    case 'Laboratory':
    case 'Hostel':
    default:
      return 'building';
  }
}

export const LANDMARK_GROUP_META: Record<
  LandmarkVisualGroup,
  { label: string; bg: string; border: string; stroke: string }
> = {
  building: {
    label: 'Building / Lab / Library',
    bg: '#51258F',
    border: '#F7F3EA',
    stroke: '#D4AF67',
  },
  facility: {
    label: 'Facility / Auditorium / Canteen',
    bg: '#167C80',
    border: '#F7F3EA',
    stroke: '#F7F3EA',
  },
  entrance: {
    label: 'Entrance / Gate',
    bg: '#D4AF67',
    border: '#101735',
    stroke: '#101735',
  },
  parking: {
    label: 'Parking Area',
    bg: '#101735',
    border: '#D4AF67',
    stroke: '#D4AF67',
  },
  pathway: {
    label: 'Internal Road / Pathway',
    bg: '#30145E',
    border: '#EAE2F5',
    stroke: '#EAE2F5',
  },
};

function iconSvgForGroup(group: LandmarkVisualGroup): string {
  switch (group) {
    case 'building':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F7F3EA" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/></svg>`;
    case 'facility':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F7F3EA" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
    case 'entrance':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#101735" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13"/><path d="M9 21v-8a3 3 0 0 1 6 0v8"/></svg>`;
    case 'parking':
      return `<span style="font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:13px;line-height:1;color:#D4AF67;">P</span>`;
    case 'pathway':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#F7F3EA" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>`;
  }
}

export function createLandmarkIcon(
  type: LandmarkType,
  options?: { selected?: boolean; editable?: boolean },
): L.DivIcon {
  const group = getLandmarkVisualGroup(type);
  const meta = LANDMARK_GROUP_META[group];
  const size = options?.selected ? 34 : 28;
  const ring = options?.selected ? '#D4AF67' : meta.border;
  const ringWidth = options?.selected ? 3 : 2.2;
  const cursor = options?.editable ? 'grab' : 'pointer';

  return L.divIcon({
    className: 'campus-sentinel-landmark',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9px;background:${meta.bg};border:${ringWidth}px solid ${ring};display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(16,23,53,0.48);cursor:${cursor};transition:transform 0.15s ease;">
      ${iconSvgForGroup(group)}
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    tooltipAnchor: [0, size / 2 + 2],
    popupAnchor: [0, -(size / 2 + 2)],
  });
}

export function createCampusCenterIcon(): L.DivIcon {
  return L.divIcon({
    className: 'campus-sentinel-official-center',
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:#101735;border:3px solid #D4AF67;box-shadow:0 0 0 4px rgba(212,175,103,0.28),0 3px 10px rgba(16,23,53,0.5);display:flex;align-items:center;justify-content:center;">
      <div style="width:6px;height:6px;border-radius:9999px;background:#D4AF67;"></div>
    </div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

export function createPolygonVertexIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: 'campus-sentinel-vertex',
    html: `<div style="width:20px;height:20px;border-radius:9999px;background:#D4AF67;border:2px solid #101735;color:#101735;font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(16,23,53,0.45);">${index + 1}</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

export function createDraftLandmarkPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'campus-sentinel-draft-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:#D4AF67;border:3px solid #101735;box-shadow:0 0 0 5px rgba(212,175,103,0.3),0 3px 10px rgba(16,23,53,0.45);display:flex;align-items:center;justify-content:center;">
      <div style="width:7px;height:7px;border-radius:9999px;background:#101735;"></div>
    </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}
