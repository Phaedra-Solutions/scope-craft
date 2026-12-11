'use client';

import React, { useMemo, useState } from 'react';
import { ProjectState, ScenarioComparisonItem } from '@/types/estimator';
import { calculateEstimate } from '@/lib/estimator-engine';
import { REGIONS } from '@/lib/estimator-data';
import {
  GitCompare,
  Plus,
  Trash2,
  ArrowRight,
  Clock,
  DollarSign,
  Users,
  ShieldCheck,
  Layers,
  TrendingDown,
  RotateCcw,
  CheckCircle2
} from 'lucide-react';

interface ScenarioComparisonProps {
  currentState: ProjectState;
  onLoadState: (state: ProjectState) => void;
  currencySymbol: string;
  exchangeRate: number;
}

const DEFAULT_BENCHMARK_CONFIGS = [
  {
    id: 'default_usa',
    regionId: 'us_canada',
    name: 'USA / Canada Onshore (100%)'
  },
  {
    id: 'default_me',
    regionId: 'middle_east',
    name: 'Middle East Hub (50%)'
  },
  {
    id: 'default_scopecraft',
    regionId: 'phaedra',
    name: 'ScopeCraft Dedicated Squad (25%)'
  }
] as const;

export const ScenarioComparison: React.FC<ScenarioComparisonProps> = ({
  currentState,
  onLoadState,
  currencySymbol,
  exchangeRate
}) => {
  const [dismissedDefaultIds, setDismissedDefaultIds] = useState<string[]>([]);
  const [customScenarios, setCustomScenarios] = useState<ScenarioComparisonItem[]>([]);
  const [newScenarioName, setNewScenarioName] = useState('');

  // Always compute the US/Canada benchmark from current scope for accurate savings comparison
  const usBenchmarkGrandTotal = useMemo(() => {
    const usState: ProjectState = {
      ...currentState,
      regionId: 'us_canada'
    };
    return calculateEstimate(usState).grandTotalCost;
  }, [currentState]);

  const defaultScenarios = useMemo<ScenarioComparisonItem[]>(() => {
    return DEFAULT_BENCHMARK_CONFIGS.filter((cfg) => !dismissedDefaultIds.includes(cfg.id)).map((cfg) => {
      const scenState: ProjectState = {
        ...currentState,
        regionId: cfg.regionId,
        contingencyBufferPercent: currentState.contingencyBufferPercent ?? 15
      };
      return {
        id: cfg.id,
        name: cfg.name,
        state: scenState,
        result: calculateEstimate(scenState)
      };
    });
  }, [currentState, dismissedDefaultIds]);

  const scenarios = useMemo(
    () => [...defaultScenarios, ...customScenarios],
    [defaultScenarios, customScenarios]
  );

  const handleSaveCurrentAsScenario = () => {
    const baseTitle = currentState.projectName.trim() || 'Custom Scope';
    const name = newScenarioName.trim() || `Scenario ${scenarios.length + 1}: ${baseTitle}`;
    const clonedState: ProjectState = JSON.parse(JSON.stringify(currentState));
    const newScen: ScenarioComparisonItem = {
      id: `scen_${Date.now()}`,
      name,
      state: clonedState,
      result: calculateEstimate(clonedState)
    };
    setCustomScenarios((prev) => [...prev, newScen]);
    setNewScenarioName('');
  };

  const handleRemoveScenario = (id: string) => {
    if (DEFAULT_BENCHMARK_CONFIGS.some((cfg) => cfg.id === id)) {
      setDismissedDefaultIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    } else {
      setCustomScenarios((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const handleRestoreDefaults = () => {
    setDismissedDefaultIds([]);
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DDE3E7] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="font-bold text-[#082A1C] text-base sm:text-lg lb-heading flex items-center space-x-2">
              <GitCompare className="w-5 h-5 text-[#082A1C] flex-shrink-0" />
              <span>Regional &amp; Scenario Comparison</span>
            </h2>
            <p className="text-sm text-[#4B5862] mt-1 leading-relaxed">
              Compare USA/Canada onshore (100%), Middle East (50%), and ScopeCraft Dedicated Squad (25% Index — 75% cost savings) side-by-side.
            </p>
          </div>

          {dismissedDefaultIds.length > 0 && (
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#082A1C] bg-[#CDFF8C]/50 border border-[#082A1C]/20 hover:bg-[#CDFF8C] transition-all duration-200 active:scale-[0.98] whitespace-nowrap shrink-0 self-start cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore 3 Benchmarks</span>
            </button>
          )}
        </div>

        <div className="pt-4 border-t border-[#DDE3E7] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <span className="text-xs sm:text-sm font-medium text-[#4B5862]">
            Snapshot your active configuration to compare side-by-side:
          </span>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
            <input
              type="text"
              value={newScenarioName}
              onChange={(e) => setNewScenarioName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveCurrentAsScenario();
                }
              }}
              placeholder="Name custom scenario..."
              aria-label="Name custom scenario"
              className="h-10 w-full sm:w-64 px-3.5 text-base sm:text-sm bg-[#F4F7F9] focus:bg-white border border-[#DDE3E7] rounded-xl focus:outline-none focus:border-[#082A1C] text-[#082A1C] placeholder:text-[#5F6C76] transition-all duration-200"
            />
            <button
              type="button"
              onClick={handleSaveCurrentAsScenario}
              className="h-10 inline-flex items-center justify-center space-x-1.5 px-4 rounded-xl lb-btn-primary font-bold text-xs sm:text-sm active:scale-[0.98] shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 flex-shrink-0" />
              <span>Save Scenario</span>
            </button>
          </div>
        </div>
      </div>

      {/* Comparison Grid */}
      {scenarios.length === 0 ? (
        <div className="text-center py-10 bg-white rounded-2xl border border-[#DDE3E7] shadow-sm space-y-3">
          <GitCompare className="w-10 h-10 text-[#4B5862] mx-auto" />
          <div>
            <p className="text-sm font-semibold text-[#082A1C]">No scenarios currently displayed.</p>
            <p className="text-sm text-[#4B5862] mt-1">
              Restore the USA, Middle East &amp; ScopeCraft default benchmarks or save your current setup.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl lb-btn-primary font-bold text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore 3 Default Scenarios</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {scenarios.map((scen) => {
            const res = scen.result;
            const convertedGrandTotal = Math.round(res.grandTotalCost * exchangeRate);
            const convertedMonthlyBurn = Math.round(res.teamMonthlyBurnRate * exchangeRate);
            const convertedUsBenchmark = Math.round(usBenchmarkGrandTotal * exchangeRate);
            const savingsAmount = Math.max(0, convertedUsBenchmark - convertedGrandTotal);
            const savingsPct =
              convertedUsBenchmark > 0
                ? Math.round((savingsAmount / convertedUsBenchmark) * 100)
                : 0;
            const reg = REGIONS.find((r) => r.id === scen.state.regionId) || REGIONS[0];
            const isScopeCraft = scen.state.regionId === 'phaedra';
            const isActiveRegion =
              currentState.regionId === scen.state.regionId &&
              scen.id.startsWith('default_');

            return (
              <div
                key={scen.id}
                className={`bg-white rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-200 ${
                  isScopeCraft
                    ? 'border-2 border-[#082A1C] ring-2 ring-[#CDFF8C]/70 shadow-md'
                    : 'border border-[#DDE3E7] shadow-sm hover:border-[#082A1C]'
                }`}
              >
                <div>
                  {/* Card Header */}
                  <div
                    className={`p-4 border-b flex items-start justify-between gap-2 ${
                      isScopeCraft
                        ? 'bg-[#ECF5EF] border-[#082A1C]/15'
                        : 'bg-[#F4F7F9] border-[#DDE3E7]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {isScopeCraft && (
                          <span className="inline-flex items-center space-x-1 text-xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C]">
                            <TrendingDown className="w-3 h-3" />
                            <span>Best Value · Save {savingsPct || 75}%</span>
                          </span>
                        )}
                        {isActiveRegion && (
                          <span className="inline-flex items-center space-x-1 text-xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#082A1C] text-[#CDFF8C]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Active</span>
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm text-[#082A1C] truncate">{scen.name}</h3>
                      <p className="text-xs text-[#4B5862] mt-0.5">
                        {reg.flag} {reg.name} • {scen.state.complexity.toUpperCase()} Tier
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveScenario(scen.id)}
                      className="p-1 text-[#4B5862] hover:text-red-600 transition-all duration-200 active:scale-[0.98] flex-shrink-0"
                      title="Remove Scenario"
                      aria-label={`Remove ${scen.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Pricing Badge */}
                  <div className="p-5 bg-[#082A1C] text-white space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono uppercase tracking-wider text-[#CBD5E1]">
                        Estimated Total Cost
                      </span>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#0F3827] border border-[#1E4F3A] text-[#CDFF8C] tabular-nums">
                        {Math.round(reg.rateMultiplier * 100)}% Index
                      </span>
                    </div>
                    <div className="text-3xl font-black text-[#CDFF8C] tracking-tight tabular-nums">
                      {currencySymbol}{convertedGrandTotal.toLocaleString()}
                    </div>
                    <div className="text-xs font-mono text-[#CBD5E1] tabular-nums">
                      ~{currencySymbol}{Math.round(res.effectiveHourlyRate * exchangeRate)}/hr average labor rate
                    </div>
                    {savingsAmount > 0 ? (
                      <div className="pt-1.5">
                        <span className="inline-flex items-center space-x-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-[#CDFF8C] text-[#082A1C] tabular-nums">
                          <TrendingDown className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>
                            Save {currencySymbol}{savingsAmount.toLocaleString()} ({savingsPct}%) vs USA
                          </span>
                        </span>
                      </div>
                    ) : (
                      <div className="pt-1.5">
                        <span className="inline-flex items-center text-xs font-mono text-[#CBD5E1]">
                          Onshore 100% Benchmark Baseline
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Specs Matrix */}
                  <div className="p-5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#4B5862] flex items-center space-x-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#082A1C]" />
                        <span>Timeline Schedule</span>
                      </span>
                      <span className="font-bold text-[#082A1C] tabular-nums">
                        {res.estimatedTimelineWeeks} Weeks (~{res.estimatedTimelineMonths} mo)
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#4B5862] flex items-center space-x-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-[#082A1C]" />
                        <span>Monthly Team Burn</span>
                      </span>
                      <span className="font-mono font-bold text-[#082A1C] tabular-nums">
                        {currencySymbol}{convertedMonthlyBurn.toLocaleString()}/mo
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#4B5862] flex items-center space-x-1.5">
                        <Users className="w-3.5 h-3.5 text-[#082A1C]" />
                        <span>Squad Headcount</span>
                      </span>
                      <span className="font-bold text-[#082A1C] tabular-nums">
                        {scen.state.team.reduce((acc, m) => acc + m.count, 0)} Roles Assigned
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#4B5862] flex items-center space-x-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#082A1C]" />
                        <span>Features Included</span>
                      </span>
                      <span className="font-bold text-[#082A1C] tabular-nums">
                        {scen.state.selectedFeatureIds.length} Modules ({res.totalHours} hrs)
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[#4B5862] flex items-center space-x-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#082A1C]" />
                        <span>Risk Buffer</span>
                      </span>
                      <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] tabular-nums">
                        +{scen.state.contingencyBufferPercent}% Contingency
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Load Button */}
                <div className="p-3 bg-[#F4F7F9] border-t border-[#DDE3E7]">
                  <button
                    type="button"
                    onClick={() => onLoadState(scen.state)}
                    className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs active:scale-[0.98] flex items-center justify-center space-x-1.5 shadow-sm transition-all duration-200 cursor-pointer ${
                      isActiveRegion
                        ? 'bg-[#CDFF8C] text-[#082A1C] border border-[#082A1C]/20'
                        : 'lb-btn-primary'
                    }`}
                  >
                    {isActiveRegion ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Active Configuration</span>
                      </>
                    ) : (
                      <>
                        <span>Use This Benchmark</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
