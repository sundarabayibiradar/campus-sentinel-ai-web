import { useState } from 'react';
import { CheckCircle2, RotateCcw, AlertCircle, Columns, Loader2, Sliders } from 'lucide-react';
import type {
  CampusReport,
  RepairEvidence,
  VerificationOutcome,
} from '../types/campus';
import { STATUS_COLORS } from '../types/campus';
import { SafeImage } from './SafeImage';
import { WorkflowTracker } from './WorkflowTracker';

interface RepairVerificationProps {
  reports: CampusReport[];
  evidenceList: RepairEvidence[];
  isAdminMode: boolean;
  isAuthenticated: boolean;
  onVerify: (
    evidenceId: string,
    reportId: string,
    outcome: VerificationOutcome,
    notes: string,
  ) => Promise<void>;
}

export function RepairVerification({
  reports,
  evidenceList,
  isAdminMode,
  isAuthenticated,
  onVerify,
}: RepairVerificationProps) {
  const [selectedId, setSelectedId] = useState<string>(evidenceList[0]?.evidenceId ?? '');
  const [viewMode, setViewMode] = useState<'slider' | 'side'>('slider');
  const [sliderPos, setSliderPos] = useState(50);
  const [adminNotes, setAdminNotes] = useState('');
  const [busyOutcome, setBusyOutcome] = useState<VerificationOutcome | null>(null);
  const [verifyError, setVerifyError] = useState('');
  const [verifySuccess, setVerifySuccess] = useState('');

  const activeEvidence =
    evidenceList.find((e) => e.evidenceId === selectedId) ?? evidenceList[0] ?? null;
  const linkedReport = activeEvidence
    ? reports.find((r) => r.reportId === activeEvidence.reportId)
    : null;

  const handleDecision = async (outcome: VerificationOutcome) => {
    if (!activeEvidence || !linkedReport) return;
    setVerifyError('');
    setVerifySuccess('');
    setBusyOutcome(outcome);
    try {
      await onVerify(
        activeEvidence.evidenceId,
        linkedReport.reportId,
        outcome,
        adminNotes.trim() || `Administrator selected: ${outcome}`,
      );
      setVerifySuccess(`Decision recorded: ${outcome}.`);
      setAdminNotes('');
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : 'Could not save verification decision.',
      );
    } finally {
      setBusyOutcome(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#167C80] mb-1">
            Human-in-the-Loop Quality Audit
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#101735]">
            Before & After Repair Verification
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EAE2F5]/70">
          <button
            type="button"
            onClick={() => setViewMode('slider')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'slider'
                ? 'bg-[#101735] text-[#F7F3EA]'
                : 'text-[#101735]/75 hover:text-[#101735]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Slider Compare
          </button>
          <button
            type="button"
            onClick={() => setViewMode('side')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'side'
                ? 'bg-[#101735] text-[#F7F3EA]'
                : 'text-[#101735]/75 hover:text-[#101735]'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            Side by Side
          </button>
        </div>
      </div>

      {evidenceList.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white border border-[#101735]/10 text-center text-sm text-[#101735]/60">
          No after-repair evidence has been submitted yet. Upload a completion photo from the Staff Tasks view to audit it here.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Submission Selector */}
          <div className="lg:col-span-4 space-y-3">
            {evidenceList.map((ev) => {
              const rep = reports.find((r) => r.reportId === ev.reportId);
              const active = activeEvidence?.evidenceId === ev.evidenceId;
              return (
                <button
                  key={ev.evidenceId}
                  type="button"
                  onClick={() => setSelectedId(ev.evidenceId)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    active
                      ? 'bg-[#101735] text-[#F7F3EA] border-[#D4AF67]'
                      : 'bg-white text-[#101735] border-[#101735]/10 hover:border-[#51258F]/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`font-mono ${active ? 'text-[#D4AF67]' : 'text-[#51258F]'}`}>
                      {ev.reportId}
                    </span>
                    <span className={active ? 'text-[#EAE2F5]/75' : 'text-[#101735]/55'}>
                      {ev.evidenceId}
                    </span>
                  </div>
                  <p className="font-semibold text-sm">{rep?.category || 'Campus Report'}</p>
                  <p className={`text-xs mt-0.5 ${active ? 'text-[#EAE2F5]/75' : 'text-[#101735]/65'}`}>
                    Uploaded by {ev.uploadedBy}
                  </p>
                  <p
                    className={`text-xs font-medium mt-2 ${
                      active
                        ? 'text-[#D4AF67]'
                        : ev.verificationOutcome
                          ? 'text-[#167C80]'
                          : 'text-[#B45309]'
                    }`}
                  >
                    {ev.verificationOutcome || 'Awaiting Admin Verification'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Comparison Panel */}
          {activeEvidence && linkedReport && (
            <div className="lg:col-span-8 rounded-2xl bg-white border border-[#101735]/10 p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs text-[#51258F] mb-1">
                    {linkedReport.reportId} · {linkedReport.building} · {linkedReport.locationName}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[#101735]">
                    {linkedReport.category}
                  </h3>
                </div>
                <span className={`text-xs font-semibold ${STATUS_COLORS[linkedReport.status]}`}>
                  Current Status: {linkedReport.status}
                </span>
              </div>

              <div className="pt-1 border-t border-[#101735]/8">
                <WorkflowTracker report={linkedReport} hasEvidence />
              </div>

              {viewMode === 'slider' ? (
                <div className="relative aspect-[16/10] rounded-xl overflow-hidden select-none bg-[#101735]">
                  <SafeImage
                    src={activeEvidence.afterImage}
                    alt="After repair evidence photograph"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                  >
                    <SafeImage
                      src={activeEvidence.beforeImage}
                      alt="Original issue photograph before repair"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#D4AF67]"
                    style={{ left: `${sliderPos}%` }}
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#101735]/85 text-[#F7F3EA] text-xs font-medium">
                    Before
                  </span>
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded bg-[#167C80]/90 text-[#F7F3EA] text-xs font-medium">
                    After
                  </span>
                  <input
                    type="range"
                    aria-label="Drag to compare before and after repair photos"
                    min={5}
                    max={95}
                    value={sliderPos}
                    onChange={(e) => setSliderPos(Number(e.target.value))}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#991B1B] mb-2">
                      Before · Original Report
                    </p>
                    <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#101735]">
                      <SafeImage
                        src={activeEvidence.beforeImage}
                        alt="Before repair"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#167C80] mb-2">
                      After · Staff Evidence
                    </p>
                    <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#101735]">
                      <SafeImage
                        src={activeEvidence.afterImage}
                        alt="After repair"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* During & Repair Notes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#101735]/10 text-xs">
                <div>
                  <p className="font-semibold text-[#101735] mb-1">Staff Repair Notes</p>
                  <p className="text-[#101735]/75 leading-relaxed">{activeEvidence.repairNotes}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#101735] mb-1">Audit Metadata</p>
                  <p className="text-[#101735]/70">
                    Uploaded by: {activeEvidence.uploadedBy}
                  </p>
                  <p className="text-[#101735]/70 font-mono tabular-nums mt-0.5">
                    Submitted: {new Date(activeEvidence.uploadedAt).toLocaleString()}
                  </p>
                  {activeEvidence.verifiedBy && (
                    <p className="text-[#167C80] font-medium mt-1">
                      Verified by {activeEvidence.verifiedBy} ·{' '}
                      {activeEvidence.verifiedAt
                        ? new Date(activeEvidence.verifiedAt).toLocaleString()
                        : ''}
                    </p>
                  )}
                </div>
              </div>

              {/* Verification Decision Controls */}
              <div className="rounded-xl bg-[#F7F3EA] border border-[#101735]/10 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#101735]">
                    Administrator Verification Decision
                  </p>
                  {isAuthenticated && !isAdminMode && (
                    <span className="text-[11px] text-[#B45309] font-medium">
                      Admin role required to record verification in Cloud Firestore.
                    </span>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Optional verification note recorded in the audit log..."
                  className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-white text-xs focus:outline-none focus:border-[#51258F]"
                />
                {verifyError && (
                  <p className="text-xs text-[#991B1B] font-medium">{verifyError}</p>
                )}
                {verifySuccess && (
                  <p className="text-xs text-[#167C80] font-medium">{verifySuccess}</p>
                )}
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busyOutcome !== null || (isAuthenticated && !isAdminMode)}
                    onClick={() => void handleDecision('Verified & Resolved')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#167C80] hover:bg-[#126467] disabled:opacity-50 text-[#F7F3EA] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    {busyOutcome === 'Verified & Resolved' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Verify & Resolve
                  </button>
                  <button
                    type="button"
                    disabled={busyOutcome !== null || (isAuthenticated && !isAdminMode)}
                    onClick={() => void handleDecision('More Evidence Required')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#B45309] hover:bg-[#92400e] disabled:opacity-50 text-[#F7F3EA] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    {busyOutcome === 'More Evidence Required' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <AlertCircle className="w-4 h-4" />
                    )}
                    More Evidence Required
                  </button>
                  <button
                    type="button"
                    disabled={busyOutcome !== null || (isAuthenticated && !isAdminMode)}
                    onClick={() => void handleDecision('Rejected & Reopened')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#991B1B]/35 bg-white hover:bg-[#991B1B]/10 disabled:opacity-50 text-[#991B1B] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    {busyOutcome === 'Rejected & Reopened' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                    Reject & Reopen
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
