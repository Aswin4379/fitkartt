import React, { useState } from 'react';
import { Check, RotateCw, CheckCircle2, Sparkles, Layers } from 'lucide-react';

export const MUSCLE_METADATA = {
  // Front View Muscles
  'shoulders': { id: 'shoulders', name: 'Shoulders (Delts)', view: 'front', sub: 'Anterior & Lateral Deltoids' },
  'chest': { id: 'chest', name: 'Chest (Pecs)', view: 'front', sub: 'Pectoralis Major & Minor' },
  'biceps': { id: 'biceps', name: 'Biceps (Arms)', view: 'front', sub: 'Biceps Brachii' },
  'forearms': { id: 'forearms', name: 'Forearms', view: 'front', sub: 'Flexor & Extensor Complex' },
  'abs': { id: 'abs', name: 'Core / Abs', view: 'front', sub: 'Rectus Abdominis & Obliques' },
  'quads': { id: 'quads', name: 'Quads (Thighs)', view: 'front', sub: 'Quadriceps Femoris' },
  'calves': { id: 'calves', name: 'Calves', view: 'front', sub: 'Gastrocnemius & Soleus' },

  // Back View Muscles
  'upper-back': { id: 'upper-back', name: 'Upper Back & Traps', view: 'back', sub: 'Trapezius & Rhomboids' },
  'back': { id: 'back', name: 'Lats & Mid Back', view: 'back', sub: 'Latissimus Dorsi (V-Taper)' },
  'lower-back': { id: 'lower-back', name: 'Lower Back', view: 'back', sub: 'Lumbar & Spinal Erectors' },
  'triceps': { id: 'triceps', name: 'Triceps (Back Arms)', view: 'back', sub: 'Triceps Brachii (3 Heads)' },
  'glutes': { id: 'glutes', name: 'Glutes (Hips)', view: 'back', sub: 'Gluteus Maximus & Medius' },
  'hamstrings': { id: 'hamstrings', name: 'Hamstrings', view: 'back', sub: 'Biceps Femoris / Back Thighs' },
};

export default function MuscularBodySelect({ selectedParts = [], togglePart }) {
  const [view, setView] = useState('front'); // 'front' | 'back'
  const [hoveredPart, setHoveredPart] = useState(null);

  const isSelected = (id) => {
    if (selectedParts.includes('fullbody')) return true;
    if (selectedParts.includes(id)) return true;
    if (id === 'arms' && (selectedParts.includes('biceps') || selectedParts.includes('triceps'))) return true;
    if (id === 'legs' && (selectedParts.includes('quads') || selectedParts.includes('hamstrings') || selectedParts.includes('calves'))) return true;
    return false;
  };

  const isHovered = (id) => hoveredPart === id;

  const getFill = (id) => {
    if (isSelected(id)) return 'rgba(16, 185, 129, 0.75)'; // Electric emerald
    if (isHovered(id)) return 'rgba(45, 212, 191, 0.5)'; // Glowing teal
    return 'rgba(255, 255, 255, 0.08)'; // Subtle dark anatomical grey
  };

  const getStroke = (id) => {
    if (isSelected(id)) return '#10b981';
    if (isHovered(id)) return '#2dd4bf';
    return 'rgba(255, 255, 255, 0.25)';
  };

  const currentViewMuscles = Object.values(MUSCLE_METADATA).filter(m => m.view === view);

  return (
    <div className="flex flex-col items-center w-full select-none">
      {/* Front / Back Toggle Switcher */}
      <div className="flex items-center justify-between w-full max-w-[280px] mb-3 bg-slate-900 border border-slate-800 rounded-2xl p-1 shadow-inner">
        <button
          type="button"
          onClick={() => setView('front')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            view === 'front'
              ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <span>Anterior (Front)</span>
        </button>
        <button
          type="button"
          onClick={() => setView('back')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            view === 'back'
              ? 'bg-gradient-to-r from-teal-500 to-blue-600 text-white shadow-md shadow-teal-500/25'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <span>Posterior (Back)</span>
        </button>
      </div>

      {/* Cyber Anatomy Scanner Canvas */}
      <div className="relative w-full max-w-[280px] aspect-[1/1.55] bg-[#080b11] rounded-3xl border border-slate-800 shadow-[0_0_35px_rgba(0,0,0,0.8)] p-3 flex items-center justify-center overflow-hidden group">
        {/* Holographic grid and ambient glow */}
        <div className="absolute inset-0 bg-[radial-gradient(#10b9810a_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-44 h-44 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        
        {/* Live Top HUD Tag */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-10 pointer-events-none">
          <span className="text-[10px] font-black tracking-widest uppercase text-emerald-400 flex items-center gap-1.5 bg-slate-950/80 px-2.5 py-1 rounded-full border border-emerald-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {view === 'front' ? 'FRONT VIEW' : 'BACK VIEW'}
          </span>
          <button
            type="button"
            onClick={() => setView(v => v === 'front' ? 'back' : 'front')}
            className="pointer-events-auto text-[10px] font-bold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700/80 px-2 py-1 rounded-lg border border-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
            title="Click to flip body view"
          >
            <RotateCw size={11} /> Flip View
          </button>
        </div>

        {/* Hover / Active Indicator */}
        {(hoveredPart || selectedParts.length > 0) && (
          <div className="absolute bottom-3 left-3 right-3 z-10 pointer-events-none text-center">
            <span className="inline-block px-3 py-1 rounded-full bg-slate-900/90 border border-emerald-500/40 text-emerald-400 font-extrabold text-[11px] shadow-lg backdrop-blur-md">
              {hoveredPart ? (MUSCLE_METADATA[hoveredPart]?.name || hoveredPart) : `${selectedParts.length} Muscles Targeted`}
            </span>
          </div>
        )}

        {/* Precision Anatomical Vector SVG */}
        <svg
          viewBox="0 0 300 480"
          className="w-full h-full filter drop-shadow-[0_4px_16px_rgba(0,0,0,0.5)] select-none"
        >
          <defs>
            <filter id="neon-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Anatomical Silhouette Grid Axis */}
          <g opacity="0.15" stroke="#ffffff" strokeWidth="1" fill="none">
            <line x1="150" y1="40" x2="150" y2="440" strokeDasharray="3 3" />
            <line x1="75" y1="95" x2="225" y2="95" strokeDasharray="2 2" />
            <line x1="105" y1="210" x2="195" y2="210" strokeDasharray="2 2" />
            <line x1="110" y1="330" x2="190" y2="330" strokeDasharray="2 2" />
          </g>

          {/* HEAD & CRANIAL OUTLINE */}
          <path
            d="M 132 20 C 132 10, 168 10, 168 20 C 172 35, 165 52, 150 56 C 135 52, 128 35, 132 20 Z"
            fill="rgba(255,255,255,0.05)"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1.5"
          />

          {/* ============================================================== */}
          {/*                   FRONT ANATOMY (ANTERIOR)                     */}
          {/* ============================================================== */}
          {view === 'front' ? (
            <g id="front-muscles">
              {/* SHOULDERS / DELTOIDS (FRONT & LATERAL) */}
              <path
                id="front-shoulders"
                d="M 137 78 L 92 88 C 76 92, 70 108, 72 122 L 88 122 C 92 104, 105 96, 128 92 Z M 163 78 L 208 88 C 224 92, 230 108, 228 122 L 212 122 C 208 104, 195 96, 172 92 Z"
                fill={getFill('shoulders')}
                stroke={getStroke('shoulders')}
                strokeWidth={isSelected('shoulders') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('shoulders')}
                onMouseEnter={() => setHoveredPart('shoulders')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* CHEST (PECTORALIS MAJOR) */}
              <path
                id="front-chest"
                d="M 128 92 L 172 92 L 180 142 C 160 148, 140 148, 120 142 Z"
                fill={getFill('chest')}
                stroke={getStroke('chest')}
                strokeWidth={isSelected('chest') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('chest')}
                onMouseEnter={() => setHoveredPart('chest')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* BICEPS (UPPER ARMS FRONT) */}
              <path
                id="front-biceps"
                d="M 72 122 L 88 122 L 84 170 L 66 170 Z M 228 122 L 212 122 L 216 170 L 234 170 Z"
                fill={getFill('biceps')}
                stroke={getStroke('biceps')}
                strokeWidth={isSelected('biceps') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('biceps')}
                onMouseEnter={() => setHoveredPart('biceps')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* FOREARMS (FLEXORS) */}
              <path
                id="front-forearms"
                d="M 66 170 L 84 170 L 78 245 C 72 258, 56 250, 58 240 Z M 234 170 L 216 170 L 222 245 C 228 258, 244 250, 242 240 Z"
                fill={getFill('forearms')}
                stroke={getStroke('forearms')}
                strokeWidth={isSelected('forearms') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('forearms')}
                onMouseEnter={() => setHoveredPart('forearms')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* CORE / ABS (RECTUS ABDOMINIS & OBLIQUES) */}
              <path
                id="front-abs"
                d="M 120 142 C 140 148, 160 148, 180 142 L 176 215 C 160 220, 140 220, 124 215 Z"
                fill={getFill('abs')}
                stroke={getStroke('abs')}
                strokeWidth={isSelected('abs') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('abs')}
                onMouseEnter={() => setHoveredPart('abs')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* QUADS (FRONT THIGHS) */}
              <path
                id="front-quads"
                d="M 114 220 L 148 235 L 143 325 L 108 325 Z M 186 220 L 152 235 L 157 325 L 192 325 Z"
                fill={getFill('quads')}
                stroke={getStroke('quads')}
                strokeWidth={isSelected('quads') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('quads')}
                onMouseEnter={() => setHoveredPart('quads')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* CALVES / SHINS (FRONT LOWER LEGS) */}
              <path
                id="front-calves"
                d="M 110 330 L 141 330 L 138 435 L 114 435 Z M 190 330 L 159 330 L 162 435 L 186 435 Z"
                fill={getFill('calves')}
                stroke={getStroke('calves')}
                strokeWidth={isSelected('calves') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('calves')}
                onMouseEnter={() => setHoveredPart('calves')}
                onMouseLeave={() => setHoveredPart(null)}
              />
            </g>
          ) : (
            /* ============================================================== */
            /*                   BACK ANATOMY (POSTERIOR)                     */
            /* ============================================================== */
            <g id="back-muscles">
              {/* TRAPEZIUS & UPPER BACK */}
              <path
                id="back-traps"
                d="M 135 78 L 165 78 L 210 92 L 182 148 C 160 152, 140 152, 118 148 L 90 92 Z"
                fill={getFill('upper-back')}
                stroke={getStroke('upper-back')}
                strokeWidth={isSelected('upper-back') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('upper-back')}
                onMouseEnter={() => setHoveredPart('upper-back')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* TRICEPS (BACK OF ARMS) */}
              <path
                id="back-triceps"
                d="M 90 92 L 72 120 L 68 175 L 86 175 L 94 130 Z M 210 92 L 228 120 L 232 175 L 214 175 L 206 130 Z"
                fill={getFill('triceps')}
                stroke={getStroke('triceps')}
                strokeWidth={isSelected('triceps') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('triceps')}
                onMouseEnter={() => setHoveredPart('triceps')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* FOREARMS (EXTENSORS - BACK OF ARMS) */}
              <path
                id="back-forearms"
                d="M 68 175 L 86 175 L 80 245 C 74 256, 58 250, 60 240 Z M 232 175 L 214 175 L 220 245 C 226 256, 242 250, 240 240 Z"
                fill={getFill('forearms')}
                stroke={getStroke('forearms')}
                strokeWidth={isSelected('forearms') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('forearms')}
                onMouseEnter={() => setHoveredPart('forearms')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* LATS & MIDDLE BACK */}
              <path
                id="back-lats"
                d="M 118 148 C 140 152, 160 152, 182 148 L 178 195 C 160 200, 140 200, 122 195 Z"
                fill={getFill('back')}
                stroke={getStroke('back')}
                strokeWidth={isSelected('back') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('back')}
                onMouseEnter={() => setHoveredPart('back')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* LOWER BACK (LUMBAR & ERECTORS) */}
              <path
                id="back-lower-back"
                d="M 122 195 C 140 200, 160 200, 178 195 L 176 225 C 160 228, 140 228, 124 225 Z"
                fill={getFill('lower-back')}
                stroke={getStroke('lower-back')}
                strokeWidth={isSelected('lower-back') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('lower-back')}
                onMouseEnter={() => setHoveredPart('lower-back')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* GLUTES (HIPS / BUTT) */}
              <path
                id="back-glutes"
                d="M 124 225 C 140 228, 160 228, 176 225 L 186 268 C 170 276, 155 276, 150 272 C 145 276, 130 276, 114 268 Z"
                fill={getFill('glutes')}
                stroke={getStroke('glutes')}
                strokeWidth={isSelected('glutes') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('glutes')}
                onMouseEnter={() => setHoveredPart('glutes')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* HAMSTRINGS (BACK OF THIGHS) */}
              <path
                id="back-hamstrings"
                d="M 114 268 L 148 274 L 143 335 L 110 335 Z M 186 268 L 152 274 L 157 335 L 190 335 Z"
                fill={getFill('hamstrings')}
                stroke={getStroke('hamstrings')}
                strokeWidth={isSelected('hamstrings') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('hamstrings')}
                onMouseEnter={() => setHoveredPart('hamstrings')}
                onMouseLeave={() => setHoveredPart(null)}
              />

              {/* CALVES (GASTROCNEMIUS - BACK OF LOWER LEGS) */}
              <path
                id="back-calves"
                d="M 110 335 L 143 335 L 138 435 L 113 435 Z M 190 335 L 157 335 L 162 435 L 187 435 Z"
                fill={getFill('calves')}
                stroke={getStroke('calves')}
                strokeWidth={isSelected('calves') ? 2.5 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onClick={() => togglePart('calves')}
                onMouseEnter={() => setHoveredPart('calves')}
                onMouseLeave={() => setHoveredPart(null)}
              />
            </g>
          )}
        </svg>
      </div>

      {/* Quick Select Muscle Chips */}
      <div className="w-full mt-4">
        <div className="flex items-center justify-between mb-2 text-xs font-bold text-slate-400">
          <span className="uppercase tracking-wider">
            {view === 'front' ? 'Anterior (Front) Muscles' : 'Posterior (Back) Muscles'}
          </span>
          <span className="text-emerald-400 font-extrabold">Tap to toggle</span>
        </div>

        <div className="flex flex-wrap gap-1.5 justify-center">
          {currentViewMuscles.map(m => {
            const active = isSelected(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => togglePart(m.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 scale-105'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 hover:border-emerald-500/40'
                }`}
              >
                {active && <Check size={12} strokeWidth={3} />}
                <span>{m.name.split('(')[0].trim()}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
