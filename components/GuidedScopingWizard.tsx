'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'motion/react';
import {
  ProjectState,
  ProjectPlatform,
  ComplexityLevel,
  DesignLevel,
  LeadProfile,
  EstimateResult
} from '@/types/estimator';
import { FEATURE_CATALOG, SAAS_ADDONS, REGIONS, TEAM_ROLES } from '@/lib/estimator-data';
import { calculateEstimate, generateRecommendedTeam } from '@/lib/estimator-engine';
import { sendLeadToGHL } from '@/lib/ghl-sync';
import { CountryCode } from 'libphonenumber-js/max';
import { PrivacyPolicyModal } from '@/components/PrivacyPolicyModal';
import { PhoneInputField } from '@/components/PhoneInputField';
import {
  validateAndFormatE164,
  detectGeoCountryFromBrowser,
  detectUserPhoneCountry
} from '@/lib/phone-utils';
import { smoothScrollToTop } from '@/lib/scroll-utils';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Unlock,
  ShieldCheck,
  Globe2,
  Users,
  Code2,
  Smartphone,
  Laptop,
  Layers,
  Building2,
  Mail,
  User,
  Briefcase,
  DollarSign,
  Plus,
  Minus,
  Check,
  BookmarkPlus,
  Compass,
  FileText,
  Rocket,
  ExternalLink,
  Sliders,
  RotateCcw,
  Zap,
  TrendingDown,
  AlertTriangle,
  CalendarCheck,
  ChevronDown
} from 'lucide-react';

interface GuidedScopingWizardProps {
  initialState: ProjectState;
  onComplete: (lead: LeadProfile, updatedState: ProjectState) => void;
  onStateChange?: (updated: Partial<ProjectState>) => void;
  onOpenPresetModal?: () => void;
  onOpenBookingModal?: () => void;
  activePresetTitle?: string | null;
  onClearPreset?: () => void;
  currentStep?: 1 | 2 | 3 | 4 | 5;
  onStepChange?: (step: 1 | 2 | 3 | 4 | 5) => void;
  currencySymbol: string;
  exchangeRate: number;
}

export const GuidedScopingWizard: React.FC<GuidedScopingWizardProps> = ({
  initialState,
  onComplete,
  onStateChange,
  onOpenPresetModal,
  onOpenBookingModal,
  activePresetTitle = null,
  onClearPreset,
  currentStep: controlledStep,
  onStepChange,
  currencySymbol,
  exchangeRate
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [internalStep, setInternalStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const currentStep = controlledStep ?? internalStep;
  const updateStep = onStepChange ?? setInternalStep;

  const setCurrentStep = (step: 1 | 2 | 3 | 4 | 5) => {
    updateStep(step);
    smoothScrollToTop();
  };

  const [internalState, setInternalState] = useState<ProjectState>(initialState);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const state = onStateChange ? initialState : internalState;

  // Lead Form State
  const [leadForm, setLeadForm] = useState<{
    fullName: string;
    email: string;
    phoneCountry: CountryCode;
    phone: string;
    company: string;
    role: string;
    budgetRange: string;
    wantsOptionalPaidReview: boolean;
    consentGiven: boolean;
  }>({
    fullName: '',
    email: '',
    phoneCountry: 'US',
    phone: '',
    company: '',
    role: '',
    budgetRange: '',
    wantsOptionalPaidReview: false,
    consentGiven: false
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const hasManualPhoneCountryRef = useRef(false);

  // Auto-select visitor's phone country flag from geolocation on mount
  useEffect(() => {
    let cancelled = false;
    const immediateGeo = detectGeoCountryFromBrowser();
    if (!hasManualPhoneCountryRef.current && immediateGeo && immediateGeo !== 'US') {
      setLeadForm((prev) =>
        hasManualPhoneCountryRef.current ? prev : { ...prev, phoneCountry: immediateGeo }
      );
    }

    detectUserPhoneCountry().then((detectedCountry) => {
      if (!cancelled && !hasManualPhoneCountryRef.current) {
        setLeadForm((prev) =>
          hasManualPhoneCountryRef.current ? prev : { ...prev, phoneCountry: detectedCountry }
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Helper to update wizard project state
  const updateState = (updates: Partial<ProjectState>) => {
    if (onStateChange) {
      onStateChange(updates);
    } else {
      setInternalState((prev) => ({ ...prev, ...updates }));
    }
  };

  // Toggle platform selection
  const handleTogglePlatform = (platform: ProjectPlatform) => {
    const current = [...state.platforms];
    const exists = current.includes(platform);
    const updated = exists
      ? current.filter((p) => p !== platform)
      : [...current, platform];
    const shouldGenerateTeam = state.selectedFeatureIds.length > 0 || state.team.length > 0;
    const recTeam = shouldGenerateTeam
      ? generateRecommendedTeam(state.selectedFeatureIds, updated, state.complexity, state.designLevel)
      : [];
    updateState({ platforms: updated, team: recTeam });
  };

  // Toggle feature selection
  const handleToggleFeature = (featureId: string) => {
    const current = [...state.selectedFeatureIds];
    const exists = current.includes(featureId);
    const updated = exists ? current.filter((id) => id !== featureId) : [...current, featureId];
    const recTeam =
      updated.length > 0
        ? generateRecommendedTeam(updated, state.platforms, state.complexity, state.designLevel)
        : [];
    updateState({ selectedFeatureIds: updated, team: recTeam });
  };

  // Toggle SaaS add-on selection
  const handleToggleSaaS = (addonId: string) => {
    const current = [...state.selectedSaaSAddons];
    const exists = current.includes(addonId);
    const updated = exists ? current.filter((id) => id !== addonId) : [...current, addonId];
    updateState({ selectedSaaSAddons: updated });
  };

  // Adjust role count in Step 3
  const handleUpdateRoleCount = (roleId: string, delta: number) => {
    const currentTeam = [...state.team];
    const itemIndex = currentTeam.findIndex((m) => m.roleId === roleId);
    if (itemIndex > -1) {
      const newCount = Math.max(0, currentTeam[itemIndex].count + delta);
      if (newCount === 0) {
        currentTeam.splice(itemIndex, 1);
      } else {
        currentTeam[itemIndex] = { ...currentTeam[itemIndex], count: newCount };
      }
    } else if (delta > 0) {
      currentTeam.push({
        id: `team_${roleId}_${currentTeam.length + 1}`,
        roleId,
        count: 1,
        experienceLevel: 'senior',
        engagement: 'fulltime'
      });
    }
    updateState({ team: currentTeam });
  };

  // Validate Step 5 Lead Form & Required Scope Selections
  const validateForm = () => {
    const errors: Record<string, string> = {};

    const missingParts: string[] = [];
    if (state.platforms.length === 0) missingParts.push('target platform');
    if (state.selectedFeatureIds.length === 0) missingParts.push('feature module');
    if (state.team.reduce((sum, m) => sum + m.count, 0) === 0) missingParts.push('engineering role');

    if (missingParts.length > 0) {
      errors.scope = `Please select at least one ${missingParts.join(', ')} before unlocking your scope breakdown and estimate.`;
    }

    if (!leadForm.fullName.trim()) errors.fullName = 'Full Name is required';
    if (!leadForm.email.trim()) {
      errors.email = 'Work Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadForm.email.trim())) {
      errors.email = 'Please enter a valid business email address';
    }

    const phoneValidation = validateAndFormatE164(leadForm.phone, leadForm.phoneCountry);
    if (!phoneValidation.isValid) {
      errors.phone = phoneValidation.errorMessage || 'Please enter a valid international E.164 phone number';
    }

    if (!leadForm.company.trim()) errors.company = 'Company name is required';
    if (!leadForm.role.trim()) errors.role = 'Please select your primary role';
    if (!leadForm.budgetRange.trim()) errors.budgetRange = 'Please select your planned budget range';
    if (!leadForm.consentGiven) {
      errors.consent = 'Please confirm consent to proceed with your estimate';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle final Step 4 submission
  const handleSubmitLeadAndReveal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const phoneValidation = validateAndFormatE164(leadForm.phone, leadForm.phoneCountry);
    if (!phoneValidation.isValid || !phoneValidation.e164) return;

    setIsSubmitting(true);
    setSubmitError(null);

    const leadProfile: LeadProfile = {
      fullName: leadForm.fullName.trim(),
      email: leadForm.email.trim().toLowerCase(),
      phone: phoneValidation.e164,
      company: leadForm.company.trim(),
      role: leadForm.role,
      budgetRange: leadForm.budgetRange,
      marketingConsent: leadForm.consentGiven,
      privacyAccepted: true,
      submittedAt: new Date().toISOString(),
      wantsOptionalPaidReview: leadForm.wantsOptionalPaidReview
    };

    const updatedState: ProjectState = {
      ...state,
      clientName: leadForm.company.trim(),
      projectName: state.projectName || `${leadForm.company.trim()} Platform`
    };

    const estimate: EstimateResult = calculateEstimate(updatedState);

    try {
      await sendLeadToGHL(leadProfile, updatedState, estimate, 'lead_created', 'guided_wizard_reveal');
      try {
        localStorage.setItem('scopecraft_lead_profile', JSON.stringify(leadProfile));
        localStorage.setItem('scopecraft_unlocked_lead', 'true');
      } catch {
        // storage quota fallback
      }
      onComplete(leadProfile, updatedState);
    } catch (err) {
      console.error('Lead submission failed:', err);
      setSubmitError('Unable to sync with CRM. Your calculation will still unlock now.');
      onComplete(leadProfile, updatedState);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredFeatures = FEATURE_CATALOG.filter((f) => {
    if (activeCategory === 'all') return true;
    return f.category === activeCategory;
  });

  const categories = [
    { id: 'all', name: 'All Modules' },
    { id: 'auth', name: 'Auth & Access' },
    { id: 'monetization', name: 'Payments & Billing' },
    { id: 'ai_ml', name: 'AI & Intelligence' },
    { id: 'communication', name: 'Real-Time & Chat' },
    { id: 'content_cms', name: 'CMS & Content' },
    { id: 'analytics_data', name: 'Data & Analytics' },
    { id: 'security_compliance', name: 'Security & SLA' }
  ];

  const activeRegion = REGIONS.find((r) => r.id === state.regionId) || REGIONS[0];

  const totalHeadcount = state.team.reduce((acc, m) => acc + m.count, 0);
  const missingScopeItems: { label: string; step: 2 | 3 | 4; stepLabel: string }[] = [];
  if (state.platforms.length === 0) {
    missingScopeItems.push({ label: 'Target Platform', step: 2, stepLabel: 'Select Platform (Step 2)' });
  }
  if (state.selectedFeatureIds.length === 0) {
    missingScopeItems.push({ label: 'Feature Module', step: 3, stepLabel: 'Select Modules (Step 3)' });
  }
  if (totalHeadcount === 0) {
    missingScopeItems.push({ label: 'Engineering Role', step: 4, stepLabel: 'Select Roles (Step 4)' });
  }
  const isScopeReady = missingScopeItems.length === 0;

  return (
    <div className="max-w-5xl mx-auto py-6 px-4 sm:px-6">
      {/* Top Wizard Banner & Flat Minimalist Multi-Step Navigation */}
      <div className="bg-white border border-[#DDE3E7] rounded-2xl p-6 sm:p-8 shadow-sm mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#DDE3E7]">
          <div>
            <div className="inline-flex items-center space-x-1.5 text-xs font-bold px-2.5 py-1 rounded-md bg-[#CDFF8C] text-[#082A1C] mb-2.5">
              <Sparkles className="w-3.5 h-3.5 text-[#082A1C]" />
              <span>ScopeCraft Precision Scoping</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#082A1C] lb-heading">
              Software Cost & Team Estimator
            </h1>
            <p className="text-sm sm:text-base text-[#4B5862] mt-1 leading-relaxed">
              Configure your architecture, modules, and engineering squad to compute transparent project costs.
            </p>
          </div>

          <div className="flex items-center space-x-2 self-start sm:self-auto">
            <span className="text-xs font-mono font-semibold px-3 py-1.5 rounded-lg bg-[#F4F7F9] text-[#082A1C] border border-[#DDE3E7] tabular-nums">
              Step {currentStep} of 5
            </span>
          </div>
        </div>

        {/* Rule 1: Multi-Step Navigation (Flat Minimalism) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 pt-6">
          {[
            { step: 1, label: '01. Overview', desc: 'How ScopeCraft Helps' },
            { step: 2, label: '02. Foundations', desc: 'Platforms & Scale' },
            { step: 3, label: '03. Modules', desc: 'Core Functionality' },
            { step: 4, label: '04. Team & Rates', desc: 'Squad & Benchmarks' },
            { step: 5, label: '05. Unlock SOW', desc: 'Full Calculation' }
          ].map((item) => {
            const isPassed = currentStep > item.step;
            const isCurrent = currentStep === item.step;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => {
                  if (item.step < currentStep || isPassed) {
                    setCurrentStep(item.step as 1 | 2 | 3 | 4 | 5);
                  }
                }}
                disabled={item.step > currentStep}
                className={`text-left pb-3 pt-1 border-b-2 transition-all duration-200 ${
                  isCurrent
                    ? 'border-[#082A1C] text-[#082A1C]'
                    : isPassed
                    ? 'border-[#144731] text-[#082A1C] hover:text-[#144731] cursor-pointer active:scale-[0.98]'
                    : 'border-[#DDE3E7] text-[#4B5862] cursor-not-allowed opacity-70'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`text-xs font-bold tracking-tight ${
                      isCurrent || isPassed ? 'text-[#082A1C]' : 'text-[#4B5862]'
                    }`}
                  >
                    {item.label}
                  </span>
                  {isPassed && (
                    <span className="w-4 h-4 rounded-full bg-[#CDFF8C] text-[#082A1C] flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className={`text-xs leading-snug ${isCurrent ? 'text-[#082A1C]/85' : 'text-[#4B5862]'}`}>
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1: Primary Focal Action Section + Overview & Value Proposition */}
      {currentStep === 1 && (
        <>
          {/* Standalone First-Attention Section: Start Crafting Your Scope Here */}
          <motion.section
            key="wizard-step-1-start-scoping"
            aria-labelledby="start-scoping-heading"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden rounded-2xl bg-[#082A1C] text-white border border-[#1E4F3A] p-6 sm:p-8 shadow-lg mb-6 space-y-6"
          >
            {/* Animated Electric-Lime Top Accent Strip */}
            {!shouldReduceMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="absolute top-0 left-0 right-0 h-1 origin-left bg-gradient-to-r from-[#CDFF8C] via-[#A3E635] to-[#1E4F3A]"
              />
            )}

            {/* Header Row */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pt-0.5">
              <div className="max-w-2xl">
                <div className="inline-flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#CDFF8C] mb-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#CDFF8C] flex-shrink-0" />
                  <span>Start Crafting Your Scope Here</span>
                </div>
                <h2
                  id="start-scoping-heading"
                  className="text-xl sm:text-2xl font-bold text-white lb-heading text-balance"
                >
                  Choose How You Would Like to Begin
                </h2>
                <p className="text-sm sm:text-base text-[#CBD5E1] mt-1.5 leading-relaxed">
                  Begin building your custom software blueprint right here—pick an industry preset for instant, benchmarked platforms, modules, and squad sizing, or configure from scratch.
                </p>
              </div>

              <motion.span
                animate={
                  shouldReduceMotion || activePresetTitle
                    ? undefined
                    : { boxShadow: ['0 0 0 0 rgba(205,255,140,0.08)', '0 0 0 6px rgba(205,255,140,0.22)', '0 0 0 0 rgba(205,255,140,0.08)'] }
                }
                transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
                className={`inline-flex items-center space-x-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border whitespace-nowrap shrink-0 self-start max-w-full ${
                  activePresetTitle
                    ? 'bg-[#CDFF8C] text-[#082A1C] border-[#CDFF8C]'
                    : 'bg-[#0F3827] text-[#CDFF8C] border-[#1E4F3A]'
                }`}
              >
                {activePresetTitle ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#082A1C] flex-shrink-0" />
                    <span className="truncate max-w-[220px] sm:max-w-[260px]">
                      Selected: {activePresetTitle} · Next: Step 2
                    </span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 text-[#CDFF8C] flex-shrink-0" />
                    <span>Fastest Start · Pre-fills Scope &amp; Squad</span>
                  </>
                )}
              </motion.span>
            </div>

            {/* Asymmetric Choice Grid: Option 1 Focal White Card + Option 2 Subdued Dark Card */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
              {/* Option 1 (Default / Recommended): Select an Industry Preset */}
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                whileHover={
                  shouldReduceMotion
                    ? undefined
                    : { y: -3, boxShadow: '0 18px 34px -12px rgba(0, 0, 0, 0.45)' }
                }
                className="md:col-span-7 p-5 sm:p-6 rounded-xl border-2 border-[#CDFF8C] bg-white text-[#082A1C] shadow-md flex flex-col justify-between space-y-5 transition-colors duration-200"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center space-x-2.5">
                      <div className="p-2 rounded-lg bg-[#082A1C] text-[#CDFF8C] flex-shrink-0">
                        <BookmarkPlus className="w-4 h-4" />
                      </div>
                      <h3 className="text-base font-bold text-[#082A1C]">
                        Option 1: Select an Industry Preset
                      </h3>
                    </div>
                    <span className="inline-flex items-center space-x-1 text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-[#CDFF8C] text-[#082A1C] whitespace-nowrap shrink-0">
                      <Sparkles className="w-3 h-3" />
                      <span>{activePresetTitle ? 'Active Preset' : 'Recommended'}</span>
                    </span>
                  </div>
                  <p className="text-sm text-[#4B5862] leading-relaxed">
                    {activePresetTitle
                      ? `Loaded with "${activePresetTitle}". Continue to Step 2 to customize any platforms, modules, or team roles, or switch templates anytime.`
                      : 'Get an instant head start with proven templates (SaaS, Mobile, AI, FinTech, or E-Commerce) that pre-populate platforms, modules, and engineering roles—fully editable next.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {activePresetTitle ? (
                    <>
                      <motion.button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                        className="group relative overflow-hidden inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold lb-btn-primary shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {!shouldReduceMotion && (
                          <motion.span
                            aria-hidden="true"
                            initial={{ x: '-120%' }}
                            animate={{ x: '220%' }}
                            transition={{
                              repeat: Infinity,
                              repeatDelay: 3.2,
                              duration: 1.1,
                              ease: 'easeInOut'
                            }}
                            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#CDFF8C]/25 to-transparent"
                          />
                        )}
                        <span>Continue with Preset (Step 2)</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 flex-shrink-0" />
                      </motion.button>
                      {onOpenPresetModal && (
                        <button
                          type="button"
                          onClick={onOpenPresetModal}
                          className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#082A1C] bg-white hover:bg-[#F4F7F9] border border-[#DDE3E7] hover:border-[#082A1C] transition-all duration-200 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <span>Change Preset</span>
                        </button>
                      )}
                      {onClearPreset && (
                        <button
                          type="button"
                          onClick={onClearPreset}
                          className="inline-flex items-center space-x-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#4B5862] hover:text-[#082A1C] bg-white border border-[#DDE3E7] transition-all duration-200 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>
                      )}
                    </>
                  ) : (
                    onOpenPresetModal && (
                      <motion.button
                        type="button"
                        onClick={onOpenPresetModal}
                        whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                        className="group relative overflow-hidden w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3 rounded-xl text-xs sm:text-sm font-bold lb-btn-primary shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {!shouldReduceMotion && (
                          <motion.span
                            aria-hidden="true"
                            initial={{ x: '-120%' }}
                            animate={{ x: '220%' }}
                            transition={{
                              repeat: Infinity,
                              repeatDelay: 3.2,
                              duration: 1.1,
                              ease: 'easeInOut'
                            }}
                            className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#CDFF8C]/25 to-transparent"
                          />
                        )}
                        <BookmarkPlus className="w-4 h-4 flex-shrink-0" />
                        <span>Select Industry Preset</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 flex-shrink-0" />
                      </motion.button>
                    )
                  )}
                </div>
              </motion.div>

              {/* Option 2 (Optional): Custom Configuration */}
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                className="md:col-span-5 p-5 sm:p-6 rounded-xl border border-[#1E4F3A] bg-[#0F3827] hover:border-[#CDFF8C]/50 text-white flex flex-col justify-between space-y-5 transition-colors duration-200"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center space-x-2">
                      <div className="p-2 rounded-lg bg-[#082A1C] border border-[#1E4F3A] text-[#CDFF8C] flex-shrink-0">
                        <Sliders className="w-4 h-4" />
                      </div>
                      <h3 className="text-base font-bold text-white">
                        Option 2: Custom Configuration
                      </h3>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#CBD5E1] whitespace-nowrap shrink-0">
                      Optional
                    </span>
                  </div>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    Prefer to start from a blank slate? Skip presets and manually configure every platform, module, cloud add-on, and role from zero.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <motion.button
                    type="button"
                    onClick={() => {
                      if (activePresetTitle && onClearPreset) {
                        onClearPreset();
                      }
                      setCurrentStep(2);
                    }}
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.015 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                    className="group w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white hover:text-[#082A1C] bg-[#082A1C] hover:bg-[#CDFF8C] border border-[#2C6149] hover:border-[#CDFF8C] transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{activePresetTitle ? 'Start Custom Instead (Step 2)' : 'Start Custom (Step 2)'}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1 flex-shrink-0" />
                  </motion.button>
                </div>
              </motion.div>
            </div>
          </motion.section>

          {/* Supporting Overview & Value Proposition Section */}
          <motion.section
            key="wizard-step-1-overview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="bg-white border border-[#DDE3E7] rounded-2xl p-6 sm:p-8 shadow-sm space-y-8"
          >
            {/* Supporting Value Proposition Card */}
            <div className="p-6 sm:p-7 rounded-xl bg-[#F4F7F9] border border-[#DDE3E7] text-[#082A1C] space-y-3">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-lg text-xs font-bold text-[#082A1C] bg-[#CDFF8C]">
                <Compass className="w-3.5 h-3.5 text-[#082A1C]" />
                <span>Welcome to ScopeCraft · 3-Minute Interactive Scoping</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#082A1C] lb-heading">
                Scope Smarter, Budget with Confidence, and Launch Faster
              </h2>
              <p className="text-sm sm:text-base text-[#4B5862] leading-relaxed max-w-3xl">
                Turn your software idea into an actionable engineering blueprint before writing a single line of code.
                Walk through four quick configuration steps to benchmark effort hours, align your ideal team structure,
                compare global rate options, and unlock a complete Statement of Work (SOW)—100% complimentary.
              </p>
            </div>

            {/* Visual Estimation Process Walkthrough (First Page Only) */}
            <div>
              <div className="mb-4">
                <h2 className="text-base sm:text-lg font-bold text-[#082A1C] lb-heading">
                  How ScopeCraft Estimates Your Project
                </h2>
                <p className="text-sm text-[#4B5862] mt-1 leading-relaxed">
                  See the four-stage scoping workflow in action—from selecting platforms and modules to regional rate benchmarking and SOW export.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {[
                  {
                    step: '01',
                    title: '01. Platforms & Architecture Scale',
                    caption:
                      'Choose deployment targets (Web, iOS, Android, Desktop) and apply MVP, Standard, or Enterprise complexity multipliers.',
                    gif: '/images/process/step1-platforms-complexity.gif',
                    alt: 'Animated preview of selecting deployment platforms and architecture complexity multipliers in ScopeCraft'
                  },
                  {
                    step: '02',
                    title: '02. Feature Modules & Cloud Stack',
                    caption:
                      'Select pre-benchmarked modules like SSO, billing, and AI workflows alongside recurring cloud infrastructure.',
                    gif: '/images/process/step2-modules-cloud.gif',
                    alt: 'Animated preview of selecting feature modules and cloud SaaS add-ons with live effort hour totals in ScopeCraft'
                  },
                  {
                    step: '03',
                    title: '03. Squad Velocity & 25% Index',
                    caption:
                      'Right-size engineering roles to your target launch window and compare USA, Middle East, and ScopeCraft Squad (75% savings) rates.',
                    gif: '/images/process/step3-squad-benchmarks.gif',
                    alt: 'Animated preview of squad configuration and side-by-side regional cost benchmarking with ScopeCraft 25% Index savings'
                  },
                  {
                    step: '04',
                    title: '04. Gantt Roadmap & SOW Export',
                    caption:
                      'Inspect your five-phase delivery timeline, milestone payment schedule, and export a client-ready PDF or HTML Statement of Work.',
                    gif: '/images/process/step4-gantt-sow.gif',
                    alt: 'Animated preview of the 5-phase Gantt delivery roadmap and PDF Statement of Work export in ScopeCraft'
                  }
                ].map((stage) => (
                  <div
                    key={stage.step}
                    className="rounded-xl bg-[#F4F7F9] border border-[#DDE3E7] overflow-hidden flex flex-col"
                  >
                    <div className="border-b border-[#DDE3E7] bg-[#F4F7F9]">
                      <Image
                        src={stage.gif}
                        alt={stage.alt}
                        width={640}
                        height={400}
                        referrerPolicy="no-referrer"
                        className="w-full h-auto block"
                      />
                    </div>
                    <div className="p-4 bg-white flex-1">
                      <h3 className="text-sm font-bold text-[#082A1C]">{stage.title}</h3>
                      <p className="text-sm text-[#4B5862] leading-relaxed mt-1">{stage.caption}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Customer Pain Points Resolved */}
            <div>
              <div className="mb-4">
                <h2 className="text-base font-bold text-[#082A1C] lb-heading">
                  Key Challenges ScopeCraft Solves for Your Team
                </h2>
                <p className="text-sm text-[#4B5862] mt-1 leading-relaxed">
                  Built for founders, product leaders, and procurement teams tired of guesswork and opaque estimates.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    icon: DollarSign,
                    title: 'Eliminate Unpredictable Vendor Quotes',
                    desc: 'Stop navigating vague agency proposals. Benchmark transparent dev hours, contingency buffers, and regional pricing before signing contracts.'
                  },
                  {
                    icon: Users,
                    title: 'Right-Size Squads & Launch Timelines',
                    desc: 'Prevent understaffing bottlenecks or inflated retainers by aligning specialist headcount and sprint velocity with your target delivery window.'
                  },
                  {
                    icon: Layers,
                    title: 'Surface Hidden Technical & Cloud Scope',
                    desc: 'Account upfront for auth, billing, AI workflows, QA rigor, maintenance retainers, and recurring cloud SaaS infrastructure.'
                  },
                  {
                    icon: FileText,
                    title: 'Accelerate Executive & Stakeholder Sign-Off',
                    desc: 'Skip weeks of manual spreadsheets. Unlock monthly burn schedules, Gantt phase breakdowns, and boardroom-ready PDF/HTML SOW exports.'
                  }
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="p-4 rounded-xl bg-[#F4F7F9] border border-[#DDE3E7] flex items-start space-x-3.5"
                    >
                      <div className="p-2.5 rounded-lg bg-white border border-[#DDE3E7] text-[#082A1C] flex-shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#082A1C]">{item.title}</h3>
                        <p className="text-sm text-[#4B5862] leading-relaxed mt-1">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Optional Architect Upgrade + Phaedra Solutions Build Support */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl bg-[#F4F7F9] border border-[#DDE3E7] space-y-2.5">
                <div className="flex items-center space-x-2">
                  <div className="p-2 rounded-lg bg-[#CDFF8C] text-[#082A1C]">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-bold text-[#082A1C]">
                    Optional Upgrade: Vetted Solutions Architect Plan
                  </h2>
                </div>
                <p className="text-sm text-[#4B5862] leading-relaxed">
                  Calculating and exporting your scope is completely free. Need formal technical due diligence for
                  investors or enterprise stakeholders? You can optionally request a paid review from a{' '}
                  <strong className="text-[#082A1C]">Principal Solutions Architect</strong> to audit your technical
                  stack, refine risk buffers, and deliver a comprehensive milestone-by-milestone project plan.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#F4F7F9] border border-[#DDE3E7] space-y-2.5 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex items-center space-x-2">
                    <div className="p-2 rounded-lg bg-[#082A1C] text-[#CDFF8C]">
                      <Rocket className="w-4 h-4" />
                    </div>
                    <h2 className="text-sm font-bold text-[#082A1C]">
                      Ready to Build? ScopeCraft by Phaedra Solutions Can Help
                    </h2>
                  </div>
                  <p className="text-sm text-[#4B5862] leading-relaxed">
                    Once your roadmap is locked,{' '}
                    <strong className="text-[#082A1C]">ScopeCraft by Phaedra Solutions</strong> can assemble a dedicated
                    senior engineering squad matched to your exact estimate—taking your product seamlessly from technical
                    scoping to full-scale development and launch.
                  </p>
                </div>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  {onOpenBookingModal && (
                    <motion.button
                      type="button"
                      onClick={onOpenBookingModal}
                      whileHover={shouldReduceMotion ? undefined : { y: -1.5, scale: 1.015 }}
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="group relative overflow-hidden inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#082A1C] text-[#CDFF8C] hover:bg-[#0F3827] shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {!shouldReduceMotion && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ x: '-120%' }}
                          animate={{ x: '220%' }}
                          transition={{
                            repeat: Infinity,
                            repeatDelay: 3.5,
                            duration: 1.15,
                            ease: 'easeInOut'
                          }}
                          className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#CDFF8C]/25 to-transparent"
                        />
                      )}
                      <CalendarCheck className="w-3.5 h-3.5 text-[#CDFF8C] flex-shrink-0" />
                      <span>Book Consultation</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#CDFF8C] transition-transform duration-200 group-hover:translate-x-0.5 flex-shrink-0" />
                    </motion.button>
                  )}
                  <a
                    href="https://www.phaedrasolutions.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1.5 text-xs font-bold text-[#082A1C] hover:underline underline-offset-4"
                  >
                    <span>Explore delivery services</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </motion.section>
        </>
      )}

      {/* STEP 2: Foundations & Platforms */}
      {currentStep === 2 && (
        <motion.div
          key="wizard-step-2"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="bg-white border border-[#DDE3E7] rounded-2xl p-6 sm:p-8 shadow-sm space-y-8"
        >
          <div>
            <h2 className="text-xl font-bold text-[#082A1C] lb-heading flex items-center space-x-2">
              <Layers className="w-5 h-5 text-[#082A1C]" />
              <span>Project Foundations & Deployment Platforms</span>
            </h2>
            <p className="text-sm text-[#4B5862] mt-1 leading-relaxed">
              Specify your project identification, target platforms, architecture scale, and design fidelity.
            </p>
          </div>

          {/* Project Title & Quick Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-[#082A1C] mb-1.5">
                Project Title
              </label>
              <input
                type="text"
                value={state.projectName}
                onChange={(e) => updateState({ projectName: e.target.value })}
                placeholder="e.g. Enterprise SaaS Platform"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDE3E7] bg-[#F4F7F9] focus:bg-white text-[#082A1C] placeholder:text-[#5F6C76] text-base sm:text-sm focus:outline-none focus:border-[#082A1C] transition-all duration-200"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs sm:text-sm font-semibold text-[#082A1C]">
                  Industry Scope Presets (Optional)
                </label>
                {activePresetTitle && onClearPreset && (
                  <button
                    type="button"
                    onClick={onClearPreset}
                    className="text-xs font-semibold text-[#4B5862] hover:text-[#082A1C] underline underline-offset-2 cursor-pointer"
                  >
                    Clear to Custom (0)
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenPresetModal}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDE3E7] bg-[#F4F7F9] hover:bg-white hover:border-[#082A1C] text-[#082A1C] text-sm font-medium flex items-center justify-between gap-2 transition-all duration-200 active:scale-[0.98] cursor-pointer text-left"
                title="Load industry presets"
              >
                <span className="flex items-center space-x-2 truncate">
                  <BookmarkPlus className="w-4 h-4 text-[#082A1C] flex-shrink-0" />
                  <span className="truncate">
                    {activePresetTitle ? activePresetTitle : 'No Preset (Custom Scope)'}
                  </span>
                </span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#CDFF8C] text-[#082A1C] flex-shrink-0">
                  {activePresetTitle ? 'Switch' : 'Presets'}
                </span>
              </button>
            </div>
          </div>

          {/* Target Platforms Matrix Cards */}
          <div>
            <label className="block text-xs sm:text-sm font-semibold text-[#082A1C] mb-3">
              Select Target Platforms (Multi-Select)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { id: 'web' as ProjectPlatform, name: 'Web Application', icon: Laptop, desc: 'Responsive SaaS & Cloud Portal' },
                { id: 'ios' as ProjectPlatform, name: 'iOS Native', icon: Smartphone, desc: 'Swift, SwiftUI & Apple App Store' },
                { id: 'android' as ProjectPlatform, name: 'Android Native', icon: Smartphone, desc: 'Kotlin, Jetpack & Google Play' },
                { id: 'cross_platform' as ProjectPlatform, name: 'Cross-Platform Mobile', icon: Code2, desc: 'React Native / Flutter Shared Core' },
                { id: 'desktop' as ProjectPlatform, name: 'Desktop Suite', icon: Laptop, desc: 'Electron / Tauri Native Binary' }
              ].map((p) => {
                const active = state.platforms.includes(p.id);
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleTogglePlatform(p.id)}
                    className={`p-4 rounded-xl text-left flex items-center justify-between gap-3 transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                      active
                        ? 'bg-white border-2 border-[#082A1C] shadow-md shadow-[#082A1C]/5'
                        : 'bg-[#F4F7F9] border-2 border-[#DDE3E7] hover:border-[#4B5862]/60'
                    }`}
                  >
                    <div className="flex items-center space-x-3.5">
                      <div
                        className={`p-2.5 rounded-lg border ${
                          active
                            ? 'bg-[#082A1C] border-[#082A1C] text-[#CDFF8C]'
                            : 'bg-white border-[#DDE3E7] text-[#4B5862]'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-[#082A1C]">{p.name}</div>
                        <div className="text-xs sm:text-sm text-[#4B5862] mt-0.5 leading-snug">{p.desc}</div>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
                        active ? 'bg-[#CDFF8C] border-[#082A1C] text-[#082A1C]' : 'border-[#DDE3E7] bg-white'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Architecture Complexity Matrix Cards */}
          <div className="space-y-6">
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-[#082A1C] mb-3">
                Architecture Complexity
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" role="radiogroup" aria-label="Architecture Complexity">
                {[
                  { id: 'mvp' as ComplexityLevel, title: 'MVP / Fast Prototype', mult: '0.90x', desc: 'Core feature validation, rapid market launch.' },
                  { id: 'standard' as ComplexityLevel, title: 'Production Standard', mult: '1.18x', desc: 'Full multi-tenant architecture, robust API suite.' },
                  { id: 'enterprise' as ComplexityLevel, title: 'Enterprise Scaled', mult: '1.55x', desc: 'High concurrency, compliance, automated QA pipelines.' }
                ].map((tier) => {
                  const active = state.complexity === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => updateState({ complexity: tier.id })}
                      className={`p-4 rounded-xl text-left transition-all duration-200 active:scale-[0.98] cursor-pointer flex items-start justify-between gap-3 ${
                        active
                          ? 'bg-white border-2 border-[#082A1C] shadow-md shadow-[#082A1C]/5'
                          : 'bg-[#F4F7F9] border-2 border-[#DDE3E7] hover:border-[#4B5862]/60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-bold text-[#082A1C]">{tier.title}</span>
                          <span className="text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] tabular-nums">
                            {tier.mult}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm text-[#4B5862] leading-relaxed mt-1">{tier.desc}</div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          active ? 'border-[#082A1C] bg-[#CDFF8C]' : 'border-[#DDE3E7] bg-white'
                        }`}
                      >
                        {active && <div className="w-2 h-2 rounded-full bg-[#082A1C]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Design & UI/UX Fidelity Matrix Cards */}
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-[#082A1C] mb-3">
                Design & UI/UX Fidelity
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" role="radiogroup" aria-label="Design and UI/UX Fidelity">
                {[
                  { id: 'wireframe' as DesignLevel, title: 'Wireframes / System UI', mult: '+8%', desc: 'Functional component library, clean system patterns.' },
                  { id: 'standard_ui' as DesignLevel, title: 'Polished Brand UI', mult: '+18%', desc: 'Custom iconography, responsive components & brand styling.' },
                  { id: 'custom_bespoke' as DesignLevel, title: 'Bespoke Luxury Experience', mult: '+30%', desc: 'Custom micro-interactions, motion design & Figma library.' }
                ].map((tier) => {
                  const active = state.designLevel === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => updateState({ designLevel: tier.id })}
                      className={`p-4 rounded-xl text-left transition-all duration-200 active:scale-[0.98] cursor-pointer flex items-start justify-between gap-3 ${
                        active
                          ? 'bg-white border-2 border-[#082A1C] shadow-md shadow-[#082A1C]/5'
                          : 'bg-[#F4F7F9] border-2 border-[#DDE3E7] hover:border-[#4B5862]/60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-bold text-[#082A1C]">{tier.title}</span>
                          <span className="text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] tabular-nums">
                            {tier.mult}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm text-[#4B5862] leading-relaxed mt-1">{tier.desc}</div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          active ? 'border-[#082A1C] bg-[#CDFF8C]' : 'border-[#DDE3E7] bg-white'
                        }`}
                      >
                        {active && <div className="w-2 h-2 rounded-full bg-[#082A1C]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step 2 Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-[#DDE3E7]">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-[#082A1C] bg-[#F4F7F9] hover:bg-[#DDE3E7]/60 border border-[#DDE3E7] transition-all duration-200 active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Overview</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl text-sm font-bold lb-btn-primary shadow-sm active:scale-[0.98]"
            >
              <span>Continue to Modules (Step 3)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* STEP 3: Feature Modules Catalog */}
      {currentStep === 3 && (
        <motion.div
          key="wizard-step-3"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="bg-white border border-[#DDE3E7] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-[#082A1C] lb-heading flex items-center space-x-2">
                <Code2 className="w-5 h-5 text-[#082A1C]" />
                <span>Select Feature Modules & Add-ons</span>
              </h2>
              <p className="text-sm text-[#4B5862] mt-1 leading-relaxed">
                Choose the technical features required for your platform.
              </p>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-[#CDFF8C] text-[#082A1C] font-semibold text-xs border border-[#082A1C]/15 self-start sm:self-auto tabular-nums">
              <span className="font-mono font-bold">{state.selectedFeatureIds.length}</span> Modules Selected
            </div>
          </div>

          {/* Category Filter Tabs (Flat Minimalism) */}
          <div className="flex items-center gap-4 overflow-x-auto pb-1 border-b border-[#DDE3E7] no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`pb-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-200 active:scale-[0.98] ${
                  activeCategory === cat.id
                    ? 'border-[#082A1C] text-[#082A1C]'
                    : 'border-transparent text-[#4B5862] hover:text-[#082A1C]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Feature Matrix Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredFeatures.map((feat) => {
              const active = state.selectedFeatureIds.includes(feat.id);
              return (
                <button
                  key={feat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleFeature(feat.id)}
                  className={`p-4 rounded-xl text-left flex flex-col justify-between space-y-2.5 transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                    active
                      ? 'bg-white border-2 border-[#082A1C] shadow-md shadow-[#082A1C]/5'
                      : 'bg-[#F4F7F9] border-2 border-[#DDE3E7] hover:border-[#4B5862]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <span className="font-bold text-sm text-[#082A1C] leading-snug">
                      {feat.name}
                    </span>
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] whitespace-nowrap tabular-nums">
                      +{feat.baseHours} hrs
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#4B5862] leading-relaxed line-clamp-2">
                    {feat.description}
                  </p>
                  <div className="flex items-center justify-between w-full pt-2 border-t border-[#DDE3E7] text-xs">
                    <span className="capitalize text-[#4B5862]">{feat.category.replace('_', ' ')}</span>
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center transition-all duration-200 ${
                        active ? 'bg-[#082A1C] border-[#082A1C] text-[#CDFF8C]' : 'border-[#DDE3E7] bg-white'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Cloud & Managed Infrastructure Services */}
          <div className="pt-4 border-t border-[#DDE3E7]">
            <h3 className="text-xs font-bold text-[#082A1C] uppercase tracking-wider mb-3">
              Optional Cloud Services & Infrastructure Subscriptions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SAAS_ADDONS.map((addon) => {
                const active = state.selectedSaaSAddons.includes(addon.id);
                const estMonthly = Math.round(addon.monthlyEstimate * exchangeRate);
                return (
                  <button
                    key={addon.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleSaaS(addon.id)}
                    className={`p-3.5 rounded-xl text-left flex items-center justify-between transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                      active
                        ? 'bg-white border-2 border-[#082A1C] shadow-md shadow-[#082A1C]/5'
                        : 'bg-[#F4F7F9] border-2 border-[#DDE3E7] hover:border-[#4B5862]/60'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-[#082A1C]">{addon.name}</div>
                      <div className="text-xs font-mono font-semibold text-[#144731] mt-0.5 tabular-nums">
                        {currencySymbol}{estMonthly}/mo est.
                      </div>
                    </div>
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center ${
                        active ? 'bg-[#082A1C] border-[#082A1C] text-[#CDFF8C]' : 'border-[#DDE3E7] bg-white'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-[#DDE3E7]">
            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-[#082A1C] bg-[#F4F7F9] hover:bg-[#DDE3E7]/60 border border-[#DDE3E7] transition-all duration-200 active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Foundations</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(4)}
              className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl text-sm font-bold lb-btn-primary shadow-sm active:scale-[0.98]"
            >
              <span>Continue to Team & Rates (Step 4)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* STEP 4: Squad Composition & Regional Rate Benchmark */}
      {currentStep === 4 && (
        <motion.div
          key="wizard-step-4"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="bg-white border border-[#DDE3E7] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div>
            <h2 className="text-xl font-bold text-[#082A1C] lb-heading flex items-center space-x-2">
              <Globe2 className="w-5 h-5 text-[#082A1C]" />
              <span>Dedicated Engineering Squad & Regional Rate Benchmarks</span>
            </h2>
            <p className="text-sm text-[#4B5862] mt-1 leading-relaxed">
              ScopeCraft models senior dedicated technical squads across global rate benchmarks.
            </p>
          </div>

          {/* Dedicated Squad Regional Benchmark Matrix */}
          <div className="p-5 rounded-xl bg-[#F4F7F9] border border-[#DDE3E7] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-mono font-bold text-[#4B5862] uppercase tracking-wider block">
                  Regional Rate Comparison
                </span>
                <h3 className="text-base font-bold text-[#082A1C] lb-heading">
                  Select Location Rate Benchmark
                </h3>
              </div>
              <div className="text-xs font-bold px-3 py-1 rounded-lg bg-[#CDFF8C] text-[#082A1C] border border-[#082A1C]/15 self-start sm:self-auto">
                Dedicated Offshore Benchmark: ~75% Cost Advantage
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
              {REGIONS.map((r) => {
                const isSelected = state.regionId === r.id;
                const isScopeCraft = r.id === 'phaedra';
                const convertedSeniorRate = Math.round(r.avgSeniorRate * exchangeRate);
                const usBaselineRate = Math.round(110 * exchangeRate);
                const savingsPercent = Math.round((1 - r.rateMultiplier) * 100);

                if (isScopeCraft) {
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => updateState({ regionId: r.id })}
                      className={`sm:col-span-2 lg:col-span-4 p-4 sm:p-5 rounded-xl text-left transition-all duration-200 active:scale-[0.99] cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isSelected
                          ? 'bg-[#082A1C] text-white border-2 border-[#082A1C] ring-2 ring-[#CDFF8C] shadow-lg shadow-[#082A1C]/15'
                          : 'bg-[#ECF5EF] text-[#082A1C] border-2 border-[#082A1C]/45 hover:border-[#082A1C] hover:bg-white shadow-sm'
                      }`}
                    >
                      <div className="flex items-start space-x-3.5 min-w-0">
                        <div
                          className={`p-2.5 rounded-xl flex-shrink-0 border ${
                            isSelected
                              ? 'bg-[#0F3827] border-[#1E4F3A] text-[#CDFF8C]'
                              : 'bg-[#082A1C] border-[#082A1C] text-[#CDFF8C]'
                          }`}
                        >
                          <Zap className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`font-bold text-sm sm:text-base lb-heading ${isSelected ? 'text-white' : 'text-[#082A1C]'}`}>
                              {r.name}
                            </span>
                            <span className="inline-flex items-center space-x-1 text-xs font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#CDFF8C] text-[#082A1C]">
                              <TrendingDown className="w-3 h-3" />
                              <span>Save {savingsPercent}% vs US/Canada</span>
                            </span>
                          </div>
                          <p className={`text-xs sm:text-sm leading-relaxed ${isSelected ? 'text-[#CBD5E1]' : 'text-[#4B5862]'}`}>
                            Senior dedicated agile engineering squads delivering Tier-1 velocity at just{' '}
                            <strong className={isSelected ? 'text-white' : 'text-[#082A1C]'}>
                              25% of onshore agency rates
                            </strong>
                            .
                          </p>
                        </div>
                      </div>

                      <div className={`flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 flex-shrink-0 ${isSelected ? 'border-[#1E4F3A]' : 'border-[#DDE3E7]'}`}>
                        <div className="text-left sm:text-right">
                          <div className={`text-xs font-mono font-bold tabular-nums ${isSelected ? 'text-[#CDFF8C]' : 'text-[#082A1C]'}`}>
                            ~{currencySymbol}{convertedSeniorRate.toLocaleString()}/hr avg
                          </div>
                          <div className={`text-xs font-mono line-through tabular-nums ${isSelected ? 'text-[#CBD5E1]' : 'text-[#4B5862]'}`}>
                            {currencySymbol}{usBaselineRate.toLocaleString()}/hr US/CA
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-md bg-[#CDFF8C] text-[#082A1C] tabular-nums">
                            {(r.rateMultiplier * 100).toFixed(0)}% Index
                          </span>
                          <div
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                              isSelected
                                ? 'border-[#CDFF8C] bg-[#CDFF8C] text-[#082A1C]'
                                : 'border-[#082A1C]/40 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                }

                return (
                  <button
                    key={r.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => updateState({ regionId: r.id })}
                    className={`p-3.5 rounded-xl text-left transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                      isSelected
                        ? 'bg-white border-2 border-[#082A1C] shadow-md shadow-[#082A1C]/5'
                        : 'bg-white/60 border-2 border-[#DDE3E7] hover:border-[#4B5862]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg">{r.flag}</span>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#CDFF8C] text-[#082A1C] tabular-nums">
                        {(r.rateMultiplier * 100).toFixed(0)}% Index
                      </span>
                    </div>
                    <div className="font-bold text-sm text-[#082A1C] mt-1.5">{r.name}</div>
                    <div className="text-xs text-[#4B5862] mt-0.5 line-clamp-1">{r.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Team Squad Headcount Table */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#082A1C] flex items-center space-x-2">
                <Users className="w-4 h-4 text-[#082A1C]" />
                <span>Engineering Squad Roles</span>
              </h3>
              <div className="flex items-center space-x-2">
                {state.team.length === 0 && state.selectedFeatureIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateState({
                        team: generateRecommendedTeam(
                          state.selectedFeatureIds,
                          state.platforms,
                          state.complexity,
                          state.designLevel
                        )
                      })
                    }
                    className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#F4F7F9] hover:bg-[#DDE3E7]/60 text-[#082A1C] border border-[#DDE3E7] transition-all duration-200 active:scale-[0.98] cursor-pointer"
                  >
                    Auto-Fill Recommended Squad
                  </button>
                )}
                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-md bg-[#CDFF8C] text-[#082A1C] tabular-nums">
                  Total Team: {state.team.reduce((acc, t) => acc + t.count, 0)} Specialists
                </span>
              </div>
            </div>

            <div className="border border-[#DDE3E7] rounded-xl divide-y divide-[#DDE3E7] overflow-hidden bg-[#F4F7F9]">
              {TEAM_ROLES.map((role) => {
                const teamMember = state.team.find((m) => m.roleId === role.id);
                const count = teamMember ? teamMember.count : 0;
                const regionalRate = Math.round(role.defaultHourlyRate * activeRegion.rateMultiplier * exchangeRate);
                return (
                  <div key={role.id} className="p-3.5 flex items-center justify-between hover:bg-white transition-all duration-200">
                    <div className="pr-4">
                      <div className="text-sm font-bold text-[#082A1C]">{role.title}</div>
                      <div className="text-xs sm:text-sm text-[#4B5862] mt-0.5 leading-snug">{role.description}</div>
                    </div>
                    <div className="flex items-center space-x-3 flex-shrink-0">
                      <span className="text-xs font-mono font-bold text-[#082A1C] tabular-nums">
                        {currencySymbol}{regionalRate}/hr
                      </span>
                      <div className="flex items-center space-x-1.5 bg-white border border-[#DDE3E7] rounded-lg p-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateRoleCount(role.id, -1)}
                          disabled={count === 0}
                          className="p-1 rounded text-[#082A1C] hover:bg-[#F4F7F9] disabled:opacity-30 transition-all duration-200 active:scale-[0.98]"
                          title="Decrease headcount"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-mono font-bold text-[#082A1C] tabular-nums">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateRoleCount(role.id, 1)}
                          className="p-1 rounded text-[#082A1C] hover:bg-[#F4F7F9] transition-all duration-200 active:scale-[0.98]"
                          title="Increase headcount"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-[#DDE3E7]">
            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-[#082A1C] bg-[#F4F7F9] hover:bg-[#DDE3E7]/60 border border-[#DDE3E7] transition-all duration-200 active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Modules</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep(5)}
              className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl text-sm font-bold lb-btn-primary shadow-sm active:scale-[0.98]"
            >
              <span>Continue to Unlock Estimate (Step 5)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* STEP 5: Complimentary Lead Form & Calculation Reveal */}
      {currentStep === 5 && (
        <motion.div
          key="wizard-step-5"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="bg-white border border-[#DDE3E7] rounded-2xl p-6 sm:p-10 shadow-sm space-y-8"
        >
          {/* Trust Guarantee Card */}
          <div className="p-6 rounded-xl bg-[#082A1C] text-white space-y-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-lg text-xs font-bold text-[#082A1C] bg-[#CDFF8C]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#082A1C]" />
              <span>100% Complimentary · Instant Calculation Unlock</span>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-white lb-heading">
              Your Customized Project Estimate is Ready
            </h2>

            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
              Submitting your details unlocks the interactive estimation suite, including full dev hour itemizations, monthly team burn schedules, Gantt phase planning, and PDF statement of work export.
            </p>

            <div className="p-4 rounded-xl bg-[#0F3827] border border-[#1E4F3A] text-xs sm:text-sm text-white/90 space-y-1.5">
              <div className="font-bold text-white flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-[#CDFF8C]" />
                <span>ScopeCraft Consultative Transparency:</span>
              </div>
              <p className="text-[#CBD5E1] leading-relaxed">
                Your contact details save your customized scoping report and connect you with our solutions engineering team if you request follow-up. If you would like your technical specifications formally vetted by a Principal Solutions Architect with a comprehensive delivery roadmap, that paid advisory service is available—completely optional.
              </p>
            </div>
          </div>

          {!isScopeReady && (
            <div className="p-4 sm:p-5 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 space-y-3">
              <div className="flex items-start space-x-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-amber-950">
                    Scope Selections Required Before Unlocking Estimates
                  </h3>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Please select at least one{' '}
                    <strong className="font-semibold">
                      {missingScopeItems.map((item) => item.label).join(', ')}
                    </strong>{' '}
                    before getting your estimates and unlocking the scope breakdown.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-8">
                {missingScopeItems.map((item) => (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setCurrentStep(item.step)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#082A1C] border border-amber-300 hover:border-[#082A1C] transition-all duration-200 active:scale-[0.98] cursor-pointer"
                  >
                    <span>{item.stepLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Form Grid */}
          <form onSubmit={handleSubmitLeadAndReveal} noValidate className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs sm:text-sm font-bold text-[#082A1C] mb-1.5">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#4B5862] absolute left-3.5 top-3.5 sm:top-3" />
                  <input
                    type="text"
                    required
                    value={leadForm.fullName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLeadForm({ ...leadForm, fullName: val });
                      if (formErrors.fullName && val.trim()) {
                        setFormErrors((errs) => ({ ...errs, fullName: '' }));
                      }
                    }}
                    placeholder="e.g. Jordan Lee"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-base sm:text-sm text-[#082A1C] bg-[#F4F7F9] focus:bg-white placeholder:text-[#5F6C76] focus:outline-none focus:border-[#082A1C] transition-all duration-200 ${
                      formErrors.fullName ? 'border-red-600' : 'border-[#DDE3E7]'
                    }`}
                  />
                </div>
                {formErrors.fullName && <p className="text-xs text-red-600 mt-1">{formErrors.fullName}</p>}
              </div>

              {/* Work Email */}
              <div>
                <label className="block text-xs sm:text-sm font-bold text-[#082A1C] mb-1.5">
                  Business Work Email *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#4B5862] absolute left-3.5 top-3.5 sm:top-3" />
                  <input
                    type="email"
                    required
                    value={leadForm.email}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLeadForm({ ...leadForm, email: val });
                      if (formErrors.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
                        setFormErrors((errs) => ({ ...errs, email: '' }));
                      }
                    }}
                    placeholder="e.g. jordan@company.com"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-base sm:text-sm text-[#082A1C] bg-[#F4F7F9] focus:bg-white placeholder:text-[#5F6C76] focus:outline-none focus:border-[#082A1C] transition-all duration-200 ${
                      formErrors.email ? 'border-red-600' : 'border-[#DDE3E7]'
                    }`}
                  />
                </div>
                {formErrors.email && <p className="text-xs text-red-600 mt-1">{formErrors.email}</p>}
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="wizard-contact-phone" className="block text-xs sm:text-sm font-bold text-[#082A1C] mb-1.5">
                  Phone Number (International E.164) *
                </label>
                <PhoneInputField
                  id="wizard-contact-phone"
                  required
                  country={leadForm.phoneCountry}
                  onCountryChange={(nextCountry) => {
                    hasManualPhoneCountryRef.current = true;
                    setLeadForm((prev) => {
                      const updated = { ...prev, phoneCountry: nextCountry };
                      if (formErrors.phone && prev.phone.trim()) {
                        const check = validateAndFormatE164(prev.phone, nextCountry);
                        setFormErrors((errs) => ({
                          ...errs,
                          phone: check.isValid ? '' : (check.errorMessage || '')
                        }));
                      }
                      return updated;
                    });
                  }}
                  value={leadForm.phone}
                  onChange={(nextPhone) => {
                    setLeadForm((prev) => ({ ...prev, phone: nextPhone }));
                    if (formErrors.phone) {
                      const check = validateAndFormatE164(nextPhone, leadForm.phoneCountry);
                      setFormErrors((errs) => ({
                        ...errs,
                        phone: check.isValid ? '' : (check.errorMessage || '')
                      }));
                    }
                  }}
                  onBlur={() => {
                    if (leadForm.phone.trim()) {
                      const check = validateAndFormatE164(leadForm.phone, leadForm.phoneCountry);
                      setFormErrors((errs) => ({
                        ...errs,
                        phone: check.isValid ? '' : (check.errorMessage || '')
                      }));
                    }
                  }}
                  error={formErrors.phone}
                />
                {formErrors.phone && <p className="text-xs text-red-600 mt-1">{formErrors.phone}</p>}
              </div>

              {/* Company Name */}
              <div>
                <label className="block text-xs sm:text-sm font-bold text-[#082A1C] mb-1.5">
                  Company / Organization *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-[#4B5862] absolute left-3.5 top-3.5 sm:top-3" />
                  <input
                    type="text"
                    required
                    value={leadForm.company}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLeadForm({ ...leadForm, company: val });
                      if (formErrors.company && val.trim()) {
                        setFormErrors((errs) => ({ ...errs, company: '' }));
                      }
                    }}
                    placeholder="e.g. Acme Innovations Corp"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-base sm:text-sm text-[#082A1C] bg-[#F4F7F9] focus:bg-white placeholder:text-[#5F6C76] focus:outline-none focus:border-[#082A1C] transition-all duration-200 ${
                      formErrors.company ? 'border-red-600' : 'border-[#DDE3E7]'
                    }`}
                  />
                </div>
                {formErrors.company && <p className="text-xs text-red-600 mt-1">{formErrors.company}</p>}
              </div>

              {/* Role / Job Title */}
              <div>
                <label className="block text-xs sm:text-sm font-bold text-[#082A1C] mb-1.5">
                  Your Primary Role *
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-[#4B5862] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    required
                    value={leadForm.role}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLeadForm({ ...leadForm, role: val });
                      if (formErrors.role) {
                        setFormErrors((errs) => ({ ...errs, role: val ? '' : 'Please select your primary role' }));
                      }
                    }}
                    className={`w-full appearance-none pl-10 pr-10 py-2.5 rounded-xl border text-base sm:text-sm bg-[#F4F7F9] focus:bg-white focus:outline-none focus:border-[#082A1C] transition-all duration-200 cursor-pointer ${
                      leadForm.role === '' ? 'text-[#5F6C76]' : 'text-[#082A1C]'
                    } ${formErrors.role ? 'border-red-600' : 'border-[#DDE3E7]'}`}
                  >
                    <option value="" disabled>
                      Select your primary role...
                    </option>
                    <option value="Founder / C-Level Executive">Founder / C-Level Executive</option>
                    <option value="VP of Product / Head of Product">VP of Product / Head of Product</option>
                    <option value="VP of Engineering / CTO">VP of Engineering / CTO</option>
                    <option value="Technical Project Manager">Technical Project Manager</option>
                    <option value="Operations / Enterprise Procurement">Operations / Enterprise Procurement</option>
                    <option value="Other Stakeholder">Other Stakeholder</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#4B5862] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {formErrors.role && <p className="text-xs text-red-600 mt-1">{formErrors.role}</p>}
              </div>

              {/* Planned Budget Range */}
              <div>
                <label className="block text-xs sm:text-sm font-bold text-[#082A1C] mb-1.5">
                  Planned Budget Range *
                </label>
                <div className="relative">
                  <DollarSign className="w-4 h-4 text-[#4B5862] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    required
                    value={leadForm.budgetRange}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLeadForm({ ...leadForm, budgetRange: val });
                      if (formErrors.budgetRange) {
                        setFormErrors((errs) => ({ ...errs, budgetRange: val ? '' : 'Please select your planned budget range' }));
                      }
                    }}
                    className={`w-full appearance-none pl-10 pr-10 py-2.5 rounded-xl border text-base sm:text-sm bg-[#F4F7F9] focus:bg-white focus:outline-none focus:border-[#082A1C] transition-all duration-200 cursor-pointer ${
                      leadForm.budgetRange === '' ? 'text-[#5F6C76]' : 'text-[#082A1C]'
                    } ${formErrors.budgetRange ? 'border-red-600' : 'border-[#DDE3E7]'}`}
                  >
                    <option value="" disabled>
                      Select planned budget range...
                    </option>
                    <option value="Under $25k">
                      Under {currencySymbol}{Math.round(25000 * exchangeRate).toLocaleString()}
                    </option>
                    <option value="$25k - $50k">
                      {currencySymbol}{Math.round(25000 * exchangeRate).toLocaleString()} - {currencySymbol}{Math.round(50000 * exchangeRate).toLocaleString()}
                    </option>
                    <option value="$50k - $100k">
                      {currencySymbol}{Math.round(50000 * exchangeRate).toLocaleString()} - {currencySymbol}{Math.round(100000 * exchangeRate).toLocaleString()}
                    </option>
                    <option value="$100k - $250k">
                      {currencySymbol}{Math.round(100000 * exchangeRate).toLocaleString()} - {currencySymbol}{Math.round(250000 * exchangeRate).toLocaleString()}
                    </option>
                    <option value="$250k+">
                      {currencySymbol}{Math.round(250000 * exchangeRate).toLocaleString()}+
                    </option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#4B5862] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {formErrors.budgetRange && <p className="text-xs text-red-600 mt-1">{formErrors.budgetRange}</p>}
              </div>
            </div>

            {/* Optional Paid Architect Review Matrix Card */}
            <button
              type="button"
              aria-pressed={leadForm.wantsOptionalPaidReview}
              onClick={() => setLeadForm({ ...leadForm, wantsOptionalPaidReview: !leadForm.wantsOptionalPaidReview })}
              className={`w-full p-4 rounded-xl text-left flex items-start space-x-3 transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                leadForm.wantsOptionalPaidReview
                  ? 'bg-white border-2 border-[#082A1C] shadow-md shadow-[#082A1C]/5'
                  : 'bg-[#F4F7F9] border-2 border-[#DDE3E7] hover:border-[#4B5862]/60'
              }`}
            >
              <div
                className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                  leadForm.wantsOptionalPaidReview ? 'bg-[#082A1C] border-[#082A1C] text-[#CDFF8C]' : 'border-[#DDE3E7] bg-white'
                }`}
              >
                {leadForm.wantsOptionalPaidReview && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              <div>
                <div className="text-sm font-bold text-[#082A1C]">
                  Request Senior Solutions Architect Review (Optional)
                </div>
                <p className="text-xs sm:text-sm text-[#4B5862] leading-relaxed mt-0.5">
                  Have an experienced Principal Architect independently vet your technical stack, architecture diagrams, and milestones.
                </p>
              </div>
            </button>

            {/* Mandatory Privacy & Contact Consent */}
            <div className="p-4 rounded-xl border border-[#DDE3E7] bg-[#F4F7F9]">
              <div className="flex items-start space-x-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={leadForm.consentGiven}
                  aria-label="Agree to Privacy Policy"
                  onClick={() => {
                    const nextConsent = !leadForm.consentGiven;
                    setLeadForm({ ...leadForm, consentGiven: nextConsent });
                    if (formErrors.consent && nextConsent) {
                      setFormErrors((errs) => ({ ...errs, consent: '' }));
                    }
                  }}
                  className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                    leadForm.consentGiven ? 'bg-[#082A1C] border-[#082A1C] text-[#CDFF8C]' : 'border-[#DDE3E7] bg-white'
                  }`}
                >
                  {leadForm.consentGiven && <Check className="w-3 h-3 stroke-[3]" />}
                </button>
                <div className="text-xs sm:text-sm text-[#4B5862] leading-relaxed">
                  <span>I agree to the </span>
                  <button
                    type="button"
                    onClick={() => setIsPrivacyModalOpen(true)}
                    className="text-[#082A1C] font-bold underline hover:opacity-75 transition-all duration-200"
                  >
                    Privacy Policy
                  </button>
                  <span> and understand that using this estimation suite is 100% complimentary. I consent to receiving consultative communications regarding this project estimate.</span>
                </div>
              </div>
              {formErrors.consent && <p className="text-xs text-red-600 mt-1.5 pl-7">{formErrors.consent}</p>}
            </div>

            {formErrors.scope && !isScopeReady && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start space-x-2.5">
                <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                <span>{formErrors.scope}</span>
              </div>
            )}

            {submitError && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                {submitError}
              </div>
            )}

            {/* Submission Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#DDE3E7]">
              <button
                type="button"
                onClick={() => setCurrentStep(4)}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-[#082A1C] bg-[#F4F7F9] hover:bg-[#DDE3E7]/60 border border-[#DDE3E7] transition-all duration-200 active:scale-[0.98] order-2 sm:order-1"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Team & Rates</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-8 py-3.5 rounded-xl text-sm font-bold lb-btn-primary shadow-sm active:scale-[0.98] disabled:opacity-60 order-1 sm:order-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>Processing Calculation...</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4" />
                    <span>Calculate & Unlock Scope Breakdown</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* Privacy Policy Modal */}
      <PrivacyPolicyModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
      />
    </div>
  );
};
