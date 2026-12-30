import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  HERO_CAMPUS_IMAGE,
  OPENVERSE_TEAM_ROLES,
  REPAIR_AFTER_PATHWAY_IMAGE,
  SAMPLE_ELECTRICAL_IMAGE,
  SAMPLE_PATHWAY_IMAGE,
  SAMPLE_WASTE_IMAGE,
  SAMPLE_WATER_IMAGE,
} from '../data/sampleData';
import type { AppView } from '../types/campus';
import { calculateRiskAssessment } from '../utils/riskEngine';
import { SafeImage } from './SafeImage';

interface LandingPageProps {
  onNavigate: (view: AppView) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [sliderPos, setSliderPos] = useState(52);
  const [previewSeverity, setPreviewSeverity] = useState(78);
  const [previewExposure, setPreviewExposure] = useState(84);
  const [previewFreq, setPreviewFreq] = useState(65);
  const [previewLoc, setPreviewLoc] = useState(82);

  const previewRisk = calculateRiskAssessment({
    severity: previewSeverity,
    exposure: previewExposure,
    frequency: previewFreq,
    locationCriticality: previewLoc,
  });

  const priorityAccent =
    previewRisk.priority === 'Critical'
      ? 'text-[#991B1B]'
      : previewRisk.priority === 'High'
        ? 'text-[#C2410C]'
        : previewRisk.priority === 'Medium'
          ? 'text-[#B45309]'
          : 'text-[#15803D]';

  return (
    <div className="min-h-screen bg-[#F7F3EA] text-[#101735]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 royal-glass border-b border-[#D4AF67]/20">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-lg md:text-xl font-semibold tracking-tight text-[#F7F3EA] whitespace-nowrap shrink-0"
          >
            Campus Sentinel AI
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#EAE2F5]/85">
            <a
              href="#overview"
              className="hover:text-[#D4AF67] transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#workflow"
              className="hover:text-[#D4AF67] transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#intelligence"
              className="hover:text-[#D4AF67] transition-colors whitespace-nowrap shrink-0"
            >
              Intelligence
            </a>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="hover:text-[#D4AF67] transition-colors whitespace-nowrap shrink-0"
            >
              Gallery
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onNavigate('student')}
            className="px-4 py-2 text-xs font-semibold tracking-wide text-[#101735] bg-[#D4AF67] hover:bg-[#e1be7c] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Explore Dashboard
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative min-h-[600px] lg:min-h-[680px] flex items-center overflow-hidden bg-[#101735]">
        <SafeImage
          src={HERO_CAMPUS_IMAGE}
          alt="Modern university campus courtyard illuminated at twilight"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackLabel="Modern University Campus"
        />
        <div className="absolute inset-0 royal-hero-scrim" aria-hidden="true" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-20 w-full">
          <div className="max-w-3xl">
            <p className="text-xs font-medium tracking-widest text-[#D4AF67] mb-5">
              OpenVerse 2026 · Smart Campus Infrastructure
            </p>
            <h1
              className="font-display font-semibold text-[#F7F3EA] leading-[1.08] tracking-tight mb-6"
              style={{ fontSize: 'clamp(2.35rem, 4.8vw, 4.1rem)' }}
            >
              Make Your Campus{' '}
              <span className="text-[#D4AF67]">Smarter, Safer</span> and Cleaner.
            </h1>
            <p className="text-base md:text-lg text-[#EAE2F5]/90 leading-relaxed max-w-2xl mb-9">
              An AI-powered campus infrastructure monitoring platform that detects problems,
              prioritizes risks and connects students with maintenance teams — transforming
              informal complaints into verified resolutions.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#D4AF67] hover:bg-[#e1be7c] text-[#101735] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Camera className="w-4 h-4" />
                Report an Issue
              </button>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-[#EAE2F5]/35 bg-[#101735]/40 hover:bg-[#101735]/70 text-[#F7F3EA] text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                Explore Dashboard
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-12 pt-6 border-t border-[#EAE2F5]/15 grid grid-cols-2 sm:grid-cols-4 gap-6 text-[#F7F3EA]">
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#D4AF67]">7</p>
                <p className="text-xs text-[#EAE2F5]/75 mt-1">Infrastructure categories</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#D4AF67]">0–100</p>
                <p className="text-xs text-[#EAE2F5]/75 mt-1">Weighted risk scoring</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#D4AF67]">3</p>
                <p className="text-xs text-[#EAE2F5]/75 mt-1">Role-based workspaces</p>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#D4AF67]">100%</p>
                <p className="text-xs text-[#EAE2F5]/75 mt-1">Human-verified repairs</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section id="overview" className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-[#51258F] mb-3">
              The Problem Statement
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold leading-tight text-[#101735] mb-5">
              One Campus. One Intelligent System. Zero Ignored Issues.
            </h2>
            <p className="text-sm md:text-base text-[#101735]/75 leading-relaxed mb-6">
              Water leakages, overflowing waste bins, uneven pathways, damaged lighting, and
              blocked emergency exits are still reported through phone calls or scattered
              group messages — leaving students unheard and urgent hazards unprioritized.
            </p>
            <div className="space-y-3 text-sm text-[#101735]/80 border-t border-[#101735]/10 pt-5">
              <p>Delayed reporting and unnoticed safety hazards</p>
              <p>Duplicate complaints across hallways and messaging groups</p>
              <p>No objective risk ranking or centralized repair tracking</p>
              <p>No photographic proof verifying whether repairs actually held</p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <article className="rounded-xl overflow-hidden bg-white border border-[#101735]/10">
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={SAMPLE_WATER_IMAGE}
                  alt="Water leakage pooling inside a campus corridor"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-[#C2410C] font-medium mb-1">
                  Sample Case · Water Leakage · High
                </p>
                <h3 className="font-semibold text-base text-[#101735]">
                  Slip hazards caught before foot traffic peaks
                </h3>
              </div>
            </article>

            <article className="rounded-xl overflow-hidden bg-white border border-[#101735]/10">
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={SAMPLE_ELECTRICAL_IMAGE}
                  alt="Damaged outdoor campus bollard light fixture at dusk"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-[#991B1B] font-medium mb-1">
                  Sample Case · Electrical Fixture · Critical
                </p>
                <h3 className="font-semibold text-base text-[#101735]">
                  Exposed night-time fixtures escalated immediately
                </h3>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="bg-[#101735] text-[#F7F3EA] py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-14">
            <p className="text-xs font-semibold text-[#D4AF67] mb-3">How It Works</p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold leading-tight">
              A transparent digital chain from detection to verified repair
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                num: '01',
                title: 'Capture & Report',
                body: 'Students photograph the campus problem, specify building and floor, and submit with optional coordinates.',
                icon: Camera,
              },
              {
                num: '02',
                title: 'Gemini Vision Analysis',
                body: 'A secure server route analyzes visible damage, outputs structured JSON, and flags every result for human review.',
                icon: ShieldCheck,
              },
              {
                num: '03',
                title: 'Risk Score & Dispatch',
                body: 'Transparent weighted scoring ranks urgency, checks for similar nearby reports, and maps issues for assignment.',
                icon: MapPin,
              },
              {
                num: '04',
                title: 'Before & After Audit',
                body: 'Maintenance staff upload completion photos. Administrators inspect both images before marking an issue resolved.',
                icon: ClipboardCheck,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="border-t border-[#D4AF67]/35 pt-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <span className="font-mono text-sm text-[#D4AF67] tabular-nums">
                        {step.num}.
                      </span>
                      <Icon className="w-5 h-5 text-[#EAE2F5]/75" strokeWidth={1.6} />
                    </div>
                    <h3 className="font-display text-xl font-semibold mb-3">{step.title}</h3>
                    <p className="text-sm text-[#EAE2F5]/75 leading-relaxed">{step.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI Intelligence & Interactive Proof */}
      <section id="intelligence" className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          {/* Interactive Risk Engine Preview */}
          <div className="lg:col-span-6 rounded-2xl bg-white border border-[#101735]/10 p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <p className="text-xs font-semibold text-[#51258F]">
                  Interactive Risk Priority Engine
                </p>
                <SlidersHorizontal className="w-4 h-4 text-[#51258F]" />
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#101735] mb-2">
                Weighted scoring anyone can audit
              </h3>
              <p className="text-sm text-[#101735]/70 mb-6">
                Formula: <span className="font-mono text-xs text-[#30145E]">0.4×Severity + 0.3×Exposure + 0.2×Frequency + 0.1×Location</span>. Thresholds are prototype settings, not certified safety standards.
              </p>

              <div className="space-y-4">
                {[
                  { label: 'Severity (40%)', val: previewSeverity, set: setPreviewSeverity },
                  { label: 'Exposure (30%)', val: previewExposure, set: setPreviewExposure },
                  { label: 'Frequency (20%)', val: previewFreq, set: setPreviewFreq },
                  { label: 'Location Criticality (10%)', val: previewLoc, set: setPreviewLoc },
                ].map((item) => (
                  <label key={item.label} className="block">
                    <div className="flex justify-between text-xs font-medium text-[#101735]/85 mb-1.5">
                      <span>{item.label}</span>
                      <span className="font-mono tabular-nums">{item.val}/100</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={item.val}
                      onChange={(e) => item.set(Number(e.target.value))}
                      className="w-full accent-[#51258F] h-1.5 rounded-lg cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-7 pt-5 border-t border-[#101735]/10 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#101735]/60 mb-0.5">Calculated Priority</p>
                <p className={`text-lg font-semibold ${priorityAccent}`}>
                  {previewRisk.priority} Priority
                </p>
                <p className="text-xs text-[#101735]/70 mt-1">{previewRisk.recommendedAttention}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono text-4xl font-semibold tabular-nums text-[#101735]">
                  {previewRisk.score}
                </p>
                <p className="text-xs text-[#101735]/55">/ 100 score</p>
              </div>
            </div>
          </div>

          {/* Interactive Before & After Verification Preview */}
          <div className="lg:col-span-6 rounded-2xl bg-white border border-[#101735]/10 p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <p className="text-xs font-semibold text-[#167C80]">
                  Before & After Verification · Sample Case
                </p>
                <CheckCircle2 className="w-4 h-4 text-[#167C80]" />
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#101735] mb-2">
                Repairs never close automatically
              </h3>
              <p className="text-sm text-[#101735]/70 mb-5">
                Drag the divider to inspect the sample pathway restoration before an administrator confirms resolution.
              </p>

              <div className="relative aspect-[4/3] rounded-xl overflow-hidden select-none bg-[#101735]">
                <SafeImage
                  src={REPAIR_AFTER_PATHWAY_IMAGE}
                  alt="Sample repaired campus pedestrian walkway"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                >
                  <SafeImage
                    src={SAMPLE_PATHWAY_IMAGE}
                    alt="Sample cracked campus pedestrian walkway before repair"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#D4AF67]"
                  style={{ left: `${sliderPos}%` }}
                />
                <span className="absolute top-3 left-3 text-xs font-medium text-[#F7F3EA] bg-[#101735]/80 px-2.5 py-1 rounded">
                  Before
                </span>
                <span className="absolute top-3 right-3 text-xs font-medium text-[#F7F3EA] bg-[#167C80]/90 px-2.5 py-1 rounded">
                  After
                </span>
                <input
                  type="range"
                  aria-label="Compare before and after repair photographs"
                  min={5}
                  max={95}
                  value={sliderPos}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between text-xs text-[#101735]/70">
              <span>Main Academic Quad · Segment B (Sample)</span>
              <button
                type="button"
                onClick={() => onNavigate('verification')}
                className="text-[#51258F] font-semibold hover:underline"
              >
                Open Verification Desk
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Capabilities & Team Showcase */}
      <section className="bg-[#EAE2F5]/45 border-y border-[#101735]/10 py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mb-16 items-end">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold text-[#51258F] mb-3">
                Campus Infrastructure Ecosystem
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#101735] leading-tight">
                Dedicated workspaces for students, staff and administrators
              </h2>
            </div>
            <div className="lg:col-span-5 lg:text-right">
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#30145E] hover:text-[#51258F] transition-colors"
              >
                View OpenVerse Presentation Gallery
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
            <button
              type="button"
              onClick={() => onNavigate('student')}
              className="text-left p-6 rounded-xl bg-[#F7F3EA] border border-[#101735]/10 hover:border-[#D4AF67] transition-colors"
            >
              <p className="text-xs font-mono text-[#51258F] mb-2">Role 01</p>
              <h3 className="font-display text-xl font-semibold mb-2">Student Dashboard</h3>
              <p className="text-sm text-[#101735]/75 leading-relaxed">
                Upload photographs, preview Gemini analysis, check similar nearby reports, and track every repair status.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('staff')}
              className="text-left p-6 rounded-xl bg-[#F7F3EA] border border-[#101735]/10 hover:border-[#D4AF67] transition-colors"
            >
              <p className="text-xs font-mono text-[#167C80] mb-2">Role 02</p>
              <h3 className="font-display text-xl font-semibold mb-2">Maintenance Staff</h3>
              <p className="text-sm text-[#101735]/75 leading-relaxed">
                Accept assigned work orders, review AI notes, update progress, and upload after-repair photo evidence.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="text-left p-6 rounded-xl bg-[#F7F3EA] border border-[#101735]/10 hover:border-[#D4AF67] transition-colors"
            >
              <p className="text-xs font-mono text-[#B88A35] mb-2">Role 03</p>
              <h3 className="font-display text-xl font-semibold mb-2">Admin Command</h3>
              <p className="text-sm text-[#101735]/75 leading-relaxed">
                Override priorities, link duplicate complaints, assign teams, verify repairs, and review Recharts analytics.
              </p>
            </button>
          </div>

          <div className="pt-10 border-t border-[#101735]/10">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-semibold text-[#51258F] mb-1">
                  OpenVerse 2026 Team Organization
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#101735]">
                  Four-member modular build plan
                </h3>
              </div>
              <p className="text-xs text-[#101735]/65">
                Demo preview uses clearly labelled sample records until Firebase is connected.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {OPENVERSE_TEAM_ROLES.map((role) => (
                <div
                  key={role.member}
                  className="p-5 rounded-xl bg-white border border-[#101735]/10"
                >
                  <p className="font-mono text-xs text-[#B88A35] mb-1">{role.member}</p>
                  <h4 className="font-semibold text-sm text-[#101735] mb-3">{role.area}</h4>
                  <ul className="space-y-2 text-xs text-[#101735]/75 leading-relaxed">
                    {role.tasks.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="rounded-2xl bg-gradient-to-br from-[#101735] via-[#30145E] to-[#51258F] text-[#F7F3EA] p-10 md:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold text-[#D4AF67] mb-3">
              Ready to test the full workflow
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold leading-tight mb-4">
              Upload a photograph and inspect Gemini AI triage in real time.
            </h2>
            <p className="text-sm text-[#EAE2F5]/80 max-w-2xl leading-relaxed">
              Submit a new issue report, inspect the sample campus map markers, test repair verification, or browse the eight presentation visuals designed for OpenVerse 2026.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="px-6 py-3 rounded-lg bg-[#D4AF67] hover:bg-[#e1be7c] text-[#101735] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Report an Issue
            </button>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="px-6 py-3 rounded-lg border border-[#EAE2F5]/35 hover:bg-white/10 text-[#F7F3EA] text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              Open Campus Map
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#101735]/10 bg-[#F7F3EA]">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-[#101735]/65">
          <div>
            <p className="font-display text-base font-semibold text-[#101735] mb-1">
              Campus Sentinel AI
            </p>
            <p>Detect Problems. Prevent Risks. Build a Safer Campus. · OpenVerse 2026</p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={() => onNavigate('student')} className="hover:text-[#101735]">
              Student
            </button>
            <button type="button" onClick={() => onNavigate('staff')} className="hover:text-[#101735]">
              Staff
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#101735]">
              Admin
            </button>
            <button type="button" onClick={() => onNavigate('map')} className="hover:text-[#101735]">
              Campus Map
            </button>
            <button type="button" onClick={() => onNavigate('gallery')} className="hover:text-[#101735]">
              Presentation Gallery
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
