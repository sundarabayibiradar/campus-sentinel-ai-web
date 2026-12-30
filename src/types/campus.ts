export type UserRole = 'student' | 'staff' | 'admin';

export type IssueCategory =
  | 'Water Leakage'
  | 'Waste Overflow'
  | 'Pathway Damage'
  | 'Blocked Emergency Exit'
  | 'Infrastructure Damage'
  | 'Electrical Fixture Damage'
  | 'Other';

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type ReportStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Pending Verification'
  | 'Verified & Resolved'
  | 'Reopened'
  | 'More Evidence Required';

export type VerificationOutcome =
  | 'Verified & Resolved'
  | 'Rejected & Reopened'
  | 'More Evidence Required';

export interface CampusUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  createdAt: string;
  isSample?: boolean;
}

export interface AIAnalysisOutput {
  detectedIssue: string;
  category: IssueCategory;
  description: string;
  confidence: number;
  uncertaintyLevel?: 'Low' | 'Moderate' | 'High';
  suggestedPriority: PriorityLevel;
  priorityReasoning?: string;
  suggestedSeverity?: number;
  suggestedExposure?: number;
  humanReviewRequired: boolean;
  visibilityNote?: string;
}

export interface RiskInputs {
  severity: number; // 0 - 100 (weight 0.4)
  exposure: number; // 0 - 100 (weight 0.3)
  frequency: number; // 0 - 100 (weight 0.2)
  locationCriticality: number; // 0 - 100 (weight 0.1)
}

export interface RiskAssessment {
  inputs: RiskInputs;
  score: number;
  priority: PriorityLevel;
  explanation: string;
  recommendedAttention: string;
  overriddenByAdmin?: boolean;
}

export interface CampusReport {
  reportId: string;
  reportedBy: string;
  reporterName: string;
  category: IssueCategory;
  description: string;
  imageUrl: string;
  building: string;
  floor: string;
  locationName: string;
  campusId: string;
  latitude: number;
  longitude: number;
  aiAnalysis?: AIAnalysisOutput;
  suggestedPriority: PriorityLevel;
  finalPriority: PriorityLevel;
  riskAssessment: RiskAssessment;
  status: ReportStatus;
  assignedTo?: string;
  assignedStaffName?: string;
  linkedDuplicateId?: string;
  createdAt: string;
  updatedAt: string;
  isSampleData: boolean;
}

export interface AssignmentRecord {
  assignmentId: string;
  reportId: string;
  assignedTo: string;
  assignedBy: string;
  status: ReportStatus;
  assignedAt: string;
}

export interface RepairEvidence {
  evidenceId: string;
  reportId: string;
  beforeImage: string;
  afterImage: string;
  repairNotes: string;
  uploadedBy: string;
  uploadedAt: string;
  verifiedBy?: string;
  verifiedAt?: string;
  verificationOutcome?: VerificationOutcome;
  verificationNotes?: string;
}

export interface AppNotification {
  notificationId: string;
  userId: string;
  audience: UserRole | 'all';
  title: string;
  message: string;
  reportId?: string;
  read: boolean;
  createdAt: string;
}

export interface ActivityLog {
  logId: string;
  reportId: string;
  action: string;
  performedBy: string;
  timestamp: string;
}

export interface CampusCoordinatesConfig {
  campusId: string;
  campusName: string;
  address: string;
  centerLat: number;
  centerLng: number;
  zoom: number;
  isSampleLocation: boolean;
}

export type LandmarkType =
  | 'Academic Building'
  | 'Department'
  | 'Library'
  | 'Laboratory'
  | 'Hostel'
  | 'Gate / Entrance'
  | 'Facility'
  | 'Ground / Sports'
  | 'Parking'
  | 'Road / Pathway'
  | 'Other';

export const LANDMARK_TYPES: LandmarkType[] = [
  'Academic Building',
  'Department',
  'Library',
  'Laboratory',
  'Hostel',
  'Gate / Entrance',
  'Facility',
  'Ground / Sports',
  'Parking',
  'Road / Pathway',
  'Other',
];

export interface LandmarkPoint {
  lat: number;
  lng: number;
}

export interface CampusLandmark {
  landmarkId: string;
  campusId: string;
  name: string;
  type: LandmarkType;
  notes?: string;
  latitude: number;
  longitude: number;
  outline?: LandmarkPoint[];
  verifiedBy: string;
  verifiedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface LandmarkTemplateItem {
  name: string;
  type: LandmarkType;
  group: 'Core Building' | 'Editable Landmark';
  defaultNotes?: string;
}

export type AppView =
  | 'landing'
  | 'student'
  | 'report'
  | 'map'
  | 'staff'
  | 'admin'
  | 'verification'
  | 'gallery';

export const ISSUE_CATEGORIES: IssueCategory[] = [
  'Water Leakage',
  'Waste Overflow',
  'Pathway Damage',
  'Blocked Emergency Exit',
  'Infrastructure Damage',
  'Electrical Fixture Damage',
  'Other',
];

export const PRIORITY_LEVELS: PriorityLevel[] = [
  'Low',
  'Medium',
  'High',
  'Critical',
];

export const STATUS_OPTIONS: ReportStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Pending Verification',
  'Verified & Resolved',
  'Reopened',
  'More Evidence Required',
];

export const PRIORITY_STYLES: Record<
  PriorityLevel,
  { text: string; dot: string; mapHex: string; subtleBg: string }
> = {
  Low: {
    text: 'text-[#15803D]',
    dot: 'bg-[#16A34A]',
    mapHex: '#16A34A',
    subtleBg: 'bg-[#16A34A]/12',
  },
  Medium: {
    text: 'text-[#A16207]',
    dot: 'bg-[#EAB308]',
    mapHex: '#EAB308',
    subtleBg: 'bg-[#EAB308]/18',
  },
  High: {
    text: 'text-[#C2410C]',
    dot: 'bg-[#EA580C]',
    mapHex: '#EA580C',
    subtleBg: 'bg-[#EA580C]/12',
  },
  Critical: {
    text: 'text-[#991B1B]',
    dot: 'bg-[#DC2626]',
    mapHex: '#DC2626',
    subtleBg: 'bg-[#DC2626]/12',
  },
};

export const STATUS_COLORS: Record<ReportStatus, string> = {
  Submitted: 'text-[#51258F]',
  'Under Review': 'text-[#B45309]',
  Assigned: 'text-[#30145E]',
  'In Progress': 'text-[#C2410C]',
  'Pending Verification': 'text-[#51258F]',
  'Verified & Resolved': 'text-[#167C80]',
  Reopened: 'text-[#991B1B]',
  'More Evidence Required': 'text-[#B45309]',
};
