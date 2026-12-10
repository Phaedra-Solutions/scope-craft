import React from 'react';
import { FEATURE_CATALOG, REGIONS, TEAM_ROLES } from '@/lib/estimator-data';
import { SEO_FAQ_ITEMS } from '@/lib/seo-data';
import { Calculator, Globe2, HelpCircle, Layers, ChevronDown } from 'lucide-react';

export function SeoMethodologySection() {
  return (
    <section
      aria-labelledby="seo-methodology-heading"
      className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#DDE3E7] space-y-10"
    >
      {/* Methodology & Calculation Overview */}
      <div className="space-y-4">
        <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-wider text-[#144731]">
          <Calculator className="w-4 h-4" />
          <span>Transparent Estimation Framework</span>
        </div>
        <h2 id="seo-methodology-heading" className="text-xl sm:text-2xl font-bold text-[#082A1C] lb-heading">
          How ScopeCraft Models Software Cost, Team Velocity &amp; Timelines
        </h2>
        <p className="text-sm sm:text-base text-[#4B5862] leading-relaxed max-w-3xl">
          ScopeCraft combines module-level engineering benchmarks across {FEATURE_CATALOG.length} technical capabilities,
          multi-platform complexity multipliers, {TEAM_ROLES.length} specialized delivery roles, and {REGIONS.length} global
          rate indexes so product leaders can forecast realistic budgets and Statements of Work (SOW) before development begins.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <article className="p-5 rounded-2xl bg-[#F4F7F9] border border-[#DDE3E7] space-y-2">
            <div className="flex items-center space-x-2 text-[#082A1C]">
              <Layers className="w-4 h-4" />
              <h3 className="text-sm font-bold lb-heading">Scope &amp; Effort Multipliers</h3>
            </div>
            <p className="text-sm text-[#4B5862] leading-relaxed">
              Raw module hours scale across target platforms (1.00x single platform, 1.35x cross-platform mobile,
              1.45x–1.80x multi-platform), architecture tier (0.90x MVP to 1.55x Enterprise), plus design polish, QA rigor,
              and 12% architecture discovery.
            </p>
          </article>

          <article className="p-5 rounded-2xl bg-[#F4F7F9] border border-[#DDE3E7] space-y-2">
            <div className="flex items-center space-x-2 text-[#082A1C]">
              <Globe2 className="w-4 h-4" />
              <h3 className="text-sm font-bold lb-heading">Global Rate &amp; Squad Benchmarks</h3>
            </div>
            <p className="text-sm text-[#4B5862] leading-relaxed">
              Compare dedicated engineering squads against USA/Canada (100%), Europe (68%), Middle East (50%),
              South East Asia (40%), and ScopeCraft Dedicated Squads (25% — 75% savings) across 7 currencies including USD, EUR, GBP, CAD, AUD, AED, and SAR.
            </p>
          </article>

          <article className="p-5 rounded-2xl bg-[#F4F7F9] border border-[#DDE3E7] space-y-2">
            <div className="flex items-center space-x-2 text-[#082A1C]">
              <Calculator className="w-4 h-4" />
              <h3 className="text-sm font-bold lb-heading">Velocity-Driven Gantt &amp; SOW</h3>
            </div>
            <p className="text-sm text-[#4B5862] leading-relaxed">
              Seniority velocity weights (0.70x Junior to 1.45x Lead) balance weekly throughput against your launch goal,
              generating a 5-phase milestone split, risk contingency buffer, cloud infra forecast, and downloadable SOW.
            </p>
          </article>
        </div>
      </div>

      {/* Crawlable FAQ Accordion */}
      <div className="space-y-4">
        <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-wider text-[#144731]">
          <HelpCircle className="w-4 h-4" />
          <span>Frequently Asked Questions</span>
        </div>
        <h2 className="text-lg sm:text-xl font-bold text-[#082A1C] lb-heading">
          Software Scoping &amp; Cost Estimation FAQ
        </h2>

        <div className="divide-y divide-[#DDE3E7] border border-[#DDE3E7] rounded-2xl bg-white overflow-hidden">
          {SEO_FAQ_ITEMS.map((faq) => (
            <details key={faq.question} className="group p-4 sm:p-5 open:bg-[#F4F7F9]/60 transition-colors">
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-semibold text-sm text-[#082A1C]">
                <span>{faq.question}</span>
                <ChevronDown className="w-4 h-4 text-[#4B5862] flex-shrink-0 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="mt-2.5 text-sm text-[#4B5862] leading-relaxed pr-6">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
