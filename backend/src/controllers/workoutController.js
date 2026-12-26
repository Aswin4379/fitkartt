import Workout from '../models/Workout.js';
import WorkoutSession from '../models/WorkoutSession.js';
import CustomRoutine from '../models/CustomRoutine.js';
import { logAuditEvent } from '../utils/auditLogger.js';

// @desc Get all workouts
// @route GET /api/workouts
export const getWorkouts = async (req, res) => {
  try {
    const workouts = await Workout.find({}).sort({ createdAt: 1 });
    res.json(workouts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Get workout by ID
// @route GET /api/workouts/:id
export const getWorkoutById = async (req, res) => {
  try {
    const { id } = req.params;
    let workout = await Workout.findOne({ id });
    if (!workout && id.match(/^[0-9a-fA-F]{24}$/)) {
      workout = await Workout.findById(id);
    }
    if (!workout) {
      return res.status(404).json({ message: 'Workout not found' });
    }
    res.json(workout);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

import User from '../models/User.js';

// @desc Save a workout session
// @route POST /api/workouts/sessions
export const saveWorkoutSession = async (req, res) => {
  try {
    const { name, exercises, durationSeconds, caloriesBurned, startTime, endTime } = req.body;
    
    // Validate that at least 1 set was completed before finishing a workout
    let totalSetsCount = 0;
    let completedSetsCount = 0;
    let completedExercisesCount = 0;
    const totalExercisesCount = Array.isArray(exercises) ? exercises.length : 0;

    (exercises || []).forEach(ex => {
      const sets = Array.isArray(ex.sets) ? ex.sets : [];
      totalSetsCount += sets.length;
      const doneForEx = sets.filter(s => s.isCompleted).length;
      completedSetsCount += doneForEx;
      if (sets.length > 0 && doneForEx === sets.length) {
        completedExercisesCount += 1;
      }
    });

    if (completedSetsCount === 0) {
      return res.status(400).json({
        message: 'Complete at least 1 exercise set before finishing your workout.'
      });
    }

    // 1. Calculate volume and muscle groups
    let totalVolume = 0;
    const muscleGroups = new Set();
    let prsHit = [];

    // Assuming user is fetched with full document to update PRs
    const user = await User.findById(req.user._id);
    if (!user) throw new Error('User not found');
    
    // Initialize stats safely if missing
    if (!user.fitnessStats) user.fitnessStats = {};
    if (!user.fitnessStats.streak) {
      user.fitnessStats.streak = { current: 0, best: 0, lastActiveDate: '', history: [] };
    }
    if (!user.fitnessStats.workoutStats) {
      user.fitnessStats.workoutStats = { completed: 0, time: 0, calories: 0, streak: 0, lastWorkoutDate: '' };
    }
    if (!user.fitnessStats.workoutPRs) user.fitnessStats.workoutPRs = {};
    if (!user.fitnessStats.muscleRecovery) {
      user.fitnessStats.muscleRecovery = { chest: 100, back: 100, shoulders: 100, biceps: 100, triceps: 100, forearms: 100, abs: 100, glutes: 100, quads: 100, hamstrings: 100, calves: 100 };
    }

    exercises?.forEach(ex => {
      let maxWeightForEx = 0;
      let maxRepsForEx = 0;
      let maxVolumeForEx = 0;
      let completedSets = 0;
      
      ex.sets?.forEach(set => {
        if (set.isCompleted) {
          completedSets++;
          const weight = Number(set.weight) || 0;
          const reps = Number(set.reps) || 0;
          const vol = weight * reps;
          totalVolume += vol;
          if (weight > maxWeightForEx) maxWeightForEx = weight;
          if (reps > maxRepsForEx) maxRepsForEx = reps;
          if (vol > maxVolumeForEx) maxVolumeForEx = vol;
        }
      });
      
      if (completedSets > 0) {
        // Extract muscles from target or targetMuscles
        let muscles = [];
        if (Array.isArray(ex.targetMuscles)) muscles.push(...ex.targetMuscles);
        else if (typeof ex.targetMuscles === 'string') muscles.push(ex.targetMuscles);
        if (Array.isArray(ex.target)) muscles.push(...ex.target);
        else if (typeof ex.target === 'string') muscles.push(ex.target);
        
        muscles.forEach(m => {
          muscleGroups.add(m.toLowerCase());
          // Reduce muscle recovery based on sets completed (e.g., 5% per set, max 50%)
          if (user.fitnessStats.muscleRecovery[m.toLowerCase()] !== undefined) {
            const fatigue = Math.min(50, completedSets * 5);
            user.fitnessStats.muscleRecovery[m.toLowerCase()] = Math.max(0, user.fitnessStats.muscleRecovery[m.toLowerCase()] - fatigue);
          }
        });
      }

      // Check PRs
      if (maxWeightForEx > 0 || maxVolumeForEx > 0) {
        const est1RM = Math.round(maxWeightForEx * (1 + maxRepsForEx / 30));
        const prevPR = user.fitnessStats.workoutPRs[ex.name] || {};
        const prevWeight = typeof prevPR === 'number' ? prevPR : (prevPR.weight?.value || 0);
        const prevVolume = typeof prevPR === 'number' ? 0 : (prevPR.volume?.value || 0);
        
        const todayStr = new Date().toISOString();
        let hitPR = false;
        
        let newPR = {
           weight: { value: Math.max(prevWeight, maxWeightForEx), date: maxWeightForEx > prevWeight ? todayStr : (prevPR.weight?.date || todayStr) },
           reps: { value: Math.max(typeof prevPR === 'number' ? 0 : (prevPR.reps?.value || 0), maxRepsForEx), date: maxRepsForEx > (prevPR.reps?.value || 0) ? todayStr : (prevPR.reps?.date || todayStr) },
           volume: { value: Math.max(prevVolume, maxVolumeForEx), date: maxVolumeForEx > prevVolume ? todayStr : (prevPR.volume?.date || todayStr) },
           oneRepMax: { value: Math.max(typeof prevPR === 'number' ? 0 : (prevPR.oneRepMax?.value || 0), est1RM), date: est1RM > (prevPR.oneRepMax?.value || 0) ? todayStr : (prevPR.oneRepMax?.date || todayStr) }
        };
        
        if (maxWeightForEx > prevWeight || maxVolumeForEx > prevVolume) {
          hitPR = true;
        }

        user.fitnessStats.workoutPRs[ex.name] = newPR;
        if (hitPR) prsHit.push(ex.name);
      }
    });
    
    // Set last updated time for recovery regeneration
    user.fitnessStats.muscleRecovery.lastUpdated = new Date();


    // 2. Update AI Plan if this was a scheduled day (strict sequential + 1 plan day per calendar day)
    const dayMatch = (name || '').match(/Day (\d+):/i) || (req.body.planDay ? [null, req.body.planDay] : null);
    if (dayMatch && user.fitnessStats.fitnessPlan?.schedule) {
      const dayNum = parseInt(dayMatch[1]);
      const schedule = user.fitnessStats.fitnessPlan.schedule;
      const scheduleDay = schedule.find(s => s.day === dayNum);
      if (scheduleDay && !scheduleDay.isCompleted) {
        const now = new Date();
        const anotherDoneToday = schedule.find(s =>
          s.day !== dayNum &&
          s.isCompleted &&
          s.completedAt &&
          new Date(s.completedAt).toDateString() === now.toDateString()
        );
        if (anotherDoneToday) {
          return res.status(400).json({
            message: `Day ${anotherDoneToday.day} is already completed today. Day ${dayNum} unlocks tomorrow.`
          });
        }
        const earlierIncomplete = schedule.find(s =>
          s.day < dayNum &&
          !s.isCompleted &&
          Array.isArray(s.exercises) &&
          s.exercises.length > 0
        );
        if (earlierIncomplete) {
          return res.status(400).json({
            message: `Complete Day ${earlierIncomplete.day} before starting Day ${dayNum}.`
          });
        }

        scheduleDay.isCompleted = true;
        scheduleDay.completedAt = now;
        scheduleDay.completedExercisesCount = completedExercisesCount;
        scheduleDay.totalExercisesCount = totalExercisesCount;
        scheduleDay.completedSetsCount = completedSetsCount;
        scheduleDay.totalSetsCount = totalSetsCount;
      }
    }

    // Clear active session upon successful workout completion
    user.fitnessStats.activeWorkoutSession = null;
    user.markModified('fitnessStats.activeWorkoutSession');

    // 3. Update Streak & Stats
    const todayStr = new Date().toISOString().split('T')[0];
    const durationMinutes = Math.round(durationSeconds / 60);

    if (user.fitnessStats.streak.lastActiveDate !== todayStr) {
      user.fitnessStats.streak.current += 1;
      user.fitnessStats.streak.lastActiveDate = todayStr;
      if (user.fitnessStats.streak.current > user.fitnessStats.streak.best) {
        user.fitnessStats.streak.best = user.fitnessStats.streak.current;
      }
    }
    user.fitnessStats.workoutStats.completed += 1;
    user.fitnessStats.workoutStats.time += durationMinutes;
    user.fitnessStats.workoutStats.calories += (caloriesBurned || 0);
    user.fitnessStats.workoutStats.lastWorkoutDate = todayStr;

    // 4. Save Session document
    const formattedExercises = (exercises || []).map((e, idx) => ({
      ...e,
      exerciseId: e.exerciseId || e.id || `ex-${idx}-${Date.now()}`,
      name: e.name || 'Exercise'
    }));

    const session = new WorkoutSession({
      user: req.user._id,
      ...req.body,
      exercises: formattedExercises,
      totalVolume,
      muscleGroups: Array.from(muscleGroups),
      prsHit
    });
    
    const savedSession = await session.save();

    // 5. Synchronize with User fitnessStats workoutLogs & daily activity
    if (!Array.isArray(user.fitnessStats.workoutLogs)) {
      user.fitnessStats.workoutLogs = [];
    }

    user.fitnessStats.workoutLogs.unshift({
      id: savedSession._id.toString(),
      date: todayStr,
      workoutName: name || 'Workout Session',
      duration: durationMinutes,
      calories: caloriesBurned || 0,
      exercisesCount: exercises?.length || 0,
      exerciseNames: exercises?.map(e => e.name).filter(Boolean) || [],
      setsCompleted: completedSetsCount,
      completedAt: new Date()
    });

    if (!user.fitnessStats.activity) {
      user.fitnessStats.activity = { todayMinutes: 0, todayCaloriesBurned: 0, workoutsCompletedToday: 0, history: [] };
    }
    user.fitnessStats.activity.todayMinutes = (user.fitnessStats.activity.todayMinutes || 0) + durationMinutes;
    user.fitnessStats.activity.todayCaloriesBurned = (user.fitnessStats.activity.todayCaloriesBurned || 0) + (caloriesBurned || 0);
    user.fitnessStats.activity.workoutsCompletedToday = (user.fitnessStats.activity.workoutsCompletedToday || 0) + 1;
    user.fitnessStats.activity.lastUpdatedDate = todayStr;

    user.markModified('fitnessStats.workoutPRs');
    user.markModified('fitnessStats.muscleRecovery');
    user.markModified('fitnessStats.fitnessPlan');
    user.markModified('fitnessStats.workoutLogs');
    user.markModified('fitnessStats.activity');
    await user.save();

    await logAuditEvent({
      userId: user._id,
      userEmail: user.email,
      action: 'WORKOUT_COMPLETED',
      entityType: 'WorkoutSession',
      entityId: savedSession._id.toString(),
      metadata: {
        workoutName: name || 'Workout Session',
        durationMinutes,
        caloriesBurned: caloriesBurned || 0,
        exercisesCount: exercises?.length || 0,
        prsHit
      },
      req
    });

    res.status(201).json(savedSession);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Get workout sessions for current user
// @route GET /api/workouts/sessions
export const getWorkoutSessions = async (req, res) => {
  try {
    const sessions = await WorkoutSession.find({ user: req.user._id }).sort({ startTime: -1 });
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Save custom routine
// @route POST /api/workouts/custom-routines
export const saveCustomRoutine = async (req, res) => {
  try {
    const routine = new CustomRoutine({
      user: req.user._id,
      ...req.body
    });
    const savedRoutine = await routine.save();
    res.status(201).json(savedRoutine);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Get custom routines
// @route GET /api/workouts/custom-routines
export const getCustomRoutines = async (req, res) => {
  try {
    const routines = await CustomRoutine.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(routines);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Delete custom routine
// @route DELETE /api/workouts/custom-routines/:id
export const deleteCustomRoutine = async (req, res) => {
  try {
    const routine = await CustomRoutine.findOne({ _id: req.params.id, user: req.user._id });
    if (!routine) return res.status(404).json({ message: 'Routine not found' });
    await routine.deleteOne();
    res.json({ message: 'Routine removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Generate AI Workout Plan
// @route POST /api/workouts/generate-plan
// Helper to build a science-based 7-day weekly schedule template adhering strictly to user inputs
const TARGET_MUSCLE_MAP = {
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

  // Name-level matching for leg bodyweight movements (e.g. Walking Lunges, Squat Jumps)
  if (raw === 'legs' || raw === 'lower body') {
    const n = String(ex?.name || '').toLowerCase();
    if (['squat', 'lunge', 'calf', 'glute', 'hamstring', 'quad', 'step-up', 'deadlift'].some(k => n.includes(k))) {
      return true;
    }
  }
  return false;
}

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function pickStrictExercisesForMuscle(allowedPool = [], muscleName = '', countNeeded = 4, usedNames = new Set(), seedOffset = 0) {
  const canonical = String(muscleName || '').trim();
  const key = canonical.toLowerCase();
  if (!key) return [];

  // Tier 1: True primary target match (avoids e.g. Chest presses when user asked for Triceps, or Pull-ups when Biceps has dumbbells)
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

  // Tier 2: Category / secondary / bodyweight fallback ONLY if Tier 1 has fewer than countNeeded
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

function buildStructuredWeeklySchedule({
  daysPerWeek = 4,
  split = 'Full Body',
  goal = 'Build Muscle',
  duration = 45,
  level = 'Beginner',
  equipment = ['Bodyweight'],
  targetAreas = ['fullbody'],
  workoutDays = null,
  dayPlans = null,
  restStyle = 'consecutive',
  allDbExercises = []
}) {
  const numDays = Math.min(6, Math.max(2, Number(daysPerWeek) || 4));
  const allowedPool = filterExercisesByEquipment(allDbExercises, equipment);

  const cleanTargetAreas = (Array.isArray(targetAreas) ? targetAreas : []).filter(t => t && t !== 'fullbody');
  const userPriorityMuscles = Array.from(new Set(cleanTargetAreas.flatMap(id => TARGET_MUSCLE_MAP[id] || [])));

  // Determine active workout vs rest days in a 7-day week
  const getActiveDaysMap = () => {
    if (Array.isArray(workoutDays) && workoutDays.length > 0) {
      return [1, 2, 3, 4, 5, 6, 7].map(d => workoutDays.includes(d));
    }
    if (restStyle === 'spread' || restStyle === 'midweek') {
      switch (numDays) {
        case 2: return [true, false, false, true, false, false, false];
        case 3: return [true, false, true, false, true, false, false];
        case 4: return [true, true, false, true, true, false, false];
        case 5: return [true, true, false, true, true, true, false];
        case 6: return [true, true, true, true, true, true, false];
        default: return [true, true, false, true, true, false, false];
      }
    }
    // Default: Consecutive training days (Days 1 to N Workout, remaining Rest days grouped together at the end)
    return [1, 2, 3, 4, 5, 6, 7].map(d => d <= numDays);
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

  let activeIdx = 0;
  const sevenDaySchedule = [];

  for (let day = 1; day <= 7; day++) {
    const isActive = activeDaysMap[day - 1];
    const weekdayName = WEEKDAY_NAMES[day - 1] || `Day ${day}`;
    const rawCustomMuscles = dayPlans && (dayPlans[day] || dayPlans[String(day)]);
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
      // Strictly build exact targeted exercises (e.g. 4 Chest + 4 Triceps = 8) ONLY from user's selected muscles for this weekday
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
        estimatedDuration: Number(duration) || 45,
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

      // 4. Cooldown (strictly from allowedPool / Bodyweight mobility)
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
        reason: 'Aids metabolic recovery, reduces post-workout soreness, and elongates muscle fibers',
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
        estimatedDuration: Number(duration) || 45,
        exercises: dayExercises
      });
    }
  }

  return sevenDaySchedule;
}

export const generateAIPlan = async (req, res) => {
  try {
    const { goal, gender, weight, height, age, targetAreas, level, equipment, daysPerWeek, duration, split, workoutDays, dayPlans, restStyle } = req.body;
    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    const numDaysPerWeek = Math.min(6, Math.max(2, Number(daysPerWeek) || 4));
    const hasCustomDayPlans = Boolean(
      dayPlans &&
      typeof dayPlans === 'object' &&
      Object.values(dayPlans).some(arr => Array.isArray(arr) && arr.length > 0)
    );

    // Determine active workout days vs rest days
    let activeDaysList = [];
    if (Array.isArray(workoutDays) && workoutDays.length > 0) {
      activeDaysList = workoutDays.map(Number);
    } else if (restStyle === 'spread' || restStyle === 'midweek') {
      if (numDaysPerWeek === 4) activeDaysList = [1, 2, 4, 5];
      else if (numDaysPerWeek === 5) activeDaysList = [1, 2, 4, 5, 6];
      else if (numDaysPerWeek === 3) activeDaysList = [1, 3, 5];
      else if (numDaysPerWeek === 2) activeDaysList = [1, 4];
      else activeDaysList = Array.from({ length: numDaysPerWeek }, (_, i) => i + 1);
    } else {
      // Consecutive default: Days 1 to numDaysPerWeek are WORKOUT days (no vittu vittu rest)
      activeDaysList = Array.from({ length: numDaysPerWeek }, (_, i) => i + 1);
    }

    const restDaysList = [1, 2, 3, 4, 5, 6, 7].filter(d => !activeDaysList.includes(d));

    // Load available DB exercises for mapping and strictly filter by user's selected equipment
    const allDbExercises = await import('../models/Exercise.js').then(m => m.default.find({}).lean());
    const allowedPool = filterExercisesByEquipment(allDbExercises, equipment);
    const allowedCatalogSummary = allowedPool
      .slice(0, 90)
      .map(e => `${e.name} [${e.target}, ${e.equipment}]`)
      .join('; ');

    let sevenDaySchedule = null;

    if (GROQ_API_KEY && !hasCustomDayPlans) {
      try {
        const prompt = `You are an elite fitness coach AI.
Generate a structured 7-day workout schedule (Day 1 to Day 7) for a ${age || 25}yo ${gender || 'Male'}, ${weight || 70}kg, ${height || 175}cm.
Goal: "${goal || 'Build Muscle'}". Experience level: ${level || 'Intermediate'}.
Equipment available: ${equipment?.join(', ') || 'Full Gym'}.
Training split: "${split || 'Upper / Lower'}".
Days per week: ${numDaysPerWeek} days/week.
Session duration: ${duration || 45} mins.
Target muscles: ${targetAreas?.join(', ') || 'Full Body'}.

ALLOWED EXERCISE CATALOG (YOU MUST ONLY PICK EXERCISES FROM THIS LIST MATCHING THE USER'S EQUIPMENT):
${allowedCatalogSummary}

MANDATORY RULES:
1. The "schedule" array MUST contain EXACTLY 7 items, numbered day 1 to day 7.
2. Active workout days: Day ${activeDaysList.join(', Day ')} are WORKOUT days (${activeDaysList.length} workout days).
3. Rest days: Day ${restDaysList.join(', Day ')} are REST days (${restDaysList.length} rest days).
4. On REST days, "focus" must be "Rest & Active Recovery", "estimatedDuration" must be 0, and "exercises" array must be completely empty [].
5. On ACTIVE days, include 5-6 exercises tailored to "${split}" and "${goal}".
6. STRICT EQUIPMENT RULE: The user selected [${equipment?.join(', ') || 'Full Gym'}]. Every exercise "name" and "equipment" MUST come ONLY from the ALLOWED EXERCISE CATALOG above. Do NOT include gym machines, cables, or barbells if the user chose Home or Bodyweight.
7. USER PRIORITY MUSCLES: The user explicitly selected [${targetAreas?.join(', ') || 'Full Body'}]. You MUST include at least 1-2 dedicated exercises specifically targeting these chosen muscles on their respective workout days, highlight them in the day focus title (e.g. including "(Priority Focus)"), and set "reason" with "🎯 Priority Target: ...".
8. Output ONLY raw JSON matching:
{
  "schedule": [
    {
      "day": 1,
      "focus": "Upper Body Strength & Power",
      "estimatedDuration": ${duration || 45},
      "exercises": [
        {
          "name": "Exact Exercise Name From Allowed Catalog",
          "type": "main",
          "sets": 4,
          "reps": "5-8",
          "recommendedWeight": "Bodyweight",
          "restTime": 90,
          "targetMuscles": ["Chest", "Triceps"],
          "difficulty": "Intermediate",
          "equipment": "Bodyweight",
          "reason": "Compound mass & strength builder"
        }
      ]
    }
  ]
}`;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${GROQ_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'qwen/qwen3.8-27b',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.2,
            max_tokens: 3800
          })
        });

        if (response.ok) {
          const data = await response.json();
          const aiContent = data.choices[0]?.message?.content || '';
          let cleanContent = aiContent.replace(/```json\n?|\n?```/gi, '').trim();
          const firstBrace = cleanContent.indexOf('{');
          const lastBrace = cleanContent.lastIndexOf('}');
          if (firstBrace !== -1 && lastBrace !== -1 && lastBrace >= firstBrace) {
            cleanContent = cleanContent.substring(firstBrace, lastBrace + 1);
          }
          const parsed = JSON.parse(cleanContent);
          if (parsed && Array.isArray(parsed.schedule) && parsed.schedule.length === 7) {
            sevenDaySchedule = parsed.schedule;
          }
        }
      } catch (aiErr) {
        console.warn("[workoutController] Groq AI generation fallback triggered:", aiErr.message);
      }
    }

    // If Groq was unavailable or returned non-7-day plan, use our scientific 7-day builder
    if (!sevenDaySchedule || sevenDaySchedule.length !== 7) {
      sevenDaySchedule = buildStructuredWeeklySchedule({
        daysPerWeek: numDaysPerWeek,
        split,
        goal,
        duration,
        level,
        equipment,
        targetAreas,
        workoutDays: activeDaysList,
        dayPlans,
        restStyle,
        allDbExercises
      });
    }

    // Expand the 7-day schedule across the full 30 days with progressive overload phases
    const expandedSchedule = [];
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

      expandedSchedule.push({
        ...sourceDay,
        day: i + 1,
        focus: progressiveFocus,
        estimatedDuration: isRest ? 0 : (sourceDay.estimatedDuration || duration || 45)
      });
    }

    let scheduleData = expandedSchedule;
    
    // Helper to resolve every exercise strictly from allowedPool (equipment-matched & video-verified)
    const findMatchingAllowedExercise = (aiEx, fallbackIdx = 0, usedNames = new Set()) => {
      const aiName = typeof aiEx === 'string' ? aiEx : (aiEx?.name || '');
      const aiType = typeof aiEx === 'object' ? (aiEx?.type || 'main') : 'main';
      const aiTargets = Array.isArray(aiEx?.targetMuscles) ? aiEx.targetMuscles : [];
      const nameClean = aiName.toLowerCase().trim();
      const nameNorm = nameClean.replace(/[^a-z0-9 ]/g, '');

      // 1. Exact match in allowedPool
      let match = allowedPool.find(ex => (ex.name || '').toLowerCase().trim() === nameClean);
      if (match && !usedNames.has(match.name)) return match;

      // 2. Normalized match in allowedPool
      match = allowedPool.find(ex => (ex.name || '').toLowerCase().replace(/[^a-z0-9 ]/g, '') === nameNorm);
      if (match && !usedNames.has(match.name)) return match;

      // 3. Containment match in allowedPool (preferring unused)
      match = allowedPool.find(ex => {
        if (usedNames.has(ex.name)) return false;
        const dbNorm = (ex.name || '').toLowerCase().replace(/[^a-z0-9 ]/g, '');
        return dbNorm && nameNorm && (nameNorm.includes(dbNorm) || dbNorm.includes(nameNorm));
      });
      if (match) return match;

      // 4. Equipment-safe muscle replacement if AI picked a disallowed gym/machine exercise or unknown name
      if (aiType === 'warm-up') {
        const warmups = allowedPool.filter(ex => (ex.target === 'Warm-ups' || ex.type === 'warm-up') && !usedNames.has(ex.name));
        if (warmups.length > 0) return warmups[fallbackIdx % warmups.length];
      }

      if (aiType === 'cooldown') {
        const cooldowns = allowedPool.filter(ex =>
          !usedNames.has(ex.name) &&
          ex.name &&
          (ex.name.toLowerCase().includes('stretch') || ex.name.toLowerCase().includes('plank') || ex.name.toLowerCase().includes('cobra') || ex.target === 'Warm-ups')
        );
        if (cooldowns.length > 0) return cooldowns[fallbackIdx % cooldowns.length];
      }

      for (const tgt of aiTargets) {
        const targetMatches = allowedPool.filter(ex =>
          !usedNames.has(ex.name) &&
          ex.target !== 'Warm-ups' &&
          doesExerciseMatchTarget(ex, tgt)
        );
        if (targetMatches.length > 0) {
          return targetMatches[fallbackIdx % targetMatches.length];
        }
      }

      const remainingAllowed = allowedPool.filter(ex => !usedNames.has(ex.name) && ex.target !== 'Warm-ups');
      const finalPool = remainingAllowed.length > 0 ? remainingAllowed : allowedPool;
      return finalPool[fallbackIdx % Math.max(1, finalPool.length)] || {
        name: aiName || 'Bodyweight Exercise',
        gifUrl: '',
        imageUrl: '',
        image2Url: '',
        videoUrl: '',
        level: 'Beginner',
        equipment: 'Bodyweight',
        target: 'Full Body'
      };
    };

    const plan = {
      onboarded: true,
      goal,
      targetAreas,
      level,
      equipment,
      daysPerWeek,
      duration,
      split,
      planGeneratedAt: new Date(),
      schedule: scheduleData.map((s, index) => {
        const dayUsedNames = new Set();
        return {
          day: s.day || (index + 1),
          focus: s.focus || 'Workout',
          estimatedDuration: s.estimatedDuration || duration || 45,
          exercises: Array.isArray(s.exercises) ? s.exercises.map((e, exIdx) => {
            const dbMatch = findMatchingAllowedExercise(e, index * 7 + exIdx, dayUsedNames);
            if (dbMatch?.name) dayUsedNames.add(dbMatch.name);
            const isBw = String(dbMatch?.equipment || '').toLowerCase() === 'bodyweight';
            return {
              exerciseId: dbMatch?.id || e.exerciseId || '',
              name: dbMatch?.name || e.name || 'Exercise',
              type: e.type || 'main',
              sets: e.sets || 3,
              reps: e.reps || 10,
              recommendedWeight: isBw ? 'Bodyweight' : (e.recommendedWeight || dbMatch?.defaultWeight || 'Bodyweight'),
              restTime: e.restTime || 60,
              targetMuscles: dbMatch?.target ? [dbMatch.target, ...(dbMatch.secondary ? [dbMatch.secondary] : [])] : (Array.isArray(e.targetMuscles) ? e.targetMuscles : []),
              difficulty: e.difficulty || dbMatch?.level || 'Intermediate',
              equipment: dbMatch?.equipment || 'Bodyweight',
              reason: e.reason || '',
              isPriority: Boolean(e.isPriority),
              priorityMuscle: e.priorityMuscle || '',
              gifUrl: dbMatch?.gifUrl || e.gifUrl || '',
              imageUrl: dbMatch?.imageUrl || e.imageUrl || '',
              image2Url: dbMatch?.image2Url || e.image2Url || '',
              videoUrl: dbMatch?.videoUrl || e.videoUrl || '',
              instructions: (dbMatch?.instructions && dbMatch.instructions.length > 0) ? dbMatch.instructions : (e.instructions || []),
              secondary: dbMatch?.secondary || e.secondary || '',
              formTips: dbMatch?.formTips || e.formTips || '',
              commonMistakes: dbMatch?.commonMistakes || e.commonMistakes || ''
            };
          }) : [],
          isCompleted: false
        };
      })
    };

    
    // Use findByIdAndUpdate to bypass strict whole-document validation 
    // that fails if existing DB records lack required fields
    const { default: User } = await import('../models/User.js');
    const updatedUser = await User.findByIdAndUpdate(req.user._id, { 
      $set: { 
        'fitnessStats.fitnessPlan': plan,
        // Add default fields just in case it's a mocked user upsert
        ...(typeof req.user.save !== 'function' && {
          name: req.user.name || 'Cloud User',
          email: req.user.email || 'cloud@fitkart.com',
          password: 'mockpassword'
        })
      } 
    }, { upsert: true, new: true, runValidators: false });

    console.log("DB Updated User fitnessPlan onboarded:", updatedUser?.fitnessStats?.fitnessPlan?.onboarded);

    res.json(plan);
  } catch (error) {
    console.error('AI Plan Gen Error:', error);
    res.status(500).json({ message: 'Failed to generate AI plan. Error: ' + error.message });
  }
};


// Active Session Logic
export const getActiveSession = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).lean();
    res.json(user?.fitnessStats?.activeWorkoutSession || null);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const saveActiveSession = async (req, res) => {
  try {
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { 'fitnessStats.activeWorkoutSession': req.body } },
      { new: true, runValidators: false }
    );
    res.json(updated?.fitnessStats?.activeWorkoutSession || null);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const clearActiveSession = async (req, res) => {
  try {
    await User.findByIdAndUpdate(
      req.user._id,
      { $set: { 'fitnessStats.activeWorkoutSession': null } },
      { new: true, runValidators: false }
    );
    res.json({ message: 'Active session cleared' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const resetAIPlan = async (req, res) => {
  try {
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { 'fitnessStats.fitnessPlan': null } },
      { new: true, runValidators: false }
    );
    res.json({ message: 'Workout plan reset successfully', user: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

