import type {
  ActivityLog,
  AppNotification,
  AssignmentRecord,
  CampusCoordinatesConfig,
  CampusReport,
  CampusUser,
  LandmarkTemplateItem,
  RepairEvidence,
} from '../types/campus';

export const HERO_CAMPUS_IMAGE = '/src/assets/images/hero_campus_royal_1798512255896.jpg';
export const SAMPLE_WATER_IMAGE = '/src/assets/images/sample_water_leakage_1798512257381.jpg';
export const SAMPLE_WASTE_IMAGE = '/src/assets/images/sample_waste_overflow_1798512256437.jpg';
export const SAMPLE_PATHWAY_IMAGE = '/src/assets/images/sample_pathway_damage_1798512257427.jpg';
export const REPAIR_AFTER_PATHWAY_IMAGE = '/src/assets/images/repair_after_pathway_1798512258425.jpg';
export const SAMPLE_ELECTRICAL_IMAGE = '/src/assets/images/sample_electrical_fixture_1798512258718.jpg';

/**
 * Official campus configuration for Jain College of Engineering (JCE), Belagavi.
 * Administrators can refine the official campus center in the Campus Map view.
 */
export const DEFAULT_CAMPUS_ID = 'jce-belagavi';

export const DEFAULT_CAMPUS_CONFIG: CampusCoordinatesConfig = {
  campusId: DEFAULT_CAMPUS_ID,
  campusName: 'Jain College of Engineering, Belagavi',
  address: '599/2, T.S. Nagar, Hunchanhatti Road, Machhe, Belagavi, Karnataka 590014',
  centerLat: 15.796318,
  centerLng: 74.473999,
  zoom: 18,
  isSampleLocation: false,
};

/**
 * Verified campus building and landmark names for Jain College of Engineering, Belagavi.
 * Intentionally contains NO fabricated latitude/longitude coordinates.
 * Administrators place each marker (and optional outline polygon) on the real satellite map.
 */
export const JCE_LANDMARK_TEMPLATES: LandmarkTemplateItem[] = [
  { name: 'A Building', type: 'Academic Building', group: 'Core Building' },
  { name: 'B Building', type: 'Academic Building', group: 'Core Building' },
  { name: 'C Building', type: 'Academic Building', group: 'Core Building' },
  { name: 'Workshop', type: 'Laboratory', group: 'Core Building' },
  { name: 'Library / Knowledge Center', type: 'Library', group: 'Editable Landmark' },
  { name: 'Canteen', type: 'Facility', group: 'Editable Landmark' },
  { name: 'Sir M. Visvesvaraya Auditorium', type: 'Facility', group: 'Editable Landmark' },
  { name: 'Main Entrance', type: 'Gate / Entrance', group: 'Editable Landmark' },
  { name: 'Parking', type: 'Parking', group: 'Editable Landmark' },
  { name: 'Internal roads and pathways', type: 'Road / Pathway', group: 'Editable Landmark' },
];

export const SAMPLE_USERS: CampusUser[] = [
  {
    uid: 'usr-student-01',
    name: 'Aarav Mehta',
    email: 'aarav.mehta@campus.example',
    role: 'student',
    department: 'Computer Science',
    createdAt: '2026-10-12T09:00:00Z',
    isSample: true,
  },
  {
    uid: 'usr-staff-01',
    name: 'Rohan Nair',
    email: 'rohan.nair@facilities.example',
    role: 'staff',
    department: 'Plumbing & Civil',
    createdAt: '2026-09-01T08:00:00Z',
    isSample: true,
  },
  {
    uid: 'usr-staff-02',
    name: 'Priya Subramanian',
    email: 'priya.s@facilities.example',
    role: 'staff',
    department: 'Electrical & Safety',
    createdAt: '2026-09-05T08:00:00Z',
    isSample: true,
  },
  {
    uid: 'usr-admin-01',
    name: 'Dr. Kavya Rao',
    email: 'kavya.rao@admin.example',
    role: 'admin',
    department: 'Campus Infrastructure Office',
    createdAt: '2026-08-20T08:00:00Z',
    isSample: true,
  },
];

/**
 * Intentionally empty: no fabricated building locations or random map markers.
 * Reports are plotted strictly from real user submissions with verified coordinates.
 */
export const INITIAL_SAMPLE_REPORTS: CampusReport[] = [];

export const INITIAL_ASSIGNMENTS: AssignmentRecord[] = [];

export const INITIAL_EVIDENCE: RepairEvidence[] = [];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [];

export const INITIAL_ACTIVITY_LOGS: ActivityLog[] = [];

export const MONTHLY_TREND_SAMPLE = [
  { month: 'Jul', submitted: 14, resolved: 12 },
  { month: 'Aug', submitted: 21, resolved: 18 },
  { month: 'Sep', submitted: 28, resolved: 25 },
  { month: 'Oct', submitted: 24, resolved: 22 },
  { month: 'Nov', submitted: 31, resolved: 28 },
  { month: 'Dec', submitted: 19, resolved: 16 },
];

export const OPENVERSE_TEAM_ROLES = [
  {
    member: 'Member 1',
    area: 'Frontend & Royal Design System',
    tasks: [
      'Royal luxury palette, typography & responsive layout shell',
      'Landing page storytelling & mobile-first forms',
      'Student dashboard & accessible status indicators',
    ],
  },
  {
    member: 'Member 2',
    area: 'Firebase, Auth & Security',
    tasks: [
      'Firebase Authentication & role-based access control',
      'Cloud Firestore schema, indexes & security rules',
      'Firebase Storage image uploads & audit logs',
    ],
  },
  {
    member: 'Member 3',
    area: 'Gemini AI & Risk Prioritization',
    tasks: [
      'Server-side /api/analyze-issue Gemini vision integration',
      'Structured JSON validation & human-review flagging',
      'Weighted risk-priority formula & duplicate detection',
    ],
  },
  {
    member: 'Member 4',
    area: 'Campus Map, Verification & Gallery',
    tasks: [
      'Leaflet + OpenStreetMap interactive marker filters',
      'Staff dashboard & before/after repair verification',
      'OpenVerse 2026 presentation gallery & end-to-end tests',
    ],
  },
];
