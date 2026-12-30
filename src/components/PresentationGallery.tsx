import { useState, type ReactNode } from 'react';
import { Maximize2, X } from 'lucide-react';
import {
  HERO_CAMPUS_IMAGE,
  REPAIR_AFTER_PATHWAY_IMAGE,
  SAMPLE_PATHWAY_IMAGE,
  SAMPLE_WASTE_IMAGE,
  SAMPLE_WATER_IMAGE,
} from '../data/sampleData';
import { SafeImage } from './SafeImage';

interface SlideItem {
  id: number;
  title: string;
  tag: 'Conceptual Diagram' | 'Sample App Visual' | 'Prototype Formula';
  summary: string;
  render: () => ReactNode;
}

const SLIDES: SlideItem[] = [
  {
    id: 1,
    title: '01. Problem Overview',
    tag: 'Sample App Visual',
    summary:
      'Campus infrastructure hazards reported informally lead to delays, duplicate complaints, and unverified repairs.',
    render: () => (
      <div className="grid grid-cols-3 gap-2 h-full p-4 bg-[#101735] rounded-lg">
        <div className="rounded overflow-hidden relative">
          <SafeImage src={SAMPLE_WATER_IMAGE} alt="Sample water leakage" className="w-full h-full object-cover" />
          <span className="absolute bottom-1 left-1 text-[10px] bg-[#101735]/85 text-[#D4AF67] px-1.5 py-0.5 rounded">
            Leakage
          </span>
        </div>
        <div className="rounded overflow-hidden relative">
          <SafeImage src={SAMPLE_WASTE_IMAGE} alt="Sample waste overflow" className="w-full h-full object-cover" />
          <span className="absolute bottom-1 left-1 text-[10px] bg-[#101735]/85 text-[#D4AF67] px-1.5 py-0.5 rounded">
            Waste
          </span>
        </div>
        <div className="rounded overflow-hidden relative">
          <SafeImage src={SAMPLE_PATHWAY_IMAGE} alt="Sample pathway damage" className="w-full h-full object-cover" />
          <span className="absolute bottom-1 left-1 text-[10px] bg-[#101735]/85 text-[#D4AF67] px-1.5 py-0.5 rounded">
            Pathway
          </span>
        </div>
      </div>
    ),
  },
  {
    id: 2,
    title: '02. Proposed Solution',
    tag: 'Sample App Visual',
    summary:
      'One intelligent platform unifying students, Gemini AI triage, risk scoring, interactive maps, and audited repairs.',
    render: () => (
      <div className="relative h-full rounded-lg overflow-hidden bg-[#101735]">
        <SafeImage src={HERO_CAMPUS_IMAGE} alt="Modern campus overview" className="w-full h-full object-cover opacity-55" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#101735] via-[#30145E]/70 to-transparent p-6 flex flex-col justify-end text-[#F7F3EA]">
          <p className="font-mono text-xs text-[#D4AF67] mb-1">Campus Sentinel AI</p>
          <p className="font-display text-xl font-semibold leading-snug">
            Detect Problems. Prevent Risks. Build a Safer Campus.
          </p>
        </div>
      </div>
    ),
  },
  {
    id: 3,
    title: '03. System Architecture',
    tag: 'Conceptual Diagram',
    summary:
      'Layered flow separating client UI, secure backend Gemini proxy, Firebase storage/database, and human verification.',
    render: () => (
      <div className="h-full bg-[#101735] rounded-lg p-4 flex items-center justify-center">
        <svg viewBox="0 0 640 220" className="w-full h-full" role="img" aria-label="Campus Sentinel AI System Architecture Diagram">
          {[
            { x: 16, y: 24, w: 132, h: 48, t: 'Student / Staff', s: 'Web & Mobile' },
            { x: 174, y: 24, w: 132, h: 48, t: 'React Frontend', s: 'Vite + Tailwind' },
            { x: 332, y: 24, w: 132, h: 48, t: 'Secure Backend', s: 'Express API' },
            { x: 490, y: 24, w: 132, h: 48, t: 'Gemini AI', s: 'Structured JSON' },
            { x: 490, y: 132, w: 132, h: 52, t: 'Firebase DB', s: 'Firestore & Auth' },
            { x: 332, y: 132, w: 132, h: 52, t: 'Campus Map', s: 'Leaflet / OSM' },
            { x: 174, y: 132, w: 132, h: 52, t: 'Staff Dashboard', s: 'Task Progress' },
            { x: 16, y: 132, w: 132, h: 52, t: 'Verification', s: 'Before & After' },
          ].map((b) => (
            <g key={b.t}>
              <rect
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={8}
                fill="#18224A"
                stroke="#D4AF67"
                strokeWidth="1.4"
              />
              <text x={b.x + b.w / 2} y={b.y + 22} textAnchor="middle" fill="#F7F3EA" fontSize="11" fontWeight="600">
                {b.t}
              </text>
              <text x={b.x + b.w / 2} y={b.y + 37} textAnchor="middle" fill="#EAE2F5" opacity="0.7" fontSize="9.5">
                {b.s}
              </text>
            </g>
          ))}
          <path d="M148 48 H174 M306 48 H332 M464 48 H490 M556 72 V132 M490 158 H464 M332 158 H306 M174 158 H148" stroke="#D4AF67" strokeWidth="1.8" fill="none" />
        </svg>
      </div>
    ),
  },
  {
    id: 4,
    title: '04. Gemini AI Image Analysis',
    tag: 'Conceptual Diagram',
    summary:
      'Multimodal image inspection outputs validated JSON with explicit confidence and humanReviewRequired: true.',
    render: () => (
      <div className="h-full bg-[#101735] rounded-lg p-5 grid grid-cols-12 gap-4 items-center text-[#F7F3EA]">
        <div className="col-span-5 h-32 rounded overflow-hidden">
          <SafeImage src={SAMPLE_WATER_IMAGE} alt="Sample inspection input" className="w-full h-full object-cover" />
        </div>
        <pre className="col-span-7 text-[10px] font-mono bg-[#0b1024] p-3 rounded border border-[#D4AF67]/30 text-[#EAE2F5] overflow-hidden leading-relaxed">
{`{
  "detectedIssue": "Water leakage",
  "category": "Water Leakage",
  "suggestedPriority": "High",
  "confidence": 0.91,
  "humanReviewRequired": true
}`}
        </pre>
      </div>
    ),
  },
  {
    id: 5,
    title: '05. Risk Prioritization Model',
    tag: 'Prototype Formula',
    summary:
      'Transparent formula weighting Severity (40%), Exposure (30%), Frequency (20%), and Location Criticality (10%).',
    render: () => (
      <div className="h-full bg-[#F7F3EA] border border-[#101735]/10 rounded-lg p-5 flex flex-col justify-center gap-3">
        {[
          { label: 'Severity', pct: 40, color: '#991B1B' },
          { label: 'Exposure', pct: 30, color: '#C2410C' },
          { label: 'Frequency', pct: 20, color: '#51258F' },
          { label: 'Location', pct: 10, color: '#167C80' },
        ].map((row) => (
          <div key={row.label} className="space-y-1">
            <div className="flex justify-between text-xs font-medium text-[#101735]">
              <span>{row.label}</span>
              <span className="font-mono">{row.pct}%</span>
            </div>
            <div className="h-2.5 bg-[#EAE2F5] rounded overflow-hidden">
              <div className="h-full rounded" style={{ width: `${row.pct * 2.2}%`, backgroundColor: row.color }} />
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 6,
    title: '06. Interactive Campus Map',
    tag: 'Conceptual Diagram',
    summary:
      'Leaflet + OpenStreetMap spatial view with color-coded priority markers, filters, and configurable campus coordinates.',
    render: () => (
      <div className="h-full bg-[#EAE2F5] rounded-lg p-4 relative overflow-hidden">
        <svg viewBox="0 0 400 200" className="w-full h-full" role="img" aria-label="Campus map diagram">
          <rect x="0" y="0" width="400" height="200" fill="#EAE2F5" />
          <path d="M0 100 H400 M120 0 V200 M280 0 V200 M60 0 L340 200" stroke="#101735" strokeOpacity="0.12" strokeWidth="6" />
          {[
            { x: 105, y: 65, c: '#991B1B', l: 'Critical' },
            { x: 220, y: 120, c: '#C2410C', l: 'High' },
            { x: 295, y: 72, c: '#B45309', l: 'Medium' },
            { x: 165, y: 150, c: '#167C80', l: 'Resolved' },
          ].map((m) => (
            <g key={m.l}>
              <circle cx={m.x} cy={m.y} r="10" fill={m.c} stroke="#F7F3EA" strokeWidth="2.5" />
              <text x={m.x} y={m.y + 24} textAnchor="middle" fill="#101735" fontSize="10" fontWeight="600">
                {m.l}
              </text>
            </g>
          ))}
        </svg>
      </div>
    ),
  },
  {
    id: 7,
    title: '07. Before-and-After Verification',
    tag: 'Sample App Visual',
    summary:
      'Dual-image audit prevents premature ticket closure by requiring administrator review of repair photographs.',
    render: () => (
      <div className="grid grid-cols-2 gap-2 h-full p-3 bg-[#101735] rounded-lg">
        <div className="rounded overflow-hidden relative">
          <SafeImage src={SAMPLE_PATHWAY_IMAGE} alt="Before repair" className="w-full h-full object-cover" />
          <span className="absolute top-2 left-2 text-[10px] bg-[#991B1B]/90 text-white px-2 py-0.5 rounded">
            Before
          </span>
        </div>
        <div className="rounded overflow-hidden relative">
          <SafeImage src={REPAIR_AFTER_PATHWAY_IMAGE} alt="After repair" className="w-full h-full object-cover" />
          <span className="absolute top-2 right-2 text-[10px] bg-[#167C80]/95 text-white px-2 py-0.5 rounded">
            After
          </span>
        </div>
      </div>
    ),
  },
  {
    id: 8,
    title: '08. Project Impact & Future Scope',
    tag: 'Conceptual Diagram',
    summary:
      'Planned roadmap: Firebase Auth/Firestore persistence, predictive maintenance trends, IoT sensor feeds, and multi-campus deployment.',
    render: () => (
      <div className="h-full bg-gradient-to-br from-[#101735] via-[#30145E] to-[#51258F] rounded-lg p-5 text-[#F7F3EA] flex flex-col justify-between">
        <p className="text-xs text-[#D4AF67] font-mono">OpenVerse 2026 Roadmap</p>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="border-t border-[#D4AF67]/40 pt-2">
            <p className="font-semibold">Short Term</p>
            <p className="text-[#EAE2F5]/75 text-[11px] mt-0.5">Firebase rules & pilot building roll-out</p>
          </div>
          <div className="border-t border-[#D4AF67]/40 pt-2">
            <p className="font-semibold">Next Horizon</p>
            <p className="text-[#EAE2F5]/75 text-[11px] mt-0.5">Predictive alerts & IoT leak detectors</p>
          </div>
        </div>
      </div>
    ),
  },
];

export function PresentationGallery() {
  const [expanded, setExpanded] = useState<SlideItem | null>(null);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#51258F] mb-1">
            OpenVerse 2026 · Hackathon Slide References
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#101735]">
            Project Presentation Gallery
          </h2>
        </div>
        <p className="text-xs text-[#101735]/65 max-w-md">
          Each slide clearly distinguishes conceptual diagrams, prototype formulas, and sample visuals — without fabricated incidents or test metrics.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {SLIDES.map((slide) => (
          <article
            key={slide.id}
            className="rounded-2xl bg-white border border-[#101735]/10 overflow-hidden flex flex-col"
          >
            <div className="aspect-[16/9] p-3 bg-[#F7F3EA]">
              {slide.render()}
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium text-[#B88A35] mb-1">{slide.tag}</p>
                <h3 className="font-display text-xl font-semibold text-[#101735]">
                  {slide.title}
                </h3>
                <p className="text-xs text-[#101735]/75 leading-relaxed mt-1.5">
                  {slide.summary}
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setExpanded(slide)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#51258F] hover:text-[#30145E]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  Full View
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {expanded && (
        <div
          className="fixed inset-0 z-50 bg-[#101735]/85 flex items-center justify-center p-4 md:p-8"
          onClick={() => setExpanded(null)}
        >
          <div
            className="bg-[#F7F3EA] rounded-2xl max-w-5xl w-full p-6 space-y-4 border border-[#D4AF67]/40"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#B88A35] font-medium">{expanded.tag}</p>
                <h3 className="font-display text-2xl font-semibold text-[#101735]">
                  {expanded.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(null)}
                className="p-2 rounded-lg hover:bg-[#EAE2F5] text-[#101735]"
                aria-label="Close full view"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-[16/9] w-full">{expanded.render()}</div>
            <p className="text-sm text-[#101735]/80">{expanded.summary}</p>
          </div>
        </div>
      )}
    </div>
  );
}
