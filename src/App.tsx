import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import { LandingPage } from './components/LandingPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { StudentDashboard } from './components/StudentDashboard';
import { ReportIssueForm } from './components/ReportIssueForm';
import { CampusMapView } from './components/CampusMapView';
import { StaffDashboard } from './components/StaffDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { RepairVerification } from './components/RepairVerification';
import { PresentationGallery } from './components/PresentationGallery';
import { useAuth } from './contexts/AuthContext';
import {
  assignStaffToReport,
  createCampusLandmarkRecord,
  createReportRecord,
  deleteCampusLandmarkRecord,
  markNotificationRead,
  saveCampusConfigRecord,
  subscribeActivityLogs,
  subscribeAllUsers,
  subscribeCampusConfig,
  subscribeCampusLandmarks,
  subscribeEvidence,
  subscribeNotifications,
  subscribeReports,
  updateCampusLandmarkRecord,
  updateReportCategoryRecord,
  updateReportRiskRecord,
  updateReportStatusRecord,
  updateUserRoleRecord,
  uploadEvidenceRecord,
  verifyEvidenceRecord,
} from './lib/firestoreService';
import {
  DEFAULT_CAMPUS_CONFIG,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_EVIDENCE,
  INITIAL_NOTIFICATIONS,
  INITIAL_SAMPLE_REPORTS,
  SAMPLE_USERS,
} from './data/sampleData';
import type {
  ActivityLog,
  AppNotification,
  AppView,
  CampusCoordinatesConfig,
  CampusLandmark,
  CampusReport,
  CampusUser,
  IssueCategory,
  LandmarkPoint,
  LandmarkType,
  PriorityLevel,
  RepairEvidence,
  ReportStatus,
  RiskInputs,
  UserRole,
  VerificationOutcome,
} from './types/campus';
import { calculateRiskAssessment } from './utils/riskEngine';

export default function App() {
  const { authReady, profile, authError, signInWithGoogle, logout } = useAuth();
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [previewRole, setPreviewRole] = useState<UserRole>('student');

  // Local sample preview state (used when signed out)
  const [sampleReports, setSampleReports] = useState<CampusReport[]>(INITIAL_SAMPLE_REPORTS);
  const [sampleEvidence, setSampleEvidence] = useState<RepairEvidence[]>(INITIAL_EVIDENCE);
  const [sampleNotifs, setSampleNotifs] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [sampleLogs, setSampleLogs] = useState<ActivityLog[]>(INITIAL_ACTIVITY_LOGS);
  const [sampleUsers, setSampleUsers] = useState<CampusUser[]>(SAMPLE_USERS);
  const [sampleLandmarks, setSampleLandmarks] = useState<CampusLandmark[]>([]);
  const [campusConfig, setCampusConfig] =
    useState<CampusCoordinatesConfig>(DEFAULT_CAMPUS_CONFIG);

  // Live Firestore synced state (used when signed in)
  const [liveReports, setLiveReports] = useState<CampusReport[]>([]);
  const [liveEvidence, setLiveEvidence] = useState<RepairEvidence[]>([]);
  const [liveNotifs, setLiveNotifs] = useState<AppNotification[]>([]);
  const [liveLogs, setLiveLogs] = useState<ActivityLog[]>([]);
  const [liveUsers, setLiveUsers] = useState<CampusUser[]>([]);
  const [liveLandmarks, setLiveLandmarks] = useState<CampusLandmark[]>([]);
  const [actionNotice, setActionNotice] = useState<{
    kind: 'error' | 'success';
    text: string;
  } | null>(null);
  const [demoBarOpen, setDemoBarOpen] = useState(false);

  const isAuthenticated = Boolean(profile);
  const activeRole: UserRole = profile ? profile.role : previewRole;

  const uid = profile?.uid;
  const role = profile?.role;

  useEffect(() => {
    if (!authReady || !uid || !role) return;

    const unsubs: Array<() => void> = [];
    unsubs.push(subscribeReports(uid, role, setLiveReports));
    unsubs.push(subscribeEvidence(uid, role, setLiveEvidence));
    unsubs.push(subscribeNotifications(uid, role, setLiveNotifs));
    unsubs.push(subscribeCampusConfig(setCampusConfig));
    unsubs.push(subscribeCampusLandmarks(setLiveLandmarks));

    if (role === 'admin' || role === 'staff') {
      unsubs.push(subscribeActivityLogs(setLiveLogs));
    }
    if (role === 'admin') {
      unsubs.push(subscribeAllUsers(setLiveUsers));
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid, role]);

  const reports = isAuthenticated ? liveReports : sampleReports;
  const evidenceList = isAuthenticated ? liveEvidence : sampleEvidence;
  const notifications = isAuthenticated ? liveNotifs : sampleNotifs;
  const activityLogs = isAuthenticated ? liveLogs : sampleLogs;
  const landmarks = isAuthenticated ? liveLandmarks : sampleLandmarks;
  const directoryUsers = isAuthenticated && role === 'admin' && liveUsers.length > 0 ? liveUsers : sampleUsers;
  const staffMembers = directoryUsers.filter((u) => u.role === 'staff');

  const demoChecklist = useMemo(() => {
    const hasSubmitted = reports.some((r) => !r.isSampleData) || reports.length > 0;
    const hasAi = reports.some((r) => Boolean(r.aiAnalysis));
    const hasAssigned = reports.some((r) => Boolean(r.assignedTo));
    const hasEvidence = evidenceList.length > 0;
    const hasVerified = reports.some((r) => r.status === 'Verified & Resolved');
    return [
      { id: 'report', label: '1. Submit Report', done: hasSubmitted, target: 'report' as AppView },
      { id: 'ai', label: '2. AI Analysis', done: hasAi, target: 'report' as AppView },
      { id: 'assign', label: '3. Admin Assign', done: hasAssigned, target: 'admin' as AppView },
      { id: 'evidence', label: '4. Repair Evidence', done: hasEvidence, target: 'staff' as AppView },
      { id: 'verify', label: '5. Verify & Resolve', done: hasVerified, target: 'verification' as AppView },
    ];
  }, [reports, evidenceList]);

  const appendSampleLog = (reportId: string, action: string, performedBy: string) => {
    setSampleLogs((prev) => [
      {
        logId: `LOG-${Date.now()}`,
        reportId,
        action,
        performedBy,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const appendSampleNotif = (
    audience: UserRole | 'all',
    title: string,
    message: string,
    reportId?: string,
  ) => {
    setSampleNotifs((prev) => [
      {
        notificationId: `NOT-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        userId: 'preview-user',
        audience,
        title,
        message,
        reportId,
        read: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const handleSubmitReport = async (newReport: CampusReport) => {
    setActionNotice(null);
    if (profile) {
      try {
        await createReportRecord(newReport, profile);
        setActionNotice({ kind: 'success', text: `Report ${newReport.reportId} saved to Cloud Firestore.` });
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to save report to Cloud Firestore.';
        setActionNotice({ kind: 'error', text: message });
        throw new Error(message);
      }
    }
    setSampleReports((prev) => [newReport, ...prev]);
    appendSampleLog(newReport.reportId, `Report submitted (${newReport.category})`, newReport.reporterName);
    appendSampleNotif(
      'student',
      'Report submitted',
      `Report ${newReport.reportId} (${newReport.category}) added to session preview.`,
      newReport.reportId,
    );
    setActionNotice({ kind: 'success', text: `Report ${newReport.reportId} added to preview session.` });
  };

  const handleAssignStaff = async (reportId: string, staffUid: string) => {
    setActionNotice(null);
    const staff = directoryUsers.find((u) => u.uid === staffUid);
    if (!staff) return;
    if (profile && profile.role === 'admin') {
      try {
        await assignStaffToReport(reportId, staff, profile);
        setActionNotice({ kind: 'success', text: `Assigned ${reportId} to ${staff.name}.` });
      } catch (err) {
        setActionNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to assign maintenance staff.',
        });
      }
      return;
    }
    setSampleReports((prev) =>
      prev.map((r) =>
        r.reportId === reportId
          ? {
              ...r,
              assignedTo: staff.uid,
              assignedStaffName: staff.name,
              status: r.status === 'Submitted' || r.status === 'Under Review' ? 'Assigned' : r.status,
              updatedAt: new Date().toISOString(),
            }
          : r,
      ),
    );
    appendSampleLog(reportId, `Assigned to ${staff.name}`, 'Dr. Kavya Rao');
    appendSampleNotif('staff', 'New task assigned', `Assigned report ${reportId}.`, reportId);
    setActionNotice({ kind: 'success', text: `Assigned ${reportId} to ${staff.name} (preview).` });
  };

  const handleUpdateStatus = async (reportId: string, status: ReportStatus) => {
    setActionNotice(null);
    if (profile) {
      try {
        await updateReportStatusRecord(reportId, status, profile);
        setActionNotice({ kind: 'success', text: `${reportId} status updated to ${status}.` });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update report status.';
        setActionNotice({ kind: 'error', text: message });
        throw new Error(message);
      }
      return;
    }
    setSampleReports((prev) =>
      prev.map((r) =>
        r.reportId === reportId
          ? { ...r, status, updatedAt: new Date().toISOString() }
          : r,
      ),
    );
    appendSampleLog(reportId, `Status updated to ${status}`, activeRole === 'staff' ? 'Maintenance Staff' : 'Dr. Kavya Rao');
  };

  const handleUpdatePriority = async (
    reportId: string,
    riskInputs: RiskInputs,
    overridePriority?: PriorityLevel,
  ) => {
    setActionNotice(null);
    const assessment = calculateRiskAssessment(riskInputs, overridePriority);
    if (profile && profile.role === 'admin') {
      try {
        await updateReportRiskRecord(reportId, assessment, profile);
        setActionNotice({ kind: 'success', text: `${reportId} priority updated to ${assessment.priority}.` });
      } catch (err) {
        setActionNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to update priority.',
        });
      }
      return;
    }
    setSampleReports((prev) =>
      prev.map((r) =>
        r.reportId === reportId
          ? {
              ...r,
              riskAssessment: assessment,
              finalPriority: assessment.priority,
              updatedAt: new Date().toISOString(),
            }
          : r,
      ),
    );
    appendSampleLog(reportId, `Priority updated to ${assessment.priority} (${assessment.score}/100)`, 'Dr. Kavya Rao');
  };

  const handleUpdateCategory = async (reportId: string, category: IssueCategory) => {
    setActionNotice(null);
    if (profile && profile.role === 'admin') {
      try {
        await updateReportCategoryRecord(reportId, category, profile);
      } catch (err) {
        setActionNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to update category.',
        });
      }
      return;
    }
    setSampleReports((prev) =>
      prev.map((r) =>
        r.reportId === reportId
          ? { ...r, category, updatedAt: new Date().toISOString() }
          : r,
      ),
    );
    appendSampleLog(reportId, `Category updated to ${category}`, 'Dr. Kavya Rao');
  };

  const handleUpdateUserRole = async (targetUid: string, nextRole: UserRole) => {
    setActionNotice(null);
    if (profile && profile.role === 'admin') {
      try {
        await updateUserRoleRecord(targetUid, nextRole);
        setActionNotice({ kind: 'success', text: `User role updated to ${nextRole}.` });
      } catch (err) {
        setActionNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to update user role.',
        });
      }
      return;
    }
    setSampleUsers((prev) =>
      prev.map((u) => (u.uid === targetUid ? { ...u, role: nextRole } : u)),
    );
    setActionNotice({ kind: 'success', text: `Preview role changed to ${nextRole}.` });
  };

  const handleUploadEvidence = async (
    reportId: string,
    afterImageUrl: string,
    repairNotes: string,
  ) => {
    setActionNotice(null);
    const report = reports.find((r) => r.reportId === reportId);
    if (!report) return;
    if (profile && (profile.role === 'staff' || profile.role === 'admin')) {
      try {
        await uploadEvidenceRecord(report, afterImageUrl, repairNotes, profile);
        setActionNotice({ kind: 'success', text: `Repair evidence uploaded for ${reportId}.` });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to upload repair evidence.';
        setActionNotice({ kind: 'error', text: message });
        throw new Error(message);
      }
      return;
    }
    const newEvidence: RepairEvidence = {
      evidenceId: `EVD-${Math.floor(310 + Math.random() * 680)}`,
      reportId,
      beforeImage: report.imageUrl,
      afterImage: afterImageUrl,
      repairNotes,
      uploadedBy: report.assignedStaffName || 'Maintenance Staff',
      uploadedAt: new Date().toISOString(),
    };
    setSampleEvidence((prev) => [newEvidence, ...prev]);
    await handleUpdateStatus(reportId, 'Pending Verification');
  };

  const handleVerify = async (
    evidenceId: string,
    reportId: string,
    outcome: VerificationOutcome,
    notes: string,
  ) => {
    setActionNotice(null);
    if (profile && profile.role === 'admin') {
      try {
        await verifyEvidenceRecord(evidenceId, reportId, outcome, notes, profile);
        setActionNotice({ kind: 'success', text: `${reportId} verification saved: ${outcome}.` });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to save verification.';
        setActionNotice({ kind: 'error', text: message });
        throw new Error(message);
      }
      return;
    }
    const now = new Date().toISOString();
    setSampleEvidence((prev) =>
      prev.map((e) =>
        e.evidenceId === evidenceId
          ? {
              ...e,
              verifiedBy: 'Dr. Kavya Rao',
              verifiedAt: now,
              verificationOutcome: outcome,
              verificationNotes: notes,
            }
          : e,
      ),
    );
    const mappedStatus: ReportStatus =
      outcome === 'Verified & Resolved'
        ? 'Verified & Resolved'
        : outcome === 'Rejected & Reopened'
          ? 'Reopened'
          : 'More Evidence Required';
    await handleUpdateStatus(reportId, mappedStatus);
  };

  const handleUpdateCampusConfig = async (cfg: CampusCoordinatesConfig) => {
    setActionNotice(null);
    if (profile && profile.role === 'admin') {
      try {
        await saveCampusConfigRecord(cfg);
        setCampusConfig(cfg);
        setActionNotice({ kind: 'success', text: `Campus map center updated to ${cfg.campusName}.` });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Only administrators can save global campus coordinates.';
        setActionNotice({ kind: 'error', text: message });
        throw new Error(message);
      }
      return;
    }
    setCampusConfig(cfg);
    setActionNotice({ kind: 'success', text: `Map center updated locally to ${cfg.campusName} (preview).` });
  };

  const handleAddLandmark = async (input: {
    name: string;
    type: LandmarkType;
    notes?: string;
    latitude: number;
    longitude: number;
    outline?: LandmarkPoint[];
  }) => {
    setActionNotice(null);
    const landmarkId = `LM-${Date.now()}`;
    if (profile && profile.role === 'admin') {
      try {
        await createCampusLandmarkRecord(
          {
            landmarkId,
            campusId: campusConfig.campusId,
            ...input,
          },
          profile,
        );
        setActionNotice({
          kind: 'success',
          text: `Verified campus location "${input.name}" saved to Cloud Firestore.`,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Only administrators can add verified landmarks.';
        setActionNotice({ kind: 'error', text: message });
        throw new Error(message);
      }
      return;
    }
    const now = new Date().toISOString();
    setSampleLandmarks((prev) => [
      ...prev,
      {
        landmarkId,
        campusId: campusConfig.campusId,
        name: input.name,
        type: input.type,
        notes: input.notes,
        latitude: input.latitude,
        longitude: input.longitude,
        outline: input.outline && input.outline.length >= 3 ? input.outline : undefined,
        verifiedBy: 'Admin (Preview)',
        verifiedByUid: 'preview-admin',
        createdAt: now,
        updatedAt: now,
      },
    ]);
    setActionNotice({
      kind: 'success',
      text: `Verified location "${input.name}" added locally (preview).`,
    });
  };

  const handleUpdateLandmark = useCallback(
    async (
      landmarkId: string,
      updates: {
        name?: string;
        type?: LandmarkType;
        notes?: string | null;
        latitude?: number;
        longitude?: number;
        outline?: LandmarkPoint[] | null;
      },
    ) => {
      setActionNotice(null);
      if (profile && profile.role === 'admin') {
        try {
          await updateCampusLandmarkRecord(landmarkId, updates, profile);
          setActionNotice({
            kind: 'success',
            text: 'Campus landmark updated in Cloud Firestore.',
          });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Only administrators can update campus landmarks.';
          setActionNotice({ kind: 'error', text: message });
          throw new Error(message);
        }
        return;
      }
      const now = new Date().toISOString();
      setSampleLandmarks((prev) =>
        prev.map((lm) => {
          if (lm.landmarkId !== landmarkId) return lm;
          const nextNotes =
            updates.notes === null || updates.notes === ''
              ? undefined
              : updates.notes !== undefined
                ? updates.notes
                : lm.notes;
          const nextOutline =
            updates.outline === null
              ? undefined
              : updates.outline !== undefined
                ? updates.outline
                : lm.outline;
          return {
            ...lm,
            name: updates.name !== undefined ? updates.name : lm.name,
            type: updates.type !== undefined ? updates.type : lm.type,
            notes: nextNotes,
            latitude: updates.latitude !== undefined ? updates.latitude : lm.latitude,
            longitude: updates.longitude !== undefined ? updates.longitude : lm.longitude,
            outline: nextOutline,
            updatedAt: now,
          };
        }),
      );
      setActionNotice({
        kind: 'success',
        text: 'Campus landmark updated locally (preview).',
      });
    },
    [profile],
  );

  const handleDeleteLandmark = async (landmarkId: string) => {
    setActionNotice(null);
    if (profile && profile.role === 'admin') {
      try {
        await deleteCampusLandmarkRecord(landmarkId);
        setActionNotice({ kind: 'success', text: 'Verified campus location removed.' });
      } catch (err) {
        setActionNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to remove verified landmark.',
        });
      }
      return;
    }
    setSampleLandmarks((prev) => prev.filter((l) => l.landmarkId !== landmarkId));
    setActionNotice({ kind: 'success', text: 'Verified location removed (preview).' });
  };

  const handleMarkAllRead = () => {
    if (profile) {
      notifications.filter((n) => !n.read).forEach((n) => {
        void markNotificationRead(n.notificationId);
      });
      return;
    }
    setSampleNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  if (activeView === 'landing') {
    return <LandingPage onNavigate={setActiveView} />;
  }

  return (
    <WorkspaceShell
      activeView={activeView}
      activeRole={activeRole}
      onNavigate={setActiveView}
      onRoleChange={setPreviewRole}
      notifications={notifications}
      onMarkAllRead={handleMarkAllRead}
      firebaseConnected={true}
      currentUser={profile}
      authError={authError}
      onSignIn={() => void signInWithGoogle()}
      onSignOut={() => void logout()}
    >
      {/* Dismissible Action Notice / Error Banner */}
      {actionNotice && (
        <div
          className={`mb-5 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs border ${
            actionNotice.kind === 'error'
              ? 'bg-[#991B1B]/10 border-[#991B1B]/30 text-[#991B1B]'
              : 'bg-[#167C80]/10 border-[#167C80]/30 text-[#101735]'
          }`}
        >
          <span className="font-medium">{actionNotice.text}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded hover:bg-black/5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible Hackathon Demo Walkthrough Strip */}
      <div className="mb-6 rounded-xl bg-[#F7F3EA] border border-[#D4AF67]/35 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#101735]">
              Workflow Walkthrough
            </span>
            <span className="font-mono text-[#51258F] tabular-nums">
              {demoChecklist.filter((s) => s.done).length} / {demoChecklist.length} complete
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDemoBarOpen((o) => !o)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#30145E] hover:underline whitespace-nowrap"
          >
            {demoBarOpen ? 'Hide steps' : 'Show steps'}
            {demoBarOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
        {demoBarOpen && (
          <div className="mt-3 pt-3 border-t border-[#101735]/10 flex flex-wrap gap-2">
            {demoChecklist.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveView(step.target)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
                  step.done
                    ? 'bg-[#167C80]/12 border-[#167C80]/30 text-[#101735]'
                    : 'bg-white border-[#101735]/15 text-[#101735]/75 hover:border-[#51258F]'
                }`}
              >
                {step.done && <Check className="w-3 h-3 text-[#167C80]" strokeWidth={2.5} />}
                {step.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Subtle Live Firestore Banner when signed in and empty */}
      {isAuthenticated && liveReports.length === 0 && activeView !== 'report' && activeView !== 'gallery' && (
        <div className="mb-6 rounded-xl bg-[#EAE2F5]/65 border border-[#51258F]/20 px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <p className="font-semibold text-[#101735]">
              Connected to Cloud Firestore — {campusConfig.campusName}
            </p>
            <p className="text-[#101735]/70 mt-0.5">
              No live reports saved yet. Submit your first real issue report by selecting its exact location on the campus map.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('map')}
              className="px-3.5 py-2 rounded-lg border border-[#51258F]/30 bg-white hover:bg-[#F7F3EA] text-[#30145E] font-semibold"
            >
              Open Campus Map
            </button>
            <button
              type="button"
              onClick={() => setActiveView('report')}
              className="px-3.5 py-2 rounded-lg bg-[#51258F] text-[#F7F3EA] font-semibold"
            >
              Report First Issue
            </button>
          </div>
        </div>
      )}

      {activeView === 'student' && (
        <StudentDashboard
          reports={reports}
          notifications={notifications}
          isAuthenticated={isAuthenticated}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'report' && (
        <ReportIssueForm
          existingReports={reports}
          campusConfig={campusConfig}
          landmarks={landmarks}
          currentUser={profile}
          isAuthenticated={isAuthenticated}
          onSubmitReport={handleSubmitReport}
          onViewReports={() => setActiveView('student')}
          onViewMap={() => setActiveView('map')}
        />
      )}

      {activeView === 'map' && (
        <CampusMapView
          reports={reports}
          campusConfig={campusConfig}
          landmarks={landmarks}
          onUpdateCampusConfig={handleUpdateCampusConfig}
          onAddLandmark={handleAddLandmark}
          onUpdateLandmark={handleUpdateLandmark}
          onDeleteLandmark={handleDeleteLandmark}
          isAdminMode={activeRole === 'admin'}
        />
      )}

      {activeView === 'staff' && (
        <StaffDashboard
          reports={reports}
          staffMembers={staffMembers}
          onUpdateStatus={handleUpdateStatus}
          onUploadEvidence={handleUploadEvidence}
        />
      )}

      {activeView === 'admin' && (
        <AdminDashboard
          reports={reports}
          users={directoryUsers}
          activityLogs={activityLogs}
          isAuthenticated={isAuthenticated}
          currentUserUid={profile?.uid}
          onAssignStaff={handleAssignStaff}
          onUpdatePriority={handleUpdatePriority}
          onUpdateCategory={handleUpdateCategory}
          onUpdateStatus={handleUpdateStatus}
          onUpdateUserRole={handleUpdateUserRole}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'verification' && (
        <RepairVerification
          reports={reports}
          evidenceList={evidenceList}
          isAdminMode={activeRole === 'admin'}
          isAuthenticated={isAuthenticated}
          onVerify={handleVerify}
        />
      )}

      {activeView === 'gallery' && <PresentationGallery />}
    </WorkspaceShell>
  );
}
