import React, { useEffect, useState } from 'react';
import {
  X,
  Play,
  Clock,
  Target,
  Dumbbell,
  Flame,
  CheckCircle2,
  Activity,
  Snowflake,
  Sparkles,
  Timer,
  Weight,
  Video,
  ChevronUp,
  Lock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useWorkout } from '../../context/WorkoutContext.jsx';
import { useUser } from '../../context/UserContext.jsx';
import useScrollLock from '../../hooks/useScrollLock.js';
import { exerciseLibrary } from '../../data/workouts.js';
import ExerciseVideoPlayer from '../../components/ExerciseVideoPlayer.jsx';

export default function FitnessDayModal({ dayData, isTodayWorkoutDone, todayDoneDay, nextIncompleteDay, onClose }) {
  const navigate = useNavigate();
  const { startWorkout, activeWorkout } = useWorkout();
  const { user } = useUser();
  const [previewKey, setPreviewKey] = useState(null);

  useScrollLock(Boolean(dayData));

  useEffect(() => {
    setPreviewKey(null);
    if (!dayData) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dayData, onClose]);

  const resolveMedia = (ex) => {
    const clean = (ex?.name || '').toLowerCase().trim();
    const match = exerciseLibrary.find(lib =>
      (ex?.exerciseId && lib.id === ex.exerciseId) ||
      lib.name.toLowerCase().trim() === clean ||
      lib.name.toLowerCase().includes(clean) ||
      clean.includes(lib.name.toLowerCase())
    );
    return {
      exerciseId: ex?.exerciseId || match?.id || '',
      videoUrl: ex?.videoUrl || match?.videoUrl || '',
      imageUrl: ex?.imageUrl || match?.imageUrl || '',
      image2Url: ex?.image2Url || match?.image2Url || '',
      gifUrl: ex?.gifUrl || match?.gifUrl || '',
      instructions: (ex?.instructions && ex.instructions.length > 0) ? ex.instructions : (match?.instructions || []),
      formTips: ex?.formTips || match?.formTips || '',
      commonMistakes: ex?.commonMistakes || match?.commonMistakes || ''
    };
  };

  if (!dayData) return null;

  const isThisWorkoutActive = Boolean(
    activeWorkout && (
      (dayData.day && activeWorkout.planDay === dayData.day) ||
      (activeWorkout.name && activeWorkout.name.toLowerCase().includes(`day ${dayData.day}:`))
    )
  );

  const activeCompletedCount = isThisWorkoutActive && activeWorkout?.exercises
    ? activeWorkout.exercises.filter(ex => ex.sets?.every(s => s.isCompleted)).length
    : 0;

  const activeTotalCount = activeWorkout?.exercises?.length || dayData.exercises?.length || 0;
  const activeRemainingCount = Math.max(0, activeTotalCount - activeCompletedCount);

  const totalExercisesCount = dayData.totalExercisesCount || dayData.exercises?.length || 0;
  const completedExercisesCount = typeof dayData.completedExercisesCount === 'number'
    ? dayData.completedExercisesCount
    : (dayData.isCompleted ? totalExercisesCount : activeCompletedCount);
  const remainingExercisesCount = Math.max(0, totalExercisesCount - completedExercisesCount);

  const isLockedFutureDay = Boolean(
    !dayData.isCompleted &&
    !isThisWorkoutActive &&
    (isTodayWorkoutDone
      ? dayData.day > (todayDoneDay || 0)
      : (nextIncompleteDay ? dayData.day > nextIncompleteDay : false))
  );
  const isScheduledForTomorrow = Boolean(
    isLockedFutureDay && isTodayWorkoutDone && (dayData.day === (todayDoneDay + 1) || dayData.day === nextIncompleteDay)
  );

  const handleStart = () => {
    if (isLockedFutureDay) return;
    if (isThisWorkoutActive) {
      navigate('/fitness/active');
      return;
    }

    startWorkout({
      name: `Day ${dayData.day}: ${dayData.focus}`,
      planDay: dayData.day,
      exercises: (dayData.exercises || []).map(ex => {
        const pr = user?.fitnessStats?.workoutPRs?.[ex.name];
        const prevWeight = typeof pr === 'number' ? pr : (pr?.weight?.value || 0);
        const media = resolveMedia(ex);
        return {
          id: media.exerciseId || `ai-ex-${Math.random()}`,
          name: ex.name,
          type: ex.type || 'main',
          sets: Array(ex.sets || 3).fill(null).map(() => ({ reps: ex.reps || 10, weight: prevWeight, isCompleted: false })),
          recommendedWeight: ex.recommendedWeight || 'Bodyweight',
          restTime: ex.restTime || 60,
          targetMuscles: ex.targetMuscles || [],
          difficulty: ex.difficulty || 'Beginner',
          equipment: ex.equipment || 'Bodyweight',
          reason: ex.reason || '',
          gifUrl: media.gifUrl,
          imageUrl: media.imageUrl,
          image2Url: media.image2Url,
          videoUrl: media.videoUrl,
          instructions: media.instructions,
          secondary: ex.secondary || '',
          formTips: media.formTips,
          commonMistakes: media.commonMistakes
        };
      })
    });
    navigate('/fitness/active');
  };

  const exerciseGroups = {
    'warm-up': (dayData.exercises || []).filter(e => e.type === 'warm-up'),
    'activation': (dayData.exercises || []).filter(e => e.type === 'activation'),
    'main': (dayData.exercises || []).filter(e => e.type === 'main' || !e.type),
    'cooldown': (dayData.exercises || []).filter(e => e.type === 'cooldown'),
  };

  const groupMeta = {
    'warm-up': {
      title: 'Warm-Up & Mobility',
      icon: Flame,
      badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
    },
    'activation': {
      title: 'Muscle Activation',
      icon: Activity,
      badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
    },
    'main': {
      title: 'Primary Training Block',
      icon: Target,
      badgeClass: 'bg-fit-primary/10 text-fit-primary border-fit-primary/25'
    },
    'cooldown': {
      title: 'Cooldown & Recovery',
      icon: Snowflake,
      badgeClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25'
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/70 backdrop-blur-sm overscroll-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-fit-surface border border-fit-border rounded-t-3xl sm:rounded-3xl w-full max-w-2xl h-[88dvh] sm:h-auto sm:max-h-[86dvh] flex flex-col shadow-2xl relative overflow-hidden"
      >
        {/* Mobile Sheet Grab Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-fit-surface shrink-0">
          <div className="w-10 h-1 rounded-full bg-fit-border" />
        </div>

        {/* Sticky Modal Header */}
        <div className="px-5 pt-3 pb-4 sm:p-6 border-b border-fit-border bg-fit-surface shrink-0 relative">
          <button
            onClick={onClose}
            aria-label="Close workout details"
            className="absolute top-3.5 right-4 sm:top-5 sm:right-5 text-fit-muted hover:text-fit-text bg-fit-surface2 border border-fit-border p-2 rounded-full transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-2 flex-wrap mb-1.5 pr-10">
            <span className="text-fit-primary font-black text-[11px] uppercase tracking-widest bg-fit-primary/10 px-2.5 py-0.5 rounded-full border border-fit-primary/25">
              Day {dayData.day}
            </span>
            {isLockedFutureDay && (
              <span className="inline-flex items-center gap-1 bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wide">
                <Lock size={10} /> {isScheduledForTomorrow ? 'Tomorrow · View Only Today' : 'Upcoming · Preview Only'}
              </span>
            )}
            {isThisWorkoutActive && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/25 text-[10px] font-bold uppercase tracking-wide">
                <Activity size={11} /> In Progress ({activeCompletedCount}/{activeTotalCount} Done · {activeRemainingCount} Left)
              </span>
            )}
            {dayData.isCompleted && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/25 text-[10px] font-bold uppercase tracking-wide">
                <CheckCircle2 size={11} /> {completedExercisesCount}/{totalExercisesCount} Exercises Done
              </span>
            )}
          </div>

          <h2 className="text-lg sm:text-2xl font-extrabold text-fit-text leading-snug pr-10">
            {dayData.focus}
          </h2>

          <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
            <div className="inline-flex items-center gap-1.5 text-fit-text bg-fit-surface2 px-2.5 py-1 rounded-lg border border-fit-border font-semibold">
              <Clock size={14} className="text-amber-500 shrink-0" />
              <span>{dayData.estimatedDuration || 45} mins</span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-fit-text bg-fit-surface2 px-2.5 py-1 rounded-lg border border-fit-border font-semibold">
              <Dumbbell size={14} className="text-fit-primary shrink-0" />
              <span>
                {isThisWorkoutActive
                  ? `${activeCompletedCount}/${activeTotalCount} Done • ${activeRemainingCount} Remaining`
                  : dayData.isCompleted
                  ? `${completedExercisesCount}/${totalExercisesCount} Done${remainingExercisesCount > 0 ? ` • ${remainingExercisesCount} Skipped` : ''}`
                  : `${totalExercisesCount} Exercises`}
              </span>
            </div>
          </div>
        </div>

        {/* Dedicated Independent Scroll Container (overscroll-contain prevents background scroll bleed) */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:p-6 space-y-6"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* Strict Schedule Lock Alert: View-Only Mode for Tomorrow / Future Days */}
          {isLockedFutureDay && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-500 shrink-0 mt-0.5">
                <Lock size={16} />
              </div>
              <div>
                <h4 className="font-bold text-amber-600 dark:text-amber-400 text-xs sm:text-sm">
                  {isTodayWorkoutDone
                    ? (isScheduledForTomorrow
                        ? "Tomorrow's Schedule — Cannot Be Started Today"
                        : `Day ${dayData.day} Upcoming Schedule — View Only Today`)
                    : `Day ${dayData.day} Is Locked — Complete Day ${nextIncompleteDay} First`}
                </h4>
                <p className="text-fit-muted text-xs mt-1 leading-relaxed">
                  {isTodayWorkoutDone
                    ? `You already completed Day ${todayDoneDay} today. To follow a genuine 30-day schedule with proper recovery, future workout days are locked today. You can view exercises and watch demo videos here, and train tomorrow!`
                    : `Your 30-day plan unlocks one workout day at a time in sequence. Complete Day ${nextIncompleteDay} first — you can only preview Day ${dayData.day}'s exercises and form videos here.`}
                </p>
              </div>
            </div>
          )}

          {Object.entries(exerciseGroups).map(([type, exercises]) => {
            if (exercises.length === 0) return null;
            const meta = groupMeta[type] || groupMeta.main;
            const GroupIcon = meta.icon;

            return (
              <section key={type} className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-7 h-7 rounded-lg border flex items-center justify-center ${meta.badgeClass}`}>
                      <GroupIcon size={15} />
                    </span>
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-fit-text">
                      {meta.title}
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-fit-muted">
                    {exercises.length} {exercises.length === 1 ? 'movement' : 'movements'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {exercises.map((ex, i) => {
                    const cardKey = `${type}-${i}`;
                    const isPreviewOpen = previewKey === cardKey;
                    const media = resolveMedia(ex);
                    return (
                      <div
                        key={cardKey}
                        className="bg-fit-surface2/60 border border-fit-border rounded-2xl p-4 transition-colors hover:border-fit-primary/40"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-bold text-fit-muted font-mono">
                                {String(i + 1).padStart(2, '0')}
                              </span>
                              <h4 className="font-bold text-fit-text text-sm sm:text-base leading-snug">
                                {ex.name}
                              </h4>
                              {ex.isPriority && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                                  <Sparkles size={10} /> Priority: {ex.priorityMuscle || ex.targetMuscles?.[0]}
                                </span>
                              )}
                            </div>
                          </div>

                          <span className="text-xs font-extrabold font-mono px-2.5 py-1 bg-fit-surface rounded-lg text-fit-primary border border-fit-border shrink-0">
                            {ex.sets} × {ex.reps}
                          </span>
                        </div>

                        {ex.reason && (
                          <p className="text-xs text-fit-muted mt-2 leading-relaxed">
                            {ex.reason}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-fit-border/60 text-[11px] font-medium text-fit-muted">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {ex.targetMuscles?.map((m) => (
                              <span
                                key={m}
                                className="px-2 py-0.5 rounded-md bg-fit-surface border border-fit-border text-fit-text font-semibold"
                              >
                                {m}
                              </span>
                            ))}
                            {ex.equipment && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-fit-surface border border-fit-border">
                                <Dumbbell size={11} className="text-fit-primary" />
                                {ex.equipment}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-fit-surface border border-fit-border">
                              <Timer size={11} className="text-amber-500" />
                              Rest {ex.restTime || 60}s
                            </span>
                            {ex.recommendedWeight && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-fit-surface border border-fit-border">
                                <Weight size={11} className="text-emerald-500" />
                                {ex.recommendedWeight}
                              </span>
                            )}
                          </div>

                          {(media.videoUrl || media.imageUrl) && (
                            <button
                              type="button"
                              onClick={() => setPreviewKey(isPreviewOpen ? null : cardKey)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                                isPreviewOpen
                                  ? 'bg-fit-primary text-white border-fit-primary'
                                  : 'bg-fit-surface border-fit-border text-fit-primary hover:border-fit-primary/50'
                              }`}
                            >
                              {isPreviewOpen ? <ChevronUp size={13} /> : <Video size={13} />}
                              {isPreviewOpen ? 'Hide Demo' : 'Watch Demo'}
                            </button>
                          )}
                        </div>

                        {isPreviewOpen && (
                          <div className="mt-3 pt-3 border-t border-fit-border/60">
                            <ExerciseVideoPlayer
                              videoUrl={media.videoUrl}
                              imageUrl={media.imageUrl}
                              image2Url={media.image2Url}
                              gifUrl={media.gifUrl}
                              name={ex.name}
                              target={ex.targetMuscles?.[0] || ''}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Sticky Footer CTA (always sits cleanly above mobile bottom bar & safe area) */}
        <div
          className="px-5 pt-3.5 pb-5 sm:p-5 border-t border-fit-border bg-fit-surface shrink-0"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 18px)' }}
        >
          {isThisWorkoutActive ? (
            <button
              onClick={handleStart}
              className="w-full py-3.5 px-4 rounded-xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-all bg-fit-primary hover:bg-fit-primary-dark text-white shadow-glow cursor-pointer active:scale-[0.99]"
            >
              <Play fill="currentColor" size={18} />
              Resume Workout ({activeCompletedCount} of {activeWorkout.exercises?.length || totalExercisesCount} Done)
            </button>
          ) : dayData.isCompleted ? (
            <button
              onClick={handleStart}
              className="w-full py-3.5 px-4 rounded-xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-all bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/25 cursor-pointer active:scale-[0.99]"
            >
              <CheckCircle2 size={18} /> View / Re-do Completed Workout
            </button>
          ) : isLockedFutureDay ? (
            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              <div className="flex-1 w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm bg-fit-surface2/80 text-fit-muted border border-fit-border flex items-center justify-center gap-2 cursor-not-allowed">
                <Lock size={14} className="text-amber-500 shrink-0" />
                <span>
                  {isTodayWorkoutDone
                    ? (isScheduledForTomorrow ? 'Locked Until Tomorrow (View Only)' : `Day ${dayData.day} Locked Today`)
                    : `Complete Day ${nextIncompleteDay} to Unlock`}
                </span>
              </div>
              <button
                onClick={onClose}
                className="w-full sm:w-auto px-6 py-3 rounded-xl font-extrabold text-xs sm:text-sm bg-fit-primary text-white hover:bg-fit-primary-dark transition-colors cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          ) : (
            <button
              onClick={handleStart}
              className="w-full py-3.5 px-4 rounded-xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-all bg-fit-primary hover:bg-fit-primary-dark text-white shadow-glow cursor-pointer active:scale-[0.99]"
            >
              <Play fill="currentColor" size={18} /> Start Workout Session
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
