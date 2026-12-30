import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  compressImageDataUrl,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import type {
  ActivityLog,
  AppNotification,
  CampusCoordinatesConfig,
  CampusLandmark,
  CampusReport,
  CampusUser,
  LandmarkPoint,
  LandmarkType,
  PriorityLevel,
  RepairEvidence,
  ReportStatus,
  RiskAssessment,
  UserRole,
  VerificationOutcome,
} from '../types/campus';
import {
  DEFAULT_CAMPUS_CONFIG,
  DEFAULT_CAMPUS_ID,
  INITIAL_SAMPLE_REPORTS,
} from '../data/sampleData';
import { parseCoordinatePair } from '../utils/locationUtils';

function tsToIso(value: unknown): string {
  if (typeof value === 'string') return value;
  const maybeTs = value as { toDate?: () => Date } | null | undefined;
  if (maybeTs && typeof maybeTs.toDate === 'function') {
    return maybeTs.toDate().toISOString();
  }
  return new Date().toISOString();
}

export function subscribeReports(
  uid: string,
  role: UserRole,
  onData: (reports: CampusReport[]) => void,
): Unsubscribe {
  const path = 'reports';
  const q =
    role === 'admin' || role === 'staff'
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('reportedBy', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: CampusReport[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          reportId: String(data.reportId ?? d.id),
          reportedBy: String(data.reportedBy ?? ''),
          reporterName: String(data.reporterName ?? 'Campus User'),
          category: data.category as CampusReport['category'],
          description: String(data.description ?? ''),
          imageUrl: String(data.imageUrl ?? ''),
          building: String(data.building ?? ''),
          floor: String(data.floor ?? ''),
          locationName: String(data.locationName ?? ''),
          campusId: data.campusId ? String(data.campusId) : DEFAULT_CAMPUS_ID,
          latitude: Number(data.latitude ?? NaN),
          longitude: Number(data.longitude ?? NaN),
          aiAnalysis: data.aiAnalysis as CampusReport['aiAnalysis'] | undefined,
          suggestedPriority: data.suggestedPriority as PriorityLevel,
          finalPriority: data.finalPriority as PriorityLevel,
          riskAssessment: data.riskAssessment as RiskAssessment,
          status: data.status as ReportStatus,
          assignedTo: data.assignedTo ? String(data.assignedTo) : undefined,
          assignedStaffName: data.assignedStaffName
            ? String(data.assignedStaffName)
            : undefined,
          linkedDuplicateId: data.linkedDuplicateId
            ? String(data.linkedDuplicateId)
            : undefined,
          isSampleData: Boolean(data.isSampleData),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        };
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeEvidence(
  uid: string,
  role: UserRole,
  onData: (evidence: RepairEvidence[]) => void,
): Unsubscribe {
  const path = 'evidence';
  const q =
    role === 'admin' || role === 'staff'
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('reportedBy', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: RepairEvidence[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          evidenceId: String(data.evidenceId ?? d.id),
          reportId: String(data.reportId ?? ''),
          beforeImage: String(data.beforeImage ?? ''),
          afterImage: String(data.afterImage ?? ''),
          repairNotes: String(data.repairNotes ?? ''),
          uploadedBy: String(data.uploadedBy ?? ''),
          uploadedAt: tsToIso(data.uploadedAt),
          verifiedBy: data.verifiedBy ? String(data.verifiedBy) : undefined,
          verifiedAt: data.verifiedAt ? tsToIso(data.verifiedAt) : undefined,
          verificationOutcome: data.verificationOutcome as VerificationOutcome | undefined,
          verificationNotes: data.verificationNotes
            ? String(data.verificationNotes)
            : undefined,
        };
      });
      items.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeNotifications(
  uid: string,
  role: UserRole,
  onData: (items: AppNotification[]) => void,
): Unsubscribe {
  const path = 'notifications';
  const q =
    role === 'admin'
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('userId', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: AppNotification[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          notificationId: String(data.notificationId ?? d.id),
          userId: String(data.userId ?? ''),
          audience: (data.audience as AppNotification['audience']) ?? 'student',
          title: String(data.title ?? ''),
          message: String(data.message ?? ''),
          reportId: data.reportId ? String(data.reportId) : undefined,
          read: Boolean(data.read),
          createdAt: tsToIso(data.createdAt),
        };
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeActivityLogs(onData: (items: ActivityLog[]) => void): Unsubscribe {
  const path = 'activityLogs';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ActivityLog[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          logId: String(data.logId ?? d.id),
          reportId: String(data.reportId ?? ''),
          action: String(data.action ?? ''),
          performedBy: String(data.performedBy ?? ''),
          timestamp: tsToIso(data.timestamp),
        };
      });
      items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeAllUsers(onData: (items: CampusUser[]) => void): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CampusUser[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          uid: String(data.uid ?? d.id),
          name: String(data.name ?? 'Campus User'),
          email: String(data.email ?? ''),
          role: (data.role as UserRole) || 'student',
          department: String(data.department ?? 'General Campus'),
          createdAt: tsToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeCampusConfig(
  onData: (cfg: CampusCoordinatesConfig) => void,
): Unsubscribe {
  const path = 'campusConfig/default';
  return onSnapshot(
    doc(db, 'campusConfig', 'default'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const validCenter = parseCoordinatePair(
        Number(data.centerLat),
        Number(data.centerLng),
      );
      onData({
        campusId: data.campusId ? String(data.campusId) : DEFAULT_CAMPUS_CONFIG.campusId,
        campusName: String(data.campusName ?? DEFAULT_CAMPUS_CONFIG.campusName),
        address: data.address ? String(data.address) : DEFAULT_CAMPUS_CONFIG.address,
        centerLat: validCenter ? validCenter.lat : DEFAULT_CAMPUS_CONFIG.centerLat,
        centerLng: validCenter ? validCenter.lng : DEFAULT_CAMPUS_CONFIG.centerLng,
        zoom: Number(data.zoom ?? DEFAULT_CAMPUS_CONFIG.zoom),
        isSampleLocation: Boolean(data.isSampleLocation),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export function subscribeCampusLandmarks(
  onData: (items: CampusLandmark[]) => void,
): Unsubscribe {
  const path = 'campusLandmarks';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CampusLandmark[] = snapshot.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const rawOutline = Array.isArray(data.outline) ? data.outline : undefined;
          const outline: LandmarkPoint[] | undefined = rawOutline
            ? rawOutline
                .map((pt) => {
                  const p = pt as { lat?: unknown; lng?: unknown };
                  const pair = parseCoordinatePair(Number(p?.lat), Number(p?.lng));
                  return pair ? { lat: pair.lat, lng: pair.lng } : null;
                })
                .filter((p): p is LandmarkPoint => p !== null)
                .slice(0, 40)
            : undefined;
          return {
            landmarkId: String(data.landmarkId ?? d.id),
            campusId: data.campusId ? String(data.campusId) : DEFAULT_CAMPUS_ID,
            name: String(data.name ?? ''),
            type: (data.type as LandmarkType) || 'Other',
            notes: data.notes ? String(data.notes) : undefined,
            latitude: Number(data.latitude ?? NaN),
            longitude: Number(data.longitude ?? NaN),
            outline: outline && outline.length >= 3 ? outline : undefined,
            verifiedBy: String(data.verifiedBy ?? 'Administrator'),
            verifiedByUid: String(data.verifiedByUid ?? ''),
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        })
        .filter((l) => Boolean(parseCoordinatePair(l.latitude, l.longitude)));
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function createReportRecord(
  report: CampusReport,
  user: CampusUser,
): Promise<void> {
  const coords = parseCoordinatePair(report.latitude, report.longitude);
  if (!coords) {
    throw new Error('Please select a valid location on the map before submitting.');
  }
  const path = `reports/${report.reportId}`;
  const compressedImg = await compressImageDataUrl(report.imageUrl);
  const safeCampusId = (report.campusId || DEFAULT_CAMPUS_ID).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || DEFAULT_CAMPUS_ID;

  const payload: Record<string, unknown> = {
    reportId: report.reportId,
    reportedBy: user.uid,
    reporterName: user.name.slice(0, 100),
    category: report.category,
    description: report.description.slice(0, 1000),
    imageUrl: compressedImg,
    building: report.building.slice(0, 120),
    floor: report.floor.slice(0, 60),
    locationName: report.locationName.slice(0, 120),
    campusId: safeCampusId,
    latitude: coords.lat,
    longitude: coords.lng,
    suggestedPriority: report.suggestedPriority,
    finalPriority: report.finalPriority,
    riskAssessment: report.riskAssessment,
    status: 'Submitted',
    isSampleData: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (report.linkedDuplicateId) {
    payload.linkedDuplicateId = report.linkedDuplicateId.slice(0, 64);
  }
  if (report.aiAnalysis) {
    const cleanedAi: Record<string, unknown> = {
      ...report.aiAnalysis,
      detectedIssue: report.aiAnalysis.detectedIssue.slice(0, 140),
      description: report.aiAnalysis.description.slice(0, 500),
      humanReviewRequired: true,
    };
    if (report.aiAnalysis.uncertaintyLevel) {
      cleanedAi.uncertaintyLevel = report.aiAnalysis.uncertaintyLevel;
    }
    if (report.aiAnalysis.priorityReasoning) {
      cleanedAi.priorityReasoning = report.aiAnalysis.priorityReasoning.slice(0, 240);
    }
    payload.aiAnalysis = cleanedAi;
  }

  try {
    await setDoc(doc(db, 'reports', report.reportId), payload);
    await writeActivityLog(report.reportId, `Report submitted (${report.category})`, user);
    await createNotificationRecord({
      userId: user.uid,
      audience: 'student',
      title: 'Report submitted',
      message: `Report ${report.reportId} (${report.category}) was saved to Cloud Firestore.`,
      reportId: report.reportId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function assignStaffToReport(
  reportId: string,
  staff: CampusUser,
  admin: CampusUser,
): Promise<void> {
  const reportPath = `reports/${reportId}`;
  const assignmentId = `ASG-${Date.now()}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reports', reportId), {
      assignedTo: staff.uid,
      assignedStaffName: staff.name.slice(0, 100),
      status: 'Assigned',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'assignments', assignmentId), {
      assignmentId,
      reportId,
      assignedTo: staff.uid,
      assignedBy: admin.uid,
      status: 'Assigned',
      assignedAt: serverTimestamp(),
    });
    await batch.commit();
    await writeActivityLog(reportId, `Assigned to ${staff.name}`, admin);
    await createNotificationRecord({
      userId: staff.uid,
      audience: 'staff',
      title: 'New task assigned',
      message: `Report ${reportId} was assigned to you by ${admin.name}.`,
      reportId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, reportPath);
  }
}

export async function updateReportStatusRecord(
  reportId: string,
  status: ReportStatus,
  actor: CampusUser,
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog(reportId, `Status updated to ${status}`, actor);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateReportRiskRecord(
  reportId: string,
  riskAssessment: RiskAssessment,
  actor: CampusUser,
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      riskAssessment,
      finalPriority: riskAssessment.priority,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog(
      reportId,
      `Priority updated to ${riskAssessment.priority} (${riskAssessment.score}/100)`,
      actor,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateReportCategoryRecord(
  reportId: string,
  category: CampusReport['category'],
  actor: CampusUser,
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      category,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog(reportId, `Category updated to ${category}`, actor);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadEvidenceRecord(
  report: CampusReport,
  afterImageDataUrl: string,
  repairNotes: string,
  actor: CampusUser,
): Promise<void> {
  const evidenceId = `EVD-${Date.now()}`;
  const path = `evidence/${evidenceId}`;
  const compressedAfter = await compressImageDataUrl(afterImageDataUrl);
  const compressedBefore = await compressImageDataUrl(report.imageUrl);

  try {
    await setDoc(doc(db, 'evidence', evidenceId), {
      evidenceId,
      reportId: report.reportId,
      reportedBy: report.reportedBy,
      beforeImage: compressedBefore,
      afterImage: compressedAfter,
      repairNotes: repairNotes.slice(0, 1000),
      uploadedBy: actor.name.slice(0, 100),
      uploadedByUid: actor.uid,
      uploadedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'reports', report.reportId), {
      status: 'Pending Verification',
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog(
      report.reportId,
      'After-repair evidence uploaded (awaiting verification)',
      actor,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function verifyEvidenceRecord(
  evidenceId: string,
  reportId: string,
  outcome: VerificationOutcome,
  verificationNotes: string,
  admin: CampusUser,
): Promise<void> {
  const path = `evidence/${evidenceId}`;
  const nextStatus: ReportStatus =
    outcome === 'Verified & Resolved'
      ? 'Verified & Resolved'
      : outcome === 'Rejected & Reopened'
        ? 'Reopened'
        : 'More Evidence Required';

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'evidence', evidenceId), {
      verifiedBy: admin.name.slice(0, 100),
      verifiedAt: serverTimestamp(),
      verificationOutcome: outcome,
      verificationNotes: verificationNotes.slice(0, 600),
    });
    batch.update(doc(db, 'reports', reportId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await writeActivityLog(reportId, `Admin verification: ${outcome}`, admin);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserRoleRecord(
  targetUid: string,
  role: UserRole,
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCampusConfigRecord(
  cfg: CampusCoordinatesConfig,
): Promise<void> {
  const coords = parseCoordinatePair(cfg.centerLat, cfg.centerLng);
  if (!coords) {
    throw new Error('Campus center latitude and longitude must be valid coordinates.');
  }
  const path = 'campusConfig/default';
  const safeCampusId = (cfg.campusId || DEFAULT_CAMPUS_ID).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || DEFAULT_CAMPUS_ID;
  try {
    await setDoc(doc(db, 'campusConfig', 'default'), {
      campusId: safeCampusId,
      campusName: cfg.campusName.slice(0, 140),
      address: (cfg.address || '').slice(0, 300),
      centerLat: coords.lat,
      centerLng: coords.lng,
      zoom: Math.max(1, Math.min(22, Math.round(cfg.zoom || 18))),
      isSampleLocation: cfg.isSampleLocation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function sanitizeOutlinePoints(outline?: LandmarkPoint[]): LandmarkPoint[] | undefined {
  if (!outline || outline.length < 3) return undefined;
  const cleaned = outline
    .map((pt) => {
      const pair = parseCoordinatePair(pt.lat, pt.lng);
      return pair ? { lat: Number(pair.lat.toFixed(6)), lng: Number(pair.lng.toFixed(6)) } : null;
    })
    .filter((pt): pt is LandmarkPoint => pt !== null)
    .slice(0, 40);
  return cleaned.length >= 3 ? cleaned : undefined;
}

export async function createCampusLandmarkRecord(
  input: {
    landmarkId: string;
    campusId: string;
    name: string;
    type: LandmarkType;
    notes?: string;
    latitude: number;
    longitude: number;
    outline?: LandmarkPoint[];
  },
  admin: CampusUser,
): Promise<void> {
  const coords = parseCoordinatePair(input.latitude, input.longitude);
  if (!coords) {
    throw new Error('Please select valid coordinates on the map for this campus location.');
  }
  const path = `campusLandmarks/${input.landmarkId}`;
  const safeCampusId = (input.campusId || DEFAULT_CAMPUS_ID).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || DEFAULT_CAMPUS_ID;
  const payload: Record<string, unknown> = {
    landmarkId: input.landmarkId,
    campusId: safeCampusId,
    name: input.name.trim().slice(0, 120),
    type: input.type,
    latitude: Number(coords.lat.toFixed(6)),
    longitude: Number(coords.lng.toFixed(6)),
    verifiedBy: admin.name.slice(0, 100),
    verifiedByUid: admin.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.notes && input.notes.trim()) {
    payload.notes = input.notes.trim().slice(0, 300);
  }
  const validOutline = sanitizeOutlinePoints(input.outline);
  if (validOutline) {
    payload.outline = validOutline;
  }
  try {
    await setDoc(doc(db, 'campusLandmarks', input.landmarkId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCampusLandmarkRecord(
  landmarkId: string,
  updates: {
    campusId?: string;
    name?: string;
    type?: LandmarkType;
    notes?: string | null;
    latitude?: number;
    longitude?: number;
    outline?: LandmarkPoint[] | null;
  },
  admin: CampusUser,
): Promise<void> {
  const path = `campusLandmarks/${landmarkId}`;
  const payload: Record<string, unknown> = {
    verifiedBy: admin.name.slice(0, 100),
    verifiedByUid: admin.uid,
    updatedAt: serverTimestamp(),
  };
  if (updates.campusId !== undefined) {
    payload.campusId = updates.campusId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || DEFAULT_CAMPUS_ID;
  }
  if (updates.name !== undefined) {
    payload.name = updates.name.trim().slice(0, 120);
  }
  if (updates.type !== undefined) {
    payload.type = updates.type;
  }
  if (updates.notes === null || updates.notes === '') {
    payload.notes = deleteField();
  } else if (typeof updates.notes === 'string') {
    payload.notes = updates.notes.trim().slice(0, 300);
  }
  if (updates.latitude !== undefined && updates.longitude !== undefined) {
    const coords = parseCoordinatePair(updates.latitude, updates.longitude);
    if (!coords) {
      throw new Error('Invalid coordinates for campus landmark.');
    }
    payload.latitude = Number(coords.lat.toFixed(6));
    payload.longitude = Number(coords.lng.toFixed(6));
  }
  if (updates.outline === null) {
    payload.outline = deleteField();
  } else if (updates.outline !== undefined) {
    const validOutline = sanitizeOutlinePoints(updates.outline);
    payload.outline = validOutline ?? deleteField();
  }
  try {
    await updateDoc(doc(db, 'campusLandmarks', landmarkId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCampusLandmarkRecord(landmarkId: string): Promise<void> {
  const path = `campusLandmarks/${landmarkId}`;
  try {
    await deleteDoc(doc(db, 'campusLandmarks', landmarkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createNotificationRecord(input: {
  userId: string;
  audience: AppNotification['audience'];
  title: string;
  message: string;
  reportId?: string;
}): Promise<void> {
  const notificationId = `NOT-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  const path = `notifications/${notificationId}`;
  const payload: Record<string, unknown> = {
    notificationId,
    userId: input.userId,
    audience: input.audience,
    title: input.title.slice(0, 140),
    message: input.message.slice(0, 500),
    read: false,
    createdAt: serverTimestamp(),
  };
  if (input.reportId) payload.reportId = input.reportId.slice(0, 64);

  try {
    await setDoc(doc(db, 'notifications', notificationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function writeActivityLog(
  reportId: string,
  action: string,
  actor: CampusUser,
): Promise<void> {
  const logId = `LOG-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  const path = `activityLogs/${logId}`;
  try {
    await setDoc(doc(db, 'activityLogs', logId), {
      logId,
      reportId: reportId.slice(0, 64),
      action: action.slice(0, 300),
      performedBy: actor.name.slice(0, 100),
      performedByUid: actor.uid,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * No-op when INITIAL_SAMPLE_REPORTS is empty (real JCE Belagavi coordinates only).
 */
export async function seedSampleReportsToFirestore(user: CampusUser): Promise<void> {
  if (INITIAL_SAMPLE_REPORTS.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const r of INITIAL_SAMPLE_REPORTS.slice(0, 4)) {
      batch.set(doc(db, 'reports', r.reportId), {
        reportId: r.reportId,
        reportedBy: user.uid,
        reporterName: `${user.name} (Sample)`.slice(0, 100),
        category: r.category,
        description: r.description,
        imageUrl: r.imageUrl,
        building: r.building,
        floor: r.floor,
        locationName: r.locationName,
        campusId: r.campusId || DEFAULT_CAMPUS_ID,
        latitude: r.latitude,
        longitude: r.longitude,
        suggestedPriority: r.suggestedPriority,
        finalPriority: r.finalPriority,
        riskAssessment: r.riskAssessment,
        status: 'Submitted',
        isSampleData: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'reports');
  }
}
