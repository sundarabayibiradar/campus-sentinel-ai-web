import { useMemo, useState } from 'react';
import { Camera, MapPin, Search } from 'lucide-react';
import type { AppNotification, AppView, CampusReport } from '../types/campus';
import { PRIORITY_STYLES, STATUS_COLORS } from '../types/campus';
import { SafeImage } from './SafeImage';
import { WorkflowTracker } from './WorkflowTracker';

interface StudentDashboardProps {
  reports: CampusReport[];
  notifications: AppNotification[];
  isAuthenticated: boolean;
  onNavigate: (view: AppView) => void;
}

export function StudentDashboard({
  reports,
  notifications,
  isAuthenticated,
  onNavigate,
}: StudentDashboardProps) {
  const [search, setSearch] = useState('');
  const [selectedReport, setSelectedReport] = useState<CampusReport | null>(null);

  const studentReports = useMemo(
    () =>
      reports.filter((r) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          r.reportId.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.building.toLowerCase().includes(q) ||
          r.locationName.toLowerCase().includes(q)
        );
      }),
    [reports, search],
  );

  const stats = useMemo(() => {
    const total = reports.length;
    const pending = reports.filter(
      (r) => r.status === 'Submitted' || r.status === 'Under Review' || r.status === 'Reopened',
    ).length;
    const inProgress = reports.filter(
      (r) =>
        r.status === 'Assigned' ||
        r.status === 'In Progress' ||
        r.status === 'Pending Verification' ||
        r.status === 'More Evidence Required',
    ).length;
    const resolved = reports.filter((r) => r.status === 'Verified & Resolved').length;
    return { total, pending, inProgress, resolved };
  }, [reports]);

  const studentNotifs = notifications.filter(
    (n) => n.audience === 'student' || n.audience === 'all',
  );

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#51258F] mb-1">
            {isAuthenticated
              ? 'Student Workspace · Live Cloud Firestore'
              : 'Student Workspace · Sample Preview (sign in for live records)'}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#101735]">
            Your Campus Reports
          </h2>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#101735]/15 bg-[#F7F3EA] hover:border-[#51258F]/40 text-xs font-semibold text-[#101735] transition-colors whitespace-nowrap"
          >
            <MapPin className="w-4 h-4 text-[#51258F]" />
            View Campus Map
          </button>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#51258F] hover:bg-[#30145E] text-[#F7F3EA] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            Report an Issue
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Reports', value: stats.total, accent: 'text-[#101735]' },
          { label: 'Pending Review', value: stats.pending, accent: 'text-[#B45309]' },
          { label: 'In Progress', value: stats.inProgress, accent: 'text-[#51258F]' },
          { label: 'Verified & Resolved', value: stats.resolved, accent: 'text-[#167C80]' },
        ].map((card) => (
          <div
            key={card.label}
            className="p-5 rounded-xl bg-[#F7F3EA] border border-[#101735]/10"
          >
            <p className="text-xs text-[#101735]/65 mb-2">{card.label}</p>
            <p className={`font-mono text-3xl font-semibold tabular-nums ${card.accent}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 rounded-xl bg-white border border-[#101735]/10 overflow-hidden">
          <div className="p-5 border-b border-[#101735]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-semibold text-base text-[#101735]">Recent Reports</h3>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#101735]/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, category, building..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/60 focus:outline-none focus:border-[#51258F]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F3EA] text-[#101735]/70 border-b border-[#101735]/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">Report ID</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Location</th>
                  <th className="py-3 px-4 font-semibold">Priority</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#101735]/8">
                {studentReports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-[#101735]/60">
                      No matching reports found. Try clearing your search filter.
                    </td>
                  </tr>
                ) : (
                  studentReports.map((r) => (
                    <tr
                      key={r.reportId}
                      onClick={() => setSelectedReport(r)}
                      className="hover:bg-[#EAE2F5]/30 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-medium text-[#30145E] whitespace-nowrap">
                        {r.reportId}
                      </td>
                      <td className="py-3.5 px-4 text-[#101735] font-medium whitespace-nowrap">
                        {r.category}
                      </td>
                      <td className="py-3.5 px-4 text-[#101735]/75">
                        {r.building} · {r.locationName}
                      </td>
                      <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                        <span className={PRIORITY_STYLES[r.finalPriority].text}>
                          {r.finalPriority}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-medium whitespace-nowrap">
                        <span className={STATUS_COLORS[r.status]}>{r.status}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#101735]/80">
                        {r.riskAssessment.score}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Notifications & Quick History */}
        <aside className="xl:col-span-4 rounded-xl bg-[#F7F3EA] border border-[#101735]/10 p-5">
          <h3 className="font-semibold text-base text-[#101735] mb-4">Updates & Notifications</h3>
          <div className="divide-y divide-[#101735]/10">
            {studentNotifs.slice(0, 6).map((n) => (
              <div key={n.notificationId} className="py-3 first:pt-0 last:pb-0">
                <p className="text-xs font-semibold text-[#101735] mb-1">{n.title}</p>
                <p className="text-xs text-[#101735]/70 leading-relaxed">{n.message}</p>
                <p className="text-[11px] font-mono text-[#101735]/50 mt-1 tabular-nums">
                  {new Date(n.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Report Detail Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 bg-[#101735]/65 flex items-center justify-center p-4"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="bg-[#F7F3EA] rounded-2xl max-w-2xl w-full overflow-hidden border border-[#D4AF67]/30 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[16/9] max-h-64 w-full overflow-hidden bg-[#101735]">
              <SafeImage
                src={selectedReport.imageUrl}
                alt={`${selectedReport.category} at ${selectedReport.building}`}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#51258F] mb-1">
                    {selectedReport.reportId} · {selectedReport.isSampleData ? 'Sample Data' : 'Session Report'}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[#101735]">
                    {selectedReport.category}
                  </h3>
                </div>
                <span className={`text-sm font-semibold ${PRIORITY_STYLES[selectedReport.finalPriority].text}`}>
                  {selectedReport.finalPriority} · {selectedReport.riskAssessment.score}/100
                </span>
              </div>

              <p className="text-sm text-[#101735]/80 leading-relaxed">
                {selectedReport.description}
              </p>

              <div className="pt-2 border-t border-[#101735]/10">
                <WorkflowTracker report={selectedReport} />
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs border-t border-[#101735]/10 pt-4">
                <div>
                  <p className="text-[#101735]/55">Location</p>
                  <p className="font-medium text-[#101735] mt-0.5">
                    {selectedReport.building} · {selectedReport.floor} · {selectedReport.locationName}
                  </p>
                </div>
                <div>
                  <p className="text-[#101735]/55">Status</p>
                  <p className={`font-semibold mt-0.5 ${STATUS_COLORS[selectedReport.status]}`}>
                    {selectedReport.status}
                  </p>
                </div>
              </div>

              {selectedReport.aiAnalysis && (
                <div className="rounded-lg bg-white border border-[#51258F]/20 p-4 text-xs space-y-1.5">
                  <p className="font-semibold text-[#51258F]">
                    Gemini AI Analysis · Confidence {Math.round(selectedReport.aiAnalysis.confidence * 100)}%
                    {selectedReport.aiAnalysis.uncertaintyLevel
                      ? ` · Uncertainty: ${selectedReport.aiAnalysis.uncertaintyLevel}`
                      : ''}
                  </p>
                  <p className="text-[#101735]/85">{selectedReport.aiAnalysis.description}</p>
                  {selectedReport.aiAnalysis.priorityReasoning && (
                    <p className="text-[#101735]/70">
                      Priority rationale: {selectedReport.aiAnalysis.priorityReasoning}
                    </p>
                  )}
                  <p className="text-[#101735]/55">Human review required before dispatch.</p>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="px-4 py-2 rounded-lg border border-[#101735]/20 text-xs font-semibold text-[#101735] hover:bg-[#EAE2F5]/50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
