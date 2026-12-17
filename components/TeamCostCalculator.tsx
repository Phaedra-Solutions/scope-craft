'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  ProjectState,
  TeamMemberConfig,
  ExperienceLevel,
  EngagementType
} from '@/types/estimator';
import {
  TEAM_ROLES,
  REGIONS
} from '@/lib/estimator-data';
import { calculateEffectiveMemberRate } from '@/lib/estimator-engine';
import {
  Users,
  Trash2,
  Globe2,
  Clock,
  ShieldCheck,
  Code2,
  Layout,
  Database,
  Smartphone,
  Palette,
  CheckCircle2,
  Cloud,
  Kanban,
  Percent,
  TrendingDown,
  Plus,
  ChevronDown
} from 'lucide-react';

interface TeamCostCalculatorProps {
  state: ProjectState;
  onChange: (updated: Partial<ProjectState>) => void;
  currencySymbol: string;
  exchangeRate: number;
}

const ROLE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  ShieldCheck,
  Code2,
  Layout,
  Database,
  Smartphone,
  Palette,
  CheckCircle2,
  Cloud,
  Kanban,
  Clock
};

export const TeamCostCalculator: React.FC<TeamCostCalculatorProps> = ({
  state,
  onChange,
  currencySymbol,
  exchangeRate
}) => {
  const currentRegion = REGIONS.find((r) => r.id === state.regionId) || REGIONS[0];
  const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);
  const addRoleMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isAddRoleOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (addRoleMenuRef.current && !addRoleMenuRef.current.contains(event.target as Node)) {
        setIsAddRoleOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsAddRoleOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isAddRoleOpen]);

  const handleAddRole = (roleId: string) => {
    const existing = state.team.find((m) => m.roleId === roleId);
    if (existing) {
      const updated = state.team.map((m) =>
        m.roleId === roleId ? { ...m, count: m.count + 1 } : m
      );
      onChange({ team: updated });
    } else {
      const newMember: TeamMemberConfig = {
        id: `team_${roleId}`,
        roleId,
        count: 1,
        experienceLevel: 'senior',
        engagement: 'fulltime'
      };
      onChange({ team: [...state.team, newMember] });
    }
  };

  const handleUpdateMember = (id: string, updates: Partial<TeamMemberConfig>) => {
    const updated = state.team.map((m) => (m.id === id ? { ...m, ...updates } : m));
    onChange({ team: updated });
  };

  const handleRemoveMember = (id: string) => {
    onChange({ team: state.team.filter((m) => m.id !== id) });
  };

  return (
    <div className="space-y-6">
      {/* 1. Regional Cost Benchmark Card */}
      <div className="bg-white border border-[#DDE3E7] rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-wider text-[#4B5862] mb-1">
              <Globe2 className="w-4 h-4 text-[#082A1C]" />
              <span>Location Rate Benchmark Index</span>
            </div>
            <h2 className="text-xl font-bold text-[#082A1C] lb-heading">
              {currentRegion.flag} {currentRegion.name}{' '}
              <span className="inline-block ml-1 px-2 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] text-sm font-mono tabular-nums">
                {Math.round(currentRegion.rateMultiplier * 100)}% Rate Index
              </span>
            </h2>
            <p className="text-sm text-[#4B5862] mt-1 leading-relaxed">
              {currentRegion.description}. Average Senior Engineer rate:{' '}
              <span className="text-[#082A1C] font-mono font-bold tabular-nums">
                {currencySymbol}{Math.round(currentRegion.avgSeniorRate * exchangeRate).toLocaleString()}/hr
              </span>.
            </p>
          </div>

          {state.regionId === 'phaedra' ? (
            <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#CDFF8C] text-[#082A1C] border border-[#082A1C]/15 text-xs font-bold self-start lg:self-auto flex-shrink-0">
              <TrendingDown className="w-4 h-4" />
              <span>Save 75% vs US/Canada Onshore</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onChange({ regionId: 'phaedra' })}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#ECF5EF] hover:bg-[#CDFF8C] text-[#082A1C] border border-[#082A1C]/20 text-xs font-bold self-start lg:self-auto flex-shrink-0 transition-colors cursor-pointer"
            >
              <TrendingDown className="w-4 h-4" />
              <span>Switch to ScopeCraft (25%) · Save 75%</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {REGIONS.map((r) => {
            const active = state.regionId === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ regionId: r.id })}
                className={`p-3.5 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-[0.98] cursor-pointer flex items-center justify-between ${
                  active
                    ? 'bg-white border-2 border-[#082A1C] shadow-md shadow-[#082A1C]/5 text-[#082A1C]'
                    : 'bg-[#F4F7F9] border-2 border-[#DDE3E7] hover:border-[#4B5862]/60 text-[#082A1C]'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span>{r.flag}</span>
                  <span>{r.name}</span>
                </div>
                <span className="text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] tabular-nums">
                  {(r.rateMultiplier * 100).toFixed(0)}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Team Roster Management */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DDE3E7] shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="min-w-0">
            <h2 className="font-bold text-[#082A1C] text-base lb-heading flex items-center space-x-2">
              <Users className="w-5 h-5 text-[#082A1C] flex-shrink-0" />
              <span>Dedicated Development Team Composition</span>
            </h2>
            <p className="text-sm text-[#4B5862] mt-0.5 leading-relaxed">
              Configure headcount, experience tiers, and engagement allocation
            </p>
          </div>

          <div ref={addRoleMenuRef} className="relative self-start sm:self-auto w-full sm:w-auto flex-shrink-0">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isAddRoleOpen}
              onClick={() => setIsAddRoleOpen((prev) => !prev)}
              className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-center gap-2.5 px-4 py-2.5 text-sm sm:text-xs bg-[#082A1C] hover:bg-[#144731] text-white rounded-xl font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#082A1C]/40 shadow-sm transition-all duration-200 active:scale-[0.98] whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#CDFF8C] flex-shrink-0" />
                <span>Add Team Role</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#CDFF8C] flex-shrink-0 transition-transform duration-200 ${
                  isAddRoleOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isAddRoleOpen && (
              <div
                role="listbox"
                aria-label="Available engineering roles"
                className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-full sm:w-80 max-h-80 overflow-y-auto rounded-xl bg-white border border-[#DDE3E7] shadow-xl z-30 p-1.5 space-y-1"
              >
                {TEAM_ROLES.map((r) => {
                  const IconComp = ROLE_ICONS[r.iconName || 'Code2'] || Code2;
                  const existingCount = state.team.find((m) => m.roleId === r.id)?.count || 0;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="option"
                      aria-selected={existingCount > 0}
                      onClick={() => {
                        handleAddRole(r.id);
                        setIsAddRoleOpen(false);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-[#F4F7F9] transition-colors flex items-center justify-between gap-2.5 cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-1.5 rounded-md bg-[#082A1C] text-[#CDFF8C] flex-shrink-0">
                          <IconComp className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#082A1C] truncate group-hover:text-[#082A1C]">
                            {r.title}
                          </div>
                          <div className="text-xs text-[#4B5862] tabular-nums">
                            {currencySymbol}{Math.round(r.defaultHourlyRate * exchangeRate).toLocaleString()}/hr baseline
                            {existingCount > 0 ? ` · ${existingCount} active` : ''}
                          </div>
                        </div>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-[#082A1C] flex-shrink-0 opacity-70 group-hover:opacity-100" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Roster Table / List */}
        <div className="space-y-3">
          {state.team.length === 0 ? (
            <div className="text-center py-8 border-2 border-dashed border-[#DDE3E7] rounded-xl bg-[#F4F7F9]">
              <Users className="w-8 h-8 text-[#4B5862] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#082A1C]">
                No roles currently assigned.
              </p>
              <p className="text-xs sm:text-sm text-[#4B5862] mt-0.5">
                Click &quot;Add Team Role&quot; or switch to Project Scope to generate an optimized squad.
              </p>
            </div>
          ) : (
            state.team.map((m) => {
              const role = TEAM_ROLES.find((r) => r.id === m.roleId);
              const roleTitle = role ? role.title : 'Engineering Role';
              const IconComp =
                role && ROLE_ICONS[role.iconName || 'Code2']
                  ? ROLE_ICONS[role.iconName || 'Code2']
                  : Code2;

              const effectiveRate = calculateEffectiveMemberRate(
                m.roleId,
                state.regionId,
                m.experienceLevel,
                m.customRate
              );

              let monthlyHours = 160;
              if (m.engagement === 'parttime_50') monthlyHours = 80;
              if (m.engagement === 'parttime_25') monthlyHours = 40;

              const memberMonthlyTotal = Math.round(
                effectiveRate * monthlyHours * m.count * exchangeRate
              );

              return (
                <div
                  key={m.id}
                  className="p-4 rounded-xl border border-[#DDE3E7] bg-[#F4F7F9] space-y-3.5 transition-all duration-200 hover:border-[#082A1C]/40 hover:bg-white"
                >
                  {/* Top Row: Role Info & Cost Readout */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="p-2.5 rounded-lg bg-[#082A1C] text-[#CDFF8C] flex-shrink-0 mt-0.5">
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-[#082A1C] leading-snug">
                          {roleTitle}
                        </div>
                        <div className="text-xs text-[#4B5862] mt-0.5 leading-relaxed">
                          {role?.description}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#DDE3E7]/70 flex-shrink-0">
                      <div className="sm:text-right">
                        <div className="text-sm font-mono font-bold text-[#082A1C] tabular-nums whitespace-nowrap">
                          {currencySymbol}{memberMonthlyTotal.toLocaleString()}/mo
                        </div>
                        <div className="text-xs font-mono text-[#4B5862] tabular-nums whitespace-nowrap">
                          ~{currencySymbol}{Math.round(effectiveRate * exchangeRate)}/hr
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m.id)}
                        className="p-2 rounded-lg text-[#4B5862] hover:text-red-600 hover:bg-red-50 transition-all duration-200 active:scale-[0.98] cursor-pointer"
                        title="Remove role"
                        aria-label={`Remove ${roleTitle}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Row: Responsive 3-Column Role Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#DDE3E7]/80">
                    {/* Headcount */}
                    <div>
                      <label className="block text-xs font-semibold text-[#4B5862] mb-1">
                        Headcount
                      </label>
                      <div className="flex items-center justify-between border border-[#DDE3E7] rounded-lg bg-white h-9 px-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateMember(m.id, { count: Math.max(1, m.count - 1) })}
                          className="w-8 h-7 rounded flex items-center justify-center text-sm font-bold text-[#4B5862] hover:text-[#082A1C] hover:bg-[#F4F7F9] transition-all duration-200 active:scale-[0.98] cursor-pointer"
                          title="Decrease headcount"
                          aria-label={`Decrease ${roleTitle} headcount`}
                        >
                          -
                        </button>
                        <span className="font-mono font-bold text-xs text-[#082A1C] tabular-nums">
                          {m.count}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateMember(m.id, { count: m.count + 1 })}
                          className="w-8 h-7 rounded flex items-center justify-center text-sm font-bold text-[#4B5862] hover:text-[#082A1C] hover:bg-[#F4F7F9] transition-all duration-200 active:scale-[0.98] cursor-pointer"
                          title="Increase headcount"
                          aria-label={`Increase ${roleTitle} headcount`}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Seniority Tier */}
                    <div>
                      <label className="block text-xs font-semibold text-[#4B5862] mb-1">
                        Seniority Tier
                      </label>
                      <div className="relative">
                        <select
                          aria-label={`${roleTitle} seniority tier`}
                          value={m.experienceLevel}
                          onChange={(e) =>
                            handleUpdateMember(m.id, { experienceLevel: e.target.value as ExperienceLevel })
                          }
                          className="w-full h-9 appearance-none pl-3 pr-8 text-sm sm:text-xs bg-white border border-[#DDE3E7] rounded-lg text-[#082A1C] font-medium focus:outline-none focus:border-[#082A1C] cursor-pointer"
                        >
                          <option value="junior">Junior (0.75x)</option>
                          <option value="mid">Mid-Level (1.0x)</option>
                          <option value="senior">Senior (1.28x)</option>
                          <option value="lead">Principal / Lead (1.55x)</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#4B5862] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    {/* Allocation */}
                    <div>
                      <label className="block text-xs font-semibold text-[#4B5862] mb-1">
                        Allocation
                      </label>
                      <div className="relative">
                        <select
                          aria-label={`${roleTitle} allocation`}
                          value={m.engagement}
                          onChange={(e) =>
                            handleUpdateMember(m.id, { engagement: e.target.value as EngagementType })
                          }
                          className="w-full h-9 appearance-none pl-3 pr-8 text-sm sm:text-xs bg-white border border-[#DDE3E7] rounded-lg text-[#082A1C] font-medium focus:outline-none focus:border-[#082A1C] cursor-pointer"
                        >
                          <option value="fulltime">Full-Time (160h/mo)</option>
                          <option value="parttime_50">Part-Time (80h/mo)</option>
                          <option value="parttime_25">Advisory (40h/mo)</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#4B5862] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. Margins & Risk Buffer Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Contingency Buffer */}
        <div className="bg-white p-6 rounded-2xl border border-[#DDE3E7] shadow-sm space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#082A1C] flex items-center space-x-1.5">
              <ShieldCheck className="w-4 h-4 text-[#082A1C]" />
              <span>Contingency & Risk Buffer</span>
            </span>
            <span className="px-2 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] font-mono font-bold tabular-nums">
              {state.contingencyBufferPercent}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            step={5}
            value={state.contingencyBufferPercent}
            onChange={(e) => onChange({ contingencyBufferPercent: Number(e.target.value) })}
            className="w-full accent-[#082A1C] cursor-pointer"
          />
          <p className="text-xs sm:text-sm text-[#4B5862] leading-relaxed">
            Safeguards against scope expansion, unexpected technical debt, third-party API deprecations, and integration bottlenecks.
          </p>
        </div>

        {/* Agency Margin */}
        <div className="bg-white p-6 rounded-2xl border border-[#DDE3E7] shadow-sm space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#082A1C] flex items-center space-x-1.5">
              <Percent className="w-4 h-4 text-[#082A1C]" />
              <span>Management Overhead & Quality Assurance Margin</span>
            </span>
            <span className="px-2 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] font-mono font-bold tabular-nums">
              {state.profitMarginPercent}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={35}
            step={5}
            value={state.profitMarginPercent}
            onChange={(e) => onChange({ profitMarginPercent: Number(e.target.value) })}
            className="w-full accent-[#082A1C] cursor-pointer"
          />
          <p className="text-xs sm:text-sm text-[#4B5862] leading-relaxed">
            Covers dedicated project management overhead, automated CI/CD tooling, architecture governance, and SLA maintenance reserves.
          </p>
        </div>
      </div>
    </div>
  );
};
