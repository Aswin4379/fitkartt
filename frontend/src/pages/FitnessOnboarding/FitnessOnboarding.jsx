import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ChevronRight, ChevronLeft, Target, Flame, Activity, User, Activity as ActivityIcon, Dumbbell,
  Sun, Moon, Sparkles, Check, CheckCircle2, Zap, Award, Calendar, Clock, ShieldCheck, Heart, 
  Compass, Info, Plus, Minus, Layers, ArrowRight
} from 'lucide-react';
import MuscularBodySelect from './MuscularBodySelect.jsx';
import { workoutApi, authApi } from '../../services/api.js';
import { useUser } from '../../context/UserContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { exerciseLibrary } from '../../data/workouts.js';

export const TARGET_AREAS = [
  { id: 'fullbody', label: 'Full Body' },
  { id: 'chest', label: 'Chest' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'forearms', label: 'Forearms' },
  { id: 'upper-back', label: 'Upper Back / Traps' },
  { id: 'back', label: 'Lats & Mid Back' },
  { id: 'lower-back', label: 'Lower Back' },
  { id: 'abs', label: 'Core / Abs' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'quads', label: 'Quads' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'calves', label: 'Calves' }
];

export const TARGET_MUSCLE_MAP = {
  'chest': ['Chest'],
  'shoulders': ['Shoulders'],
  'biceps': ['Biceps'],
  'triceps': ['Triceps'],
  'forearms': ['Forearms'],
  'upper-back': ['Back', 'Shoulders'],
  'back': ['Back'],
  'lower-back': ['Back', 'Abs & Core'],
  'abs': ['Abs & Core'],
  'glutes': ['Legs'],
  'quads': ['Legs'],
  'hamstrings': ['Legs'],
  'calves': ['Legs']
};

function getAllowedEquipmentSet(equipmentInput) {
  const selections = Array.isArray(equipmentInput)
    ? equipmentInput.map(e => String(e || '').trim().toLowerCase()).filter(Boolean)
    : (equipmentInput ? [String(equipmentInput).trim().toLowerCase()] : []);

  if (selections.length === 0) return null;
  if (selections.some(s => s === 'full gym' || s === 'full_gym' || s === 'gym' || s === 'all')) {
    return null;
  }

  const allowed = new Set();
  for (const sel of selections) {
    if (sel === 'home' || sel === 'home gym' || sel === 'home gym setup') {
      allowed.add('bodyweight');
      allowed.add('dumbbells');
      allowed.add('resistance band');
      allowed.add('ab wheel');
      allowed.add('ez-bar');
    } else if (sel === 'bodyweight' || sel === 'bodyweight only' || sel === 'none') {
      allowed.add('bodyweight');
    } else if (sel === 'dumbbells' || sel === 'dumbbell') {
      allowed.add('dumbbells');
      allowed.add('bodyweight');
    } else if (sel === 'barbell' || sel === 'barbell & plates') {
      allowed.add('barbell');
      allowed.add('ez-bar');
      allowed.add('bodyweight');
    } else if (sel === 'machines' || sel === 'gym machines' || sel === 'machine' || sel === 'cable machine') {
      allowed.add('machine');
      allowed.add('cable machine');
      allowed.add('bodyweight');
    } else if (sel === 'resistance bands' || sel === 'resistance band') {
      allowed.add('resistance band');
      allowed.add('bodyweight');
    } else {
      allowed.add(sel);
    }
  }
  return allowed.size > 0 ? allowed : null;
}

function filterExercisesByEquipment(exercises = [], equipmentInput) {
  const allowedSet = getAllowedEquipmentSet(equipmentInput);
  if (!allowedSet) return exercises;
  const filtered = exercises.filter(ex => {
    const eq = String(ex?.equipment || 'Bodyweight').trim().toLowerCase();
    return allowedSet.has(eq);
  });
  if (filtered.length > 0) return filtered;
  const bwFallback = exercises.filter(ex => String(ex?.equipment || '').trim().toLowerCase() === 'bodyweight');
  return bwFallback.length > 0 ? bwFallback : exercises;
}

function doesExerciseMatchTarget(ex, targetName) {
  const raw = String(targetName || '').trim().toLowerCase();
  if (!raw) return false;

  const aliases = [raw];
  if (raw === 'chest') aliases.push('push-up', 'push-ups', 'pectoral', 'pec');
  else if (raw === 'back') aliases.push('pull-up', 'pull-ups', 'lat', 'row', 'rhomboid');
  else if (raw === 'legs' || raw === 'lower body') aliases.push('quad', 'hamstring', 'glute', 'calf', 'calves', 'squat', 'lunge', 'step-up', 'leg');
  else if (raw === 'arms') aliases.push('bicep', 'tricep', 'forearm');
  else if (raw === 'shoulders') aliases.push('delt', 'shoulder', 'raise', 'pike');
  else if (raw === 'abs & core' || raw === 'core' || raw === 'abs') aliases.push('abs', 'core', 'plank', 'crunch', 'oblique');

  const haystackParts = [
    ex?.target || '',
    ex?.secondary || '',
    ...(Array.isArray(ex?.categories) ? ex.categories : [])
  ].map(s => String(s).toLowerCase());

  if (haystackParts.some(h => aliases.some(a => h.includes(a)))) return true;

  if (raw === 'legs' || raw === 'lower body') {
    const n = String(ex?.name || '').toLowerCase();
    if (['squat', 'lunge', 'calf', 'glute', 'hamstring', 'quad', 'step-up', 'deadlift'].some(k => n.includes(k))) {
      return true;
    }
  }
  return false;
}

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CUSTOM_DAY_MUSCLES = ['Chest', 'Triceps', 'Back', 'Biceps', 'Shoulders', 'Legs', 'Abs & Core', 'Forearms'];

const MUSCLE_PARSE_RULES = [
  { key: 'Chest', regex: /\b(chest|pecs?|pectorals?|push[- ]?ups?)\b/i },
  { key: 'Triceps', regex: /\b(tricept?s?|tricep|tri)\b/i },
  { key: 'Biceps', regex: /\b(bicept?s?|bicep|bi)\b/i },
  { key: 'Back', regex: /\b(back|lats?|rhomboids?|pull[- ]?ups?)\b/i },
  { key: 'Shoulders', regex: /\b(shoulders?|delts?|deltoids?)\b/i },
  { key: 'Legs', regex: /\b(legs?|quads?|hamstrings?|glutes?|calves|calf|squats?)\b/i },
  { key: 'Forearms', regex: /\b(forearms?|wrists?)\b/i },
  { key: 'Abs & Core', regex: /\b(abs|core|obliques?|sixpack)\b/i }
];

function parseMuscleInput(rawText = '') {
  const str = String(rawText || '');
  if (!str.trim()) return [];
  const matches = [];
  for (const rule of MUSCLE_PARSE_RULES) {
    const m = rule.regex.exec(str);
    if (m) matches.push({ key: rule.key, index: m.index });
  }
  matches.sort((a, b) => a.index - b.index);
  return Array.from(new Set(matches.map(m => m.key)));
}

function pickStrictExercisesForMuscle(allowedPool = [], muscleName = '', countNeeded = 4, usedNames = new Set(), seedOffset = 0) {
  const canonical = String(muscleName || '').trim();
  const key = canonical.toLowerCase();
  if (!key) return [];

  const isTier1Match = (ex) => {
    const t = String(ex?.target || '').trim().toLowerCase();
    if (key === 'chest') return t === 'chest' || t === 'push-ups';
    if (key === 'back') return t === 'back' || t === 'pull-ups';
    if (key === 'triceps') return t === 'triceps';
    if (key === 'biceps') return t === 'biceps';
    if (key === 'shoulders') return t === 'shoulders';
    if (key === 'forearms') return t === 'forearms';
    if (key === 'legs') return t === 'legs';
    if (key === 'abs & core' || key === 'abs' || key === 'core') return t === 'abs & core' || t === 'abs' || t === 'core';
    return t.includes(key);
  };

  const isTier2Match = (ex) => {
    const nameL = String(ex?.name || '').toLowerCase();
    const t = String(ex?.target || '').trim().toLowerCase();
    if (t === 'warm-ups') {
      if (key === 'legs') {
        return ['squat', 'lunge', 'knee', 'jack', 'burpee', 'mountain climber', 'calf'].some(k => nameL.includes(k));
      }
      if (key === 'shoulders') {
        return ['arm circle', 'shoulder', 'plank'].some(k => nameL.includes(k));
      }
      return false;
    }
    return doesExerciseMatchTarget(ex, canonical);
  };

  const tier1 = allowedPool.filter(ex => !usedNames.has(ex.name) && isTier1Match(ex));
  const picked = [];

  if (tier1.length > 0) {
    const start = seedOffset % tier1.length;
    for (let i = 0; i < tier1.length && picked.length < countNeeded; i++) {
      const ex = tier1[(start + i) % tier1.length];
      if (!usedNames.has(ex.name)) {
        usedNames.add(ex.name);
        picked.push(ex);
      }
    }
  }

  if (picked.length < countNeeded) {
    const tier2 = allowedPool.filter(ex => !usedNames.has(ex.name) && isTier2Match(ex));
    if (tier2.length > 0) {
      const start = seedOffset % tier2.length;
      for (let i = 0; i < tier2.length && picked.length < countNeeded; i++) {
        const ex = tier2[(start + i) % tier2.length];
        if (!usedNames.has(ex.name)) {
          usedNames.add(ex.name);
          picked.push(ex);
        }
      }
    }
  }

  return picked;
}

// Resilient localized 30-day program generator in case remote API is deploying or unreachable
function generateFallbackPlan(formData) {
  const goal = formData.goal || 'Build Muscle';
  const targetAreas = formData.targetAreas && formData.targetAreas.length > 0 ? formData.targetAreas : ['fullbody'];
  const daysPerWeek = Math.min(6, Math.max(2, Number(formData.daysPerWeek) || 4));
  const duration = Number(formData.duration) || 45;
  const split = formData.split || 'Full Body';
  const level = formData.level || 'Intermediate';
  const equipment = Array.isArray(formData.equipment) && formData.equipment.length > 0 ? formData.equipment : ['Full Gym'];
  const restStyle = formData.restStyle || 'consecutive';

  const cleanTargetAreas = (Array.isArray(targetAreas) ? targetAreas : []).filter(t => t && t !== 'fullbody');
  const userPriorityMuscles = Array.from(new Set(cleanTargetAreas.flatMap(id => TARGET_MUSCLE_MAP[id] || [])));

  // Active workout days distribution across a 7-day week
  const getActiveDaysMap = () => {
    if (Array.isArray(formData.workoutDays) && formData.workoutDays.length > 0) {
      return [1, 2, 3, 4, 5, 6, 7].map(d => formData.workoutDays.includes(d));
    }
    if (restStyle === 'spread' || restStyle === 'midweek') {
      switch (daysPerWeek) {
        case 2: return [true, false, false, true, false, false, false];
        case 3: return [true, false, true, false, true, false, false];
        case 4: return [true, true, false, true, true, false, false];
        case 5: return [true, true, false, true, true, true, false];
        case 6: return [true, true, true, true, true, true, false];
        default: return [true, true, false, true, true, false, false];
      }
    }
    // Consecutive default: Days 1 to daysPerWeek are all Gym, remaining are Rest (no vittu vittu rest)
    return [1, 2, 3, 4, 5, 6, 7].map(d => d <= daysPerWeek);
  };

  const activeDaysMap = getActiveDaysMap();
  const normSplit = String(split || '').toLowerCase();
  let splitFoci = [];

  if (normSplit.includes('upper') && normSplit.includes('lower')) {
    splitFoci = [
      { focus: 'Upper Body Strength & Power', target: ['Chest', 'Back', 'Shoulders', 'Arms'] },
      { focus: 'Lower Body Quads & Hamstrings', target: ['Legs', 'Core'] },
      { focus: 'Upper Body Hypertrophy & Arms', target: ['Chest', 'Back', 'Arms'] },
      { focus: 'Lower Body Glutes & Calves', target: ['Legs', 'Core'] },
      { focus: 'Upper & Core Functional Density', target: ['Shoulders', 'Arms', 'Core'] },
      { focus: 'Full Body Athletic Conditioning', target: ['Full Body', 'Legs', 'Core'] }
    ];
  } else if (normSplit.includes('push') || normSplit.includes('pull')) {
    splitFoci = [
      { focus: 'Push: Chest, Shoulders & Triceps', target: ['Chest', 'Shoulders', 'Arms'] },
      { focus: 'Pull: Back, Rear Delts & Biceps', target: ['Back', 'Arms'] },
      { focus: 'Legs: Quads, Hamstrings & Calves', target: ['Legs', 'Core'] },
      { focus: 'Push: Incline Chest & Overhead Press', target: ['Chest', 'Shoulders', 'Arms'] },
      { focus: 'Pull: Lat Width & Bicep Peak', target: ['Back', 'Arms'] },
      { focus: 'Legs & Core Power', target: ['Legs', 'Core'] }
    ];
  } else if (normSplit.includes('bro') || normSplit.includes('part')) {
    splitFoci = [
      { focus: 'Chest & Tricep Hypertrophy', target: ['Chest', 'Arms'] },
      { focus: 'Back & Bicep Thickness', target: ['Back', 'Arms'] },
      { focus: 'Shoulders & Trap Sculpting', target: ['Shoulders'] },
      { focus: 'Legs & Lower Body Dominance', target: ['Legs'] },
      { focus: 'Arms & Abdominal Core', target: ['Arms', 'Core'] },
      { focus: 'Functional Mobility & Conditioning', target: ['Core', 'Full Body'] }
    ];
  } else {
    // Full Body default
    splitFoci = [
      { focus: 'Full Body Compound Strength', target: ['Chest', 'Back', 'Legs'] },
      { focus: 'Full Body Hypertrophy & Stamina', target: ['Legs', 'Shoulders', 'Arms'] },
      { focus: 'Full Body Functional Core & Power', target: ['Full Body', 'Core', 'Back'] },
      { focus: 'Full Body Muscular Density', target: ['Chest', 'Legs', 'Arms'] },
      { focus: 'Full Body Athletic Conditioning', target: ['Legs', 'Back', 'Core'] },
      { focus: 'Full Body Power & Mobility', target: ['Full Body'] }
    ];
  }

  const goalConfig = {
    'Build Strength': { sets: 4, reps: '5-8 reps', rest: 90, weight: 'Heavy / Strength load' },
    'Build Muscle': { sets: 3, reps: '8-12 reps', rest: 60, weight: 'Moderate-Heavy' },
    'Lose Weight': { sets: 3, reps: '12-15 reps', rest: 45, weight: 'High Burn / Fast cadence' },
    'Get Fit': { sets: 3, reps: '10-12 reps', rest: 60, weight: 'Moderate / Functional' }
  }[goal] || { sets: 3, reps: '10-12 reps', rest: 60, weight: 'Moderate' };

  const defaultPool = exerciseLibrary.length > 0 ? exerciseLibrary : [];
  const allowedPool = filterExercisesByEquipment(defaultPool, equipment);
  let activeIdx = 0;
  const sevenDaySchedule = [];

  for (let day = 1; day <= 7; day++) {
    const isActive = activeDaysMap[day - 1];
    const weekdayName = WEEKDAY_NAMES[day - 1] || `Day ${day}`;
    const rawCustomMuscles = formData.dayPlans && (formData.dayPlans[day] || formData.dayPlans[String(day)]);
    const customDayMuscles = Array.isArray(rawCustomMuscles)
      ? Array.from(new Set(rawCustomMuscles.map(m => String(m || '').trim()).filter(Boolean)))
      : [];

    if (!isActive) {
      sevenDaySchedule.push({
        day,
        focus: `${weekdayName}: Rest & Active Recovery`,
        estimatedDuration: 0,
        exercises: []
      });
    } else if (customDayMuscles.length > 0) {
      const perMuscleCount = customDayMuscles.length <= 2 ? 4 : 3;
      const usedExerciseNames = new Set();
      const dayExercises = [];

      customDayMuscles.forEach((muscleLabel, mIdx) => {
        const pickedList = pickStrictExercisesForMuscle(
          allowedPool,
          muscleLabel,
          perMuscleCount,
          usedExerciseNames,
          (day - 1) * 3 + mIdx * 2
        );
        pickedList.forEach(pickedEx => {
          const isBw = String(pickedEx.equipment || '').toLowerCase() === 'bodyweight';
          dayExercises.push({
            exerciseId: pickedEx.id || '',
            name: pickedEx.name,
            type: 'main',
            sets: goalConfig.sets,
            reps: goalConfig.reps,
            recommendedWeight: isBw ? 'Bodyweight' : (pickedEx.defaultWeight || goalConfig.weight),
            restTime: goalConfig.rest,
            targetMuscles: [muscleLabel, ...(pickedEx.secondary && pickedEx.secondary.toLowerCase() !== muscleLabel.toLowerCase() ? [pickedEx.secondary] : [])],
            difficulty: level || pickedEx.level || 'Intermediate',
            equipment: pickedEx.equipment || 'Bodyweight',
            reason: `Dedicated ${muscleLabel} workout (${weekdayName} custom plan for ${goal})`,
            isPriority: true,
            priorityMuscle: muscleLabel,
            gifUrl: pickedEx.gifUrl || '',
            imageUrl: pickedEx.imageUrl || '',
            image2Url: pickedEx.image2Url || '',
            videoUrl: pickedEx.videoUrl || '',
            instructions: pickedEx.instructions || ['Control both concentric and eccentric phases with strict form.'],
            secondary: pickedEx.secondary || '',
            formTips: pickedEx.formTips || 'Focus on full range of motion and mind-muscle connection.',
            commonMistakes: pickedEx.commonMistakes || 'Avoid swinging or using momentum.'
          });
        });
      });

      const countTag = customDayMuscles.length === 1
        ? `${perMuscleCount} Workouts`
        : customDayMuscles.map(() => perMuscleCount).join('+') + ' Targeted';
      sevenDaySchedule.push({
        day,
        focus: `${weekdayName}: ${customDayMuscles.join(' & ')} (${countTag})`,
        estimatedDuration: duration,
        exercises: dayExercises
      });
    } else {
      const dayConfig = splitFoci[activeIdx % splitFoci.length];
      activeIdx++;

      // Match priority muscles to today's split or inject as accessory
      const matchingPriority = userPriorityMuscles.filter(m => 
        dayConfig.target.some(t => 
          t.toLowerCase().includes(m.toLowerCase()) || 
          m.toLowerCase().includes(t.toLowerCase()) ||
          (t === 'Arms' && (m === 'Biceps' || m === 'Triceps' || m === 'Forearms')) ||
          (t === 'Core' && m === 'Abs & Core')
        )
      );

      const priorityToInject = matchingPriority.length > 0 
        ? matchingPriority 
        : (userPriorityMuscles.length > 0 ? [userPriorityMuscles[(day - 1) % userPriorityMuscles.length]] : []);

      let dayFocusTitle = dayConfig.focus;
      if (priorityToInject.length > 0) {
        const priorityLabels = priorityToInject.join(' & ');
        if (!dayFocusTitle.toLowerCase().includes(priorityToInject[0].toLowerCase())) {
          dayFocusTitle = `${dayFocusTitle} & ${priorityLabels} Focus 🎯`;
        } else {
          dayFocusTitle = `${dayFocusTitle} 🎯 (Priority Focus)`;
        }
      }

      const dayExercises = [];
      const numExercises = duration >= 60 ? 6 : (duration >= 45 ? 5 : 4);
      const usedExerciseNames = new Set();

      // 1. Warm-up (strictly from allowedPool)
      const warmupCandidates = allowedPool.filter(ex => ex.target === 'Warm-ups' || ex.type === 'warm-up');
      const warmupEx = warmupCandidates.length > 0
        ? warmupCandidates[(day - 1) % warmupCandidates.length]
        : {
            name: 'Dynamic Joint Mobility & Warm-up',
            target: 'Warm-ups',
            equipment: 'Bodyweight'
          };
      usedExerciseNames.add(warmupEx.name);
      dayExercises.push({
        exerciseId: warmupEx.id || '',
        name: warmupEx.name,
        type: 'warm-up',
        sets: 2,
        reps: '30-45 secs',
        recommendedWeight: 'Bodyweight',
        restTime: 30,
        targetMuscles: ['Full Body Mobility'],
        difficulty: level,
        equipment: warmupEx.equipment || 'Bodyweight',
        reason: 'Prepares joints, elevates heart rate, and prevents injury',
        isPriority: false,
        gifUrl: warmupEx.gifUrl || '',
        imageUrl: warmupEx.imageUrl || '',
        image2Url: warmupEx.image2Url || '',
        videoUrl: warmupEx.videoUrl || '',
        instructions: warmupEx.instructions || ['Perform smooth rotational movements to lubricate joints.'],
        formTips: warmupEx.formTips || 'Breathe steadily without holding your breath.',
        commonMistakes: warmupEx.commonMistakes || 'Rushing through warm-up sets.'
      });

      // 2. Inject Dedicated Priority Exercises (strictly from allowedPool)
      const injectedPriorityExercises = [];
      for (const pm of priorityToInject.slice(0, 2)) {
        const priorityMatches = allowedPool.filter(ex => 
          !usedExerciseNames.has(ex.name) &&
          ex.target !== 'Warm-ups' &&
          doesExerciseMatchTarget(ex, pm)
        );

        if (priorityMatches.length > 0) {
          const pickedEx = priorityMatches[(day * 3 + injectedPriorityExercises.length) % priorityMatches.length];
          usedExerciseNames.add(pickedEx.name);
          const isBw = String(pickedEx.equipment || '').toLowerCase() === 'bodyweight';
          injectedPriorityExercises.push({
            exerciseId: pickedEx.id || '',
            name: pickedEx.name,
            type: 'main',
            sets: goalConfig.sets + 1, // Bonus volume set for priority focus!
            reps: goalConfig.reps,
            recommendedWeight: isBw ? 'Bodyweight' : (pickedEx.defaultWeight || goalConfig.weight),
            restTime: goalConfig.rest,
            targetMuscles: [pm, ...(pickedEx.secondary ? [pickedEx.secondary] : [])],
            difficulty: level || pickedEx.level || 'Intermediate',
            equipment: pickedEx.equipment || 'Bodyweight',
            reason: `🎯 Priority Target: Dedicated sets for your chosen ${pm} development`,
            isPriority: true,
            priorityMuscle: pm,
            gifUrl: pickedEx.gifUrl || '',
            imageUrl: pickedEx.imageUrl || '',
            image2Url: pickedEx.image2Url || '',
            videoUrl: pickedEx.videoUrl || '',
            instructions: pickedEx.instructions || ['Maintain strict mind-muscle contraction.'],
            secondary: pickedEx.secondary || '',
            formTips: pickedEx.formTips || 'Focus on squeezing the target muscle at peak contraction.',
            commonMistakes: pickedEx.commonMistakes || 'Avoid using momentum or swinging weights.'
          });
        }
      }

      // 3. Core Compound Movements for this split (strictly from allowedPool)
      const matchingPool = allowedPool.filter(ex =>
        !usedExerciseNames.has(ex.name) &&
        ex.target !== 'Warm-ups' &&
        dayConfig.target.some(t => doesExerciseMatchTarget(ex, t))
      );
      const nonWarmupAllowed = allowedPool.filter(e => !usedExerciseNames.has(e.name) && e.target !== 'Warm-ups');
      const poolToUse = matchingPool.length >= 2 ? matchingPool : (nonWarmupAllowed.length > 0 ? nonWarmupAllowed : allowedPool);

      const numCompoundsNeeded = Math.max(1, numExercises - 2 - injectedPriorityExercises.length);
      for (let c = 0; c < numCompoundsNeeded; c++) {
        const availablePool = poolToUse.filter(ex => !usedExerciseNames.has(ex.name));
        const pickFrom = availablePool.length > 0 ? availablePool : poolToUse;
        const sourceEx = pickFrom[(activeIdx * 2 + c) % pickFrom.length] || {
          name: 'Bodyweight Push-ups',
          target: dayConfig.target[0] || 'Full Body',
          equipment: 'Bodyweight'
        };
        usedExerciseNames.add(sourceEx.name);
        const isBw = String(sourceEx.equipment || '').toLowerCase() === 'bodyweight';

        dayExercises.push({
          exerciseId: sourceEx.id || '',
          name: sourceEx.name,
          type: 'main',
          sets: goalConfig.sets,
          reps: goalConfig.reps,
          recommendedWeight: isBw ? 'Bodyweight' : (sourceEx.defaultWeight || goalConfig.weight),
          restTime: goalConfig.rest,
          targetMuscles: sourceEx.target ? [sourceEx.target] : dayConfig.target,
          difficulty: level || sourceEx.level || 'Intermediate',
          equipment: sourceEx.equipment || 'Bodyweight',
          reason: `Core compound movement targeting ${sourceEx.target || dayConfig.target[0]} for ${goal}`,
          isPriority: false,
          gifUrl: sourceEx.gifUrl || '',
          imageUrl: sourceEx.imageUrl || '',
          image2Url: sourceEx.image2Url || '',
          videoUrl: sourceEx.videoUrl || '',
          instructions: sourceEx.instructions || ['Maintain tight core and neutral spine.'],
          secondary: sourceEx.secondary || '',
          formTips: sourceEx.formTips || 'Control the eccentric portion of every rep.',
          commonMistakes: sourceEx.commonMistakes || 'Avoid rushing reps.'
        });
      }

      // Append priority exercises
      dayExercises.push(...injectedPriorityExercises);

      // 4. Cooldown (strictly from allowedPool)
      const cooldownCandidates = allowedPool.filter(ex =>
        ex.name &&
        !usedExerciseNames.has(ex.name) &&
        (
          ex.name.toLowerCase().includes('stretch') ||
          ex.name.toLowerCase().includes('plank') ||
          ex.name.toLowerCase().includes('cobra') ||
          ex.name.toLowerCase().includes('bridge') ||
          ex.target === 'Warm-ups'
        )
      );
      const cooldownEx = cooldownCandidates[day % Math.max(1, cooldownCandidates.length)] || warmupEx;
      dayExercises.push({
        exerciseId: cooldownEx.id || '',
        name: cooldownEx.name,
        type: 'cooldown',
        sets: 2,
        reps: '60s hold',
        recommendedWeight: 'Bodyweight',
        restTime: 30,
        targetMuscles: ['Recovery', 'Full Body'],
        difficulty: level,
        equipment: cooldownEx.equipment || 'Bodyweight',
        reason: 'Aids recovery, reduces post-workout soreness, and elongates muscle fibers',
        isPriority: false,
        gifUrl: cooldownEx.gifUrl || '',
        imageUrl: cooldownEx.imageUrl || '',
        image2Url: cooldownEx.image2Url || '',
        videoUrl: cooldownEx.videoUrl || '',
        instructions: cooldownEx.instructions || ['Breathe deeply and gently relax into each stretch position.'],
        formTips: cooldownEx.formTips || 'Never bounce aggressively in deep stretches.',
        commonMistakes: cooldownEx.commonMistakes || 'Skipping cooldown stretches.'
      });

      sevenDaySchedule.push({
        day,
        focus: dayFocusTitle,
        estimatedDuration: duration,
        exercises: dayExercises
      });
    }
  }

  // Expand across 30 days with progressive overload phases
  const schedule = [];
  for (let i = 0; i < 30; i++) {
    const weekNum = Math.floor(i / 7) + 1;
    const dayInWeek = i % 7;
    const sourceDay = sevenDaySchedule[dayInWeek];
    const isRest = !sourceDay.exercises || sourceDay.exercises.length === 0;

    let progressiveFocus = sourceDay.focus;
    if (!isRest) {
      if (weekNum === 1) progressiveFocus = `${sourceDay.focus} (Phase 1: Foundation)`;
      else if (weekNum === 2) progressiveFocus = `${sourceDay.focus} (Phase 2: Volume Progression)`;
      else if (weekNum === 3) progressiveFocus = `${sourceDay.focus} (Phase 3: Peak Intensity)`;
      else if (weekNum === 4) progressiveFocus = `${sourceDay.focus} (Phase 4: Hypertrophy Overload)`;
      else progressiveFocus = `${sourceDay.focus} (Phase 5: Strength Consolidation)`;
    }

    schedule.push({
      day: i + 1,
      focus: progressiveFocus,
      estimatedDuration: isRest ? 0 : (sourceDay.estimatedDuration || duration),
      exercises: isRest ? [] : sourceDay.exercises.map(ex => ({ ...ex })),
      isCompleted: false
    });
  }

  return {
    onboarded: true,
    goal,
    targetAreas,
    level,
    equipment: formData.equipment || ['Full Gym'],
    daysPerWeek,
    duration,
    split,
    planGeneratedAt: new Date().toISOString(),
    schedule
  };
}

export default function FitnessOnboarding() {
  const navigate = useNavigate();
  const { refreshUser, setUser } = useUser();
  const { theme, toggleTheme } = useTheme();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Always start each onboarding step at the top of the screen (desktop & mobile)
  useEffect(() => {
    const htmlEl = document.documentElement;
    const prevBehavior = htmlEl.style.scrollBehavior;
    htmlEl.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    htmlEl.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    requestAnimationFrame(() => {
      htmlEl.style.scrollBehavior = prevBehavior;
    });
  }, [step]);
  
  const [formData, setFormData] = useState({
    goal: '',
    level: 'Beginner',
    gender: 'Male',
    weight: 70,
    height: 175,
    age: 25,
    equipment: [],
    daysPerWeek: 4,
    duration: 45,
    split: 'Push/Pull/Legs',
    restStyle: 'consecutive',
    workoutDays: [1, 2, 3, 4],
    dayPlans: {},
    targetAreas: []
  });

  const [dayMuscleInputs, setDayMuscleInputs] = useState({});
  const [errorMsg, setErrorMsg] = useState('');

  // Live BMI & BMR Calculations
  const bmi = React.useMemo(() => {
    const w = Number(formData.weight) || 70;
    const h = (Number(formData.height) || 175) / 100;
    return (w / (h * h)).toFixed(1);
  }, [formData.weight, formData.height]);

  const bmiCategory = React.useMemo(() => {
    const val = parseFloat(bmi);
    if (val < 18.5) return { label: 'Underweight / Lean', color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30' };
    if (val < 25) return { label: 'Optimal / Fit Weight 🎯', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30' };
    if (val < 30) return { label: 'Overweight Range', color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30' };
    return { label: 'High Bodyfat', color: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30' };
  }, [bmi]);

  const estBmr = React.useMemo(() => {
    const w = Number(formData.weight) || 70;
    const h = Number(formData.height) || 175;
    const a = Number(formData.age) || 25;
    return Math.round(10 * w + 6.25 * h - 5 * a + (formData.gender === 'Male' ? 5 : -161));
  }, [formData.weight, formData.height, formData.age, formData.gender]);

  const adjustNumber = (field, delta, min, max) => {
    setFormData(prev => {
      const current = Number(prev[field]) || min;
      const next = Math.max(min, Math.min(max, current + delta));
      return { ...prev, [field]: next };
    });
  };

  const handleDaysPerWeekChange = (n) => {
    const num = Number(n);
    const newDays = Array.from({ length: num }, (_, i) => i + 1);
    setFormData(prev => ({
      ...prev,
      daysPerWeek: num,
      workoutDays: newDays,
      restStyle: 'consecutive'
    }));
  };

  const toggleDayPill = (dayNum) => {
    setFormData(prev => {
      const currentDays = Array.isArray(prev.workoutDays) && prev.workoutDays.length > 0
        ? [...prev.workoutDays]
        : Array.from({ length: prev.daysPerWeek }, (_, i) => i + 1);

      let updated;
      if (currentDays.includes(dayNum)) {
        if (currentDays.length <= 2) return prev; // Keep at least 2 active days
        updated = currentDays.filter(d => d !== dayNum);
      } else {
        if (currentDays.length >= 6) return prev; // Keep at most 6 active days
        updated = [...currentDays, dayNum].sort((a, b) => a - b);
      }
      return {
        ...prev,
        workoutDays: updated,
        daysPerWeek: updated.length,
        restStyle: 'custom'
      };
    });
  };

  const applyWeekdayPreset = (daysArray) => {
    setErrorMsg('');
    setFormData(prev => ({
      ...prev,
      workoutDays: daysArray,
      daysPerWeek: daysArray.length,
      restStyle: daysArray.length === 6 ? 'consecutive' : 'custom'
    }));
  };

  const handleDayMuscleInput = (dayNum, rawValue) => {
    setErrorMsg('');
    setDayMuscleInputs(prev => ({ ...prev, [dayNum]: rawValue }));
    const parsed = parseMuscleInput(rawValue);
    setFormData(prev => {
      const currentDays = Array.isArray(prev.workoutDays) && prev.workoutDays.length > 0
        ? [...prev.workoutDays]
        : Array.from({ length: prev.daysPerWeek }, (_, i) => i + 1);
      const nextDays = parsed.length > 0 && !currentDays.includes(dayNum) && currentDays.length < 6
        ? [...currentDays, dayNum].sort((a, b) => a - b)
        : currentDays;
      return {
        ...prev,
        workoutDays: nextDays,
        daysPerWeek: nextDays.length,
        dayPlans: {
          ...(prev.dayPlans || {}),
          [dayNum]: parsed
        }
      };
    });
  };

  const toggleDayMuscleChip = (dayNum, muscleLabel) => {
    setErrorMsg('');
    const current = Array.isArray(formData.dayPlans?.[dayNum]) ? formData.dayPlans[dayNum] : [];
    const updated = current.includes(muscleLabel)
      ? current.filter(m => m !== muscleLabel)
      : [...current, muscleLabel];
    const joinedText = updated.join(', ');
    setDayMuscleInputs(prev => ({ ...prev, [dayNum]: joinedText }));
    setFormData(prev => {
      const currentDays = Array.isArray(prev.workoutDays) && prev.workoutDays.length > 0
        ? [...prev.workoutDays]
        : Array.from({ length: prev.daysPerWeek }, (_, i) => i + 1);
      const nextDays = updated.length > 0 && !currentDays.includes(dayNum) && currentDays.length < 6
        ? [...currentDays, dayNum].sort((a, b) => a - b)
        : currentDays;
      return {
        ...prev,
        workoutDays: nextDays,
        daysPerWeek: nextDays.length,
        dayPlans: {
          ...(prev.dayPlans || {}),
          [dayNum]: updated
        }
      };
    });
  };

  const toggleArrayItem = (key, value) => {
    setErrorMsg('');
    setFormData(prev => {
      const arr = prev[key] || [];
      if (arr.includes(value)) {
        return { ...prev, [key]: arr.filter(i => i !== value) };
      } else {
        return { ...prev, [key]: [...arr, value] };
      }
    });
  };

  const updateForm = (key, value) => {
    setErrorMsg('');
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const toggleTargetArea = (area) => {
    setErrorMsg('');
    setFormData(prev => {
      let newAreas;
      if (area === 'fullbody') {
        newAreas = ['fullbody'];
      } else {
        newAreas = prev.targetAreas.filter(a => a !== 'fullbody');
        if (newAreas.includes(area)) {
          newAreas = newAreas.filter(a => a !== area);
        } else {
          newAreas.push(area);
        }
      }
      return { ...prev, targetAreas: newAreas };
    });
  };

  const handleNext = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMsg('');
    if (step === 1 && !formData.goal) return setErrorMsg("Please select a fitness goal to continue.");
    if (step === 3 && formData.equipment.length === 0) return setErrorMsg("Please select at least one available equipment.");
    if (step < 4) setStep(step + 1);
    else generateAIPlan();
  };

  const generateAIPlan = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const payload = {
        ...formData,
        targetAreas: formData.targetAreas.length === 0 ? ['fullbody'] : formData.targetAreas
      };
      
      let generatedPlan = null;

      try {
        generatedPlan = await workoutApi.generateAIPlan(payload);
      } catch (apiErr) {
        console.warn("[FitnessOnboarding] Backend API error, activating localized fallback generator:", apiErr.message);
        generatedPlan = generateFallbackPlan(payload);

        try {
          const raw = localStorage.getItem('fitkart_user');
          const localUser = raw ? JSON.parse(raw) : {};
          const updatedUser = {
            ...localUser,
            fitnessStats: {
              ...(localUser.fitnessStats || {}),
              fitnessPlan: generatedPlan
            }
          };
          localStorage.setItem('fitkart_user', JSON.stringify(updatedUser));
          if (typeof setUser === 'function') {
            setUser(updatedUser);
          }
        } catch (storageErr) {
          console.error("Storage update error:", storageErr);
        }

        try {
          await authApi.updateProfile({
            fitnessStats: {
              fitnessPlan: generatedPlan
            }
          });
        } catch (cloudErr) {
          console.warn("[FitnessOnboarding] Cloud sync notice:", cloudErr.message);
        }
      }
      
      if (typeof refreshUser === 'function') {
        try { await refreshUser(); } catch (rErr) {}
      }
      
      setLoading(false);
      navigate('/fitness');
    } catch (err) {
      console.error("Failed to generate plan", err);
      const fallback = generateFallbackPlan(formData);
      try {
        const raw = localStorage.getItem('fitkart_user');
        const localUser = raw ? JSON.parse(raw) : {};
        const updatedUser = {
          ...localUser,
          fitnessStats: {
            ...(localUser.fitnessStats || {}),
            fitnessPlan: fallback
          }
        };
        localStorage.setItem('fitkart_user', JSON.stringify(updatedUser));
        if (typeof setUser === 'function') {
          setUser(updatedUser);
        }
        await authApi.updateProfile({
          fitnessStats: {
            fitnessPlan: fallback
          }
        }).catch(() => {});
      } catch (e) {}
      setLoading(false);
      navigate('/fitness');
    }
  };

  const GOALS = [
    {
      id: 'Lose Weight',
      label: 'Lose Weight',
      tag: 'Fat Loss & Shred',
      desc: 'Burn calories, accelerate metabolic rate & sculpt lean muscular definition',
      icon: Flame,
      color: 'from-amber-500 to-rose-500',
      badge: 'High Calorie Burn 🔥',
      accentGlow: 'rgba(244, 63, 94, 0.25)'
    },
    {
      id: 'Build Muscle',
      label: 'Build Muscle',
      tag: 'Hypertrophy & Size',
      desc: 'Optimal hypertrophy volume & progressive overload for maximum lean mass',
      icon: Target,
      color: 'from-blue-500 to-indigo-600',
      badge: 'Anabolic Stimulus ⚡',
      accentGlow: 'rgba(59, 130, 246, 0.25)'
    },
    {
      id: 'Get Fit',
      label: 'Get Fit & Athletic',
      tag: 'Stamina & Longevity',
      desc: 'Enhance cardiovascular capacity, VO2 max, functional stamina & daily vitality',
      icon: ActivityIcon,
      color: 'from-emerald-400 to-teal-500',
      badge: 'Daily Vitality 🌿',
      accentGlow: 'rgba(16, 185, 129, 0.25)'
    },
    {
      id: 'Build Strength',
      label: 'Build Raw Strength',
      tag: 'Peak Power & PRs',
      desc: 'Heavy compound barbell mastery to push high neuromuscular strength & personal records',
      icon: Dumbbell,
      color: 'from-violet-500 to-purple-600',
      badge: 'Maximum Force 💥',
      accentGlow: 'rgba(139, 92, 246, 0.25)'
    }
  ];

  const EQUIPMENT_LIST = [
    { id: 'Full Gym', label: 'Full Commercial Gym', desc: 'Cables, racks, leg press & full machines', icon: '🏢' },
    { id: 'Dumbbells', label: 'Dumbbells', desc: 'Pairs of adjustable or fixed weight dumbbells', icon: '🏋️' },
    { id: 'Barbell', label: 'Barbell & Plates', desc: 'Olympic bar, weight plates & squat rack', icon: '🏋️‍♂️' },
    { id: 'Machines', label: 'Gym Machines', desc: 'Pulley cables, smith machine & leg curls', icon: '⚙️' },
    { id: 'Resistance Bands', label: 'Resistance Bands', desc: 'Loop bands, pull-up assist & tube sets', icon: '🎗️' },
    { id: 'Bodyweight', label: 'Bodyweight Only', desc: 'Zero equipment / Calisthenics & floor work', icon: '🤸' },
    { id: 'Home', label: 'Home Gym Setup', desc: 'Bench, pull-up bar & basic weights', icon: '🏠' }
  ];

  const LEVELS = [
    { id: 'Beginner', label: 'Beginner', sub: 'Starting fresh (< 6 months)', tag: 'Foundation & Form' },
    { id: 'Intermediate', label: 'Intermediate', sub: 'Consistent lifting (6m - 2 yrs)', tag: 'Progressive Overload' },
    { id: 'Advanced', label: 'Advanced', sub: 'Dedicated athlete (2+ years)', tag: 'High Volume & Peak PRs' }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#080b11] text-slate-900 dark:text-white flex flex-col items-center justify-center p-6 font-sans relative overflow-hidden transition-colors duration-300">
        {/* Fullscreen Atmospheric Gym Background Image */}
        <div 
          className="fixed inset-0 w-full h-full pointer-events-none z-0 bg-cover bg-center bg-no-repeat opacity-20 dark:opacity-35 scale-105"
          style={{ backgroundImage: `url('${import.meta.env.BASE_URL}workout-bg.jpg')` }}
        />
        <div className="fixed inset-0 w-full h-full bg-slate-50/85 dark:bg-[#080b11]/85 backdrop-blur-[3px] pointer-events-none z-0" />
        
        {/* Futuristic ambient glow */}
        <div className="absolute w-[500px] h-[500px] bg-gradient-to-tr from-emerald-500/20 to-blue-500/20 rounded-full blur-[120px] pointer-events-none z-0" />
        
        <div className="relative z-10 flex flex-col items-center max-w-sm w-full text-center bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl">
          <div className="relative w-28 h-28 mb-8">
            <div className="absolute inset-0 border-4 border-slate-200 dark:border-slate-800 rounded-full" />
            <div className="absolute inset-0 border-4 border-emerald-500 rounded-full border-t-transparent animate-spin" />
            <div className="absolute inset-2 border-2 border-dashed border-teal-400/40 rounded-full animate-spin [animation-duration:8s]" />
            <Sparkles size={34} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-emerald-500 animate-pulse" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-widest mb-3">
            <Sparkles size={12} /> AI Calibrator
          </div>
          
          <h2 className="text-2xl font-black mb-2 text-slate-900 dark:text-white tracking-tight">
            Synthesizing 30-Day Protocol...
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed mb-6">
            Calibrating volume, progressive overload benchmarks, and recovery schedule specifically for your biometrics.
          </p>

          <div className="w-full bg-slate-200 dark:bg-slate-800/80 rounded-full h-1.5 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-blue-500 rounded-full animate-[shimmer_1.5s_infinite_linear] [background-size:200%_100%]" />
          </div>
        </div>
      </div>
    );
  }

  const selectedGoalObj = GOALS.find(g => g.id === formData.goal);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#080b11] text-slate-900 dark:text-slate-100 font-sans flex flex-col transition-colors duration-300 relative selection:bg-emerald-500 selection:text-white overflow-x-hidden">
      {/* Fullscreen Atmospheric Gym Background Image */}
      <div 
        className="fixed inset-0 w-full h-full pointer-events-none z-0 bg-cover bg-center bg-no-repeat transition-all duration-700 opacity-20 dark:opacity-30 scale-105"
        style={{ backgroundImage: `url('${import.meta.env.BASE_URL}workout-bg.jpg')` }}
      />

      {/* Frosted Glass Overlay */}
      <div className="fixed inset-0 w-full h-full bg-slate-50/85 dark:bg-[#080b11]/85 backdrop-blur-[3px] pointer-events-none z-0 transition-colors duration-300" />

      {/* Subtle Background Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-emerald-500/15 dark:bg-emerald-500/20 rounded-full blur-[140px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-blue-500/15 dark:bg-blue-500/20 rounded-full blur-[140px]" />
      </div>

      {/* Modern Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#0c0f14]/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-95 border border-slate-200/50 dark:border-slate-700/50 mr-1"
                title="Go back"
              >
                <ChevronLeft size={20} />
              </button>
            )}
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md font-black text-base">
              F
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white">FitKart AI</span>
              <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full ml-2 hidden sm:inline-block">
                Protocol Generator
              </span>
            </div>
          </div>

          {/* Stepper Center Indicator */}
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1.5 mb-1">
              {[1, 2, 3, 4].map(s => (
                <div
                  key={s}
                  className={`h-1.5 rounded-full transition-all duration-400 ${
                    s === step
                      ? 'w-7 sm:w-8 bg-emerald-500 dark:bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)]'
                      : s < step
                      ? 'w-3.5 sm:w-4 bg-emerald-500/70 dark:bg-emerald-500/60'
                      : 'w-3 sm:w-3.5 bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Step {step} of 4 • {['Goal', 'Biometrics', 'Equipment', 'Schedule'][step - 1]}
            </span>
          </div>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-95 border border-slate-200/50 dark:border-slate-700/50"
          >
            {theme === 'dark' ? (
              <Sun size={19} className="text-amber-400 animate-in spin-in-180 duration-300" />
            ) : (
              <Moon size={19} className="text-slate-700 animate-in spin-in-180 duration-300" />
            )}
          </button>
        </div>
      </header>

      {/* Main Form Content */}
      <main className="flex-1 px-4 sm:px-6 py-6 sm:py-8 max-w-6xl mx-auto w-full relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Interactive Form Card Column */}
          <div className="lg:col-span-7 xl:col-span-8 bg-white/95 dark:bg-slate-900/90 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-800/90 rounded-3xl p-5 sm:p-8 shadow-2xl transition-all flex flex-col">
            {errorMsg && (
              <div className="mb-5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-600 dark:text-rose-400 text-xs sm:text-sm font-bold flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2">
                <Info size={16} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

        {/* STEP 1: GOAL */}
        {step === 1 && (
          <div className="animate-in fade-in slide-in-from-bottom-3 duration-400 flex-1 flex flex-col">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-2.5">
                <Sparkles size={12} /> Target Calibration
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-tight mb-2">
                What&apos;s your primary fitness goal?
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
                Choose the focus of your 30-day program. Our AI will optimize training volume, cadence, and metabolic burn around this objective.
              </p>
            </div>

            <div className="space-y-3.5 mb-8">
              {GOALS.map(goal => {
                const isSelected = formData.goal === goal.id;
                const IconComponent = goal.icon;
                return (
                  <div
                    key={goal.id}
                    onClick={() => updateForm('goal', goal.id)}
                    className={`group relative p-4 sm:p-5 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex items-center gap-4 ${
                      isSelected
                        ? 'border-emerald-500 dark:border-emerald-400 bg-white dark:bg-slate-900/90 shadow-[0_4px_25px_rgba(16,185,129,0.18)] dark:shadow-[0_0_30px_rgba(16,185,129,0.22)] ring-1 ring-emerald-500/30'
                        : 'border-slate-200/90 dark:border-slate-800/90 bg-white/80 dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900 shadow-sm'
                    }`}
                  >
                    {/* Icon Container with Signature Gradient */}
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-md ${
                      isSelected
                        ? `bg-gradient-to-br ${goal.color} text-white shadow-lg`
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60'
                    }`}>
                      <IconComponent size={26} strokeWidth={2.2} />
                    </div>

                    {/* Text Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-md">
                          {goal.tag}
                        </span>
                        {isSelected && (
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md hidden sm:inline">
                            {goal.badge}
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
                        {goal.label}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-normal">
                        {goal.desc}
                      </p>
                    </div>

                    {/* Selection Radio Indicator */}
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm scale-110'
                        : 'border-slate-300 dark:border-slate-700 bg-transparent group-hover:border-slate-400'
                    }`}>
                      {isSelected && <Check size={14} strokeWidth={3} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: BIOMETRICS & STATS */}
        {step === 2 && (
          <div className="animate-in fade-in slide-in-from-bottom-3 duration-400 flex-1 flex flex-col">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 text-xs font-bold uppercase tracking-wider mb-2.5">
                <Sparkles size={12} /> Metabolic Calibration
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-tight mb-2">
                Tell us about your body & experience
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
                We calculate your base metabolic rate, recovery capacity, and optimal loading volume.
              </p>
            </div>

            <div className="space-y-5 mb-8">
              {/* Gender Selection */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Biological Gender
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'Male', label: 'Male', icon: '👨' },
                    { id: 'Female', label: 'Female', icon: '👩' }
                  ].map(g => {
                    const isSelected = formData.gender === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => updateForm('gender', g.id)}
                        className={`p-3.5 rounded-2xl border-2 font-black text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 dark:border-emerald-400 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm ring-1 ring-emerald-500/30'
                            : 'border-slate-200/90 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                        }`}
                      >
                        <span className="text-lg">{g.icon}</span>
                        <span>{g.label}</span>
                        {isSelected && <Check size={16} className="text-emerald-500 shrink-0 ml-1" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Experience Level */}
              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Training Experience
                </label>
                <div className="space-y-2.5">
                  {LEVELS.map(lvl => {
                    const isSelected = formData.level === lvl.id;
                    return (
                      <div
                        key={lvl.id}
                        onClick={() => updateForm('level', lvl.id)}
                        className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-emerald-500 dark:border-emerald-400 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm ring-1 ring-emerald-500/30'
                            : 'border-slate-200/90 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">{lvl.label}</h4>
                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                              {lvl.tag}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{lvl.sub}</p>
                        </div>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 dark:border-slate-700'
                        }`}>
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Numeric Inputs with Steppers (Age, Weight, Height) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Age */}
                <div className="p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Age</span>
                    <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Years</span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => adjustNumber('age', -1, 14, 90)}
                      className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="number"
                      value={formData.age}
                      onChange={e => updateForm('age', e.target.value)}
                      className="w-14 text-center font-black text-2xl text-slate-900 dark:text-white bg-transparent outline-none p-0"
                    />
                    <button
                      type="button"
                      onClick={() => adjustNumber('age', 1, 14, 90)}
                      className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {/* Weight */}
                <div className="p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Weight</span>
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">kg</span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => adjustNumber('weight', -0.5, 30, 250)}
                      className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="number"
                      step="0.5"
                      value={formData.weight}
                      onChange={e => updateForm('weight', e.target.value)}
                      className="w-16 text-center font-black text-2xl text-slate-900 dark:text-white bg-transparent outline-none p-0"
                    />
                    <button
                      type="button"
                      onClick={() => adjustNumber('weight', 0.5, 30, 250)}
                      className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {/* Height */}
                <div className="p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Height</span>
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">cm</span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => adjustNumber('height', -1, 100, 240)}
                      className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="number"
                      value={formData.height}
                      onChange={e => updateForm('height', e.target.value)}
                      className="w-16 text-center font-black text-2xl text-slate-900 dark:text-white bg-transparent outline-none p-0"
                    />
                    <button
                      type="button"
                      onClick={() => adjustNumber('height', 1, 100, 240)}
                      className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Real-time Metabolic Health Card */}
              <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Heart size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900 dark:text-white">BMI: {bmi}</span>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${bmiCategory.color}`}>
                        {bmiCategory.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Estimated Basal Burn: <span className="font-bold text-slate-700 dark:text-slate-200">~{estBmr} kcal/day</span>
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">
                    Auto Calibrated ✓
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: EQUIPMENT */}
        {step === 3 && (
          <div className="animate-in fade-in slide-in-from-bottom-3 duration-400 flex-1 flex flex-col">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 text-xs font-bold uppercase tracking-wider mb-2.5">
                <Dumbbell size={12} /> Training Environment
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-tight mb-2">
                What equipment do you have access to?
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
                Select everything you can use. Our AI ensures every prescribed exercise matches your setup.
              </p>
            </div>

            {/* Quick helper buttons */}
            <div className="flex items-center gap-2 mb-4">
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, equipment: EQUIPMENT_LIST.map(e => e.id) }))}
                className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, equipment: ['Bodyweight'] }))}
                className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Bodyweight Only
              </button>
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, equipment: [] }))}
                className="text-xs font-extrabold px-3 py-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors ml-auto"
              >
                Clear
              </button>
            </div>

            <div className="space-y-2.5 mb-8">
              {EQUIPMENT_LIST.map(eq => {
                const isSelected = formData.equipment.includes(eq.id);
                return (
                  <div
                    key={eq.id}
                    onClick={() => toggleArrayItem('equipment', eq.id)}
                    className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-emerald-500 dark:border-emerald-400 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm ring-1 ring-emerald-500/30'
                        : 'border-slate-200/90 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="text-2xl shrink-0">{eq.icon}</span>
                      <div>
                        <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-tight">
                          {eq.label}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {eq.desc}
                        </p>
                      </div>
                    </div>

                    <div className={`w-6 h-6 rounded-xl border-2 flex items-center justify-center shrink-0 transition-all ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm scale-105'
                        : 'border-slate-300 dark:border-slate-700 bg-transparent'
                    }`}>
                      {isSelected && <Check size={14} strokeWidth={3} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4: TRAINING SPLIT & DETAILS */}
        {step === 4 && (
          <div className="animate-in fade-in slide-in-from-bottom-3 duration-400 flex-1 flex flex-col space-y-6 mb-8">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-2.5">
                <Calendar size={12} /> Schedule Architecture
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-tight mb-2">
                Configure your weekly routine
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
                Fine-tune your training cadence and target priority muscle groups.
              </p>
            </div>

            {/* Days & Duration Selectors */}
            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm">
                <label className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  <Calendar size={13} className="text-emerald-500" />
                  <span>Workouts / Week</span>
                </label>
                <select
                  value={formData.daysPerWeek}
                  onChange={e => handleDaysPerWeekChange(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white font-black outline-none text-sm cursor-pointer"
                >
                  {[2, 3, 4, 5, 6].map(n => (
                    <option key={n} value={n} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">
                      {n} Days / Week
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm">
                <label className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  <Clock size={13} className="text-blue-500" />
                  <span>Session Length</span>
                </label>
                <select
                  value={formData.duration}
                  onChange={e => updateForm('duration', Number(e.target.value))}
                  className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-900 dark:text-white font-black outline-none text-sm cursor-pointer"
                >
                  <option value={30} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">30 Minutes (Express)</option>
                  <option value={45} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">45 Minutes (Optimal)</option>
                  <option value={60} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">60 Minutes (Deep Volume)</option>
                  <option value={90} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">90 Minutes (Hardcore)</option>
                </select>
              </div>
            </div>

            {/* Training Split */}
            <div className="p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm">
              <label className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                <Layers size={13} className="text-violet-500" />
                <span>Training Split Architecture</span>
              </label>
              <select
                value={formData.split}
                onChange={e => updateForm('split', e.target.value)}
                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-900 dark:text-white font-black outline-none text-sm cursor-pointer"
              >
                <option value="Push/Pull/Legs" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">
                  Push / Pull / Legs (PPL) — Gold Standard for 3-6 Days
                </option>
                <option value="Upper/Lower" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">
                  Upper / Lower Split — High Frequency Balance (4 Days)
                </option>
                <option value="Full Body" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">
                  Full Body Routine — Recommended for 2-3 Days
                </option>
                <option value="Bro Split" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">
                  Body Part Split (Bro Split) — 1 Dedicated Group Daily
                </option>
              </select>
            </div>

            {/* Interactive Monday-Sunday Schedule & Custom Per-Day Muscle Planner */}
            <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                    Weekly Day & Muscle Planner (Mon – Sat)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Pick your workout days (up to 6 days Mon–Sat) & type/select muscles for each day (e.g. <strong>chest, triceps</strong> → 4 + 4 workouts).
                  </p>
                </div>
                <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 shrink-0 w-fit">
                  {formData.daysPerWeek} Workout • {7 - formData.daysPerWeek} Rest
                </span>
              </div>

              {/* Quick Schedule Presets */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Mon–Sat (6 Days)', days: [1, 2, 3, 4, 5, 6] },
                  { label: 'Mon–Fri (5 Days)', days: [1, 2, 3, 4, 5] },
                  { label: '4 Days', days: [1, 2, 4, 5] },
                  { label: '3 Days (Mon/Wed/Fri)', days: [1, 3, 5] }
                ].map(preset => {
                  const activeList = Array.isArray(formData.workoutDays) && formData.workoutDays.length > 0
                    ? formData.workoutDays
                    : Array.from({ length: formData.daysPerWeek }, (_, i) => i + 1);
                  const isMatch = activeList.length === preset.days.length && preset.days.every(d => activeList.includes(d));
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyWeekdayPreset(preset.days)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                        isMatch
                          ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* 7-Day Mon–Sun Toggle Strip */}
              <div className="grid grid-cols-7 gap-1.5 pt-1">
                {[1, 2, 3, 4, 5, 6, 7].map(d => {
                  const activeList = Array.isArray(formData.workoutDays) && formData.workoutDays.length > 0
                    ? formData.workoutDays
                    : Array.from({ length: formData.daysPerWeek }, (_, i) => i + 1);
                  const isGym = activeList.includes(d);
                  const shortDay = WEEKDAY_SHORT[d - 1];

                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDayPill(d)}
                      title={`${WEEKDAY_NAMES[d - 1]}: Click to set as ${isGym ? 'Rest' : 'Workout'}`}
                      className={`py-2.5 px-1 rounded-xl flex flex-col items-center justify-center text-center border-2 transition-all cursor-pointer active:scale-95 ${
                        isGym
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-black shadow-sm ring-1 ring-emerald-500/30'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase">{shortDay}</span>
                      <span className="text-[10px] font-black uppercase mt-0.5">
                        {isGym ? 'Gym' : 'Rest'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Per-Day Custom Muscle Input Rows (Monday to Saturday + Sunday if selected) */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                {[1, 2, 3, 4, 5, 6, 7].map(d => {
                  const activeList = Array.isArray(formData.workoutDays) && formData.workoutDays.length > 0
                    ? formData.workoutDays
                    : Array.from({ length: formData.daysPerWeek }, (_, i) => i + 1);
                  const isGym = activeList.includes(d);
                  if (!isGym && d === 7) return null; // Keep Sunday hidden when Rest unless toggled active

                  const dayLabel = WEEKDAY_NAMES[d - 1];
                  const selectedMuscles = Array.isArray(formData.dayPlans?.[d]) ? formData.dayPlans[d] : [];
                  const inputVal = dayMuscleInputs[d] !== undefined
                    ? dayMuscleInputs[d]
                    : selectedMuscles.join(', ');
                  const perCount = selectedMuscles.length <= 2 ? 4 : 3;

                  return (
                    <div
                      key={d}
                      className={`p-3 rounded-2xl border transition-all ${
                        isGym
                          ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/80'
                          : 'bg-slate-100/60 dark:bg-slate-900/40 border-slate-200/50 dark:border-slate-800/50 opacity-75'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <div className="flex items-center justify-between sm:justify-start gap-2 sm:w-32 shrink-0">
                          <span className={`text-xs font-black ${isGym ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                            {dayLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleDayPill(d)}
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full border cursor-pointer transition-colors ${
                              isGym
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {isGym ? 'Workout' : 'Rest'}
                          </button>
                        </div>

                        {isGym ? (
                          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
                            <input
                              type="text"
                              value={inputVal}
                              onChange={(e) => handleDayMuscleInput(d, e.target.value)}
                              placeholder={`Type muscles for ${dayLabel} (e.g. chest, triceps)`}
                              className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                            />
                            {selectedMuscles.length > 0 && (
                              <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                                {selectedMuscles.map(m => `${m} (${perCount})`).join(' + ')} = {selectedMuscles.length * perCount} Workouts
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-slate-400 italic">
                            Rest &amp; Recovery Day (tap Workout to enable)
                          </span>
                        )}
                      </div>

                      {isGym && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5 sm:pl-[8.5rem]">
                          {CUSTOM_DAY_MUSCLES.map(m => {
                            const isPicked = selectedMuscles.includes(m);
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => toggleDayMuscleChip(d, m)}
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border transition-all cursor-pointer ${
                                  isPicked
                                    ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm'
                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
                                }`}
                              >
                                {isPicked ? '✓ ' : '+ '}{m}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Target Muscle Focus Scanner */}
            <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">Priority Muscle Specialization</h4>
                    <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                      ⚡ Active AI Injection
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Select any muscles on the body map below. Dedicated focus exercises & bonus sets for chosen muscles will be directly built into your 30-day plan.
                  </p>
                </div>
                {formData.targetAreas.length > 0 && !formData.targetAreas.includes('fullbody') && (
                  <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 shrink-0">
                    {formData.targetAreas.length} Active
                  </span>
                )}
              </div>

              {/* Dynamic Status Notification */}
              {formData.targetAreas.length > 0 && !formData.targetAreas.includes('fullbody') ? (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-700 dark:text-emerald-300 font-bold animate-in fade-in">
                  <Sparkles size={16} className="text-emerald-500 shrink-0" />
                  <span>
                    Priority Engine Engaged: Dedicated sets for <strong>{formData.targetAreas.map(id => TARGET_AREAS.find(t => t.id === id)?.label || id).join(', ')}</strong> will be injected into your daily workouts!
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Info size={14} className="shrink-0 text-slate-400" />
                  <span>Tap muscles on the body map below (e.g. Biceps, Back, Triceps, Shoulders) to prioritize them in your routine.</span>
                </div>
              )}

              {/* Muscular Figure Interactive Scanner */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800/80 flex flex-col items-center shadow-inner">
                <MuscularBodySelect selectedParts={formData.targetAreas} togglePart={toggleTargetArea} />
              </div>

              {/* Quick Muscle Pills */}
              <div className="flex flex-wrap gap-1.5 justify-center pt-1">
                {TARGET_AREAS.map(part => {
                  const isSel = formData.targetAreas.includes(part.id);
                  return (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => toggleTargetArea(part.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        isSel
                          ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 scale-105'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700/60'
                      }`}
                    >
                      {isSel && '✓ '}
                      {part.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
          </div>{/* End of Left / Main Step Form Card */}

          {/* Right: Live AI Plan Architecture & Motivation Side Column (Desktop Only) */}
          <aside className="hidden lg:flex lg:col-span-5 xl:col-span-4 flex-col gap-5 sticky top-24">
            {/* Live AI Calibration HUD Card */}
            <div className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-800/90 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Live Protocol HUD
                  </span>
                </div>
                <span className="text-xs font-black text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full border border-slate-200/50 dark:border-slate-700/50">
                  {step * 25}% Calibrated
                </span>
              </div>

              {/* Progress Meter */}
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-blue-500 rounded-full transition-all duration-500"
                  style={{ width: `${step * 25}%` }}
                />
              </div>

              {/* Dynamic Metrics */}
              <div className="space-y-2.5 pt-1">
                {/* Goal Metric */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-sm">
                      🎯
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Primary Goal</div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {selectedGoalObj ? selectedGoalObj.label : 'Select in Step 1'}
                      </div>
                    </div>
                  </div>
                  {selectedGoalObj && (
                    <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                      {selectedGoalObj.tag}
                    </span>
                  )}
                </div>

                {/* Biometrics Metric */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-sm">
                      ⚖️
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Metabolic Baseline</div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        BMI {bmi} • ~{estBmr} kcal/day
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md">
                    {formData.gender} ({formData.level})
                  </span>
                </div>

                {/* Equipment Metric */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center font-bold text-sm">
                      🏋️
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Gear Setup</div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {formData.equipment.length > 0 ? `${formData.equipment.length} Categories Active` : 'Bodyweight Only'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-violet-600 dark:text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-md">
                    {formData.equipment.includes('Full Gym') ? 'Commercial' : 'Tailored'}
                  </span>
                </div>

                {/* Schedule Metric */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-sm">
                      📅
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Cadence & Split</div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {formData.daysPerWeek} Days/Wk • {formData.duration}m
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md">
                    {formData.split}
                  </span>
                </div>

                {/* Target Priority Muscles Metric */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-sm shrink-0">
                      💪
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Priority Targets</div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {formData.targetAreas.length > 0 && !formData.targetAreas.includes('fullbody')
                          ? formData.targetAreas.map(id => TARGET_AREAS.find(t => t.id === id)?.label || id).join(', ')
                          : 'Full Body Balanced'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-black text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md shrink-0 ml-1">
                    {formData.targetAreas.length > 0 && !formData.targetAreas.includes('fullbody') ? `${formData.targetAreas.length} Active` : 'All Balanced'}
                  </span>
                </div>
              </div>
            </div>

            {/* Holographic Biomechanics Visual Card */}
            <div className="relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-2xl group bg-slate-950">
              <div 
                className="h-44 w-full bg-cover bg-center transition-transform duration-700 group-hover:scale-105 opacity-90"
                style={{ backgroundImage: `url('${import.meta.env.BASE_URL}holo-workout.jpg')` }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/65 to-transparent flex flex-col justify-end p-4 text-white">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-[10px] font-black uppercase tracking-wider w-fit mb-1.5 backdrop-blur-md">
                  <Sparkles size={11} /> FitKart AI Biomechanics
                </div>
                <h4 className="font-black text-sm tracking-tight text-white leading-tight">
                  Dynamic Kinetic Programming
                </h4>
                <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
                  Calibrating every set, rep tempo, and rest period to deliver maximum results with zero wasted effort.
                </p>
              </div>
            </div>

            {/* Precision Quality Badges */}
            <div className="p-4 rounded-3xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 shadow-lg space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-sm shrink-0">
                  ⚡
                </div>
                <div>
                  <h5 className="text-xs font-black text-slate-900 dark:text-white">Progressive Overload</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Auto-calculated weights & target rep brackets.</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center font-black text-sm shrink-0">
                  🛡️
                </div>
                <div>
                  <h5 className="text-xs font-black text-slate-900 dark:text-white">Injury Prevention</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Integrated warmups & cooldown mobility circuits.</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center font-black text-sm shrink-0">
                  🎬
                </div>
                <div>
                  <h5 className="text-xs font-black text-slate-900 dark:text-white">Form Guidance</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Form tips & cues for every single prescribed exercise.</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Sticky Bottom Action Bar with Frosted Glass */}
      <footer className="sticky bottom-0 z-30 bg-white/90 dark:bg-[#0c0f14]/90 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 p-4 transition-colors">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="hidden sm:flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-sm border border-emerald-500/20">
              {step}/4
            </div>
            <div>
              <p className="text-xs font-black text-slate-900 dark:text-white">
                {['Goal Alignment', 'Metabolic Calibration', 'Equipment Setup', 'Schedule Architecture'][step - 1]}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                FitKart AI 30-Day Precision Protocol
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="px-5 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold text-sm transition-all cursor-pointer flex items-center gap-1.5 shrink-0 border border-slate-200/60 dark:border-slate-700/60"
              >
                <ChevronLeft size={18} />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              disabled={step === 1 && !formData.goal}
              className={`flex-1 sm:flex-initial sm:min-w-[260px] py-3.5 px-6 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                step === 1 && !formData.goal
                  ? 'bg-slate-200 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-300/40 dark:border-slate-700/40'
                  : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-lg shadow-emerald-500/25 active:scale-[0.99] hover:shadow-emerald-500/40'
              }`}
            >
              <span>{step === 4 ? 'Generate Precision 30-Day Plan ⚡' : 'Continue to Next Step'}</span>
              <ChevronRight size={18} className={step === 1 && !formData.goal ? 'opacity-40' : 'animate-pulse'} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
