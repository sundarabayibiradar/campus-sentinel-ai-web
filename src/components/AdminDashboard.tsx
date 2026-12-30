import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Search, SlidersHorizontal, UserCheck } from 'lucide-react';
import type {
  ActivityLog,
  AppView,
  CampusReport,
  CampusUser,
  IssueCategory,
  PriorityLevel,
  ReportStatus,
  RiskInputs,
  UserRole,
} from '../types/campus';
import {
  ISSUE_CATEGORIES,
  PRIORITY_LEVELS,
  PRIORITY_STYLES,
  STATUS_COLORS,
  STATUS_OPTIONS,
} from '../types/campus';
import { MONTHLY_TREND_SAMPLE } from '../data/sampleData';
import { RiskPriorityPanel } from './RiskPriorityPanel';
import { SafeImage } from './SafeImage';
import { WorkflowTracker } from './WorkflowTracker';

interface AdminDashboardProps {
  reports: CampusReport[];
  users: CampusUser[];
  activityLogs: ActivityLog[];
  isAuthenticated: boolean;
  currentUserUid?: string;
  onAssignStaff: (reportId: string, staffUid: string) => Promise<void>;
  onUpdatePriority: (
    reportId: string,
    riskInputs: RiskInputs,
    overridePriority?: PriorityLevel,
  ) => Promise<void>;
  onUpdateCategory: (reportId: string, category: IssueCategory) => Promise<void>;
  onUpdateStatus: (reportId: string, status: ReportStatus) => Promise<void>;
  onUpdateUserRole: (targetUid: string, role: UserRole) => Promise<void>;
  onNavigate: (view: AppView) => void;
}

const ROYAL_CHART_COLORS = ['#51258F', '#D4AF67', '#167C80', '#101735', '#B88A35', '#30145E', '#7C3AED'];

export function AdminDashboard({
  reports,
  users,
  activityLogs,
  isAuthenticated,
  currentUserUid,
  onAssignStaff,
  onUpdatePriority,
  onUpdateCategory,
  onUpdateStatus,
  onUpdateUserRole,
  onNavigate,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<'reports' | 'analytics' | 'logs' | 'users'>('reports');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'All'>('All');
  const [editingReport, setEditingReport] = useState<CampusReport | null>(null);
  const [draftRisk, setDraftRisk] = useState<RiskInputs | null>(null);
  const [draftOverride, setDraftOverride] = useState<PriorityLevel | undefined>(undefined);
  const [draftCategory, setDraftCategory] = useState<IssueCategory>('Water Leakage');
  const [savingReview, setSavingReview] = useState(false);

  const staffUsers = useMemo(() => users.filter((u) => u.role === 'staff'), [users]);

  const stats = useMemo(() => {
    const total = reports.length;
    const resolvedReports = reports.filter((r) => r.status === 'Verified & Resolved');
    const resolved = resolvedReports.length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    let avgResolutionHours: number | null = null;
    if (resolvedReports.length > 0) {
      const durations = resolvedReports
        .map((r) => {
          const start = new Date(r.createdAt).getTime();
          const end = new Date(r.updatedAt).getTime();
          if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
          return (end - start) / (1000 * 60 * 60);
        })
        .filter((d): d is number => d !== null);
      if (durations.length > 0) {
        avgResolutionHours = durations.reduce((a, b) => a + b, 0) / durations.length;
      }
    }

    return {
      total,
      pending: reports.filter((r) => r.status === 'Submitted' || r.status === 'Under Review').length,
      critical: reports.filter((r) => r.finalPriority === 'Critical').length,
      assigned: reports.filter((r) => r.status === 'Assigned').length,
      inProgress: reports.filter((r) => r.status === 'In Progress').length,
      pendingVerify: reports.filter((r) => r.status === 'Pending Verification').length,
      resolved,
      resolutionRate,
      avgResolutionHours,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (priorityFilter !== 'All' && r.finalPriority !== priorityFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.reportId.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.building.toLowerCase().includes(q) ||
        r.locationName.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    });
  }, [reports, priorityFilter, statusFilter, search]);

  const liveTrendData = useMemo(() => {
    const bucket = new Map<string, { label: string; sortKey: number; submitted: number; resolved: number }>();
    const formatBucket = (iso: string) => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return null;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
      return { key, label, sortKey: d.getFullYear() * 100 + d.getMonth() };
    };

    reports.forEach((r) => {
      const created = formatBucket(r.createdAt);
      if (created) {
        const entry = bucket.get(created.key) ?? {
          label: created.label,
          sortKey: created.sortKey,
          submitted: 0,
          resolved: 0,
        };
        entry.submitted += 1;
        bucket.set(created.key, entry);
      }
      if (r.status === 'Verified & Resolved') {
        const resolved = formatBucket(r.updatedAt);
        if (resolved) {
          const entry = bucket.get(resolved.key) ?? {
            label: resolved.label,
            sortKey: resolved.sortKey,
            submitted: 0,
            resolved: 0,
          };
          entry.resolved += 1;
          bucket.set(resolved.key, entry);
        }
      }
    });

    return Array.from(bucket.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((b) => ({ month: b.label, submitted: b.submitted, resolved: b.resolved }));
  }, [reports]);

  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    ISSUE_CATEGORIES.forEach((c) => counts.set(c, 0));
    reports.forEach((r) => counts.set(r.category, (counts.get(r.category) ?? 0) + 1));
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name: name.replace(' Damage', '').replace(' Emergency', ''), count }))
      .filter((d) => d.count > 0);
  }, [reports]);

  const priorityData = useMemo(() => {
    return PRIORITY_LEVELS.map((lvl) => ({
      name: lvl,
      value: reports.filter((r) => r.finalPriority === lvl).length,
      color: PRIORITY_STYLES[lvl].mapHex,
    })).filter((d) => d.value > 0);
  }, [reports]);

  const buildingData = useMemo(() => {
    const map = new Map<string, number>();
    reports.forEach((r) => map.set(r.building, (map.get(r.building) ?? 0) + 1));
    return Array.from(map.entries())
      .map(([building, count]) => ({ building, count }))
      .sort((a, b) => b.count - a.count);
  }, [reports]);

  const staffPerfData = useMemo(() => {
    return staffUsers.map((s) => {
      const owned = reports.filter((r) => r.assignedTo === s.uid);
      return {
        name: s.name.split(' ')[0],
        active: owned.filter((r) => r.status !== 'Verified & Resolved').length,
        resolved: owned.filter((r) => r.status === 'Verified & Resolved').length,
      };
    });
  }, [staffUsers, reports]);

  const openEditor = (report: CampusReport) => {
    setEditingReport(report);
    setDraftRisk({ ...report.riskAssessment.inputs });
    setDraftCategory(report.category);
    setDraftOverride(report.riskAssessment.overriddenByAdmin ? report.finalPriority : undefined);
  };

  const savePriorityChanges = async () => {
    if (!editingReport || !draftRisk) return;
    setSavingReview(true);
    try {
      if (draftCategory !== editingReport.category) {
        await onUpdateCategory(editingReport.reportId, draftCategory);
      }
      await onUpdatePriority(editingReport.reportId, draftRisk, draftOverride);
      setEditingReport(null);
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B88A35] mb-1">
            {isAuthenticated
              ? 'Administrative Command · Live Cloud Firestore'
              : 'Administrative Command · Sample Preview (sign in for live records)'}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#101735]">
            Campus Operations Console
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EAE2F5]/75">
          {(
            [
              { id: 'reports', label: 'Reports' },
              { id: 'analytics', label: 'Analytics' },
              { id: 'logs', label: 'Activity Logs' },
              { id: 'users', label: 'Users' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#101735] text-[#D4AF67]'
                  : 'text-[#101735]/75 hover:text-[#101735]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Total Reports', val: stats.total, color: 'text-[#101735]' },
          { label: 'Pending', val: stats.pending, color: 'text-[#B45309]' },
          { label: 'Critical', val: stats.critical, color: 'text-[#991B1B]' },
          { label: 'Assigned', val: stats.assigned, color: 'text-[#30145E]' },
          { label: 'In Progress', val: stats.inProgress, color: 'text-[#C2410C]' },
          { label: 'Resolved', val: stats.resolved, color: 'text-[#167C80]' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl bg-[#F7F3EA] border border-[#101735]/10"
          >
            <p className="text-xs text-[#101735]/60 mb-1.5">{kpi.label}</p>
            <p className={`font-mono text-2xl font-semibold tabular-nums ${kpi.color}`}>
              {kpi.val}
            </p>
          </div>
        ))}
      </div>

      {tab === 'reports' && (
        <div className="rounded-2xl bg-white border border-[#101735]/10 overflow-hidden">
          <div className="p-5 border-b border-[#101735]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#101735]/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by ID, category, or building..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/60 text-xs focus:outline-none focus:border-[#51258F]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as PriorityLevel | 'All')}
                className="px-3 py-2 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/60 text-xs"
              >
                <option value="All">All Priorities</option>
                {PRIORITY_LEVELS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ReportStatus | 'All')}
                className="px-3 py-2 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/60 text-xs"
              >
                <option value="All">All Statuses</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onNavigate('verification')}
                className="px-3.5 py-2 rounded-lg bg-[#167C80] hover:bg-[#126467] text-[#F7F3EA] text-xs font-semibold whitespace-nowrap"
              >
                Verify Repairs{stats.pendingVerify > 0 ? ` (${stats.pendingVerify})` : ''}
              </button>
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
                  <th className="py-3 px-4 font-semibold">Reported Date</th>
                  <th className="py-3 px-4 font-semibold">Assigned Staff</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#101735]/8">
                {filteredReports.map((r) => (
                  <tr key={r.reportId} className="hover:bg-[#EAE2F5]/25 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#30145E] whitespace-nowrap">
                      {r.reportId}
                      {r.linkedDuplicateId && (
                        <span className="block text-[10px] text-[#B45309] font-normal">
                          Ref: {r.linkedDuplicateId}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#101735] whitespace-nowrap">
                      {r.category}
                    </td>
                    <td className="py-3.5 px-4 text-[#101735]/75">
                      {r.building} · {r.locationName}
                    </td>
                    <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                      <span className={PRIORITY_STYLES[r.finalPriority].text}>
                        {r.finalPriority}
                      </span>{' '}
                      <span className="font-mono text-[11px] text-[#101735]/50 tabular-nums">
                        ({r.riskAssessment.score})
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#101735]/65 whitespace-nowrap tabular-nums">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <select
                        value={r.assignedTo ?? ''}
                        onChange={(e) => {
                          if (e.target.value) void onAssignStaff(r.reportId, e.target.value);
                        }}
                        className="px-2.5 py-1.5 rounded border border-[#101735]/15 bg-[#F5F3F8]/60 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {staffUsers.map((s) => (
                          <option key={s.uid} value={s.uid}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className={`py-3.5 px-4 font-medium whitespace-nowrap ${STATUS_COLORS[r.status]}`}>
                      {r.status}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                      {r.status === 'Pending Verification' && (
                        <button
                          type="button"
                          onClick={() => onNavigate('verification')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#167C80] hover:bg-[#126467] text-xs font-semibold text-[#F7F3EA]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditor(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#101735]/15 hover:border-[#51258F] text-xs font-medium text-[#101735]"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#101735]/70">
            <span>
              {isAuthenticated
                ? 'All charts and impact metrics are computed live from your Cloud Firestore records.'
                : 'Showing signed-out preview metrics. Sign in with Google to analyze live database records.'}
            </span>
            <div className="flex flex-wrap items-center gap-6 font-mono tabular-nums">
              <span>
                Resolution Rate:{' '}
                <strong className="text-[#167C80]">{stats.resolutionRate}%</strong>
              </span>
              <span>
                Avg Resolution:{' '}
                <strong className="text-[#30145E]">
                  {stats.avgResolutionHours === null
                    ? '—'
                    : stats.avgResolutionHours < 1
                      ? `${Math.max(1, Math.round(stats.avgResolutionHours * 60))} min`
                      : `${stats.avgResolutionHours.toFixed(1)} hrs`}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-white border border-[#101735]/10">
              <h3 className="font-semibold text-sm text-[#101735] mb-4">Reports by Category</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -16, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#10173514" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#101735' }} angle={-18} textAnchor="end" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#101735' }} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {categoryData.map((entry, idx) => (
                        <Cell key={entry.name} fill={ROYAL_CHART_COLORS[idx % ROYAL_CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-[#101735]/10">
              <h3 className="font-semibold text-sm text-[#101735] mb-4">Reports by Priority</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={priorityData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {priorityData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-4 text-xs mt-2">
                {priorityData.map((p) => (
                  <span key={p.name} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}: <strong className="font-mono tabular-nums">{p.value}</strong>
                  </span>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-[#101735]/10">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-sm text-[#101735]">Monthly Reporting Trends</h3>
                <span className={`text-[11px] font-medium ${isAuthenticated ? 'text-[#167C80]' : 'text-[#B45309]'}`}>
                  {isAuthenticated ? 'Live database records' : 'Sample baseline'}
                </span>
              </div>
              <div className="h-64">
                {isAuthenticated && liveTrendData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#101735]/55">
                    Submit reports to populate live resolution trends.
                  </div>
                ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={isAuthenticated ? liveTrendData : MONTHLY_TREND_SAMPLE}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#10173514" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#101735' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#101735' }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="submitted"
                      stroke="#51258F"
                      fill="#51258F"
                      fillOpacity={0.18}
                      strokeWidth={2}
                      name="Submitted"
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      stroke="#167C80"
                      fill="#167C80"
                      fillOpacity={0.18}
                      strokeWidth={2}
                      name="Resolved"
                    />
                  </AreaChart>
                </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-[#101735]/10">
              <h3 className="font-semibold text-sm text-[#101735] mb-4">
                Most Affected Buildings & Staff Load
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={buildingData} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#10173514" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#101735' }} />
                    <YAxis type="category" dataKey="building" width={120} tick={{ fontSize: 10, fill: '#101735' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#D4AF67" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 pt-3 border-t border-[#101735]/10 flex flex-wrap gap-6 text-xs">
                {staffPerfData.map((sp) => (
                  <div key={sp.name}>
                    <span className="font-semibold text-[#101735]">{sp.name}: </span>
                    <span className="text-[#101735]/70 font-mono tabular-nums">
                      {sp.active} active · {sp.resolved} resolved
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="rounded-2xl bg-white border border-[#101735]/10 divide-y divide-[#101735]/8">
          {activityLogs.map((log) => (
            <div key={log.logId} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-mono font-semibold text-[#51258F] mr-2">{log.reportId}</span>
                <span className="text-[#101735]">{log.action}</span>
                <span className="text-[#101735]/55"> · by {log.performedBy}</span>
              </div>
              <span className="font-mono text-[#101735]/50 tabular-nums">
                {new Date(log.timestamp).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="rounded-2xl bg-white border border-[#101735]/10 overflow-hidden">
          <div className="p-5 border-b border-[#101735]/10 flex items-center gap-2 text-xs text-[#101735]/75">
            <UserCheck className="w-4 h-4 text-[#51258F]" />
            {isAuthenticated
              ? 'Live authorized directory. Administrators can assign student, staff, or admin roles (self-elevation is blocked by Firestore rules).'
              : 'Sample authorized directory. Sign in as an administrator to manage live roles in Cloud Firestore.'}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F3EA] text-[#101735]/70 border-b border-[#101735]/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Department</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#101735]/8">
                {users.map((u) => {
                  const isSelf = currentUserUid === u.uid;
                  return (
                    <tr key={u.uid}>
                      <td className="py-3.5 px-4 font-medium text-[#101735]">
                        {u.name}
                        {isSelf && <span className="ml-2 text-[10px] text-[#167C80]">(You)</span>}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#101735]/70">{u.email}</td>
                      <td className="py-3.5 px-4 text-[#101735]/75">{u.department}</td>
                      <td className="py-3.5 px-4">
                        <select
                          aria-label={`Role for ${u.name}`}
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => void onUpdateUserRole(u.uid, e.target.value as UserRole)}
                          className="px-2.5 py-1.5 rounded border border-[#101735]/15 bg-[#F5F3F8]/60 text-xs font-semibold text-[#51258F] capitalize disabled:opacity-60"
                        >
                          <option value="student">student</option>
                          <option value="staff">staff</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Priority Review Modal */}
      {editingReport && draftRisk && (
        <div
          className="fixed inset-0 z-50 bg-[#101735]/65 flex items-center justify-center p-4"
          onClick={() => setEditingReport(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 border border-[#D4AF67]/35 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#51258F]">{editingReport.reportId}</p>
                <h3 className="font-display text-2xl font-semibold text-[#101735]">
                  Review Report & Override Priority
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                className="text-xs text-[#101735]/60 hover:text-[#101735]"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
              <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#101735]">
                <SafeImage
                  src={editingReport.imageUrl}
                  alt={editingReport.category}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-2 space-y-2 text-xs">
                <p className="text-[#101735]/75 leading-relaxed">{editingReport.description}</p>
                {editingReport.aiAnalysis && (
                  <div className="rounded-lg bg-[#EAE2F5]/45 p-3 space-y-1">
                    <p className="font-semibold text-[#30145E]">
                      AI Triage · {Math.round(editingReport.aiAnalysis.confidence * 100)}% conf.
                      {editingReport.aiAnalysis.uncertaintyLevel
                        ? ` · Uncertainty: ${editingReport.aiAnalysis.uncertaintyLevel}`
                        : ''}
                    </p>
                    <p className="text-[#101735]/80">{editingReport.aiAnalysis.description}</p>
                    {editingReport.aiAnalysis.priorityReasoning && (
                      <p className="text-[#101735]/65">
                        Rationale: {editingReport.aiAnalysis.priorityReasoning}
                      </p>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="block">
                    <span className="text-[#101735]/60 block mb-1">Issue Category</span>
                    <select
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value as IssueCategory)}
                      className="w-full px-3 py-1.5 rounded border border-[#101735]/15 bg-[#F7F3EA] text-xs"
                    >
                      {ISSUE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[#101735]/60 block mb-1">Update Status</span>
                    <select
                      value={editingReport.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as ReportStatus;
                        void onUpdateStatus(editingReport.reportId, nextStatus);
                        setEditingReport({ ...editingReport, status: nextStatus });
                      }}
                      className="w-full px-3 py-1.5 rounded border border-[#101735]/15 bg-[#F7F3EA] text-xs"
                    >
                      <option value="Submitted">Submitted</option>
                      <option value="Under Review">Under Review</option>
                      <option value="Assigned">Assigned</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Pending Verification">Pending Verification</option>
                      <option value="More Evidence Required">More Evidence Required</option>
                      <option value="Reopened">Reopened</option>
                    </select>
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#101735]/10">
              <WorkflowTracker report={editingReport} />
            </div>

            <RiskPriorityPanel
              inputs={draftRisk}
              onChange={setDraftRisk}
              overridePriority={draftOverride}
              onOverrideChange={setDraftOverride}
              compact
            />

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                className="px-4 py-2 rounded-lg border border-[#101735]/20 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingReview}
                onClick={() => void savePriorityChanges()}
                className="px-5 py-2 rounded-lg bg-[#51258F] hover:bg-[#30145E] disabled:opacity-60 text-[#F7F3EA] text-xs font-semibold"
              >
                {savingReview ? 'Saving...' : 'Save Review Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
