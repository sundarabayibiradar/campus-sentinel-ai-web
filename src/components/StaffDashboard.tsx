import { useMemo, useState, type ChangeEvent } from 'react';
import { CheckCircle2, Loader2, Upload, Wrench } from 'lucide-react';
import type { CampusReport, CampusUser, ReportStatus } from '../types/campus';
import { PRIORITY_STYLES, STATUS_COLORS } from '../types/campus';
import { SafeImage } from './SafeImage';
import { WorkflowTracker } from './WorkflowTracker';

interface StaffDashboardProps {
  reports: CampusReport[];
  staffMembers: CampusUser[];
  onUpdateStatus: (reportId: string, status: ReportStatus, note?: string) => Promise<void>;
  onUploadEvidence: (reportId: string, afterImageUrl: string, repairNotes: string) => Promise<void>;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export function StaffDashboard({
  reports,
  staffMembers,
  onUpdateStatus,
  onUploadEvidence,
}: StaffDashboardProps) {
  const [selectedStaffId, setSelectedStaffId] = useState<string>('all');
  const [activeReportId, setActiveReportId] = useState<string>(
    reports.find((r) => r.assignedTo)?.reportId ?? '',
  );
  const [repairNotes, setRepairNotes] = useState('');
  const [afterImage, setAfterImage] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [busyAction, setBusyAction] = useState<'status' | 'evidence' | null>(null);

  const assignedReports = useMemo(() => {
    const base = reports.filter((r) => Boolean(r.assignedTo));
    if (selectedStaffId === 'all') return base;
    return base.filter((r) => r.assignedTo === selectedStaffId);
  }, [reports, selectedStaffId]);

  const activeReport = useMemo(() => {
    if (assignedReports.length === 0) return null;
    return assignedReports.find((r) => r.reportId === activeReportId) ?? assignedReports[0];
  }, [assignedReports, activeReportId]);

  const stats = useMemo(() => {
    return {
      assigned: assignedReports.length,
      highPriority: assignedReports.filter(
        (r) => r.finalPriority === 'High' || r.finalPriority === 'Critical',
      ).length,
      inProgress: assignedReports.filter((r) => r.status === 'In Progress').length,
      awaitingAudit: assignedReports.filter((r) => r.status === 'Pending Verification').length,
      completed: assignedReports.filter((r) => r.status === 'Verified & Resolved').length,
    };
  }, [assignedReports]);

  const handleAfterFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadError('');
    setUploadSuccess('');
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setUploadError('Please upload a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Maximum image size is 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAfterImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStartWork = async () => {
    if (!activeReport) return;
    setUploadError('');
    setUploadSuccess('');
    setBusyAction('status');
    try {
      await onUpdateStatus(activeReport.reportId, 'In Progress');
      setUploadSuccess('Work order marked In Progress.');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not update task status.');
    } finally {
      setBusyAction(null);
    }
  };

  const submitAfterEvidence = async () => {
    if (!activeReport) return;
    setUploadError('');
    setUploadSuccess('');
    if (!afterImage) {
      setUploadError('Please attach an after-repair photograph.');
      return;
    }
    if (!repairNotes.trim()) {
      setUploadError('Please summarize the maintenance work completed.');
      return;
    }
    setBusyAction('evidence');
    try {
      await onUploadEvidence(activeReport.reportId, afterImage, repairNotes.trim());
      setUploadSuccess(
        'After-repair evidence uploaded. Status moved to Pending Verification for admin sign-off.',
      );
      setAfterImage('');
      setRepairNotes('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not upload repair evidence.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#167C80] mb-1">
            Maintenance Staff Workbench
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#101735]">
            Assigned Work Orders
          </h2>
        </div>

        <select
          value={selectedStaffId}
          onChange={(e) => setSelectedStaffId(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs font-medium"
        >
          <option value="all">All Maintenance Staff</option>
          {staffMembers.map((s) => (
            <option key={s.uid} value={s.uid}>
              {s.name} ({s.department})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Assigned Tasks', val: stats.assigned, color: 'text-[#101735]' },
          { label: 'High / Critical', val: stats.highPriority, color: 'text-[#991B1B]' },
          { label: 'In Progress', val: stats.inProgress, color: 'text-[#C2410C]' },
          { label: 'Pending Audit', val: stats.awaitingAudit, color: 'text-[#51258F]' },
          { label: 'Resolved', val: stats.completed, color: 'text-[#167C80]' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl bg-[#F7F3EA] border border-[#101735]/10"
          >
            <p className="text-xs text-[#101735]/65 mb-1.5">{kpi.label}</p>
            <p className={`font-mono text-2xl font-semibold tabular-nums ${kpi.color}`}>
              {kpi.val}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Work Order List */}
        <div className="lg:col-span-5 space-y-3">
          {assignedReports.length === 0 ? (
            <div className="p-8 rounded-xl bg-white border border-[#101735]/10 text-center text-xs text-[#101735]/60">
              No tasks assigned to this team member yet.
            </div>
          ) : (
            assignedReports.map((r) => {
              const selected = activeReport?.reportId === r.reportId;
              return (
                <button
                  key={r.reportId}
                  type="button"
                  onClick={() => {
                    setActiveReportId(r.reportId);
                    setUploadError('');
                    setUploadSuccess('');
                  }}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-[#101735] text-[#F7F3EA] border-[#D4AF67]'
                      : 'bg-white text-[#101735] border-[#101735]/10 hover:border-[#51258F]/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span
                      className={`font-mono ${selected ? 'text-[#D4AF67]' : 'text-[#51258F]'}`}
                    >
                      {r.reportId}
                    </span>
                    <span
                      className={`font-semibold ${
                        selected ? 'text-[#F7F3EA]' : PRIORITY_STYLES[r.finalPriority].text
                      }`}
                    >
                      {r.finalPriority} · {r.riskAssessment.score}
                    </span>
                  </div>
                  <h3 className="font-semibold text-sm mb-1">{r.category}</h3>
                  <p className={`text-xs ${selected ? 'text-[#EAE2F5]/80' : 'text-[#101735]/65'}`}>
                    {r.building} · {r.locationName}
                  </p>
                  <div className="mt-2 pt-2 border-t border-current/10 flex items-center justify-between text-[11px]">
                    <span className={selected ? 'text-[#EAE2F5]/75' : 'text-[#101735]/60'}>
                      {r.assignedStaffName || 'Assigned Staff'}
                    </span>
                    <span className={selected ? 'text-[#D4AF67]' : STATUS_COLORS[r.status]}>
                      {r.status}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Task Workspace */}
        <div className="lg:col-span-7">
          {activeReport ? (
            <div className="rounded-2xl bg-white border border-[#101735]/10 overflow-hidden">
              <div className="aspect-[16/9] max-h-64 w-full bg-[#101735]">
                <SafeImage
                  src={activeReport.imageUrl}
                  alt={activeReport.category}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#51258F] mb-1">
                      {activeReport.reportId} · Assigned to {activeReport.assignedStaffName}
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-[#101735]">
                      {activeReport.category}
                    </h3>
                    <p className="text-xs text-[#101735]/70 mt-1">
                      {activeReport.building} · {activeReport.floor} · {activeReport.locationName}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={
                        busyAction !== null ||
                        activeReport.status === 'In Progress' ||
                        activeReport.status === 'Verified & Resolved'
                      }
                      onClick={() => void handleStartWork()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#30145E] hover:bg-[#51258F] disabled:opacity-50 text-[#F7F3EA] text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      {busyAction === 'status' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {activeReport.status === 'In Progress'
                        ? 'Work In Progress'
                        : activeReport.status === 'Verified & Resolved'
                          ? 'Resolved'
                          : 'Start Work'}
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#101735]/8">
                  <WorkflowTracker report={activeReport} />
                </div>

                <p className="text-sm text-[#101735]/80 leading-relaxed">
                  {activeReport.description}
                </p>

                {activeReport.aiAnalysis && (
                  <div className="rounded-lg bg-[#EAE2F5]/40 p-4 text-xs space-y-1.5">
                    <p className="font-semibold text-[#30145E]">
                      AI Triage Summary · Confidence{' '}
                      {Math.round(activeReport.aiAnalysis.confidence * 100)}%
                      {activeReport.aiAnalysis.uncertaintyLevel
                        ? ` · Uncertainty: ${activeReport.aiAnalysis.uncertaintyLevel}`
                        : ''}
                    </p>
                    <p className="text-[#101735]/80">{activeReport.aiAnalysis.description}</p>
                    {activeReport.aiAnalysis.priorityReasoning && (
                      <p className="text-[#101735]/65">
                        Priority rationale: {activeReport.aiAnalysis.priorityReasoning}
                      </p>
                    )}
                  </div>
                )}

                <div className="pt-4 border-t border-[#101735]/10 space-y-4">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-[#167C80]" />
                    <h4 className="font-semibold text-sm text-[#101735]">
                      Upload After-Repair Evidence
                    </h4>
                  </div>
                  <p className="text-xs text-[#101735]/65">
                    Uploading an image submits the task for <strong>Pending Verification</strong>. An administrator must inspect both photos before closing the report.
                  </p>

                  {afterImage && (
                    <div className="aspect-[16/9] max-h-48 rounded-lg overflow-hidden bg-[#101735]">
                      <img
                        src={afterImage}
                        alt="After-repair preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#101735]/20 bg-[#F7F3EA] hover:border-[#51258F] text-xs font-semibold text-[#101735] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {afterImage ? 'Replace After-Repair Photo' : 'Select After-Repair Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAfterFile}
                      className="sr-only"
                    />
                  </label>

                  <textarea
                    rows={3}
                    value={repairNotes}
                    onChange={(e) => setRepairNotes(e.target.value)}
                    placeholder="Document parts replaced, safety checks completed, and any follow-up recommendation..."
                    className="w-full px-3 py-2.5 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/60 text-xs focus:outline-none focus:border-[#51258F]"
                  />

                  {uploadError && (
                    <p className="text-xs text-[#991B1B] font-medium">{uploadError}</p>
                  )}
                  {uploadSuccess && (
                    <p className="text-xs text-[#167C80] font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {uploadSuccess}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void submitAfterEvidence()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4AF67] hover:bg-[#e1be7c] disabled:opacity-60 text-[#101735] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    {busyAction === 'evidence' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {busyAction === 'evidence'
                      ? 'Uploading Evidence...'
                      : 'Submit Evidence for Verification'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 rounded-2xl bg-white border border-[#101735]/10 text-center text-sm text-[#101735]/60">
              Select an assigned task from the left queue to update progress or upload repair evidence.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
