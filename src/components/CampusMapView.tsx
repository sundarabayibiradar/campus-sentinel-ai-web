import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Building2,
  Check,
  Compass,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Pencil,
  Pentagon,
  RotateCcw,
  Satellite,
  Save,
  Search,
  Settings2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  CampusCoordinatesConfig,
  CampusLandmark,
  CampusReport,
  IssueCategory,
  LandmarkPoint,
  LandmarkType,
  PriorityLevel,
  ReportStatus,
} from '../types/campus';
import {
  ISSUE_CATEGORIES,
  LANDMARK_TYPES,
  PRIORITY_LEVELS,
  PRIORITY_STYLES,
  STATUS_COLORS,
  STATUS_OPTIONS,
} from '../types/campus';
import { DEFAULT_CAMPUS_CONFIG, JCE_LANDMARK_TEMPLATES } from '../data/sampleData';
import { formatCoords, parseCoordinatePair } from '../utils/locationUtils';
import {
  createCampusCenterIcon,
  createDraftLandmarkPinIcon,
  createLandmarkIcon,
  createPolygonVertexIcon,
  createRoadLabelsOverlay,
  createSatelliteLayer,
  createStreetLayer,
  getLandmarkVisualGroup,
  LANDMARK_GROUP_META,
  type MapBaseLayer,
} from '../utils/mapLayers';
import { SafeImage } from './SafeImage';
import { WorkflowTracker } from './WorkflowTracker';

interface CampusMapViewProps {
  reports: CampusReport[];
  campusConfig: CampusCoordinatesConfig;
  landmarks: CampusLandmark[];
  onUpdateCampusConfig: (cfg: CampusCoordinatesConfig) => Promise<void>;
  onAddLandmark: (input: {
    name: string;
    type: LandmarkType;
    notes?: string;
    latitude: number;
    longitude: number;
    outline?: LandmarkPoint[];
  }) => Promise<void>;
  onUpdateLandmark: (
    landmarkId: string,
    updates: {
      name?: string;
      type?: LandmarkType;
      notes?: string | null;
      latitude?: number;
      longitude?: number;
      outline?: LandmarkPoint[] | null;
    },
  ) => Promise<void>;
  onDeleteLandmark: (landmarkId: string) => Promise<void>;
  isAdminMode: boolean;
}

type EditorTool = 'idle' | 'place-marker' | 'draw-polygon';

export function CampusMapView({
  reports,
  campusConfig,
  landmarks,
  onUpdateCampusConfig,
  onAddLandmark,
  onUpdateLandmark,
  onDeleteLandmark,
  isAdminMode,
}: CampusMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const satelliteLayerRef = useRef<L.TileLayer | null>(null);
  const roadLabelsRef = useRef<L.LayerGroup | null>(null);
  const streetLayerRef = useRef<L.TileLayer | null>(null);

  const centerLayerRef = useRef<L.LayerGroup | null>(null);
  const outlinesLayerRef = useRef<L.LayerGroup | null>(null);
  const landmarkLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const editorOverlayRef = useRef<L.LayerGroup | null>(null);

  // Base map & layer visibility
  const [baseLayer, setBaseLayer] = useState<MapBaseLayer>('satellite');
  const [showRoadLabels, setShowRoadLabels] = useState(true);
  const [showLandmarksLayer, setShowLandmarksLayer] = useState(true);
  const [showReportsLayer, setShowReportsLayer] = useState(true);

  // Side panel & search/filters
  const [sideTab, setSideTab] = useState<'buildings' | 'reports'>('buildings');
  const [buildingSearch, setBuildingSearch] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'All'>('All');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'All'>('All');
  const [selectedLandmarkId, setSelectedLandmarkId] = useState<string>('');
  const [selectedReportId, setSelectedReportId] = useState<string>('');

  // Admin Campus Map Editor state
  const [editMode, setEditMode] = useState(false);
  const [editorTool, setEditorTool] = useState<EditorTool>('idle');
  const [editingLandmarkId, setEditingLandmarkId] = useState<string | null>(null);
  const [lmName, setLmName] = useState('');
  const [lmType, setLmType] = useState<LandmarkType>('Academic Building');
  const [lmNotes, setLmNotes] = useState('');
  const [lmLat, setLmLat] = useState('');
  const [lmLng, setLmLng] = useState('');
  const [lmOutline, setLmOutline] = useState<LandmarkPoint[]>([]);
  const [lmError, setLmError] = useState('');
  const [lmSaving, setLmSaving] = useState(false);
  const [lmGpsLoading, setLmGpsLoading] = useState(false);

  // Admin Campus Center Config state
  const [showCenterSettings, setShowCenterSettings] = useState(false);
  const [pickingCenterOnMap, setPickingCenterOnMap] = useState(false);
  const [cfgName, setCfgName] = useState(campusConfig.campusName);
  const [cfgAddress, setCfgAddress] = useState(campusConfig.address);
  const [cfgLat, setCfgLat] = useState(String(campusConfig.centerLat));
  const [cfgLng, setCfgLng] = useState(String(campusConfig.centerLng));
  const [cfgZoom, setCfgZoom] = useState(String(campusConfig.zoom || 18));
  const [cfgError, setCfgError] = useState('');
  const [cfgSaving, setCfgSaving] = useState(false);
  const [cfgGpsLoading, setCfgGpsLoading] = useState(false);

  useEffect(() => {
    setCfgName(campusConfig.campusName);
    setCfgAddress(campusConfig.address);
    setCfgLat(String(campusConfig.centerLat));
    setCfgLng(String(campusConfig.centerLng));
    setCfgZoom(String(campusConfig.zoom || 18));
  }, [
    campusConfig.campusName,
    campusConfig.address,
    campusConfig.centerLat,
    campusConfig.centerLng,
    campusConfig.zoom,
  ]);

  // Turn off edit mode if role changes away from admin
  useEffect(() => {
    if (!isAdminMode) {
      setEditMode(false);
      setEditorTool('idle');
      setShowCenterSettings(false);
      setPickingCenterOnMap(false);
    }
  }, [isAdminMode]);

  // Keep real reports strictly separate from any preview/sample reports
  const realReportsWithCoords = useMemo(
    () =>
      reports.filter(
        (r) => !r.isSampleData && Boolean(parseCoordinatePair(r.latitude, r.longitude)),
      ),
    [reports],
  );
  const previewReportsWithCoords = useMemo(
    () =>
      reports.filter(
        (r) => r.isSampleData && Boolean(parseCoordinatePair(r.latitude, r.longitude)),
      ),
    [reports],
  );
  const reportsWithoutCoords = useMemo(
    () => reports.filter((r) => !r.isSampleData && !parseCoordinatePair(r.latitude, r.longitude)).length,
    [reports],
  );

  const filteredReports = useMemo(() => {
    return realReportsWithCoords.filter((r) => {
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (priorityFilter !== 'All' && r.finalPriority !== priorityFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (reportSearch.trim()) {
        const q = reportSearch.toLowerCase();
        const hay =
          `${r.reportId} ${r.building} ${r.locationName} ${r.category} ${r.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [realReportsWithCoords, categoryFilter, priorityFilter, statusFilter, reportSearch]);

  const selectedReport = useMemo(() => {
    if (filteredReports.length === 0) return null;
    return filteredReports.find((r) => r.reportId === selectedReportId) ?? filteredReports[0];
  }, [filteredReports, selectedReportId]);

  const filteredLandmarks = useMemo(() => {
    if (!buildingSearch.trim()) return landmarks;
    const q = buildingSearch.toLowerCase();
    return landmarks.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.type.toLowerCase().includes(q) ||
        (l.notes ?? '').toLowerCase().includes(q),
    );
  }, [landmarks, buildingSearch]);

  const filteredTemplates = useMemo(() => {
    const q = buildingSearch.trim().toLowerCase();
    return JCE_LANDMARK_TEMPLATES.filter((t) => {
      if (!q) return true;
      return t.name.toLowerCase().includes(q) || t.type.toLowerCase().includes(q);
    });
  }, [buildingSearch]);

  const selectedLandmark = useMemo(
    () => landmarks.find((l) => l.landmarkId === selectedLandmarkId) ?? null,
    [landmarks, selectedLandmarkId],
  );

  const placedTemplateCount = useMemo(
    () =>
      JCE_LANDMARK_TEMPLATES.filter((tpl) =>
        landmarks.some((l) => l.name.trim().toLowerCase() === tpl.name.trim().toLowerCase()),
      ).length,
    [landmarks],
  );

  // Initialize Leaflet map centered on Jain College of Engineering, Belagavi (zoom 18, Satellite default)
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [campusConfig.centerLat, campusConfig.centerLng],
      zoom: campusConfig.zoom || 18,
      maxZoom: 20,
      zoomControl: true,
    });

    satelliteLayerRef.current = createSatelliteLayer().addTo(map);
    roadLabelsRef.current = createRoadLabelsOverlay().addTo(map);
    streetLayerRef.current = createStreetLayer();

    centerLayerRef.current = L.layerGroup().addTo(map);
    outlinesLayerRef.current = L.layerGroup().addTo(map);
    landmarkLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    editorOverlayRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(mapContainerRef.current);
    const timer = window.setTimeout(() => map.invalidateSize(), 180);

    return () => {
      window.clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      satelliteLayerRef.current = null;
      roadLabelsRef.current = null;
      streetLayerRef.current = null;
      centerLayerRef.current = null;
      outlinesLayerRef.current = null;
      landmarkLayerRef.current = null;
      markersLayerRef.current = null;
      editorOverlayRef.current = null;
    };
  }, [campusConfig.centerLat, campusConfig.centerLng, campusConfig.zoom]);

  // Toggle between Satellite View (Esri World Imagery) and Street View (OpenStreetMap)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const sat = satelliteLayerRef.current;
    const labels = roadLabelsRef.current;
    const street = streetLayerRef.current;
    if (!map || !sat || !labels || !street) return;

    if (baseLayer === 'satellite') {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(sat)) sat.addTo(map);
      if (showRoadLabels) {
        if (!map.hasLayer(labels)) labels.addTo(map);
      } else if (map.hasLayer(labels)) {
        map.removeLayer(labels);
      }
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (map.hasLayer(labels)) map.removeLayer(labels);
      if (!map.hasLayer(street)) street.addTo(map);
    }
  }, [baseLayer, showRoadLabels]);

  // Re-center when official campus config updates
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (map) {
      map.setView([campusConfig.centerLat, campusConfig.centerLng], campusConfig.zoom || 18);
    }
  }, [campusConfig.centerLat, campusConfig.centerLng, campusConfig.zoom]);

  // Map click handler for admin placement, polygon drawing, or campus center picking
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));

      if (pickingCenterOnMap) {
        setCfgLat(lat.toFixed(6));
        setCfgLng(lng.toFixed(6));
        setCfgError('');
        setPickingCenterOnMap(false);
        return;
      }

      if (!editMode) return;

      if (editorTool === 'place-marker') {
        setLmLat(lat.toFixed(6));
        setLmLng(lng.toFixed(6));
        setLmError('');
        setEditorTool('idle');
      } else if (editorTool === 'draw-polygon') {
        setLmOutline((prev) => {
          if (prev.length >= 40) return prev;
          return [...prev, { lat, lng }];
        });
        // If no center marker has been placed yet, seed marker at first click
        setLmLat((cur) => (cur.trim() ? cur : lat.toFixed(6)));
        setLmLng((cur) => (cur.trim() ? cur : lng.toFixed(6)));
        setLmError('');
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [editMode, editorTool, pickingCenterOnMap]);

  // Cursor hint during map placement/drawing
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    if (pickingCenterOnMap || (editMode && editorTool !== 'idle')) {
      container.style.cursor = 'crosshair';
    } else {
      container.style.cursor = '';
    }
  }, [editMode, editorTool, pickingCenterOnMap]);

  // Render official campus center marker
  useEffect(() => {
    const layer = centerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const marker = L.marker([campusConfig.centerLat, campusConfig.centerLng], {
      icon: createCampusCenterIcon(),
      zIndexOffset: -50,
    });

    const popup = document.createElement('div');
    popup.style.padding = '12px 14px';
    popup.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
    popup.style.maxWidth = '260px';

    const tag = document.createElement('div');
    tag.textContent = 'OFFICIAL CAMPUS CENTER';
    tag.style.fontSize = '10px';
    tag.style.fontWeight = '700';
    tag.style.letterSpacing = '0.06em';
    tag.style.color = '#51258F';

    const name = document.createElement('div');
    name.textContent = campusConfig.campusName;
    name.style.fontSize = '13px';
    name.style.fontWeight = '700';
    name.style.color = '#101735';
    name.style.marginTop = '3px';

    const addr = document.createElement('div');
    addr.textContent = campusConfig.address;
    addr.style.fontSize = '11px';
    addr.style.color = '#4b5563';
    addr.style.lineHeight = '1.4';
    addr.style.marginTop = '4px';

    const coords = document.createElement('div');
    coords.textContent = formatCoords(campusConfig.centerLat, campusConfig.centerLng);
    coords.style.fontSize = '10px';
    coords.style.fontFamily = 'IBM Plex Mono, monospace';
    coords.style.color = '#30145E';
    coords.style.marginTop = '5px';

    popup.append(tag, name, addr, coords);
    marker.bindPopup(popup);
    marker.addTo(layer);
  }, [campusConfig]);

  // Render saved building outline polygons and named campus landmark markers
  useEffect(() => {
    const outlinesLayer = outlinesLayerRef.current;
    const markersLayer = landmarkLayerRef.current;
    if (!outlinesLayer || !markersLayer) return;
    outlinesLayer.clearLayers();
    markersLayer.clearLayers();

    if (!showLandmarksLayer) return;

    landmarks.forEach((lm) => {
      if (!parseCoordinatePair(lm.latitude, lm.longitude)) return;
      const isSelected = lm.landmarkId === selectedLandmarkId;
      const isBeingEdited = editMode && lm.landmarkId === editingLandmarkId;
      const group = getLandmarkVisualGroup(lm.type);
      const visual = LANDMARK_GROUP_META[group];

      // Draw saved building outline polygon (if present and not actively being redrawn)
      if (!isBeingEdited && lm.outline && lm.outline.length >= 3) {
        const poly = L.polygon(
          lm.outline.map((pt) => [pt.lat, pt.lng] as [number, number]),
          {
            color: isSelected ? '#D4AF67' : visual.bg,
            weight: isSelected ? 3 : 2,
            fillColor: visual.bg,
            fillOpacity: isSelected ? 0.34 : 0.22,
          },
        );
        poly.on('click', () => {
          setSelectedLandmarkId(lm.landmarkId);
          setSideTab('buildings');
        });
        poly.addTo(outlinesLayer);
      }

      const marker = L.marker([lm.latitude, lm.longitude], {
        icon: createLandmarkIcon(lm.type, {
          selected: isSelected || isBeingEdited,
          editable: editMode,
        }),
        draggable: editMode,
        zIndexOffset: isSelected || isBeingEdited ? 350 : 120,
      });

      marker.bindTooltip(lm.name, {
        permanent: true,
        direction: 'bottom',
        offset: [0, 8],
        className: 'campus-landmark-label',
      });

      const popup = document.createElement('div');
      popup.style.padding = '12px 14px';
      popup.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      popup.style.maxWidth = '240px';

      const tag = document.createElement('div');
      tag.textContent = lm.type.toUpperCase();
      tag.style.fontSize = '10px';
      tag.style.fontWeight = '700';
      tag.style.letterSpacing = '0.05em';
      tag.style.color = '#51258F';

      const title = document.createElement('div');
      title.textContent = lm.name;
      title.style.fontSize = '14px';
      title.style.fontWeight = '700';
      title.style.color = '#101735';
      title.style.marginTop = '2px';

      popup.append(tag, title);

      if (lm.notes) {
        const notes = document.createElement('div');
        notes.textContent = lm.notes;
        notes.style.fontSize = '11px';
        notes.style.color = '#374151';
        notes.style.marginTop = '4px';
        notes.style.lineHeight = '1.4';
        popup.append(notes);
      }

      const coords = document.createElement('div');
      coords.textContent = formatCoords(lm.latitude, lm.longitude);
      coords.style.fontSize = '10px';
      coords.style.fontFamily = 'IBM Plex Mono, monospace';
      coords.style.color = '#30145E';
      coords.style.marginTop = '6px';
      popup.append(coords);

      if (lm.outline && lm.outline.length >= 3) {
        const polyInfo = document.createElement('div');
        polyInfo.textContent = `Outline mapped (${lm.outline.length} vertices)`;
        polyInfo.style.fontSize = '10px';
        polyInfo.style.color = '#167C80';
        polyInfo.style.fontWeight = '600';
        polyInfo.style.marginTop = '2px';
        popup.append(polyInfo);
      }

      marker.bindPopup(popup);
      marker.on('click', () => {
        setSelectedLandmarkId(lm.landmarkId);
        setSideTab('buildings');
      });

      if (editMode) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          const newLat = Number(pos.lat.toFixed(6));
          const newLng = Number(pos.lng.toFixed(6));
          if (editingLandmarkId === lm.landmarkId) {
            setLmLat(newLat.toFixed(6));
            setLmLng(newLng.toFixed(6));
          }
          void onUpdateLandmark(lm.landmarkId, { latitude: newLat, longitude: newLng });
        });
      }

      marker.addTo(markersLayer);
    });
  }, [landmarks, showLandmarksLayer, selectedLandmarkId, editMode, editingLandmarkId, onUpdateLandmark]);

  // Render admin editor overlay (draft marker + live polygon preview with numbered vertex dots)
  useEffect(() => {
    const layer = editorOverlayRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!editMode) return;

    const draftPair = parseCoordinatePair(lmLat, lmLng);
    if (draftPair) {
      const draftMarker = L.marker([draftPair.lat, draftPair.lng], {
        icon: createDraftLandmarkPinIcon(),
        draggable: true,
        zIndexOffset: 650,
      });
      draftMarker.on('dragend', () => {
        const pos = draftMarker.getLatLng();
        setLmLat(pos.lat.toFixed(6));
        setLmLng(pos.lng.toFixed(6));
      });
      draftMarker.addTo(layer);
    }

    if (lmOutline.length >= 2) {
      const latLngs = lmOutline.map((p) => [p.lat, p.lng] as [number, number]);
      if (lmOutline.length >= 3) {
        L.polygon(latLngs, {
          color: '#D4AF67',
          weight: 2.5,
          dashArray: '6 4',
          fillColor: '#51258F',
          fillOpacity: 0.28,
        }).addTo(layer);
      } else {
        L.polyline(latLngs, {
          color: '#D4AF67',
          weight: 2.5,
          dashArray: '6 4',
        }).addTo(layer);
      }
    }

    lmOutline.forEach((pt, idx) => {
      L.marker([pt.lat, pt.lng], {
        icon: createPolygonVertexIcon(idx),
        zIndexOffset: 700,
      }).addTo(layer);
    });
  }, [editMode, lmLat, lmLng, lmOutline]);

  // Render real issue report markers separately from campus landmarks
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showReportsLayer) return;

    filteredReports.forEach((report) => {
      const color = PRIORITY_STYLES[report.finalPriority].mapHex;
      const isSelected = report.reportId === selectedReport?.reportId;
      const isResolved = report.status === 'Verified & Resolved';

      const marker = L.circleMarker([report.latitude, report.longitude], {
        radius: isSelected ? 12 : 9,
        fillColor: color,
        color: isSelected ? '#D4AF67' : isResolved ? '#167C80' : '#FFFFFF',
        weight: isSelected ? 3.5 : 2.5,
        opacity: 1,
        fillOpacity: isResolved ? 0.8 : 0.96,
      });

      const popupEl = document.createElement('div');
      popupEl.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      popupEl.style.width = '252px';
      popupEl.style.overflow = 'hidden';

      if (report.imageUrl) {
        const img = document.createElement('img');
        img.src = report.imageUrl;
        img.alt = `${report.category} photo`;
        img.style.width = '100%';
        img.style.height = '126px';
        img.style.objectFit = 'cover';
        img.style.display = 'block';
        img.style.background = '#101735';
        popupEl.append(img);
      }

      const body = document.createElement('div');
      body.style.padding = '12px';

      const topRow = document.createElement('div');
      topRow.style.display = 'flex';
      topRow.style.justifyContent = 'space-between';
      topRow.style.alignItems = 'center';
      topRow.style.gap = '6px';
      topRow.style.marginBottom = '4px';

      const idEl = document.createElement('span');
      idEl.textContent = `REPORT · ${report.reportId}`;
      idEl.style.fontSize = '10px';
      idEl.style.fontFamily = 'IBM Plex Mono, monospace';
      idEl.style.fontWeight = '600';
      idEl.style.color = '#51258F';

      const prioEl = document.createElement('span');
      prioEl.textContent = report.finalPriority;
      prioEl.style.fontSize = '10px';
      prioEl.style.fontWeight = '700';
      prioEl.style.padding = '2px 7px';
      prioEl.style.borderRadius = '9999px';
      prioEl.style.backgroundColor = color;
      prioEl.style.color = report.finalPriority === 'Medium' ? '#101735' : '#FFFFFF';
      topRow.append(idEl, prioEl);

      const titleEl = document.createElement('div');
      titleEl.textContent = report.category;
      titleEl.style.fontSize = '14px';
      titleEl.style.fontWeight = '700';
      titleEl.style.color = '#101735';
      titleEl.style.marginBottom = '3px';

      const locEl = document.createElement('div');
      locEl.textContent = `${report.building} — ${report.locationName}`;
      locEl.style.fontSize = '11px';
      locEl.style.color = '#374151';
      locEl.style.marginBottom = '6px';

      const statusLine = document.createElement('div');
      statusLine.textContent = `Status: ${report.status}`;
      statusLine.style.fontSize = '11px';
      statusLine.style.fontWeight = '600';
      statusLine.style.color = '#30145E';

      const dateLine = document.createElement('div');
      dateLine.textContent = `Reported: ${new Date(report.createdAt).toLocaleDateString()}`;
      dateLine.style.fontSize = '11px';
      dateLine.style.color = '#4b5563';

      const coordLine = document.createElement('div');
      coordLine.textContent = `Coords: ${formatCoords(report.latitude, report.longitude)}`;
      coordLine.style.fontSize = '10px';
      coordLine.style.fontFamily = 'IBM Plex Mono, monospace';
      coordLine.style.color = '#51258F';
      coordLine.style.marginTop = '3px';

      body.append(topRow, titleEl, locEl, statusLine, dateLine, coordLine);
      popupEl.append(body);

      marker.bindPopup(popupEl, { maxWidth: 268 });
      marker.on('click', () => {
        setSelectedReportId(report.reportId);
        setSideTab('reports');
      });
      marker.addTo(layer);
    });
  }, [filteredReports, showReportsLayer, selectedReport?.reportId]);

  const handleReturnToCenter = () => {
    mapInstanceRef.current?.flyTo(
      [campusConfig.centerLat, campusConfig.centerLng],
      campusConfig.zoom || 18,
      { duration: 0.65 },
    );
  };

  const resetEditorForm = () => {
    setEditingLandmarkId(null);
    setLmName('');
    setLmType('Academic Building');
    setLmNotes('');
    setLmLat('');
    setLmLng('');
    setLmOutline([]);
    setLmError('');
    setEditorTool('idle');
  };

  const startPlaceTemplate = (name: string, type: LandmarkType) => {
    const existing = landmarks.find((l) => l.name.trim().toLowerCase() === name.trim().toLowerCase());
    setEditMode(true);
    setShowCenterSettings(false);
    setPickingCenterOnMap(false);
    if (existing) {
      startEditLandmark(existing);
      mapInstanceRef.current?.flyTo([existing.latitude, existing.longitude], 19, { duration: 0.5 });
      return;
    }
    setEditingLandmarkId(null);
    setLmName(name);
    setLmType(type);
    setLmNotes('');
    setLmLat('');
    setLmLng('');
    setLmOutline([]);
    setLmError('');
    setEditorTool('place-marker');
  };

  const startEditLandmark = (lm: CampusLandmark) => {
    setEditMode(true);
    setShowCenterSettings(false);
    setPickingCenterOnMap(false);
    setEditingLandmarkId(lm.landmarkId);
    setSelectedLandmarkId(lm.landmarkId);
    setLmName(lm.name);
    setLmType(lm.type);
    setLmNotes(lm.notes ?? '');
    setLmLat(lm.latitude.toFixed(6));
    setLmLng(lm.longitude.toFixed(6));
    setLmOutline(lm.outline ? [...lm.outline] : []);
    setLmError('');
    setEditorTool('idle');
  };

  const focusLandmark = (lm: CampusLandmark) => {
    setSelectedLandmarkId(lm.landmarkId);
    setSideTab('buildings');
    const map = mapInstanceRef.current;
    if (!map) return;
    if (lm.outline && lm.outline.length >= 3) {
      const bounds = L.latLngBounds(lm.outline.map((p) => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds.pad(0.4), { maxZoom: 19 });
    } else {
      map.flyTo([lm.latitude, lm.longitude], 19, { duration: 0.55 });
    }
  };

  const handleUseCurrentGps = (target: 'center' | 'landmark') => {
    if (!navigator.geolocation) {
      const msg = 'Geolocation is not supported in this browser.';
      if (target === 'center') setCfgError(msg);
      else setLmError(msg);
      return;
    }
    if (target === 'center') {
      setCfgError('');
      setCfgGpsLoading(true);
    } else {
      setLmError('');
      setLmGpsLoading(true);
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        if (target === 'center') {
          setCfgLat(lat);
          setCfgLng(lng);
          setCfgGpsLoading(false);
        } else {
          setLmLat(lat);
          setLmLng(lng);
          setLmGpsLoading(false);
        }
        mapInstanceRef.current?.flyTo([Number(lat), Number(lng)], 19, { duration: 0.55 });
      },
      () => {
        const msg = 'Could not retrieve GPS location. Click directly on the satellite map instead.';
        if (target === 'center') {
          setCfgError(msg);
          setCfgGpsLoading(false);
        } else {
          setLmError(msg);
          setLmGpsLoading(false);
        }
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSaveLandmark = async () => {
    setLmError('');
    if (!lmName.trim()) {
      setLmError('Enter a campus building or landmark name.');
      return;
    }
    const pair = parseCoordinatePair(lmLat, lmLng);
    if (!pair) {
      setLmError('Click on the satellite map to place this marker (or use GPS).');
      return;
    }
    if (lmOutline.length > 0 && lmOutline.length < 3) {
      setLmError('A building outline polygon requires at least 3 corner points (or clear it).');
      return;
    }

    setLmSaving(true);
    try {
      const outlinePayload = lmOutline.length >= 3 ? lmOutline : undefined;
      if (editingLandmarkId) {
        await onUpdateLandmark(editingLandmarkId, {
          name: lmName.trim(),
          type: lmType,
          notes: lmNotes.trim() ? lmNotes.trim() : null,
          latitude: pair.lat,
          longitude: pair.lng,
          outline: outlinePayload ?? null,
        });
      } else {
        await onAddLandmark({
          name: lmName.trim(),
          type: lmType,
          notes: lmNotes.trim() || undefined,
          latitude: pair.lat,
          longitude: pair.lng,
          outline: outlinePayload,
        });
      }
      resetEditorForm();
    } catch (err) {
      setLmError(err instanceof Error ? err.message : 'Failed to save campus landmark.');
    } finally {
      setLmSaving(false);
    }
  };

  const handleSaveCampusCoords = async () => {
    setCfgError('');
    const pair = parseCoordinatePair(cfgLat, cfgLng);
    if (!pair) {
      setCfgError('Enter valid decimal latitude and longitude coordinates.');
      return;
    }
    const zoomNum = Number(cfgZoom);
    const validZoom =
      Number.isFinite(zoomNum) && zoomNum >= 12 && zoomNum <= 20 ? Math.round(zoomNum) : 18;

    setCfgSaving(true);
    try {
      await onUpdateCampusConfig({
        ...campusConfig,
        campusName: cfgName.trim() || DEFAULT_CAMPUS_CONFIG.campusName,
        address: cfgAddress.trim() || DEFAULT_CAMPUS_CONFIG.address,
        centerLat: pair.lat,
        centerLng: pair.lng,
        zoom: validZoom,
        isSampleLocation: false,
      });
      setShowCenterSettings(false);
      setPickingCenterOnMap(false);
    } catch (err) {
      setCfgError(err instanceof Error ? err.message : 'Failed to update campus center.');
    } finally {
      setCfgSaving(false);
    }
  };

  const resetReportFilters = () => {
    setCategoryFilter('All');
    setPriorityFilter('All');
    setStatusFilter('All');
    setReportSearch('');
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#51258F]">
            {baseLayer === 'satellite' ? 'Satellite Imagery (Esri World Imagery)' : 'Street Map (OpenStreetMap)'} ·{' '}
            <span className="font-mono tabular-nums">
              {formatCoords(campusConfig.centerLat, campusConfig.centerLng)}
            </span>{' '}
            · Zoom {campusConfig.zoom || 18}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#101735]">
            {campusConfig.campusName}
          </h2>
          <p className="text-xs text-[#101735]/70 max-w-2xl">{campusConfig.address}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Satellite / Street View Segmented Toggle */}
          <div className="inline-flex items-center p-1 rounded-lg bg-[#EAE2F5] border border-[#101735]/10">
            <button
              type="button"
              onClick={() => setBaseLayer('satellite')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                baseLayer === 'satellite'
                  ? 'bg-[#101735] text-[#D4AF67]'
                  : 'text-[#101735]/75 hover:text-[#101735]'
              }`}
            >
              <Satellite className="w-3.5 h-3.5" />
              Satellite View
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('street')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                baseLayer === 'street'
                  ? 'bg-[#101735] text-[#D4AF67]'
                  : 'text-[#101735]/75 hover:text-[#101735]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Street View
            </button>
          </div>

          <button
            type="button"
            onClick={handleReturnToCenter}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#101735] hover:bg-[#30145E] text-[#D4AF67] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            Return to Campus Center
          </button>

          {isAdminMode && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditMode((v) => !v);
                  setShowCenterSettings(false);
                  setPickingCenterOnMap(false);
                  if (editMode) resetEditorForm();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                  editMode
                    ? 'bg-[#51258F] border-[#51258F] text-[#F7F3EA]'
                    : 'border-[#51258F]/35 bg-[#F7F3EA] hover:border-[#51258F] text-[#30145E]'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                {editMode ? 'Exit Map Editor' : 'Edit Campus Map'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCenterSettings((v) => !v);
                  setEditMode(false);
                  resetEditorForm();
                  setPickingCenterOnMap(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                  showCenterSettings
                    ? 'bg-[#D4AF67] border-[#B88A35] text-[#101735]'
                    : 'border-[#101735]/15 bg-[#F7F3EA] hover:border-[#51258F]/40 text-[#101735]'
                }`}
                aria-label="Campus Center Settings"
              >
                <Settings2 className="w-4 h-4" />
                Center
              </button>
            </>
          )}
        </div>
      </div>

      {/* Admin: Campus Center Settings Panel */}
      {isAdminMode && showCenterSettings && (
        <div className="rounded-xl bg-[#F7F3EA] border border-[#D4AF67]/50 p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#101735]/10">
            <h3 className="text-sm font-semibold text-[#101735]">Official Campus Center Settings</h3>
            <button
              type="button"
              onClick={() => {
                setCfgName(DEFAULT_CAMPUS_CONFIG.campusName);
                setCfgAddress(DEFAULT_CAMPUS_CONFIG.address);
                setCfgLat(String(DEFAULT_CAMPUS_CONFIG.centerLat));
                setCfgLng(String(DEFAULT_CAMPUS_CONFIG.centerLng));
                setCfgZoom(String(DEFAULT_CAMPUS_CONFIG.zoom));
                setCfgError('');
              }}
              className="text-[11px] font-semibold text-[#51258F] hover:underline"
            >
              Restore JCE Belagavi Defaults (Zoom 18)
            </button>
          </div>
          <label className="text-xs block md:col-span-5">
            <span className="font-medium text-[#101735] mb-1 block">College Name</span>
            <input
              type="text"
              value={cfgName}
              onChange={(e) => setCfgName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs"
            />
          </label>
          <label className="text-xs block md:col-span-7">
            <span className="font-medium text-[#101735] mb-1 block">Campus Address</span>
            <input
              type="text"
              value={cfgAddress}
              onChange={(e) => setCfgAddress(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs"
            />
          </label>
          <label className="text-xs block md:col-span-4">
            <span className="font-medium text-[#101735] mb-1 block">Center Latitude</span>
            <input
              type="text"
              value={cfgLat}
              onChange={(e) => setCfgLat(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs font-mono"
            />
          </label>
          <label className="text-xs block md:col-span-4">
            <span className="font-medium text-[#101735] mb-1 block">Center Longitude</span>
            <input
              type="text"
              value={cfgLng}
              onChange={(e) => setCfgLng(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs font-mono"
            />
          </label>
          <label className="text-xs block md:col-span-4">
            <span className="font-medium text-[#101735] mb-1 block">Default Zoom (12–20)</span>
            <input
              type="number"
              min={12}
              max={20}
              value={cfgZoom}
              onChange={(e) => setCfgZoom(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs font-mono"
            />
          </label>
          <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleUseCurrentGps('center')}
                disabled={cfgGpsLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#51258F]/30 bg-white hover:bg-[#EAE2F5]/50 text-[11px] font-semibold text-[#30145E]"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {cfgGpsLoading ? 'Reading GPS...' : 'Use Current GPS'}
              </button>
              <button
                type="button"
                onClick={() => setPickingCenterOnMap((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold ${
                  pickingCenterOnMap
                    ? 'bg-[#D4AF67] border-[#B88A35] text-[#101735]'
                    : 'border-[#101735]/20 bg-white text-[#101735]'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                {pickingCenterOnMap ? 'Click map to set center...' : 'Pick Center on Map'}
              </button>
            </div>
            <button
              type="button"
              disabled={cfgSaving}
              onClick={() => void handleSaveCampusCoords()}
              className="px-4 py-2 rounded-lg bg-[#51258F] hover:bg-[#30145E] disabled:opacity-60 text-[#F7F3EA] text-xs font-semibold"
            >
              {cfgSaving ? 'Saving...' : 'Save Official Center'}
            </button>
            {cfgError && <p className="w-full text-xs text-[#991B1B] font-medium">{cfgError}</p>}
          </div>
        </div>
      )}

      {/* Admin: Interactive Campus Map Editor */}
      {isAdminMode && editMode && (
        <div className="rounded-xl bg-[#F7F3EA] border border-[#51258F]/35 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#101735]/10">
            <div>
              <h3 className="text-sm font-semibold text-[#101735] flex items-center gap-1.5">
                <Pencil className="w-4 h-4 text-[#51258F]" />
                {editingLandmarkId ? `Editing: ${lmName || 'Campus Landmark'}` : 'Admin Campus Map Editor'}
              </h3>
              <p className="text-[11px] text-[#101735]/70 mt-0.5">
                Click the satellite map to place markers, drag any existing marker to adjust it (auto-saves), or draw a polygon outline around a building.
              </p>
            </div>
            {editingLandmarkId && (
              <button
                type="button"
                onClick={resetEditorForm}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#51258F] hover:underline"
              >
                <X className="w-3.5 h-3.5" />
                New Landmark
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <label className="text-xs block md:col-span-4">
              <span className="font-medium text-[#101735] mb-1 block">Building / Landmark Name *</span>
              <input
                type="text"
                value={lmName}
                onChange={(e) => setLmName(e.target.value)}
                placeholder="e.g., A Building, Workshop, Canteen"
                className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs"
              />
            </label>
            <label className="text-xs block md:col-span-3">
              <span className="font-medium text-[#101735] mb-1 block">Category</span>
              <select
                value={lmType}
                onChange={(e) => setLmType(e.target.value as LandmarkType)}
                className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs"
              >
                {LANDMARK_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs block md:col-span-2">
              <span className="font-medium text-[#101735] mb-1 block">Latitude *</span>
              <input
                type="text"
                value={lmLat}
                onChange={(e) => setLmLat(e.target.value)}
                placeholder="Click map"
                className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs font-mono"
              />
            </label>
            <label className="text-xs block md:col-span-2">
              <span className="font-medium text-[#101735] mb-1 block">Longitude *</span>
              <input
                type="text"
                value={lmLng}
                onChange={(e) => setLmLng(e.target.value)}
                placeholder="Click map"
                className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs font-mono"
              />
            </label>
            <div className="md:col-span-1">
              <button
                type="button"
                disabled={lmSaving}
                onClick={() => void handleSaveLandmark()}
                className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#51258F] hover:bg-[#30145E] disabled:opacity-60 text-[#F7F3EA] text-xs font-semibold whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {lmSaving ? '...' : 'Save'}
              </button>
            </div>

            <label className="text-xs block md:col-span-5">
              <span className="font-medium text-[#101735] mb-1 block">Details / Notes (optional)</span>
              <input
                type="text"
                value={lmNotes}
                onChange={(e) => setLmNotes(e.target.value)}
                placeholder="Departments, floors, or entrance directions..."
                className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs"
              />
            </label>

            <div className="md:col-span-7 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditorTool((t) => (t === 'place-marker' ? 'idle' : 'place-marker'))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                  editorTool === 'place-marker'
                    ? 'bg-[#D4AF67] border-[#B88A35] text-[#101735]'
                    : 'border-[#101735]/20 bg-white text-[#101735] hover:bg-[#EAE2F5]/50'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                {editorTool === 'place-marker' ? 'Click map to place...' : 'Place Marker on Map'}
              </button>

              <button
                type="button"
                onClick={() =>
                  setEditorTool((t) => (t === 'draw-polygon' ? 'idle' : 'draw-polygon'))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                  editorTool === 'draw-polygon'
                    ? 'bg-[#101735] border-[#D4AF67] text-[#D4AF67]'
                    : 'border-[#51258F]/30 bg-white text-[#30145E] hover:bg-[#EAE2F5]/50'
                }`}
              >
                <Pentagon className="w-3.5 h-3.5" />
                {editorTool === 'draw-polygon'
                  ? `Drawing (${lmOutline.length} pts) — Done`
                  : lmOutline.length >= 3
                    ? `Edit Outline (${lmOutline.length} pts)`
                    : 'Draw Building Outline'}
              </button>

              {lmOutline.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setLmOutline((prev) => prev.slice(0, -1))}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#101735]/15 bg-white text-[11px] font-semibold text-[#101735] hover:bg-[#EAE2F5]/50"
                    title="Undo last corner point"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => setLmOutline([])}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#991B1B]/25 bg-white text-[11px] font-semibold text-[#991B1B] hover:bg-[#991B1B]/5"
                  >
                    Clear Outline
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => handleUseCurrentGps('landmark')}
                disabled={lmGpsLoading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-[11px] font-semibold text-[#30145E] hover:bg-[#EAE2F5]/50"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {lmGpsLoading ? 'GPS...' : 'Use GPS'}
              </button>
            </div>
          </div>

          {editorTool !== 'idle' && (
            <div className="rounded-lg bg-[#D4AF67]/20 border border-[#B88A35]/40 px-3.5 py-2 text-xs font-medium text-[#101735]">
              {editorTool === 'place-marker'
                ? 'Click the exact building or landmark spot on the satellite map below.'
                : 'Click each corner of the building roof on the satellite map to trace its polygon outline. Click "Drawing — Done" when finished, then click Save.'}
            </div>
          )}

          {lmError && <p className="text-xs text-[#991B1B] font-medium">{lmError}</p>}
        </div>
      )}

      {/* Layer Controls & Search Bar */}
      <div className="rounded-xl bg-white border border-[#101735]/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#101735]">
            <Layers className="w-4 h-4 text-[#51258F]" />
            Layers:
          </span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#101735]">
            <input
              type="checkbox"
              checked={showLandmarksLayer}
              onChange={(e) => setShowLandmarksLayer(e.target.checked)}
              className="accent-[#51258F]"
            />
            Campus Landmarks ({landmarks.length})
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#101735]">
            <input
              type="checkbox"
              checked={showReportsLayer}
              onChange={(e) => setShowReportsLayer(e.target.checked)}
              className="accent-[#DC2626]"
            />
            Issue Reports ({realReportsWithCoords.length})
          </label>
          {baseLayer === 'satellite' && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#101735]/80">
              <input
                type="checkbox"
                checked={showRoadLabels}
                onChange={(e) => setShowRoadLabels(e.target.checked)}
                className="accent-[#101735]"
              />
              Roads & Labels
            </label>
          )}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#101735]/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={buildingSearch}
            onChange={(e) => {
              setBuildingSearch(e.target.value);
              setSideTab('buildings');
            }}
            placeholder="Search campus buildings & facilities..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/70 text-xs focus:outline-none focus:border-[#51258F]"
          />
        </div>
      </div>

      {/* Main Map + Side Directory / Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-[#101735]/15 bg-[#101735] flex flex-col">
          <div ref={mapContainerRef} className="w-full h-[460px] sm:h-[520px] lg:h-[600px]" />

          {/* Dual Legend Bar (Separates Campus Landmarks from Issue Reports) */}
          <div className="px-4 py-3 bg-[#101735] text-[#EAE2F5] space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="font-semibold text-[#D4AF67] uppercase tracking-wide text-[10px]">
                Landmarks:
              </span>
              {Object.entries(LANDMARK_GROUP_META).map(([key, meta]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-[3px]"
                    style={{ backgroundColor: meta.bg, border: `1.5px solid ${meta.border}` }}
                  />
                  {meta.label}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#101735] border-2 border-[#D4AF67]" />
                JCE Center
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="font-semibold text-[#D4AF67] uppercase tracking-wide text-[10px]">
                  Issue Reports:
                </span>
                {PRIORITY_LEVELS.map((lvl) => (
                  <span key={lvl} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: PRIORITY_STYLES[lvl].mapHex }}
                    />
                    {lvl}
                  </span>
                ))}
              </div>
              <span className="font-mono text-[10px] text-[#EAE2F5]/75 tabular-nums">
                {placedTemplateCount}/{JCE_LANDMARK_TEMPLATES.length} core places ·{' '}
                {filteredReports.length} real reports
              </span>
            </div>
          </div>
        </div>

        {/* Right Side Panel: Separate Campus Buildings vs Issue Reports */}
        <aside className="lg:col-span-4 rounded-2xl bg-[#F7F3EA] border border-[#101735]/10 flex flex-col overflow-hidden max-h-[700px]">
          <div className="grid grid-cols-2 border-b border-[#101735]/10 bg-white">
            <button
              type="button"
              onClick={() => setSideTab('buildings')}
              className={`py-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                sideTab === 'buildings'
                  ? 'border-[#51258F] text-[#30145E] bg-[#EAE2F5]/35'
                  : 'border-transparent text-[#101735]/60 hover:text-[#101735]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Buildings ({landmarks.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('reports')}
              className={`py-3 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                sideTab === 'reports'
                  ? 'border-[#DC2626] text-[#991B1B] bg-[#DC2626]/5'
                  : 'border-transparent text-[#101735]/60 hover:text-[#101735]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              Reports ({filteredReports.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {sideTab === 'buildings' && (
              <>
                {/* Selected Building Detail Card */}
                {selectedLandmark && (
                  <div className="rounded-xl bg-white border border-[#D4AF67]/55 p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold tracking-wider uppercase text-[#51258F]">
                          {selectedLandmark.type}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-[#101735] leading-snug">
                          {selectedLandmark.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedLandmarkId('')}
                        className="p-1 text-[#101735]/40 hover:text-[#101735]"
                        aria-label="Close building details"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {selectedLandmark.notes && (
                      <p className="text-xs text-[#101735]/75 leading-relaxed">
                        {selectedLandmark.notes}
                      </p>
                    )}
                    <p className="text-[11px] font-mono text-[#30145E] tabular-nums">
                      {formatCoords(selectedLandmark.latitude, selectedLandmark.longitude)}
                    </p>
                    {selectedLandmark.outline && selectedLandmark.outline.length >= 3 && (
                      <p className="text-[11px] font-semibold text-[#167C80]">
                        Building outline mapped ({selectedLandmark.outline.length} corners)
                      </p>
                    )}
                    {isAdminMode && (
                      <div className="flex items-center gap-2 pt-2 border-t border-[#101735]/10">
                        <button
                          type="button"
                          onClick={() => startEditLandmark(selectedLandmark)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#51258F] text-[#F7F3EA] text-[11px] font-semibold"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit / Outline
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteLandmark(selectedLandmark.landmarkId);
                            setSelectedLandmarkId('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#991B1B]/30 text-[#991B1B] text-[11px] font-semibold hover:bg-[#991B1B]/5"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Saved / Placed Campus Landmarks */}
                {filteredLandmarks.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#101735]/70">
                      Placed Campus Locations
                    </p>
                    {filteredLandmarks.map((lm) => {
                      const group = LANDMARK_GROUP_META[getLandmarkVisualGroup(lm.type)];
                      return (
                        <button
                          key={lm.landmarkId}
                          type="button"
                          onClick={() => focusLandmark(lm)}
                          className={`w-full text-left p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                            selectedLandmarkId === lm.landmarkId
                              ? 'bg-[#30145E] border-[#D4AF67] text-[#F7F3EA]'
                              : 'bg-white border-[#101735]/10 hover:border-[#51258F]/40 text-[#101735]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3 h-3 rounded-[3px] shrink-0"
                              style={{ backgroundColor: group.bg, border: `1.5px solid ${group.border}` }}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{lm.name}</p>
                              <p
                                className={`text-[10px] truncate ${
                                  selectedLandmarkId === lm.landmarkId
                                    ? 'text-[#EAE2F5]/75'
                                    : 'text-[#101735]/55'
                                }`}
                              >
                                {lm.type}
                                {lm.outline && lm.outline.length >= 3 ? ' · Outlined' : ''}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[10px] shrink-0 opacity-75">
                            {lm.latitude.toFixed(4)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Verified JCE Buildings & Landmarks Checklist (NO fake coords!) */}
                <div className="space-y-2 pt-2 border-t border-[#101735]/10">
                  <div>
                    <p className="text-[11px] font-semibold text-[#101735]">
                      JCE Campus Buildings Checklist
                    </p>
                    <p className="text-[11px] text-[#101735]/60 leading-snug mt-0.5">
                      {isAdminMode
                        ? 'Click Place to mark each real building on the satellite imagery — no coordinates are guessed.'
                        : 'Buildings placed by administrators appear live on the map above.'}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    {filteredTemplates.map((tpl) => {
                      const placed = landmarks.find(
                        (l) => l.name.trim().toLowerCase() === tpl.name.trim().toLowerCase(),
                      );
                      return (
                        <div
                          key={tpl.name}
                          className="p-2.5 rounded-lg bg-white border border-[#101735]/10 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#101735] truncate flex items-center gap-1.5">
                              {placed && <Check className="w-3.5 h-3.5 text-[#167C80] shrink-0" />}
                              {tpl.name}
                            </p>
                            <p className="text-[10px] text-[#101735]/55">
                              {tpl.type} ·{' '}
                              {placed ? 'Placed on map' : 'Not placed yet'}
                            </p>
                          </div>
                          {placed ? (
                            <button
                              type="button"
                              onClick={() => focusLandmark(placed)}
                              className="px-2.5 py-1 rounded-md border border-[#167C80]/30 text-[#167C80] text-[10px] font-semibold hover:bg-[#167C80]/10 whitespace-nowrap"
                            >
                              View
                            </button>
                          ) : isAdminMode ? (
                            <button
                              type="button"
                              onClick={() => startPlaceTemplate(tpl.name, tpl.type)}
                              className="px-2.5 py-1 rounded-md bg-[#51258F] hover:bg-[#30145E] text-[#F7F3EA] text-[10px] font-semibold whitespace-nowrap"
                            >
                              Place
                            </button>
                          ) : (
                            <span className="text-[10px] text-[#101735]/40 whitespace-nowrap">
                              Pending
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {sideTab === 'reports' && (
              <>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={reportSearch}
                    onChange={(e) => setReportSearch(e.target.value)}
                    placeholder="Filter reports by ID, location..."
                    className="w-full px-3 py-1.5 rounded-lg border border-[#101735]/15 bg-white text-xs focus:outline-none focus:border-[#51258F]"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value as IssueCategory | 'All')}
                      className="px-2 py-1.5 rounded-lg border border-[#101735]/15 bg-white text-[11px]"
                    >
                      <option value="All">Category</option>
                      {ISSUE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value as PriorityLevel | 'All')}
                      className="px-2 py-1.5 rounded-lg border border-[#101735]/15 bg-white text-[11px]"
                    >
                      <option value="All">Priority</option>
                      {PRIORITY_LEVELS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as ReportStatus | 'All')}
                      className="px-2 py-1.5 rounded-lg border border-[#101735]/15 bg-white text-[11px]"
                    >
                      <option value="All">Status</option>
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(categoryFilter !== 'All' ||
                    priorityFilter !== 'All' ||
                    statusFilter !== 'All' ||
                    reportSearch.trim() !== '') && (
                    <button
                      type="button"
                      onClick={resetReportFilters}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#51258F] hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset Report Filters
                    </button>
                  )}
                </div>

                {selectedReport ? (
                  <div className="rounded-xl bg-white border border-[#101735]/10 p-3.5 space-y-3">
                    <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#101735]">
                      <SafeImage
                        src={selectedReport.imageUrl}
                        alt={selectedReport.category}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <p className="font-mono text-[11px] text-[#51258F]">
                        {selectedReport.reportId} ·{' '}
                        <span className={PRIORITY_STYLES[selectedReport.finalPriority].text}>
                          {selectedReport.finalPriority}
                        </span>
                      </p>
                      <h3 className="font-display text-lg font-semibold text-[#101735]">
                        {selectedReport.category}
                      </h3>
                      <p className="text-xs text-[#101735]/70 mt-0.5">
                        {selectedReport.building} · {selectedReport.locationName}
                      </p>
                      <p className="text-[10px] font-mono text-[#30145E] mt-1 tabular-nums">
                        {formatCoords(selectedReport.latitude, selectedReport.longitude)}
                      </p>
                    </div>
                    <p className="text-xs text-[#101735]/80 leading-relaxed">
                      {selectedReport.description}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-[#101735]/10">
                      <div>
                        <p className="text-[#101735]/55">Status</p>
                        <p className={`font-semibold ${STATUS_COLORS[selectedReport.status]}`}>
                          {selectedReport.status}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#101735]/55">Reported</p>
                        <p className="font-mono font-semibold text-[#101735]">
                          {new Date(selectedReport.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-[#101735]/10">
                      <WorkflowTracker report={selectedReport} />
                    </div>
                  </div>
                ) : (
                  <div className="py-10 text-center space-y-2 text-xs text-[#101735]/65">
                    <MapPin className="w-6 h-6 text-[#51258F]/50 mx-auto" />
                    <p className="font-semibold text-[#101735]">No real issue reports on map</p>
                    <p className="leading-relaxed">
                      Demo markers are never mixed with real campus reports. Submitted issues appear at their saved coordinates.
                    </p>
                    {reportsWithoutCoords > 0 && (
                      <p className="text-[11px] text-[#B45309]">
                        {reportsWithoutCoords} legacy report(s) lack coordinates.
                      </p>
                    )}
                    {previewReportsWithCoords.length > 0 && (
                      <p className="text-[11px] text-[#51258F]">
                        {previewReportsWithCoords.length} signed-out preview report(s) hidden from the live map layer.
                      </p>
                    )}
                  </div>
                )}

                {filteredReports.length > 1 && (
                  <div className="space-y-1 pt-2 border-t border-[#101735]/10">
                    {filteredReports.map((r) => (
                      <button
                        key={r.reportId}
                        type="button"
                        onClick={() => {
                          setSelectedReportId(r.reportId);
                          mapInstanceRef.current?.flyTo([r.latitude, r.longitude], 19, {
                            duration: 0.5,
                          });
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between ${
                          selectedReport?.reportId === r.reportId
                            ? 'bg-[#30145E] text-[#F7F3EA]'
                            : 'bg-white hover:bg-[#EAE2F5]/60 text-[#101735]'
                        }`}
                      >
                        <span className="truncate">{r.locationName || r.building}</span>
                        <span className="font-mono text-[10px] ml-2">{r.finalPriority}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
