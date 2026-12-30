import { Check } from 'lucide-react';
import type { CampusReport } from '../types/campus';

interface WorkflowTrackerProps {
  report: CampusReport;
  hasEvidence?: boolean;
}

export function WorkflowTracker({ report, hasEvidence = false }: WorkflowTrackerProps) {
  const aiDone = Boolean(report.aiAnalysis);
  const adminReviewed = report.status !== 'Submitted';
  const assignedDone = Boolean(report.assignedTo);
  const evidenceDone =
    hasEvidence ||
    report.status === 'Pending Verification' ||
    report.status === 'Verified & Resolved' ||
    report.status === 'More Evidence Required';
  const verifiedDone = report.status === 'Verified & Resolved';

  const steps = [
    { label: 'Reported', done: true },
    { label: 'AI Analyzed', done: aiDone },
    { label: 'Admin Review', done: adminReviewed },
    { label: 'Staff Assigned', done: assignedDone },
    { label: 'Evidence', done: evidenceDone },
    { label: 'Verified', done: verifiedDone },
  ];

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex items-center justify-between min-w-[440px] gap-1">
        {steps.map((step, idx) => (
          <div key={step.label} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono border transition-colors ${
                  step.done
                    ? 'bg-[#167C80] border-[#167C80] text-[#F7F3EA]'
                    : 'bg-white border-[#101735]/20 text-[#101735]/45'
                }`}
              >
                {step.done ? <Check className="w-3.5 h-3.5" strokeWidth={2.4} /> : idx + 1}
              </div>
              <span
                className={`text-[10px] font-medium whitespace-nowrap ${
                  step.done ? 'text-[#101735]' : 'text-[#101735]/50'
                }`}
              >
                {step.label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-1.5 -mt-4 rounded ${
                  step.done && steps[idx + 1].done ? 'bg-[#167C80]' : 'bg-[#101735]/12'
                }`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
