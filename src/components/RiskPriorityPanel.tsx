import type { PriorityLevel, RiskInputs } from '../types/campus';
import { PRIORITY_LEVELS, PRIORITY_STYLES } from '../types/campus';
import { calculateRiskAssessment } from '../utils/riskEngine';

interface RiskPriorityPanelProps {
  inputs: RiskInputs;
  onChange: (next: RiskInputs) => void;
  overridePriority?: PriorityLevel;
  onOverrideChange?: (priority?: PriorityLevel) => void;
  compact?: boolean;
}

export function RiskPriorityPanel({
  inputs,
  onChange,
  overridePriority,
  onOverrideChange,
  compact = false,
}: RiskPriorityPanelProps) {
  const assessment = calculateRiskAssessment(inputs, overridePriority);
  const style = PRIORITY_STYLES[assessment.priority];

  const sliders: Array<{
    key: keyof RiskInputs;
    label: string;
    weight: string;
    hint: string;
  }> = [
    { key: 'severity', label: 'Severity', weight: '0.4', hint: 'Physical hazard or damage level' },
    { key: 'exposure', label: 'Exposure', weight: '0.3', hint: 'Foot traffic / students affected' },
    { key: 'frequency', label: 'Frequency', weight: '0.2', hint: 'Recurring complaint likelihood' },
    {
      key: 'locationCriticality',
      label: 'Location Criticality',
      weight: '0.1',
      hint: 'Exit, lab, stairwell, or main hub',
    },
  ];

  return (
    <div className="rounded-xl bg-[#F7F3EA] border border-[#101735]/10 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <p className="text-xs font-semibold text-[#51258F]">
            Transparent Risk Prioritization
          </p>
          <p className="text-xs text-[#101735]/65 mt-0.5 font-mono">
            (0.4×S) + (0.3×E) + (0.2×F) + (0.1×L)
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#101735]">
            {assessment.score}
            <span className="text-xs font-normal text-[#101735]/55"> / 100</span>
          </p>
          <p className={`text-xs font-semibold ${style.text}`}>
            {assessment.priority} Priority
          </p>
        </div>
      </div>

      {/* Linear Score Gauge */}
      <div className="h-2 w-full rounded-full bg-[#101735]/10 overflow-hidden mb-5">
        <div
          className={`h-full transition-all duration-200 ${style.dot}`}
          style={{ width: `${assessment.score}%` }}
        />
      </div>

      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {sliders.map((s) => (
          <label key={s.key} className="block">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium text-[#101735]">
                {s.label} <span className="text-[#101735]/50 font-mono">({s.weight})</span>
              </span>
              <span className="font-mono tabular-nums text-[#30145E] font-medium">
                {inputs[s.key]}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={inputs[s.key]}
              onChange={(e) => onChange({ ...inputs, [s.key]: Number(e.target.value) })}
              className="w-full accent-[#51258F] h-1.5 rounded-lg cursor-pointer"
            />
            {!compact && <p className="text-[11px] text-[#101735]/55 mt-0.5">{s.hint}</p>}
          </label>
        ))}
      </div>

      <div className="mt-5 pt-4 border-t border-[#101735]/10 space-y-2 text-xs text-[#101735]/75">
        <p>{assessment.explanation}</p>
        <p className="text-[#101735]/90 font-medium">{assessment.recommendedAttention}</p>
        <p className="text-[11px] text-[#101735]/55">
          Thresholds (0–29 Low · 30–59 Medium · 60–79 High · 80–100 Critical) are prototype settings, not validated safety standards.
        </p>
      </div>

      {onOverrideChange && (
        <div className="mt-4 pt-4 border-t border-[#101735]/10">
          <p className="text-xs font-medium text-[#101735] mb-2">
            Admin Priority Override (optional)
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onOverrideChange(undefined)}
              className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                !overridePriority
                  ? 'bg-[#101735] text-[#F7F3EA] border-[#101735]'
                  : 'bg-white text-[#101735]/75 border-[#101735]/15 hover:border-[#101735]/40'
              }`}
            >
              Use Calculated
            </button>
            {PRIORITY_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onOverrideChange(lvl)}
                className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                  overridePriority === lvl
                    ? 'bg-[#51258F] text-[#F7F3EA] border-[#51258F]'
                    : 'bg-white text-[#101735]/75 border-[#101735]/15 hover:border-[#51258F]/40'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
