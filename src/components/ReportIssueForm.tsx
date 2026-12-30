import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  ScanEye,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type {
  AIAnalysisOutput,
  CampusCoordinatesConfig,
  CampusLandmark,
  CampusReport,
  CampusUser,
  IssueCategory,
  RiskInputs,
} from '../types/campus';
import { ISSUE_CATEGORIES, PRIORITY_STYLES } from '../types/campus';
import {
  calculateRiskAssessment,
  defaultRiskInputsForCategory,
  findDuplicateCandidates,
} from '../utils/riskEngine';
import { formatCoords, parseCoordinatePair } from '../utils/locationUtils';
import { DEFAULT_CAMPUS_ID } from '../data/sampleData';
import { LocationPickerMap } from './LocationPickerMap';
import { RiskPriorityPanel } from './RiskPriorityPanel';

interface ReportIssueFormProps {
  existingReports: CampusReport[];
  campusConfig: CampusCoordinatesConfig;
  landmarks: CampusLandmark[];
  currentUser: CampusUser | null;
  isAuthenticated: boolean;
  onSubmitReport: (report: CampusReport) => Promise<void>;
  onViewReports: () => void;
  onViewMap: () => void;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export function ReportIssueForm({
  existingReports,
  campusConfig,
  landmarks,
  currentUser,
  isAuthenticated,
  onSubmitReport,
  onViewReports,
  onViewMap,
}: ReportIssueFormProps) {
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageMime, setImageMime] = useState<string>('');
  const [imageName, setImageName] = useState<string>('');
  const [fileError, setFileError] = useState<string>('');

  const [category, setCategory] = useState<IssueCategory>('Water Leakage');
  const [building, setBuilding] = useState('');
  const [floor, setFloor] = useState('Ground Floor');
  const [locationName, setLocationName] = useState('');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [locationConfirmed, setLocationConfirmed] = useState(false);

  const [riskInputs, setRiskInputs] = useState<RiskInputs>(
    defaultRiskInputsForCategory('Water Leakage'),
  );

  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<AIAnalysisOutput | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<CampusReport | null>(null);
  const [linkedDuplicateId, setLinkedDuplicateId] = useState<string | undefined>(undefined);

  const selectedCoords = useMemo(
    () => parseCoordinatePair(latitude, longitude),
    [latitude, longitude],
  );

  const duplicateCandidates = useMemo(
    () =>
      findDuplicateCandidates(
        { category, building, locationName, description },
        existingReports,
      ),
    [category, building, locationName, description, existingReports],
  );

  const riskAssessment = useMemo(
    () => calculateRiskAssessment(riskInputs),
    [riskInputs],
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFileError('');
    setAiError('');
    setAiResult(null);

    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setFileError('Unsupported file format. Please choose JPG, JPEG, PNG, or WEBP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileError('Image is larger than 5 MB. Please select a smaller photograph.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageMime(file.type.toLowerCase());
        setImageName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCategoryChange = (nextCategory: IssueCategory) => {
    setCategory(nextCategory);
    setRiskInputs(defaultRiskInputsForCategory(nextCategory));
  };

  const handleAnalyzeWithGemini = async () => {
    if (!imageDataUrl) {
      setAiError('Upload a photograph first before running Gemini AI analysis.');
      return;
    }
    setAnalyzing(true);
    setAiError('');
    setAiResult(null);

    try {
      const response = await fetch('/api/analyze-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imageDataUrl,
          mimeType: imageMime,
          building,
          locationName,
          userDescription: description,
        }),
      });

      const payload = (await response.json()) as {
        analysis?: AIAnalysisOutput;
        error?: string;
      };

      if (!response.ok || !payload.analysis) {
        setAiError(payload.error || 'Gemini AI could not analyze this image.');
        return;
      }

      const result = payload.analysis;
      setAiResult(result);
      setCategory(result.category);
      if (!description.trim()) {
        setDescription(result.description);
      }
      setRiskInputs((prev) => ({
        severity: result.suggestedSeverity ?? prev.severity,
        exposure: result.suggestedExposure ?? prev.exposure,
        frequency: prev.frequency,
        locationCriticality: prev.locationCriticality,
      }));
    } catch {
      setAiError(
        'Could not reach the analysis backend. Verify the server is running and try again.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSelectMapLocation = (lat: number, lng: number) => {
    setLatitude(lat.toFixed(6));
    setLongitude(lng.toFixed(6));
    setLocationConfirmed(false);
    setFormError('');
  };

  const handlePickLandmark = (landmark: CampusLandmark) => {
    setBuilding(landmark.name);
    if (!locationName.trim()) {
      setLocationName(landmark.name);
    }
    setLatitude(landmark.latitude.toFixed(6));
    setLongitude(landmark.longitude.toFixed(6));
    setLocationConfirmed(false);
    setFormError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!imageDataUrl) {
      setFormError('Please upload a photograph of the campus issue.');
      return;
    }
    if (!building.trim() || !locationName.trim() || !description.trim()) {
      setFormError('Please complete building name, specific location, and description fields.');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Description must be at least 5 characters long.');
      return;
    }

    const coords = parseCoordinatePair(latitude, longitude);
    if (!coords) {
      setFormError(
        'Please select the exact issue location on the map (or click "Use My Current Location") before submitting.',
      );
      return;
    }

    if (!locationConfirmed) {
      setFormError('Please confirm the selected map location before submitting your report.');
      return;
    }

    const now = new Date().toISOString();
    const reportId = `CS-2026-${Math.floor(1050 + Math.random() * 8900)}`;

    const newReport: CampusReport = {
      reportId,
      reportedBy: currentUser?.uid ?? 'preview-student',
      reporterName: currentUser?.name ?? 'Preview Student (Signed Out)',
      category,
      description: description.trim(),
      imageUrl: imageDataUrl,
      building: building.trim(),
      floor: floor.trim() || 'Ground Floor',
      locationName: locationName.trim(),
      campusId: campusConfig.campusId || DEFAULT_CAMPUS_ID,
      latitude: coords.lat,
      longitude: coords.lng,
      aiAnalysis: aiResult ?? undefined,
      suggestedPriority: aiResult?.suggestedPriority ?? riskAssessment.priority,
      finalPriority: riskAssessment.priority,
      riskAssessment,
      status: 'Submitted',
      linkedDuplicateId,
      createdAt: now,
      updatedAt: now,
      isSampleData: !isAuthenticated,
    };

    setSubmitting(true);
    try {
      await onSubmitReport(newReport);
      setSubmittedReport(newReport);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Could not submit the report. Please verify your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedReport) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl bg-[#F7F3EA] border border-[#167C80]/30 p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-full bg-[#167C80]/15 text-[#167C80] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div>
          <p className="font-mono text-xs text-[#167C80] mb-1">{submittedReport.reportId}</p>
          <h2 className="font-display text-3xl font-semibold text-[#101735]">
            Report Submitted
          </h2>
          <p className="text-sm text-[#101735]/75 mt-2 leading-relaxed">
            {isAuthenticated
              ? 'Your report was saved to Cloud Firestore at '
              : 'Your report was added to the signed-out session preview at '}
            <span className="font-mono text-xs font-semibold text-[#30145E]">
              {formatCoords(submittedReport.latitude, submittedReport.longitude)}
            </span>{' '}
            ({submittedReport.building} · {submittedReport.locationName}) with{' '}
            <span className={`font-semibold ${PRIORITY_STYLES[submittedReport.finalPriority].text}`}>
              {submittedReport.finalPriority} priority ({submittedReport.riskAssessment.score}/100)
            </span>
            .{' '}
            {isAuthenticated
              ? 'An administrator will review the AI triage and assign maintenance staff.'
              : 'Sign in with Google to persist real reports permanently to Cloud Firestore.'}
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onViewMap}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#101735] hover:bg-[#30145E] text-[#D4AF67] text-xs font-semibold transition-colors"
          >
            <MapPin className="w-3.5 h-3.5" />
            View on Campus Map
          </button>
          <button
            type="button"
            onClick={onViewReports}
            className="px-5 py-2.5 rounded-lg bg-[#51258F] hover:bg-[#30145E] text-[#F7F3EA] text-xs font-semibold transition-colors"
          >
            View in Student Dashboard
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmittedReport(null);
              setImageDataUrl('');
              setImageName('');
              setAiResult(null);
              setBuilding('');
              setLocationName('');
              setDescription('');
              setLatitude('');
              setLongitude('');
              setLocationConfirmed(false);
              setLinkedDuplicateId(undefined);
            }}
            className="px-5 py-2.5 rounded-lg border border-[#101735]/20 text-xs font-semibold text-[#101735] hover:bg-white"
          >
            Submit Another Report
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#51258F] mb-1">
            Live Gemini AI Vision Route · /api/analyze-issue
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#101735]">
            Report a Campus Infrastructure Problem
          </h2>
        </div>
        <p className="text-xs text-[#101735]/60">
          Accepted formats: JPG, JPEG, PNG, WEBP · Max 5 MB
        </p>
      </div>

      {/* Duplicate Warning Banner */}
      {duplicateCandidates.length > 0 && (
        <div className="rounded-xl bg-[#B45309]/10 border border-[#B45309]/30 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#101735]">
                A similar issue may already have been reported in this area.
              </h3>
              <p className="text-xs text-[#101735]/75 mt-1">
                Reports are never automatically merged. You may optionally reference an existing report ID below for administrator review.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {duplicateCandidates.map((cand) => (
              <div
                key={cand.report.reportId}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-white border border-[#101735]/10 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-[#30145E] mr-2">
                    {cand.report.reportId}
                  </span>
                  <span className="font-medium text-[#101735]">{cand.report.category}</span>
                  <span className="text-[#101735]/60">
                    {' '}· {cand.report.building}, {cand.report.locationName} ·{' '}
                    {cand.similarityScore}% match ({cand.reasons.join(', ')})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setLinkedDuplicateId(
                      linkedDuplicateId === cand.report.reportId
                        ? undefined
                        : cand.report.reportId,
                    )
                  }
                  className={`px-3 py-1 rounded text-xs font-medium border transition-colors ${
                    linkedDuplicateId === cand.report.reportId
                      ? 'bg-[#51258F] text-[#F7F3EA] border-[#51258F]'
                      : 'border-[#101735]/20 text-[#101735] hover:bg-[#EAE2F5]/50'
                  }`}
                >
                  {linkedDuplicateId === cand.report.reportId ? 'Linked' : 'Link Related'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Image Upload + Gemini AI Analysis */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl bg-white border border-[#101735]/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-[#101735]">1. Photograph Evidence</h3>
              {imageName && (
                <span className="text-xs text-[#101735]/55 truncate max-w-[160px]">
                  {imageName}
                </span>
              )}
            </div>

            {imageDataUrl ? (
              <div className="space-y-3">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#101735]">
                  <img
                    src={imageDataUrl}
                    alt="Uploaded campus issue preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#101735]/20 text-xs font-semibold text-[#101735] hover:bg-[#F5F3F8] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Replace Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleAnalyzeWithGemini}
                    disabled={analyzing}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#51258F] hover:bg-[#30145E] disabled:opacity-60 text-[#F7F3EA] text-xs font-semibold transition-colors"
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <ScanEye className="w-3.5 h-3.5" />
                        Analyze with Gemini
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <label className="aspect-[4/3] rounded-xl border border-dashed border-[#51258F]/35 bg-[#EAE2F5]/25 hover:bg-[#EAE2F5]/45 transition-colors flex flex-col items-center justify-center p-6 text-center cursor-pointer">
                <Camera className="w-8 h-8 text-[#51258F] mb-3" strokeWidth={1.6} />
                <p className="text-sm font-semibold text-[#101735]">
                  Upload or capture issue photo
                </p>
                <p className="text-xs text-[#101735]/60 mt-1">
                  Supports mobile camera gallery · JPG, PNG, or WEBP up to 5 MB
                </p>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}

            {fileError && <p className="text-xs text-[#991B1B] font-medium">{fileError}</p>}
            {aiError && <p className="text-xs text-[#991B1B] font-medium">{aiError}</p>}
          </div>

          {/* Gemini AI Structured Output Card */}
          {aiResult && (
            <div className="rounded-xl bg-[#101735] text-[#F7F3EA] p-5 space-y-3 border border-[#D4AF67]/35">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#D4AF67]">Gemini AI Suggestion</p>
                  <h4 className="font-display text-lg font-semibold mt-0.5">
                    {aiResult.detectedIssue}
                  </h4>
                </div>
                <span className="font-mono text-xs text-[#D4AF67] tabular-nums shrink-0">
                  {Math.round(aiResult.confidence * 100)}% conf.
                </span>
              </div>

              <p className="text-xs text-[#EAE2F5]/85 leading-relaxed">
                {aiResult.description}
              </p>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-[#EAE2F5]/80">
                  <span>
                    Uncertainty:{' '}
                    <strong className={
                      (aiResult.uncertaintyLevel ?? (aiResult.confidence >= 0.8 ? 'Low' : aiResult.confidence >= 0.55 ? 'Moderate' : 'High')) === 'Low'
                        ? 'text-[#6ee7b7]'
                        : (aiResult.uncertaintyLevel ?? (aiResult.confidence >= 0.8 ? 'Low' : aiResult.confidence >= 0.55 ? 'Moderate' : 'High')) === 'Moderate'
                          ? 'text-[#D4AF67]'
                          : 'text-[#fca5a5]'
                    }>
                      {aiResult.uncertaintyLevel ??
                        (aiResult.confidence >= 0.8
                          ? 'Low'
                          : aiResult.confidence >= 0.55
                            ? 'Moderate'
                            : 'High')}
                    </strong>
                  </span>
                  <span className="font-mono tabular-nums text-[#EAE2F5]/65">
                    {Math.round(aiResult.confidence * 100)}% model confidence
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      aiResult.confidence >= 0.8
                        ? 'bg-[#167C80]'
                        : aiResult.confidence >= 0.55
                          ? 'bg-[#D4AF67]'
                          : 'bg-[#C2410C]'
                    }`}
                    style={{ width: `${Math.max(8, Math.min(100, Math.round(aiResult.confidence * 100)))}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs pt-2 border-t border-white/15">
                <span>
                  Category: <strong className="text-[#D4AF67]">{aiResult.category}</strong>
                </span>
                <span>
                  Suggested Priority: <strong>{aiResult.suggestedPriority}</strong>
                </span>
              </div>

              {aiResult.priorityReasoning && (
                <p className="text-[11px] text-[#EAE2F5]/80 leading-relaxed">
                  Priority rationale: {aiResult.priorityReasoning}
                </p>
              )}

              {aiResult.visibilityNote && (
                <p className="text-[11px] text-[#EAE2F5]/70">
                  Visibility note: {aiResult.visibilityNote}
                </p>
              )}

              <div className="flex items-center justify-between pt-2 text-[11px] text-[#EAE2F5]/65">
                <span>Human review required before dispatch.</span>
                <button
                  type="button"
                  onClick={() => setShowRawJson((prev) => !prev)}
                  className="text-[#D4AF67] hover:underline"
                >
                  {showRawJson ? 'Hide JSON' : 'Inspect JSON'}
                </button>
              </div>

              {showRawJson && (
                <pre className="mt-2 p-3 rounded-lg bg-[#0a0f24] text-[11px] font-mono text-[#EAE2F5]/90 overflow-x-auto">
                  {JSON.stringify(aiResult, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Details & Risk Engine */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl bg-white border border-[#101735]/10 p-6 space-y-5">
            <h3 className="font-semibold text-sm text-[#101735]">2. Location & Issue Details</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs">
                <span className="font-medium text-[#101735] mb-1.5 block">Issue Category</span>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as IssueCategory)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/50 text-xs text-[#101735] focus:outline-none focus:border-[#51258F]"
                >
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-medium text-[#101735] mb-1.5 block">Building / Area Name *</span>
                <input
                  type="text"
                  required
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  placeholder="Enter building or campus area name"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/50 text-xs focus:outline-none focus:border-[#51258F]"
                />
              </label>

              <label className="block text-xs">
                <span className="font-medium text-[#101735] mb-1.5 block">Floor</span>
                <input
                  type="text"
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  placeholder="e.g., Ground Floor / Exterior"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/50 text-xs focus:outline-none focus:border-[#51258F]"
                />
              </label>

              <label className="block text-xs">
                <span className="font-medium text-[#101735] mb-1.5 block">
                  Specific Location *
                </span>
                <input
                  type="text"
                  required
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="e.g., Corridor near entrance or gate"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/50 text-xs focus:outline-none focus:border-[#51258F]"
                />
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-medium text-[#101735] mb-1.5 block">Description *</span>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what you see and whether it affects pedestrian safety or access..."
                className="w-full px-3 py-2.5 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/50 text-xs leading-relaxed focus:outline-none focus:border-[#51258F]"
              />
            </label>

            {landmarks.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#51258F] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Campus Locations:
                </p>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {landmarks.map((lm) => (
                    <button
                      key={lm.landmarkId}
                      type="button"
                      onClick={() => handlePickLandmark(lm)}
                      className={`px-2.5 py-1 rounded-md border transition-colors ${
                        building === lm.name
                          ? 'bg-[#30145E] text-[#F7F3EA] border-[#30145E]'
                          : 'border-[#101735]/15 bg-[#F7F3EA] text-[#101735]/85 hover:border-[#51258F]'
                      }`}
                    >
                      {lm.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Real Interactive OpenStreetMap Picker */}
            <div className="pt-3 border-t border-[#101735]/10 space-y-3">
              <div>
                <h4 className="font-semibold text-xs text-[#101735]">
                  3. Select Exact Issue Location on Map *
                </h4>
                <p className="text-[11px] text-[#101735]/65 mt-0.5">
                  {campusConfig.campusName} · {campusConfig.address}
                </p>
              </div>

              <LocationPickerMap
                campusConfig={campusConfig}
                landmarks={landmarks}
                selectedLat={selectedCoords?.lat ?? null}
                selectedLng={selectedCoords?.lng ?? null}
                onSelectLocation={handleSelectMapLocation}
                onPickLandmark={handlePickLandmark}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs">
                  <span className="font-medium text-[#101735]/75 mb-1 block">
                    Selected Latitude *
                  </span>
                  <input
                    type="text"
                    required
                    value={latitude}
                    onChange={(e) => {
                      setLatitude(e.target.value);
                      setLocationConfirmed(false);
                    }}
                    placeholder="Click map or use GPS"
                    className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/50 text-xs font-mono tabular-nums focus:outline-none focus:border-[#51258F]"
                  />
                </label>
                <label className="block text-xs">
                  <span className="font-medium text-[#101735]/75 mb-1 block">
                    Selected Longitude *
                  </span>
                  <input
                    type="text"
                    required
                    value={longitude}
                    onChange={(e) => {
                      setLongitude(e.target.value);
                      setLocationConfirmed(false);
                    }}
                    placeholder="Click map or use GPS"
                    className="w-full px-3 py-2 rounded-lg border border-[#101735]/15 bg-[#F5F3F8]/50 text-xs font-mono tabular-nums focus:outline-none focus:border-[#51258F]"
                  />
                </label>
              </div>

              {/* Explicit Location Confirmation Box */}
              <div
                className={`rounded-xl border p-3.5 text-xs ${
                  selectedCoords
                    ? 'bg-[#F7F3EA] border-[#D4AF67]/50'
                    : 'bg-[#F5F3F8] border-dashed border-[#101735]/20'
                }`}
              >
                {selectedCoords ? (
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={locationConfirmed}
                      onChange={(e) => setLocationConfirmed(e.target.checked)}
                      className="mt-0.5 accent-[#51258F]"
                    />
                    <span className="leading-relaxed text-[#101735]">
                      I confirm this issue is located at{' '}
                      <strong className="font-mono text-[#30145E]">
                        {formatCoords(selectedCoords.lat, selectedCoords.lng)}
                      </strong>
                      {building.trim() || locationName.trim() ? (
                        <>
                          {' '}
                          ({[building.trim(), locationName.trim()].filter(Boolean).join(' · ')})
                        </>
                      ) : null}{' '}
                      at <strong>{campusConfig.campusName}</strong>.
                    </span>
                  </label>
                ) : (
                  <p className="text-[#101735]/65">
                    Click anywhere on the map above, drag the marker, or press{' '}
                    <strong>Use My Current Location</strong> to capture real coordinates before confirming and submitting.
                  </p>
                )}
              </div>
            </div>
          </div>

          <RiskPriorityPanel inputs={riskInputs} onChange={setRiskInputs} />

          {formError && (
            <p className="text-xs text-[#991B1B] font-semibold">{formError}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#101735]/60">
              AI suggestions are advisory and always reviewed by administrators before task dispatch.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#D4AF67] hover:bg-[#e1be7c] disabled:opacity-60 text-[#101735] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
