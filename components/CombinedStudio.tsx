'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ProjectState, EstimateResult } from '@/types/estimator';
import { CostCharts } from './CostCharts';
import { GanttTimelineBreakdown } from './GanttTimelineBreakdown';
import { ScenarioComparison } from './ScenarioComparison';
import { FEATURE_CATALOG, TEAM_ROLES, REGIONS } from '@/lib/estimator-data';
import { calculateEstimate, generateRecommendedTeam } from '@/lib/estimator-engine';
import {
  DollarSign,
  Clock,
  TrendingUp,
  Users,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Layers,
  Sparkles,
  ArrowRight,
  CalendarCheck,
  Check,
  TrendingDown
} from 'lucide-react';

interface CombinedStudioProps {
  state: ProjectState;
  estimate: EstimateResult;
  onChange: (updated: Partial<ProjectState>) => void;
  currencySymbol: string;
  exchangeRate: number;
  onOpenExportModal: () => void;
  onOpenBookingModal: () => void;
}

export const CombinedStudio: React.FC<CombinedStudioProps> = ({
  state,
  estimate,
  onChange,
  currencySymbol,
  exchangeRate,
  onOpenExportModal,
  onOpenBookingModal
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const convertedGrandTotal = Math.round(estimate.grandTotalCost * exchangeRate);
  const convertedMonthlyBurn = Math.round(estimate.teamMonthlyBurnRate * exchangeRate);
  const region = REGIONS.find((r) => r.id === state.regionId) || REGIONS[0];

  const { convertedUsTotal, convertedScopeCraftTotal, savingsVsUs, savingsPctVsUs } = useMemo(() => {
    const usGrand =
      state.regionId === 'us_canada'
        ? estimate.grandTotalCost
        : calculateEstimate({ ...state, regionId: 'us_canada' }).grandTotalCost;
    const scGrand =
      state.regionId === 'phaedra'
        ? estimate.grandTotalCost
        : calculateEstimate({ ...state, regionId: 'phaedra' }).grandTotalCost;

    const usConv = Math.round(usGrand * exchangeRate);
    const scConv = Math.round(scGrand * exchangeRate);
    const diff = Math.max(0, usConv - scConv);
    const pct = usConv > 0 ? Math.round((diff / usConv) * 100) : 75;
    return {
      convertedUsTotal: usConv,
      convertedScopeCraftTotal: scConv,
      savingsVsUs: diff,
      savingsPctVsUs: pct
    };
  }, [state, estimate.grandTotalCost, exchangeRate]);

  const handleAutoSyncTeam = () => {
    const prevCount = state.team.reduce((acc, m) => acc + m.count, 0);
    const prevWeeks = estimate.estimatedTimelineWeeks;
    const recommended = generateRecommendedTeam(
      state.selectedFeatureIds,
      state.platforms,
      state.complexity,
      state.designLevel,
      {
        targetTimelineWeeks: state.targetTimelineWeeks,
        totalHours: estimate.totalHours,
        contingencyBufferPercent: state.contingencyBufferPercent
      }
    );
    const nextEstimate = calculateEstimate({ ...state, team: recommended });
    const nextCount = recommended.reduce((acc, m) => acc + m.count, 0);

    onChange({ team: recommended });

    if (nextCount !== prevCount || nextEstimate.estimatedTimelineWeeks !== prevWeeks || nextEstimate.teamMonthlyBurnRate !== estimate.teamMonthlyBurnRate) {
      setSyncFeedback(
        `Synced: ${nextCount} roles · ${nextEstimate.estimatedTimelineWeeks}w delivery`
      );
    } else {
      setSyncFeedback(`Already optimal for ${state.targetTimelineWeeks}w goal`);
    }
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = setTimeout(() => {
      setSyncFeedback(null);
      syncTimerRef.current = null;
    }, 3200);
  };

  return (
    <div className="space-y-6">
      {/* 1. Executive Investment Summary Card (LegacyBridge Deep Forest Anchor) */}
      <div className="bg-[#082A1C] text-white border border-[#16422F] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <div className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#CDFF8C]">
              <Sparkles className="w-3.5 h-3.5 text-[#CDFF8C] flex-shrink-0" />
              <span>ScopeCraft Executive Scope Breakdown</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-4xl sm:text-5xl font-semibold text-[#CDFF8C] tracking-tight tabular-nums lb-heading">
                {currencySymbol}{convertedGrandTotal.toLocaleString()}
              </span>
              <span className="text-xs sm:text-sm font-medium text-[#CBD5E1] tabular-nums">
                Est. Range: {currencySymbol}{Math.round(convertedGrandTotal * 0.92).toLocaleString()} – {currencySymbol}{Math.round(convertedGrandTotal * 1.12).toLocaleString()}
              </span>
            </div>

            <p className="text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
              Calculated for <strong className="text-white">{state.selectedFeatureIds.length} technical modules</strong> on{' '}
              <strong className="text-white">{state.platforms.length > 0 ? state.platforms.join(', ').toUpperCase() : 'CUSTOM ARCHITECTURE'}</strong> with a{' '}
              <strong className="text-white">{state.contingencyBufferPercent}% risk buffer</strong>,{' '}
              <strong className="text-white">{state.profitMarginPercent}% agency margin</strong>, and{' '}
              <strong className="text-white">{state.maintenancePeriod.replace('_', ' ')}</strong> post-launch SLA.
            </p>
          </div>

          {/* ScopeCraft Squad Cost-Savings Highlight */}
          <div className="xl:max-w-xs w-full xl:w-auto shrink-0">
            {state.regionId === 'phaedra' ? (
              <div className="p-4 rounded-xl bg-[#0F3827] border border-[#CDFF8C]/35 space-y-1.5">
                <div className="flex items-center space-x-2 text-xs font-semibold text-[#CDFF8C]">
                  <TrendingDown className="w-4 h-4 flex-shrink-0" />
                  <span>ScopeCraft Squad (25% Index)</span>
                </div>
                <div className="text-sm font-bold text-white tabular-nums">
                  Save {currencySymbol}{savingsVsUs.toLocaleString()} ({savingsPctVsUs}%)
                </div>
                <div className="text-xs text-[#CBD5E1] tabular-nums">
                  vs. {currencySymbol}{convertedUsTotal.toLocaleString()} US/Canada onshore
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#0F3827] border border-[#1E4F3A] space-y-2.5">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2 text-xs font-semibold text-[#CBD5E1]">
                    <TrendingDown className="w-4 h-4 text-[#CDFF8C] flex-shrink-0" />
                    <span>ScopeCraft Squad (25% Index)</span>
                  </div>
                  <div className="text-sm font-bold text-[#CDFF8C] tabular-nums">
                    {currencySymbol}{convertedScopeCraftTotal.toLocaleString()}
                  </div>
                  <div className="text-xs text-[#CBD5E1] tabular-nums">
                    Save {currencySymbol}{savingsVsUs.toLocaleString()} ({savingsPctVsUs}%) vs USA
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChange({ regionId: 'phaedra' })}
                  className="w-full px-3 py-2 rounded-lg bg-[#CDFF8C] text-[#082A1C] font-bold text-xs hover:bg-[#bfff6e] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Switch to ScopeCraft (25%)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Full-Width 4-Tile KPI Metrics Strip (matches Live Telemetry order) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 pt-6 border-t border-[#1A4733]">
          <div className="bg-[#0F3827] p-4 rounded-xl border border-[#1E4F3A] flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#CBD5E1]">Total Effort</span>
              <TrendingUp className="w-4 h-4 text-[#CDFF8C] flex-shrink-0" />
            </div>
            <div className="text-xl font-bold text-[#CDFF8C] tracking-tight tabular-nums whitespace-nowrap mt-0.5">
              {estimate.totalHours.toLocaleString()} hrs
            </div>
            <div className="text-xs text-[#CBD5E1] tabular-nums leading-snug">
              {state.selectedFeatureIds.length} active modules
            </div>
          </div>

          <div className="bg-[#0F3827] p-4 rounded-xl border border-[#1E4F3A] flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#CBD5E1]">Timeline</span>
              <Clock className="w-4 h-4 text-[#CDFF8C] flex-shrink-0" />
            </div>
            <div className="text-xl font-bold text-white tracking-tight tabular-nums whitespace-nowrap mt-0.5">
              {estimate.estimatedTimelineWeeks} Weeks
            </div>
            <div className="text-xs text-[#CBD5E1] tabular-nums leading-snug">
              ~{estimate.estimatedTimelineMonths} calendar mos
            </div>
          </div>

          <div className="bg-[#0F3827] p-4 rounded-xl border border-[#1E4F3A] flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#CBD5E1]">Monthly Burn</span>
              <DollarSign className="w-4 h-4 text-[#CDFF8C] flex-shrink-0" />
            </div>
            <div className="text-xl font-bold text-[#CDFF8C] tracking-tight tabular-nums whitespace-nowrap mt-0.5">
              {currencySymbol}{convertedMonthlyBurn.toLocaleString()}/mo
            </div>
            <div className="text-xs text-[#CBD5E1] font-medium leading-snug">
              {region.flag} {region.name}
            </div>
          </div>

          <div className="bg-[#0F3827] p-4 rounded-xl border border-[#1E4F3A] flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#CBD5E1]">Engineering Squad</span>
              <Users className="w-4 h-4 text-[#CDFF8C] flex-shrink-0" />
            </div>
            <div className="text-xl font-bold text-white tracking-tight tabular-nums whitespace-nowrap mt-0.5">
              {state.team.reduce((acc, m) => acc + m.count, 0)} Roles
            </div>
            <div className="text-xs text-[#CDFF8C] font-semibold tabular-nums leading-snug">
              @{currencySymbol}{Math.round(estimate.effectiveHourlyRate * exchangeRate)}/hr avg
            </div>
          </div>
        </div>
      </div>

      {/* 2. Regional & Scenario Comparison (USA, Middle East, ScopeCraft) */}
      <ScenarioComparison
        currentState={state}
        onLoadState={(nextState) => onChange(nextState)}
        currencySymbol={currencySymbol}
        exchangeRate={exchangeRate}
      />

      {/* Next Step: Prominent Animated Booking Consultation CTA */}
      <motion.div
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden bg-white border-2 border-[#082A1C] rounded-2xl p-5 sm:p-6 shadow-sm"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#144731]">
              Next Step · Project Development &amp; Solutions Architect Services
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#082A1C] lb-heading">
              Book an Appointment to Review Your Scope or Engage a Solutions Architect
            </h2>
            <p className="text-sm text-[#4B5862] leading-relaxed">
              Lock in delivery milestones, discuss full-cycle project development with our engineering leads, or schedule a technical vetting session with a Principal Solutions Architect.
            </p>
          </div>

          <motion.button
            type="button"
            onClick={onOpenBookingModal}
            whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.02 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="group relative overflow-hidden inline-flex items-center justify-center space-x-2.5 px-6 py-3.5 rounded-xl text-xs sm:text-sm font-bold bg-[#082A1C] text-[#CDFF8C] hover:bg-[#0F3827] border border-[#082A1C] shadow-md cursor-pointer whitespace-nowrap shrink-0"
          >
            {!shouldReduceMotion && (
              <motion.span
                aria-hidden="true"
                initial={{ x: '-120%' }}
                animate={{ x: '220%' }}
                transition={{
                  repeat: Infinity,
                  repeatDelay: 3.2,
                  duration: 1.15,
                  ease: 'easeInOut'
                }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#CDFF8C]/25 to-transparent"
              />
            )}
            <CalendarCheck className="w-4 h-4 text-[#CDFF8C] flex-shrink-0" />
            <span>Book Consultation</span>
            <ArrowRight className="w-4 h-4 text-[#CDFF8C] transition-transform duration-200 group-hover:translate-x-1 flex-shrink-0" />
          </motion.button>
        </div>
      </motion.div>

      {/* 2. Timeline Target & Velocity Synchronization Gauge */}
      <div className="bg-[#F4F7F9] p-6 rounded-2xl border border-[#DDE3E7] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-[#082A1C] text-sm flex items-center space-x-2 lb-heading">
              <Clock className="w-4 h-4 text-[#082A1C]" />
              <span>Team Velocity &amp; Delivery Schedule Synchronization</span>
            </h2>
            <p className="text-sm text-[#4B5862] leading-relaxed">
              Align your target delivery milestone with your allocated engineering headcount.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAutoSyncTeam}
            className={`inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 ${
              syncFeedback
                ? 'bg-[#CDFF8C] text-[#082A1C] border border-[#082A1C]/20 shadow-sm'
                : 'lb-btn-primary'
            }`}
          >
            {syncFeedback ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{syncFeedback}</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Auto-Optimize Team to Scope</span>
              </>
            )}
          </button>
        </div>

        {/* Timeline Target Slider */}
        <div className="space-y-2 bg-white p-4 rounded-xl border border-[#DDE3E7]">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#082A1C]">Target Launch Goal:</span>
            <span className="text-[#082A1C] font-bold tabular-nums">
              {state.targetTimelineWeeks} Weeks (~{(state.targetTimelineWeeks / 4.33).toFixed(1)} Months)
            </span>
          </div>
          <input
            type="range"
            min={4}
            max={36}
            step={2}
            value={state.targetTimelineWeeks}
            onChange={(e) => onChange({ targetTimelineWeeks: Number(e.target.value) })}
            className="w-full accent-[#082A1C] cursor-pointer"
          />
        </div>

        {/* Velocity Status Banner */}
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            estimate.velocityStatus === 'understaffed'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : estimate.velocityStatus === 'accelerated'
              ? 'bg-[#F4F7F9] border-[#082A1C]/20 text-[#082A1C]'
              : 'bg-[#CDFF8C]/40 border-[#082A1C]/15 text-[#082A1C]'
          }`}
        >
          <div className="flex items-center space-x-2.5">
            {estimate.velocityStatus === 'understaffed' ? (
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#082A1C] flex-shrink-0" />
            )}
            <div>
              <span className="font-semibold">
                {estimate.velocityStatus === 'understaffed' && 'Understaffed for Target Deadline'}
                {estimate.velocityStatus === 'accelerated' && 'Fast-Track Accelerated Sprint Team'}
                {estimate.velocityStatus === 'balanced' && 'Optimal Team Velocity Synchronization'}
              </span>
              <p className="text-xs sm:text-sm text-[#4B5862] mt-0.5 leading-relaxed">
                Current team throughput delivers project in <strong className="font-semibold text-[#082A1C]">{estimate.estimatedTimelineWeeks} weeks</strong>.
                {estimate.velocityStatus === 'understaffed' && ' Consider adding 1-2 engineers or extending target timeline.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="hidden sm:inline-flex items-center space-x-1 font-semibold text-xs text-[#082A1C] hover:underline underline-offset-4 flex-shrink-0 ml-2 transition-all duration-200 active:scale-[0.98]"
          >
            <span>Generate SOW</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3. Engineering Timeline & Module Phase GANTT Breakdown */}
      <GanttTimelineBreakdown
        state={state}
        estimate={estimate}
        currencySymbol={currencySymbol}
        exchangeRate={exchangeRate}
      />

      {/* 4. Scope & Team Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Active Scope */}
        <div className="bg-[#F4F7F9] p-6 rounded-2xl border border-[#DDE3E7] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#DDE3E7]">
            <h2 className="font-semibold text-[#082A1C] text-sm flex items-center space-x-2 lb-heading">
              <Layers className="w-4 h-4 text-[#082A1C]" />
              <span>Active Scope Specifications</span>
            </h2>
            <span className="text-xs font-semibold text-[#082A1C] bg-[#CDFF8C] px-2.5 py-0.5 rounded-lg tabular-nums">
              {state.selectedFeatureIds.length} Features
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#4B5862]">Platforms:</span>
              <span className="font-semibold text-[#082A1C]">
                {state.platforms.length > 0 ? state.platforms.join(', ').toUpperCase() : 'None selected'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#4B5862]">Complexity Tier:</span>
              <span className="font-semibold text-[#082A1C] capitalize">
                {state.complexity}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#4B5862]">UI/UX Polish:</span>
              <span className="font-semibold text-[#082A1C] capitalize">
                {state.designLevel.replace('_', ' ')}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#4B5862]">QA & Security:</span>
              <span className="font-semibold text-[#082A1C] capitalize">
                {state.qaLevel.replace('_', ' ')}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#DDE3E7]">
            <span className="text-xs font-semibold text-[#4B5862] uppercase tracking-wider block mb-2">
              Included Feature Modules:
            </span>
            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
              {state.selectedFeatureIds.map((fId) => {
                const feat = FEATURE_CATALOG.find((f) => f.id === fId);
                return (
                  <span
                    key={fId}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-[#082A1C] border border-[#DDE3E7]"
                  >
                    {feat ? feat.name : fId}{' '}
                    <span className="text-[#4B5862] tabular-nums">({feat?.baseHours}h)</span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Active Squad */}
        <div className="bg-[#F4F7F9] p-6 rounded-2xl border border-[#DDE3E7] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#DDE3E7]">
            <h2 className="font-semibold text-[#082A1C] text-sm flex items-center space-x-2 lb-heading">
              <Users className="w-4 h-4 text-[#082A1C]" />
              <span>Active Engineering Squad</span>
            </h2>
            <span className="text-xs font-semibold text-[#082A1C] bg-white px-2.5 py-0.5 rounded-lg border border-[#DDE3E7]">
              {region.flag} {region.name}
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#4B5862]">Squad Size:</span>
              <span className="font-semibold text-[#082A1C] tabular-nums">
                {state.team.reduce((sum, m) => sum + m.count, 0)} Total Members
              </span>
            </div>
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#4B5862]">Monthly Capacity:</span>
              <span className="font-semibold text-[#082A1C] tabular-nums">
                {estimate.teamTotalMonthlyCapacityHours} Hours / mo
              </span>
            </div>
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#4B5862]">Monthly Labor Burn:</span>
              <span className="font-bold text-[#082A1C] tabular-nums">
                {currencySymbol}{convertedMonthlyBurn.toLocaleString()}/mo
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#DDE3E7]">
            <span className="text-xs font-semibold text-[#4B5862] uppercase tracking-wider block mb-2">
              Assigned Team Roles:
            </span>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 text-xs">
              {state.team.map((m) => {
                const role = TEAM_ROLES.find((r) => r.id === m.roleId);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#DDE3E7] text-xs"
                  >
                    <span className="font-semibold text-[#082A1C]">
                      {m.count}x {role?.title || m.roleId}
                    </span>
                    <span className="text-xs text-[#4B5862] capitalize">
                      {m.experienceLevel} · {m.engagement.replace('_', ' ')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Visual Cost Charts */}
      <CostCharts estimate={estimate} currencySymbol={currencySymbol} exchangeRate={exchangeRate} />
    </div>
  );
};
