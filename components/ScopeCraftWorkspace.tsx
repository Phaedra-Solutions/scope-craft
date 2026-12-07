'use client';

import React, { useState, useMemo, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { Header, ViewMode } from '@/components/Header';
import { CombinedStudio } from '@/components/CombinedStudio';
import { GuidedScopingWizard } from '@/components/GuidedScopingWizard';
import { LiveEstimateSidebar } from '@/components/LiveEstimateSidebar';
import { Footer } from '@/components/Footer';

import { ProjectState, CurrencyConfig, LeadProfile } from '@/types/estimator';
import { CURRENCIES } from '@/lib/estimator-data';
import { calculateEstimate, generateRecommendedTeam } from '@/lib/estimator-engine';
import { smoothScrollToTop } from '@/lib/scroll-utils';
import { motion, AnimatePresence } from 'motion/react';
import { Clock, FileText, CalendarCheck } from 'lucide-react';
import Swal from 'sweetalert2';

const ProjectCostCalculator = dynamic(
  () => import('@/components/ProjectCostCalculator').then((m) => m.ProjectCostCalculator),
  { ssr: false }
);
const TeamCostCalculator = dynamic(
  () => import('@/components/TeamCostCalculator').then((m) => m.TeamCostCalculator),
  { ssr: false }
);
const ScenarioComparison = dynamic(
  () => import('@/components/ScenarioComparison').then((m) => m.ScenarioComparison),
  { ssr: false }
);
const PresetSelectorModal = dynamic(
  () => import('@/components/PresetSelectorModal').then((m) => m.PresetSelectorModal),
  { ssr: false }
);
const ProposalExportModal = dynamic(
  () => import('@/components/ProposalExportModal').then((m) => m.ProposalExportModal),
  { ssr: false }
);
const BookingConsultationModal = dynamic(
  () => import('@/components/BookingConsultationModal').then((m) => m.BookingConsultationModal),
  { ssr: false }
);

const storageListeners = new Set<() => void>();

function subscribeStorage(callback: () => void) {
  storageListeners.add(callback);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', callback);
  }
  return () => {
    storageListeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', callback);
    }
  };
}

let cachedRawUnlocked: string | null = null;
let cachedUnlockedBool: boolean = false;
let cachedRawProfile: string | null = null;
let cachedProfileObj: LeadProfile | null = null;

function notifyStorageListeners() {
  cachedRawUnlocked = null;
  cachedUnlockedBool = false;
  cachedRawProfile = null;
  cachedProfileObj = null;
  storageListeners.forEach((cb) => cb());
}

function getStoredLeadUnlockedSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem('scopecraft_unlocked_lead') || localStorage.getItem('phaedra_unlocked_lead');
    if (raw === cachedRawUnlocked) {
      return cachedUnlockedBool;
    }
    cachedRawUnlocked = raw;
    cachedUnlockedBool = raw === 'true';
    return cachedUnlockedBool;
  } catch {
    return false;
  }
}

function useStoredLeadUnlocked(): boolean {
  return useSyncExternalStore(
    subscribeStorage,
    getStoredLeadUnlockedSnapshot,
    () => false
  );
}

function getStoredLeadProfileSnapshot(): LeadProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('scopecraft_lead_profile') || localStorage.getItem('phaedra_lead_profile');
    if (raw === cachedRawProfile) {
      return cachedProfileObj;
    }
    cachedRawProfile = raw;
    cachedProfileObj = raw ? (JSON.parse(raw) as LeadProfile) : null;
    return cachedProfileObj;
  } catch {
    return null;
  }
}

function useStoredLeadProfile(): LeadProfile | null {
  return useSyncExternalStore(
    subscribeStorage,
    getStoredLeadProfileSnapshot,
    () => null
  );
}

const INITIAL_PROJECT_STATE: ProjectState = {
  projectName: '',
  clientName: '',
  targetTimelineWeeks: 12,
  platforms: [],
  complexity: 'standard',
  designLevel: 'standard_ui',
  qaLevel: 'standard',
  maintenancePeriod: '3_months',
  selectedFeatureIds: [],
  regionId: 'phaedra',
  team: [],
  contingencyBufferPercent: 15,
  profitMarginPercent: 10,
  customParams: [],
  selectedSaaSAddons: [],
  engagementModel: 'dedicated_team'
};

interface ScopeCraftWorkspaceProps {
  seoContent?: React.ReactNode;
}

export const ScopeCraftWorkspace: React.FC<ScopeCraftWorkspaceProps> = ({ seoContent }) => {
  const storedUnlocked = useStoredLeadUnlocked();
  const storedLead = useStoredLeadProfile();

  const [isStudioUnlocked, setIsStudioUnlocked] = useState(false);
  const [isWizardViewActive, setIsWizardViewActive] = useState(false);
  const [activeLead, setActiveLead] = useState<LeadProfile | null>(null);

  const effectiveUnlocked = (isStudioUnlocked || storedUnlocked) && !isWizardViewActive;
  const effectiveLead = activeLead || storedLead;

  const [projectState, setProjectState] = useState<ProjectState>(() => {
    return INITIAL_PROJECT_STATE;
  });
  const [viewMode, setViewMode] = useState<ViewMode>('combined');
  const [currency, setCurrency] = useState<CurrencyConfig>(CURRENCIES[0]);
  const [resetCounter, setResetCounter] = useState(0);
  const [activePresetTitle, setActivePresetTitle] = useState<string | null>(null);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Modals
  const [isPresetModalOpen, setIsPresetModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

  const handleUpdateProjectState = (updated: Partial<ProjectState>) => {
    setProjectState((prev) => ({ ...prev, ...updated }));
  };

  const handleReset = async () => {
    const result = await Swal.fire({
      title: 'Reset & Start Fresh?',
      text: 'This destructive action will clear all calculations, selections, session data, and local storage so you can calculate from the start.',
      icon: 'warning',
      iconColor: '#d97706',
      showCancelButton: true,
      confirmButtonText: 'Yes, Reset Everything',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      focusCancel: true,
      buttonsStyling: false,
      customClass: {
        container: 'lb-swal-backdrop',
        popup: 'lb-swal-popup',
        icon: '!border-amber-200 !bg-amber-50/80',
        title: '!font-sans !text-xl !font-bold !text-[#082A1C] lb-heading !pt-1',
        htmlContainer: '!font-sans !text-xs sm:!text-sm !text-[#64707A] !leading-relaxed',
        actions: '!w-full !flex !items-center !justify-center !gap-3 !pt-5 !mt-5 !border-t !border-[#DDE3E7]',
        confirmButton: 'px-5 py-2.5 rounded-xl font-bold text-xs lb-btn-primary shadow-sm active:scale-[0.98] cursor-pointer',
        cancelButton: 'px-5 py-2.5 rounded-xl font-semibold text-xs text-[#082A1C] bg-[#F4F7F9] hover:bg-[#DDE3E7]/70 border border-[#DDE3E7] transition-all duration-200 active:scale-[0.98] cursor-pointer'
      }
    });

    if (!result.isConfirmed) return;

    try {
      localStorage.clear();
    } catch {
      // ignore storage quota/access errors
    }
    try {
      sessionStorage.clear();
    } catch {
      // ignore storage quota/access errors
    }

    notifyStorageListeners();
    setIsStudioUnlocked(false);
    setIsWizardViewActive(false);
    setActiveLead(null);
    setActivePresetTitle(null);
    setWizardStep(1);
    setProjectState({
      ...INITIAL_PROJECT_STATE,
      platforms: [],
      selectedFeatureIds: [],
      team: [],
      selectedSaaSAddons: [],
      customParams: []
    });
    setViewMode('combined');
    setCurrency(CURRENCIES[0]);
    setIsPresetModalOpen(false);
    setIsExportModalOpen(false);
    setIsBookingModalOpen(false);
    setResetCounter((prev) => prev + 1);

    void Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: 'Workspace & storage cleared',
      showConfirmButton: false,
      timer: 2200,
      timerProgressBar: true,
      iconColor: '#cdff8c',
      customClass: {
        popup: 'lb-swal-toast'
      }
    });
  };

  const handleClearPreset = () => {
    setActivePresetTitle(null);
    setProjectState({
      ...INITIAL_PROJECT_STATE,
      platforms: [],
      selectedFeatureIds: [],
      team: [],
      selectedSaaSAddons: [],
      customParams: []
    });
  };

  const handleSelectPreset = (presetState: Partial<ProjectState>, presetTitle?: string) => {
    const fullState: ProjectState = {
      ...INITIAL_PROJECT_STATE,
      ...presetState,
      team: presetState.team || generateRecommendedTeam(
        presetState.selectedFeatureIds || ['auth_basic'],
        presetState.platforms || ['web'],
        presetState.complexity || 'standard',
        presetState.designLevel || 'standard_ui'
      )
    };
    setProjectState(fullState);
    setActivePresetTitle(presetTitle || presetState.projectName || 'Industry Preset');
    if (!effectiveUnlocked && wizardStep === 1) {
      setWizardStep(2);
      smoothScrollToTop();
    }
  };

  const estimate = useMemo(() => {
    return calculateEstimate(projectState);
  }, [projectState]);

  const convertedGrandTotal = Math.round(estimate.grandTotalCost * currency.exchangeRate);
  const convertedMonthlyBurn = Math.round(estimate.teamMonthlyBurnRate * currency.exchangeRate);

  return (
    <div className="min-h-screen bg-white text-[#082A1C] font-sans flex flex-col lg:flex-row">
      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-0">
        <Header
          viewMode={viewMode}
          setViewMode={setViewMode}
          regionId={projectState.regionId}
          setRegionId={(regionId) => handleUpdateProjectState({ regionId })}
          currency={currency}
          setCurrency={setCurrency}
          onOpenExportModal={() => setIsExportModalOpen(true)}
          onReset={handleReset}
          projectName={projectState.projectName}
          onChangeProjectName={(projectName) => handleUpdateProjectState({ projectName })}
          onOpenWizard={effectiveUnlocked ? () => {
            setIsWizardViewActive(true);
            setIsStudioUnlocked(false);
            smoothScrollToTop();
          } : undefined}
          leadProfile={effectiveLead}
          showStudioTabs={effectiveUnlocked}
        />

        <main className="flex-1">
          {!effectiveUnlocked ? (
            <div className="pt-4">
              <GuidedScopingWizard
                key={resetCounter}
                initialState={projectState}
                onStateChange={handleUpdateProjectState}
                onOpenPresetModal={() => setIsPresetModalOpen(true)}
                onOpenBookingModal={() => setIsBookingModalOpen(true)}
                activePresetTitle={activePresetTitle}
                onClearPreset={handleClearPreset}
                currentStep={wizardStep}
                onStepChange={setWizardStep}
                onComplete={(lead, updatedState) => {
                  setActiveLead(lead);
                  setProjectState(updatedState);
                  setIsWizardViewActive(false);
                  setIsStudioUnlocked(true);
                  smoothScrollToTop();
                }}
                currencySymbol={currency.symbol}
                exchangeRate={currency.exchangeRate}
              />
            </div>
          ) : (
            <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
              <div className="mb-5">
                <h1 className="text-xl sm:text-2xl font-bold text-[#082A1C] lb-heading">
                  {projectState.projectName
                    ? `${projectState.projectName} – Cost & Team Studio`
                    : 'Software Cost & Team Estimator Studio'}
                </h1>
                <p className="text-xs text-[#64707A] mt-0.5">
                  Configure technical scope parameters, squad composition, regional rates, and delivery scenarios.
                </p>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={viewMode}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
                >
                  {viewMode === 'parameters' && (
                    <ProjectCostCalculator
                      state={projectState}
                      onChange={handleUpdateProjectState}
                      currencySymbol={currency.symbol}
                      exchangeRate={currency.exchangeRate}
                    />
                  )}

                  {viewMode === 'team' && (
                    <TeamCostCalculator
                      state={projectState}
                      onChange={handleUpdateProjectState}
                      currencySymbol={currency.symbol}
                      exchangeRate={currency.exchangeRate}
                    />
                  )}

                  {viewMode === 'combined' && (
                    <CombinedStudio
                      state={projectState}
                      estimate={estimate}
                      onChange={handleUpdateProjectState}
                      currencySymbol={currency.symbol}
                      exchangeRate={currency.exchangeRate}
                      onOpenExportModal={() => setIsExportModalOpen(true)}
                      onOpenBookingModal={() => setIsBookingModalOpen(true)}
                    />
                  )}

                  {viewMode === 'comparison' && (
                    <ScenarioComparison
                      currentState={projectState}
                      onLoadState={setProjectState}
                      currencySymbol={currency.symbol}
                      exchangeRate={currency.exchangeRate}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}

          {seoContent}
        </main>

        <Footer />
      </div>

      {/* Desktop Live Estimate Sidebar */}
      <LiveEstimateSidebar
        state={projectState}
        estimate={estimate}
        currencySymbol={currency.symbol}
        exchangeRate={currency.exchangeRate}
        isUnlocked={effectiveUnlocked}
        onOpenExportModal={() => setIsExportModalOpen(true)}
        onOpenPresetModal={() => setIsPresetModalOpen(true)}
        onOpenBookingModal={() => setIsBookingModalOpen(true)}
      />

      {/* Mobile Sticky Bottom Estimate Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#082A1C]/95 backdrop-blur-md border-t border-[#1A4332] shadow-2xl py-3 px-4 text-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center space-x-4">
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#94A3B8] block">
                {effectiveUnlocked ? 'Total Est. Cost' : 'Investment'}
              </span>
              <span className="text-lg sm:text-xl font-bold text-[#CDFF8C] tracking-tight tabular-nums">
                {effectiveUnlocked
                  ? `${currency.symbol}${convertedGrandTotal.toLocaleString()}`
                  : 'Locked · Step 5'}
              </span>
            </div>

            <div className="hidden sm:block border-l border-[#1A4332] pl-3">
              <span className="text-[10px] uppercase font-semibold text-[#94A3B8] block">Timeline</span>
              <span className="text-xs font-semibold text-white flex items-center space-x-1 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#CDFF8C]" />
                <span>{estimate.estimatedTimelineWeeks}w ({estimate.totalHours}h)</span>
              </span>
            </div>

            {effectiveUnlocked && (
              <div className="hidden md:block border-l border-[#1A4332] pl-3">
                <span className="text-[10px] uppercase font-semibold text-[#94A3B8] block">Monthly Burn</span>
                <span className="text-xs font-semibold text-[#CDFF8C] tabular-nums">
                  {currency.symbol}{convertedMonthlyBurn.toLocaleString()}/mo
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setIsBookingModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold lb-btn-lime active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Book Call</span>
            </button>
            {effectiveUnlocked && (
              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-[#0F3827] border border-[#1E4F3A] active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5 text-[#CDFF8C]" />
                <span>SOW</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {isPresetModalOpen && (
        <PresetSelectorModal
          isOpen={isPresetModalOpen}
          onClose={() => setIsPresetModalOpen(false)}
          onSelectPreset={handleSelectPreset}
        />
      )}

      {isBookingModalOpen && (
        <BookingConsultationModal
          isOpen={isBookingModalOpen}
          onClose={() => setIsBookingModalOpen(false)}
          state={projectState}
          estimate={estimate}
          currencySymbol={currency.symbol}
          exchangeRate={currency.exchangeRate}
          isUnlocked={effectiveUnlocked}
        />
      )}

      {effectiveUnlocked && isExportModalOpen && (
        <ProposalExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          state={projectState}
          estimate={estimate}
          currencySymbol={currency.symbol}
          exchangeRate={currency.exchangeRate}
          leadProfile={effectiveLead}
        />
      )}
    </div>
  );
};
