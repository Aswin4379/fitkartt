import React from 'react';
import { Sparkles, Shield, AlertCircle, Clock, Activity, Zap, Check } from 'lucide-react';
import { BODY_PARTS_METADATA } from './InteractiveBodySelector.jsx';

const PAIN_TYPES = [
  'Light / Continuous ache',
  'Sharp / Sudden pain',
  'Tight / Hard to move',
  'Burning feeling',
  'Pulsing / Throbbing pain',
  'Numb / Tingling feeling',
  'Muscle cramp / tight knot',
  'Deep muscle soreness'
];

const ONSET_OPTIONS = [
  'Started today',
  '2 – 3 days ago',
  '1 – 2 weeks ago',
  'More than 1 month'
];

const ADDITIONAL_SYMPTOMS_LIST = [
  'Swelling / Puffy area',
  'Hard to bend or move',
  'Spreading to arm / leg',
  'Area feels weak',
  'Clicking or popping sound',
  'Stiff after waking up',
  'Numbness / Pins & needles',
  'Hurts when touched'
];

export default function BodyCareQuestionnaire({
  selectedPart,
  formData,
  setFormData,
  onSubmit,
  loading
}) {
  const metadata = selectedPart ? BODY_PARTS_METADATA[selectedPart] : null;

  const handlePainTypeSelect = (type) => {
    setFormData(prev => ({ ...prev, painType: type }));
  };

  const handleOnsetSelect = (onset) => {
    setFormData(prev => ({ ...prev, onset }));
  };

  const handleSeverityChange = (val) => {
    setFormData(prev => ({ ...prev, severity: Number(val) }));
  };

  const toggleAdditionalSymptom = (sym) => {
    setFormData(prev => {
      const exists = prev.additionalSymptoms.includes(sym);
      return {
        ...prev,
        additionalSymptoms: exists
          ? prev.additionalSymptoms.filter(s => s !== sym)
          : [...prev.additionalSymptoms, sym]
      };
    });
  };

  const getSeverityColor = (sev) => {
    if (sev <= 3) return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
    if (sev <= 6) return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
    return 'text-red-500 bg-red-500/10 border-red-500/20';
  };

  const getSeverityLabel = (sev) => {
    if (sev <= 3) return 'Light Pain';
    if (sev <= 6) return 'Medium Pain';
    if (sev <= 8) return 'Strong Pain';
    return 'Very Severe Pain';
  };

  if (!selectedPart) {
    return (
      <div className="bg-fit-surface border border-fit-border rounded-3xl p-8 text-center flex flex-col items-center justify-center min-h-[360px] shadow-card">
        <div className="w-16 h-16 rounded-2xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-500 mb-4 animate-pulse">
          <Activity size={32} />
        </div>
        <h3 className="text-xl font-bold text-fit-text mb-2">Pick Where It Hurts</h3>
        <p className="text-fit-muted text-sm max-w-sm">
          Tap the body part on the left picture (or select a button below it) to answer a few simple questions.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="bg-fit-surface border border-fit-border rounded-3xl p-6 sm:p-8 space-y-6 shadow-card"
    >
      {/* Selected Area Header */}
      <div className="flex items-center justify-between pb-4 border-b border-fit-border">
        <div>
          <span className="text-xs uppercase tracking-widest text-teal-500 font-black">Selected Area</span>
          <h2 className="text-2xl font-black text-fit-text flex items-center gap-2 mt-0.5">
            {metadata?.name || selectedPart}
          </h2>
        </div>
        <span className="px-3 py-1 rounded-full bg-fit-surface2 text-fit-muted text-xs font-bold border border-fit-border capitalize">
          {metadata?.view === 'back' ? 'Back View' : 'Front View'}
        </span>
      </div>

      {/* 1. Pain / Discomfort Type */}
      <div>
        <label className="block text-sm font-bold text-fit-text mb-2.5 flex items-center gap-1.5">
          <Zap size={16} className="text-teal-500" />
          1. What does the pain feel like?
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PAIN_TYPES.map((type) => {
            const active = formData.painType === type;
            return (
              <button
                type="button"
                key={type}
                onClick={() => handlePainTypeSelect(type)}
                className={`p-3 rounded-2xl text-xs font-bold text-left transition-all border ${
                  active
                    ? 'bg-fit-primary/15 border-fit-primary text-fit-primary shadow-sm'
                    : 'bg-fit-surface2 border-fit-border text-fit-muted hover:border-fit-primary/40 hover:text-fit-text'
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Onset / Duration */}
      <div>
        <label className="block text-sm font-bold text-fit-text mb-2.5 flex items-center gap-1.5">
          <Clock size={16} className="text-teal-500" />
          2. When did this pain start?
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ONSET_OPTIONS.map((opt) => {
            const active = formData.onset === opt;
            return (
              <button
                type="button"
                key={opt}
                onClick={() => handleOnsetSelect(opt)}
                className={`p-3 rounded-2xl text-xs font-bold text-left transition-all border ${
                  active
                    ? 'bg-fit-primary/15 border-fit-primary text-fit-primary shadow-sm'
                    : 'bg-fit-surface2 border-fit-border text-fit-muted hover:border-fit-primary/40 hover:text-fit-text'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Pain Severity Slider */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-bold text-fit-text flex items-center gap-1.5">
            <Activity size={16} className="text-teal-500" />
            3. How strong is the pain?
          </label>
          <span className={`px-3 py-1 rounded-full text-xs font-black border ${getSeverityColor(formData.severity)}`}>
            Level {formData.severity}/10 &bull; {getSeverityLabel(formData.severity)}
          </span>
        </div>
        <div className="bg-fit-surface2 border border-fit-border rounded-2xl p-4">
          <input
            type="range"
            min="1"
            max="10"
            value={formData.severity}
            onChange={(e) => handleSeverityChange(e.target.value)}
            className="w-full accent-fit-primary cursor-pointer h-2 bg-fit-border rounded-lg"
          />
          <div className="flex justify-between text-[11px] text-fit-muted font-bold mt-2">
            <span>1 (Very Light)</span>
            <span>5 (Medium)</span>
            <span>10 (Very Severe)</span>
          </div>
        </div>
      </div>

      {/* 4. Injury / Fall Question */}
      <div className="bg-fit-surface2 border border-fit-border rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-bold text-fit-text flex items-center gap-1.5">
            <AlertCircle size={16} className="text-teal-500 shrink-0" />
            4. Did this happen from an injury or fall?
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFormData(prev => ({ ...prev, injuryRelated: false, isInjury: false, injuryDetails: '' }))}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                !(formData.injuryRelated || formData.isInjury)
                  ? 'bg-fit-surface text-fit-text border border-fit-border shadow-sm'
                  : 'text-fit-muted hover:text-fit-text'
              }`}
            >
              No
            </button>
            <button
              type="button"
              onClick={() => setFormData(prev => ({ ...prev, injuryRelated: true, isInjury: true }))}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                (formData.injuryRelated || formData.isInjury)
                  ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                  : 'text-fit-muted hover:text-fit-text'
              }`}
            >
              Yes
            </button>
          </div>
        </div>

        {(formData.injuryRelated || formData.isInjury) && (
          <div className="pt-2 animate-in fade-in duration-200">
            <input
              type="text"
              placeholder="e.g. Slipped on stairs, pulled muscle while lifting weights, twisted ankle while running"
              value={formData.injuryDetails}
              onChange={(e) => setFormData(prev => ({ ...prev, injuryDetails: e.target.value }))}
              className="w-full bg-fit-surface border border-fit-border rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-fit-text placeholder-fit-muted focus:border-amber-500 outline-none"
            />
          </div>
        )}
      </div>

      {/* 5. Additional Associated Signs */}
      <div>
        <label className="block text-sm font-bold text-fit-text mb-2.5 flex items-center gap-1.5">
          <Shield size={16} className="text-teal-500" />
          5. Do you have any of these signs too?
        </label>
        <div className="flex flex-wrap gap-2">
          {ADDITIONAL_SYMPTOMS_LIST.map((sym) => {
            const active = formData.additionalSymptoms.includes(sym);
            return (
              <button
                type="button"
                key={sym}
                onClick={() => toggleAdditionalSymptom(sym)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                  active
                    ? 'bg-fit-primary text-white border-fit-primary font-bold shadow-md shadow-fit-primary/20'
                    : 'bg-fit-surface2 border-fit-border text-fit-muted hover:text-fit-text hover:border-fit-primary/40'
                }`}
              >
                {active && <Check size={13} strokeWidth={3} />}
                {sym}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. User's Own Words Description */}
      <div>
        <label className="block text-sm font-bold text-fit-text mb-2 flex items-center gap-1.5">
          <Sparkles size={16} className="text-teal-500" />
          6. Tell us more in your own words (optional)
        </label>
        <textarea
          rows={3}
          placeholder="e.g. It hurts more when I sit down or bend forward, but feels better when I walk around. Started after my workout..."
          value={formData.customDescription ?? formData.userDescription ?? ''}
          onChange={(e) => setFormData(prev => ({ ...prev, customDescription: e.target.value, userDescription: e.target.value }))}
          className="w-full bg-fit-surface2 border border-fit-border rounded-2xl p-4 text-xs sm:text-sm text-fit-text placeholder-fit-muted focus:border-fit-primary outline-none transition-colors"
        />
      </div>

      {/* Consent Checkbox */}
      <div className="flex items-center gap-3 pt-2">
        <input
          type="checkbox"
          id="consent-checkbox"
          checked={formData.consentGiven}
          onChange={(e) => setFormData(prev => ({ ...prev, consentGiven: e.target.checked }))}
          className="w-4 h-4 rounded accent-fit-primary bg-fit-surface border-fit-border cursor-pointer"
        />
        <label htmlFor="consent-checkbox" className="text-xs text-fit-muted cursor-pointer select-none">
          Save this checkup to my FitKart profile so I can track my recovery.
        </label>
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={loading || !selectedPart}
        className="w-full py-4 rounded-2xl font-black text-sm uppercase tracking-wider bg-fit-primary text-white shadow-glow hover:brightness-105 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {loading ? (
          <>
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Checking with FitKart AI...
          </>
        ) : (
          <>
            <Sparkles size={18} />
            Get Recovery &amp; Care Advice
          </>
        )}
      </button>
    </form>
  );
}
