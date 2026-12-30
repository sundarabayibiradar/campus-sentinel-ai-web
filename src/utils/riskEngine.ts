import type {
  CampusReport,
  IssueCategory,
  PriorityLevel,
  RiskAssessment,
  RiskInputs,
} from '../types/campus';

/**
 * Transparent prototype Risk Priority Formula:
 * Risk Score = (0.4 × Severity) + (0.3 × Exposure) + (0.2 × Frequency) + (0.1 × Location Criticality)
 *
 * Priority Thresholds (prototype configuration, not a certified safety standard):
 * 0–29: Low | 30–59: Medium | 60–79: High | 80–100: Critical
 */
export function clampMetric(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function scoreToPriority(score: number): PriorityLevel {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 30) return 'Medium';
  return 'Low';
}

export function calculateRiskAssessment(
  rawInputs: RiskInputs,
  overriddenPriority?: PriorityLevel,
): RiskAssessment {
  const inputs: RiskInputs = {
    severity: clampMetric(rawInputs.severity),
    exposure: clampMetric(rawInputs.exposure),
    frequency: clampMetric(rawInputs.frequency),
    locationCriticality: clampMetric(rawInputs.locationCriticality),
  };

  const score = Math.round(
    0.4 * inputs.severity +
      0.3 * inputs.exposure +
      0.2 * inputs.frequency +
      0.1 * inputs.locationCriticality,
  );

  const computedPriority = scoreToPriority(score);
  const priority = overriddenPriority ?? computedPriority;

  const attentionMap: Record<PriorityLevel, string> = {
    Critical: 'Immediate dispatch and supervisor review advised.',
    High: 'Same-day inspection and hazard mitigation recommended.',
    Medium: 'Schedule within regular maintenance queue (24–72 hours).',
    Low: 'Routine upkeep during next planned building cycle.',
  };

  const dominantFactor = [
    { label: 'severity', value: inputs.severity * 0.4 },
    { label: 'exposure', value: inputs.exposure * 0.3 },
    { label: 'frequency', value: inputs.frequency * 0.2 },
    { label: 'location criticality', value: inputs.locationCriticality * 0.1 },
  ].sort((a, b) => b.value - a.value)[0];

  const explanation = overriddenPriority
    ? `Calculated score is ${score}/100 (${computedPriority}), overridden to ${overriddenPriority} by an administrator.`
    : `Score ${score}/100 driven primarily by ${dominantFactor.label} (${dominantFactor.value.toFixed(1)} weighted points).`;

  return {
    inputs,
    score,
    priority,
    explanation,
    recommendedAttention: attentionMap[priority],
    overriddenByAdmin: Boolean(overriddenPriority && overriddenPriority !== computedPriority),
  };
}

export function defaultRiskInputsForCategory(category: IssueCategory): RiskInputs {
  switch (category) {
    case 'Blocked Emergency Exit':
      return { severity: 92, exposure: 90, frequency: 45, locationCriticality: 98 };
    case 'Electrical Fixture Damage':
      return { severity: 76, exposure: 72, frequency: 40, locationCriticality: 80 };
    case 'Water Leakage':
      return { severity: 74, exposure: 78, frequency: 60, locationCriticality: 70 };
    case 'Pathway Damage':
      return { severity: 60, exposure: 70, frequency: 52, locationCriticality: 64 };
    case 'Infrastructure Damage':
      return { severity: 62, exposure: 55, frequency: 40, locationCriticality: 60 };
    case 'Waste Overflow':
      return { severity: 36, exposure: 58, frequency: 68, locationCriticality: 45 };
    default:
      return { severity: 40, exposure: 40, frequency: 30, locationCriticality: 40 };
  }
}

export interface DuplicateCandidate {
  report: CampusReport;
  similarityScore: number; // 0 - 100
  reasons: string[];
}

function tokenize(text: string): Set<string> {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'near', 'from', 'have', 'has',
    'are', 'was', 'were', 'been', 'into', 'onto', 'over', 'under', 'area', 'issue',
    'campus', 'building', 'floor', 'report',
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !stopWords.has(t)),
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Finds potentially similar reports without ever automatically merging them.
 */
export function findDuplicateCandidates(
  draft: {
    category: IssueCategory;
    building: string;
    locationName: string;
    description: string;
  },
  existingReports: CampusReport[],
): DuplicateCandidate[] {
  const draftTokens = tokenize(`${draft.locationName} ${draft.description}`);
  const draftBuilding = draft.building.trim().toLowerCase();
  const draftLocation = draft.locationName.trim().toLowerCase();
  const now = Date.now();

  const matches: DuplicateCandidate[] = [];

  for (const report of existingReports) {
    if (report.status === 'Verified & Resolved') continue;

    let points = 0;
    const reasons: string[] = [];

    if (report.category === draft.category) {
      points += 35;
      reasons.push('Same category');
    }

    const rBuilding = report.building.trim().toLowerCase();
    if (draftBuilding && rBuilding && (rBuilding.includes(draftBuilding) || draftBuilding.includes(rBuilding))) {
      points += 25;
      reasons.push('Same building');
    }

    const rLocation = report.locationName.trim().toLowerCase();
    if (draftLocation && rLocation && (rLocation.includes(draftLocation) || draftLocation.includes(rLocation))) {
      points += 15;
      reasons.push('Matching location');
    }

    const textSim = jaccardSimilarity(draftTokens, tokenize(`${report.locationName} ${report.description}`));
    if (textSim >= 0.18) {
      points += Math.round(textSim * 35);
      reasons.push(`${Math.round(textSim * 100)}% description overlap`);
    }

    const ageHours = Math.abs(now - new Date(report.createdAt).getTime()) / (1000 * 60 * 60);
    if (ageHours <= 168) {
      points += 10;
      reasons.push('Reported within 7 days');
    }

    const similarityScore = Math.min(98, points);
    if (similarityScore >= 45 && reasons.length >= 2) {
      matches.push({ report, similarityScore, reasons });
    }
  }

  return matches.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 3);
}
