import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Clock,
  BarChart3,
  Dumbbell,
  Award,
  Flame,
  Zap,
  Play,
  CheckCircle,
  Check,
  Sparkles,
  Info,
  Calendar,
  Layers,
  History,
  TrendingUp,
  ChevronRight,
  RefreshCw,
  Target,
  ArrowRight,
  Sliders,
  Filter,
  Activity,
  HeartPulse,
  Bot,
  Send,
  MessageSquare,
  RotateCcw,
  CheckCircle2,
  Shuffle,
  CalendarDays,
  SlidersHorizontal,
  Trash2,
  ChevronDown
} from 'lucide-react'
import AppLayout from '../components/AppLayout.jsx'
import { workoutCategories, exerciseLibrary } from '../data/workouts.js'
import { workoutApi, exerciseApi, aiApi } from '../services/api.js'
import ExerciseVideoPlayer from '../components/ExerciseVideoPlayer.jsx'
import { useUser } from '../context/UserContext.jsx'
import { useWorkout } from '../context/WorkoutContext.jsx'
import { getLocalDateString } from '../utils/metabolicEngine.js'
import useScrollLock from '../hooks/useScrollLock.js'

export const getExerciseThumbnail = (ex) => {
  if (!ex) return ''
  if (ex.imageUrl && ex.imageUrl.trim()) return ex.imageUrl
  if (ex.gifUrl && ex.gifUrl.trim()) return ex.gifUrl
  if (ex.image2Url && ex.image2Url.trim()) return ex.image2Url
  const ytId = ex.videoUrl?.match(/(?:embed\/|v=)([a-zA-Z0-9_-]+)/)?.[1]
  if (ytId) return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
  return ''
}

export const QUICK_PROMPTS = [
  { label: '💪 30-Min Dumbbell Arm Pump', prompt: '30 min dumbbell arm hypertrophy pump with biceps and triceps' },
  { label: '🔥 20-Min Belly Fat HIIT', prompt: '20 min intense belly fat loss HIIT cardio core routine' },
  { label: '⚡ Chest & Triceps Super Pump', prompt: 'Chest and triceps upper push workout with bench press and pushups' },
  { label: '🧘 15-Min Six-Pack Core Shred', prompt: '15 min abs and core shred with planks and leg raises' },
  { label: '🛡️ Back V-Taper & Biceps', prompt: 'Back width and bicep peaks workout with deadlift and rows' },
  { label: '🏠 Full Body (Zero Equipment)', prompt: 'Full body home workout without any equipment bodyweight only' }
]

export const WEEKLY_SPLIT_PRESETS = {
  ppl: {
    id: 'ppl',
    label: 'Push / Pull / Legs (6-Day)',
    badge: 'Hypertrophy Gold Standard',
    description: 'Push, Pull and Legs frequency optimized for muscle hypertrophy and joint recovery.',
    schedule: [
      {
        dayName: 'Monday',
        title: 'Push Power: Chest & Delts',
        focus: 'Upper Pectorals & Lateral Deltoids',
        duration: '40-45 min',
        caloriesEst: 330,
        tags: ['Chest', 'Delts', 'Triceps'],
        exerciseIds: ['bench-press', 'db-incline-press', 'overhead-press', 'lateral-raise', 'tricep-pushdown', 'diamond-pushup'],
        altExerciseIds: ['incline-barbell-press', 'flat-db-press', 'cable-crossover-flys', 'skull-crushers'],
        isRest: false
      },
      {
        dayName: 'Tuesday',
        title: 'Pull Power: Back & Biceps',
        focus: 'V-Taper Width & Mid-Back Thickness',
        duration: '40-45 min',
        caloriesEst: 340,
        tags: ['Back', 'Biceps', 'Forearms'],
        exerciseIds: ['deadlift', 'bent-over-row', 'lat-pulldown', 'standing-barbell-curl', 'db-hammer-curl', 'farmers-walk'],
        altExerciseIds: ['bent-over-row', 'lat-pulldown', 'cable-seated-row', 'ez-preacher-curl', 'farmers-walk'],
        isRest: false
      },
      {
        dayName: 'Wednesday',
        title: 'Legs & Core Kinetic Power',
        focus: 'Quad Drive, Hamstrings & Stability',
        duration: '40-45 min',
        caloriesEst: 360,
        tags: ['Legs', 'Abs & Core'],
        exerciseIds: ['barbell-squat', 'romanian-deadlift', 'leg-press', 'plank', 'hanging-leg-raise'],
        altExerciseIds: ['goblet-squat', 'walking-lunges', 'seated-calf-raise', 'ab-roller'],
        isRest: false
      },
      {
        dayName: 'Thursday',
        title: 'Push Hypertrophy: Upper Pecs & Triceps',
        focus: 'Clavicular Pecs & Lockouts',
        duration: '35-40 min',
        caloriesEst: 310,
        tags: ['Chest', 'Triceps'],
        exerciseIds: ['incline-barbell-press', 'flat-db-press', 'cable-crossover-flys', 'skull-crushers', 'tricep-pushdown'],
        altExerciseIds: ['standard-pushup', 'db-incline-press', 'diamond-pushup', 'bench-dips'],
        isRest: false
      },
      {
        dayName: 'Friday',
        title: 'Arm Hypertrophy & Peak Pump',
        focus: 'Bicep Peaks & Tricep Horseshoes',
        duration: '30-35 min',
        caloriesEst: 270,
        tags: ['Biceps', 'Triceps'],
        exerciseIds: ['standing-barbell-curl', 'ez-preacher-curl', 'skull-crushers', 'tricep-pushdown', 'db-hammer-curl', 'bench-dips'],
        altExerciseIds: ['db-hammer-curl', 'ez-preacher-curl', 'tricep-pushdown', 'bench-dips'],
        isRest: false
      },
      {
        dayName: 'Saturday',
        title: 'Legs & Calves Hypertrophy',
        focus: 'Posterior Chain & Calves',
        duration: '35-40 min',
        caloriesEst: 320,
        tags: ['Legs', 'Calves', 'Core'],
        exerciseIds: ['goblet-squat', 'walking-lunges', 'seated-calf-raise', 'ab-roller', 'russian-twists'],
        altExerciseIds: ['bodyweight-squat', 'walking-lunges', 'leg-extension', 'plank'],
        isRest: false
      },
      {
        dayName: 'Sunday',
        title: 'Active Mobility & Recovery Flow',
        focus: 'Myofascial Decompression & Deep Core',
        duration: '20 min',
        caloriesEst: 160,
        tags: ['Mobility', 'Recovery', 'Core'],
        exerciseIds: ['plank', 'side-plank', 'dead-bug', 'mountain-climbers'],
        altExerciseIds: ['plank', 'dead-bug', 'bicycle-crunches'],
        isRest: true
      }
    ]
  },
  upper_lower: {
    id: 'upper_lower',
    label: 'Upper / Lower (4-Day)',
    badge: 'Strength & Frequency',
    description: 'High-frequency upper and lower training split perfect for building raw strength and symmetry.',
    schedule: [
      {
        dayName: 'Monday',
        title: 'Upper Compound Power',
        focus: 'Heavy Bench, Rows & Overhead Strength',
        duration: '45 min',
        caloriesEst: 380,
        tags: ['Chest', 'Back', 'Shoulders'],
        exerciseIds: ['bench-press', 'bent-over-row', 'overhead-press', 'lat-pulldown', 'standing-barbell-curl'],
        altExerciseIds: ['db-incline-press', 'cable-seated-row', 'lateral-raise', 'tricep-pushdown'],
        isRest: false
      },
      {
        dayName: 'Tuesday',
        title: 'Lower Body Strength',
        focus: 'Squats, Hamstring Curls & Calves',
        duration: '40 min',
        caloriesEst: 350,
        tags: ['Quads', 'Hamstrings', 'Calves'],
        exerciseIds: ['barbell-squat', 'romanian-deadlift', 'leg-extension', 'seated-calf-raise'],
        altExerciseIds: ['goblet-squat', 'walking-lunges', 'bodyweight-squat', 'seated-calf-raise'],
        isRest: false
      },
      {
        dayName: 'Wednesday',
        title: 'Active Recovery & Core Sculpt',
        focus: 'Metabolic Conditioning & Abdominal Circuit',
        duration: '20 min',
        caloriesEst: 190,
        tags: ['Abs & Core', 'Recovery'],
        exerciseIds: ['plank', 'hanging-leg-raise', 'russian-twists', 'bicycle-crunches'],
        altExerciseIds: ['side-plank', 'dead-bug', 'ab-roller'],
        isRest: true
      },
      {
        dayName: 'Thursday',
        title: 'Upper Hypertrophy Pump',
        focus: 'Incline Press, Cable Rows & Arm Finisher',
        duration: '40 min',
        caloriesEst: 330,
        tags: ['Upper Body', 'Arms'],
        exerciseIds: ['db-incline-press', 'cable-seated-row', 'lateral-raise', 'ez-preacher-curl', 'tricep-pushdown'],
        altExerciseIds: ['flat-db-press', 'lat-pulldown', 'db-hammer-curl', 'bench-dips'],
        isRest: false
      },
      {
        dayName: 'Friday',
        title: 'Lower Chain & Posterior Power',
        focus: 'Deadlifts, Lunges & Glutes',
        duration: '40 min',
        caloriesEst: 360,
        tags: ['Posterior Chain', 'Glutes'],
        exerciseIds: ['deadlift', 'walking-lunges', 'leg-curl', 'ab-roller'],
        altExerciseIds: ['romanian-deadlift', 'goblet-squat', 'seated-calf-raise', 'plank'],
        isRest: false
      },
      {
        dayName: 'Saturday',
        title: 'Weekend Active Rest',
        focus: 'Light Walk, Stretching & Joint Mobility',
        duration: '15 min',
        caloriesEst: 120,
        tags: ['Mobility', 'Rest'],
        exerciseIds: ['plank', 'dead-bug'],
        altExerciseIds: ['dead-bug', 'side-plank'],
        isRest: true
      },
      {
        dayName: 'Sunday',
        title: 'Rest & Full Recharge',
        focus: 'Full Body Tissue Repair & Mental Reset',
        duration: '0 min',
        caloriesEst: 0,
        tags: ['Rest', 'Recovery'],
        exerciseIds: [],
        altExerciseIds: [],
        isRest: true
      }
    ]
  },
  fat_loss: {
    id: 'fat_loss',
    label: 'Fat Loss HIIT (5-Day)',
    badge: 'Maximum Calorie Burn',
    description: 'High metabolic burn, cardiovascular density and lean muscle preservation circuits.',
    schedule: [
      {
        dayName: 'Monday',
        title: 'Full Body Metabolic Blast',
        focus: 'High Work-to-Rest Ratio Bodyweight & DB Circuit',
        duration: '30 min',
        caloriesEst: 350,
        tags: ['HIIT', 'Full Body'],
        exerciseIds: ['jumping-jacks', 'mountain-climbers', 'standard-pushup', 'goblet-squat', 'plank'],
        altExerciseIds: ['mountain-climbers', 'bodyweight-squat', 'bicycle-crunches', 'plank'],
        isRest: false
      },
      {
        dayName: 'Tuesday',
        title: 'Core Shred & Tabata Interval',
        focus: 'Midsection Fire & Rapid Calorie Torch',
        duration: '25 min',
        caloriesEst: 280,
        tags: ['Core', 'Abs', 'Cardio'],
        exerciseIds: ['bicycle-crunches', 'russian-twists', 'mountain-climbers', 'plank', 'hanging-leg-raise'],
        altExerciseIds: ['ab-roller', 'side-plank', 'dead-bug', 'bicycle-crunches'],
        isRest: false
      },
      {
        dayName: 'Wednesday',
        title: 'Upper Density & Push Circuit',
        focus: 'Chest, Arms & Shoulder Endurance',
        duration: '30 min',
        caloriesEst: 310,
        tags: ['Chest', 'Arms', 'HIIT'],
        exerciseIds: ['standard-pushup', 'db-hammer-curl', 'tricep-pushdown', 'lateral-raise', 'diamond-pushup'],
        altExerciseIds: ['flat-db-press', 'standing-barbell-curl', 'bench-dips', 'jumping-jacks'],
        isRest: false
      },
      {
        dayName: 'Thursday',
        title: 'Legs & Glutes Power Burner',
        focus: 'Explosive Lower Body Caloric Acceleration',
        duration: '30 min',
        caloriesEst: 340,
        tags: ['Legs', 'Burn'],
        exerciseIds: ['bodyweight-squat', 'walking-lunges', 'jumping-jacks', 'bodyweight-lunge'],
        altExerciseIds: ['goblet-squat', 'walking-lunges', 'mountain-climbers', 'plank'],
        isRest: false
      },
      {
        dayName: 'Friday',
        title: 'High-Volume Finisher & Abs',
        focus: 'Metabolic Conditioning & Peak Heart Rate',
        duration: '25 min',
        caloriesEst: 300,
        tags: ['Finisher', 'Core'],
        exerciseIds: ['mountain-climbers', 'bicycle-crunches', 'standard-pushup', 'plank', 'dead-bug'],
        altExerciseIds: ['jumping-jacks', 'russian-twists', 'ab-roller', 'hanging-leg-raise'],
        isRest: false
      },
      {
        dayName: 'Saturday',
        title: 'Light Cardio & Mobility',
        focus: 'Brisk Walk & Gentle Flexibility',
        duration: '20 min',
        caloriesEst: 150,
        tags: ['Mobility'],
        exerciseIds: ['plank'],
        altExerciseIds: ['dead-bug'],
        isRest: true
      },
      {
        dayName: 'Sunday',
        title: 'Rest Day & Nutrition Reset',
        focus: 'Full Recovery & Nutritional Alignment',
        duration: '0 min',
        caloriesEst: 0,
        tags: ['Rest'],
        exerciseIds: [],
        altExerciseIds: [],
        isRest: true
      }
    ]
  },
  dumbbells: {
    id: 'dumbbells',
    label: 'Dumbbells Only (4-Day)',
    badge: 'Zero Gym Machines Needed',
    description: 'Build complete muscle density using only a pair of dumbbells with zero complex gym machines.',
    schedule: [
      {
        dayName: 'Monday',
        title: 'Dumbbell Push & Delts',
        focus: 'DB Incline Bench, Overhead Press & Triceps',
        duration: '35 min',
        caloriesEst: 300,
        tags: ['Dumbbells', 'Chest', 'Shoulders'],
        exerciseIds: ['db-incline-press', 'flat-db-press', 'overhead-press', 'lateral-raise', 'skull-crushers'],
        altExerciseIds: ['flat-db-press', 'overhead-press', 'lateral-raise', 'bench-dips'],
        isRest: false
      },
      {
        dayName: 'Tuesday',
        title: 'Dumbbell Pull & Bicep Peak',
        focus: 'One-Arm Rows, Hammer Curls & Traps',
        duration: '35 min',
        caloriesEst: 290,
        tags: ['Dumbbells', 'Back', 'Biceps'],
        exerciseIds: ['bent-over-row', 'db-hammer-curl', 'standing-barbell-curl', 'farmers-walk'],
        altExerciseIds: ['bent-over-row', 'ez-preacher-curl', 'db-hammer-curl', 'farmers-walk'],
        isRest: false
      },
      {
        dayName: 'Wednesday',
        title: 'Core & Bodyweight Recovery',
        focus: 'Mat Work, Planks & Obliques',
        duration: '20 min',
        caloriesEst: 180,
        tags: ['Core', 'Mat'],
        exerciseIds: ['plank', 'russian-twists', 'bicycle-crunches', 'dead-bug'],
        altExerciseIds: ['side-plank', 'ab-roller', 'dead-bug'],
        isRest: true
      },
      {
        dayName: 'Thursday',
        title: 'Dumbbell Legs & Posterior Chain',
        focus: 'Goblet Squats, Romanian Deadlifts & Lunges',
        duration: '35 min',
        caloriesEst: 320,
        tags: ['Dumbbells', 'Legs'],
        exerciseIds: ['goblet-squat', 'romanian-deadlift', 'walking-lunges', 'bodyweight-squat'],
        altExerciseIds: ['romanian-deadlift', 'walking-lunges', 'seated-calf-raise', 'plank'],
        isRest: false
      },
      {
        dayName: 'Friday',
        title: 'Dumbbell Arm Blaster & Core',
        focus: 'Super-Pump Bicep / Tricep Superset',
        duration: '30 min',
        caloriesEst: 260,
        tags: ['Arms', 'Dumbbells'],
        exerciseIds: ['db-hammer-curl', 'skull-crushers', 'bench-dips', 'plank'],
        altExerciseIds: ['standing-barbell-curl', 'tricep-pushdown', 'db-hammer-curl', 'ab-roller'],
        isRest: false
      },
      {
        dayName: 'Saturday',
        title: 'Active Mobility & Stretch',
        focus: 'Rotator Cuff, Hips & Spine',
        duration: '15 min',
        caloriesEst: 110,
        tags: ['Mobility'],
        exerciseIds: ['plank'],
        altExerciseIds: ['dead-bug'],
        isRest: true
      },
      {
        dayName: 'Sunday',
        title: 'Total Rest & Muscle Synthesis',
        focus: 'Deep Sleep & Protein Rebuilding',
        duration: '0 min',
        caloriesEst: 0,
        tags: ['Rest'],
        exerciseIds: [],
        altExerciseIds: [],
        isRest: true
      }
    ]
  }
}

export default function Workouts() {
  const navigate = useNavigate()
  const { user, updateUser, refreshUser } = useUser()

  // Dynamic Exercises & Routines from MongoDB
  const [exercises, setExercises] = useState(exerciseLibrary)
  const [routines, setRoutines] = useState(workoutCategories)

  // Navigation tabs: 'hub' (Today + Curated + AI), 'library' (124 Exercises), 'history' (Analytics)
  const [activeSubTab, setActiveSubTab] = useState('hub')

  const handleSelectSubTab = (tab) => {
    setActiveSubTab(tab)
    if (window.scrollY > 180) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  // Selected muscle group for library filtering
  const [selectedMuscle, setSelectedMuscle] = useState('All')

  // Curated routines plan filter
  const [curatedFilter, setCuratedFilter] = useState('All')

  // User Stats & Logs loaded from MongoDB profile / local cache
  const [stats, setStats] = useState({
    completed: 0,
    time: 0,
    calories: 0,
    streak: 0,
    lastWorkoutDate: ''
  })

  const [workoutLogs, setWorkoutLogs] = useState([])
  const [personalRecords, setPersonalRecords] = useState({})
  const [achievements, setAchievements] = useState([])
  const [selectedExerciseInfo, setSelectedExerciseInfo] = useState(null)
  const [logToast, setLogToast] = useState(null)

  useScrollLock(Boolean(selectedExerciseInfo))

  // Today's recommended split state (allows switching)
  const [selectedTodaySplitIndex, setSelectedTodaySplitIndex] = useState(null)

  // AI Workout generator state variables
  const [genGoal, setGenGoal] = useState('Muscle Building')
  const [genLevel, setGenLevel] = useState('Intermediate')
  const [genEquipment, setGenEquipment] = useState('Dumbbells')
  const [genDuration, setGenDuration] = useState('30-45 min')
  const [customWorkoutReady, setCustomWorkoutReady] = useState(null)

  // AI Workout Studio Modes: 'coach' (Chatbot), 'weekly' (7-Day Suggester), 'today' (Focus Split)
  const [heroMode, setHeroMode] = useState('coach')
  const [weeklyPreset, setWeeklyPreset] = useState('ppl')
  const [daySwaps, setDaySwaps] = useState({})

  // WorkoutContext instance for launching active workout
  let startWorkoutFn = null
  try {
    const workoutCtx = useWorkout()
    startWorkoutFn = workoutCtx?.startWorkout
  } catch (e) {}

  // Interactive AI Workout Coach Chat State
  const [chatInput, setChatInput] = useState('')
  const [isAiThinking, setIsAiThinking] = useState(false)
  const chatScrollRef = useRef(null)

  // 24-Hour AI Chat History Persistence & Auto-cleanup
  const getInitialChatMessages = () => {
    try {
      const saved = localStorage.getItem('fitkart_ai_workout_chat_history')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          const now = Date.now()
          const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000
          const recent = parsed.filter((m) => {
            const time = new Date(m.timestamp || m.createdAt || now).getTime()
            return !isNaN(time) && now - time < TWENTY_FOUR_HOURS
          })
          if (recent.length > 0) {
            return recent
          }
        }
      }
    } catch (e) {
      console.warn('Error reading chat history from localStorage:', e)
    }

    return [
      {
        id: 'welcome-init',
        sender: 'ai',
        text: "Vanakkam! I'm your FitKart AI Workout Coach. 🏋️‍♂️ Inga ungaluku ena workout venumo adhukku etha maari ketu set pannikkalam. Need an arm pump, belly fat HIIT, or full body dumbbell burn? Select a quick goal below or type what you need!",
        routine: {
          id: 'ai-arm-hypertrophy',
          name: '🔥 30-Min High-Velocity Arm Pump',
          duration: '30 min',
          caloriesEst: 275,
          level: 'Intermediate',
          tags: ['BICEPS', 'TRICEPS', 'DUMBBELLS'],
          exercises: [
            'standing-barbell-curl',
            'ez-preacher-curl',
            'skull-crushers',
            'tricep-pushdown',
            'db-hammer-curl',
            'bench-dips'
          ]
        },
        timestamp: new Date().toISOString()
      }
    ]
  }

  const [chatMessages, setChatMessages] = useState(getInitialChatMessages)

  // Auto-save chat history to localStorage whenever updated
  useEffect(() => {
    try {
      if (Array.isArray(chatMessages) && chatMessages.length > 0) {
        localStorage.setItem('fitkart_ai_workout_chat_history', JSON.stringify(chatMessages))
      }
    } catch (e) {}
  }, [chatMessages])

  // Delete individual unwanted chat message
  const handleDeleteChatMessage = (messageId) => {
    setChatMessages((prev) => {
      const filtered = prev.filter((m) => m.id !== messageId)
      if (filtered.length === 0) {
        return [
          {
            id: `welcome-${Date.now()}`,
            sender: 'ai',
            text: "Chat cleared! Enna workout venum nu sollunga, pudhusa ready panni tharen.",
            timestamp: new Date().toISOString()
          }
        ]
      }
      return filtered
    })
    setLogToast("Chat message deleted")
    setTimeout(() => setLogToast(null), 2000)
  }

  // Find the latest AI prescribed routine for outer interactive checklist
  const latestAIRoutine = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i--) {
      const msg = chatMessages[i]
      if (msg?.routine && Array.isArray(msg.routine.exercises) && msg.routine.exercises.length > 0) {
        return msg.routine
      }
    }
    return null
  }, [chatMessages])

  // Sync data whenever user profile loads or changes from MongoDB
  useEffect(() => {
    if (user?.fitnessStats) {
      const fs = user.fitnessStats
      if (fs.workoutStats) {
        setStats({
          completed: fs.workoutStats.completed || 0,
          time: fs.workoutStats.time || 0,
          calories: fs.workoutStats.calories || 0,
          streak: fs.workoutStats.streak || fs.streak?.current || 0,
          lastWorkoutDate: fs.workoutStats.lastWorkoutDate || ''
        })
      }
      if (Array.isArray(fs.workoutLogs)) {
        setWorkoutLogs(fs.workoutLogs)
      } else {
        setWorkoutLogs([])
      }
      if (fs.workoutPRs && typeof fs.workoutPRs === 'object') {
        setPersonalRecords(fs.workoutPRs)
      } else {
        setPersonalRecords({})
      }
      if (Array.isArray(fs.workoutAchievements || fs.achievements)) {
        setAchievements(fs.workoutAchievements || fs.achievements)
      } else {
        setAchievements([])
      }
      return
    }

    setWorkoutLogs([])
    setStats({ completed: 0, time: 0, calories: 0, streak: 0, lastWorkoutDate: '' })
    setPersonalRecords({})
    setAchievements([])
  }, [user])

  // Re-fetch fresh user profile & exercises/routines on mount from MongoDB
  useEffect(() => {
    let isMounted = true
    if (refreshUser) refreshUser()

    exerciseApi.getExercises()
      .then((res) => {
        if (isMounted && res?.exercises && res.exercises.length > 0) {
          const localMap = new Map(exerciseLibrary.map((e) => [e.id, e]))
          const localNameMap = new Map(exerciseLibrary.map((e) => [e.name?.toLowerCase().trim(), e]))
          const merged = res.exercises.map((ex) => {
            const local = localMap.get(ex.id) || localNameMap.get(ex.name?.toLowerCase().trim())
            return {
              ...(local || {}),
              ...ex,
              imageUrl: ex.imageUrl || ex.gifUrl || local?.imageUrl || local?.gifUrl || '',
              image2Url: ex.image2Url || local?.image2Url || '',
              gifUrl: ex.gifUrl || ex.imageUrl || local?.gifUrl || local?.imageUrl || '',
              videoUrl: ex.videoUrl || local?.videoUrl || '',
              instructions: (ex.instructions && ex.instructions.length > 0) ? ex.instructions : (local?.instructions || []),
              formTips: ex.formTips || local?.formTips || '',
              commonMistakes: ex.commonMistakes || local?.commonMistakes || ''
            }
          })
          setExercises(merged)
        }
      })
      .catch(() => {})

    workoutApi.getWorkouts()
      .then((res) => {
        if (isMounted && Array.isArray(res) && res.length > 0) {
          const map = new Map()
          workoutCategories.forEach((w) => map.set(w.id, w))
          res.forEach((w) => map.set(w.id || w._id, { ...(map.get(w.id) || {}), ...w }))
          setRoutines(Array.from(map.values()))
        }
      })
      .catch(() => {})

    return () => { isMounted = false }
  }, [])

  // =========================================================================
  // 1. PERSONALIZED TODAY'S WORKOUT ENGINE
  // =========================================================================
  const todayWorkoutSplits = useMemo(() => [
    {
      dayName: 'Sunday',
      focus: 'Active Recovery & Core Shred',
      planId: 'core-sculpt',
      tags: ['Mobility', 'Abs & Core', 'Recovery'],
      duration: '20-25 min',
      caloriesEst: 190,
      description: 'Low-impact core conditioning and posture stability to prepare for the week.',
      color: '#00F0FF'
    },
    {
      dayName: 'Monday',
      focus: 'Chest, Shoulders & Triceps (Push Day)',
      planId: 'push-power',
      tags: ['Chest', 'Delts', 'Triceps'],
      duration: '40-45 min',
      caloriesEst: 330,
      description: 'High-volume push hypertrophy targeting upper, mid and lower pectorals.',
      color: '#39FF6A'
    },
    {
      dayName: 'Tuesday',
      focus: 'Back, Biceps & Forearms (Pull Day)',
      planId: 'pull-power',
      tags: ['Lats', 'Biceps', 'Grip'],
      duration: '40-45 min',
      caloriesEst: 340,
      description: 'V-taper lat width, heavy rows and arm builder for back density.',
      color: '#B6FF3C'
    },
    {
      dayName: 'Wednesday',
      focus: 'Home Bodyweight & Core Shred',
      planId: 'home-shred',
      tags: ['HIIT', 'Core', 'Cardio Burn'],
      duration: '20-25 min',
      caloriesEst: 220,
      description: 'Explosive bodyweight circuit to elevate metabolic burn and shred the core.',
      color: '#FF7A00'
    },
    {
      dayName: 'Thursday',
      focus: 'Upper Body Compound Power',
      planId: 'upper-compound',
      tags: ['Compound', 'Strength', 'Upper'],
      duration: '45-50 min',
      caloriesEst: 380,
      description: 'Heavy multi-joint bench, overhead press and heavy pulling power.',
      color: '#B6FF3C'
    },
    {
      dayName: 'Friday',
      focus: 'Arm Hypertrophy & Peak Pump',
      planId: 'arm-pump',
      tags: ['Biceps', 'Triceps', 'Super-Pump'],
      duration: '30-35 min',
      caloriesEst: 270,
      description: 'Maximum blood-flow supersets for full bicep peaks and tricep horseshoe sweep.',
      color: '#39FF6A'
    },
    {
      dayName: 'Saturday',
      focus: 'Full Body Kickstart & Power',
      planId: 'beginner-kickstart',
      tags: ['Full Body', 'Legs', 'Compound'],
      duration: '25-30 min',
      caloriesEst: 260,
      description: 'Complete full body athletic conditioning to end the week strong.',
      color: '#39FF6A'
    }
  ], [])

  const currentDayIndex = new Date().getDay()
  const activeTodaySplit = todayWorkoutSplits[selectedTodaySplitIndex ?? currentDayIndex]
  const todayCuratedPlan = useMemo(() => {
    return routines.find((w) => w.id === activeTodaySplit.planId) ||
      workoutCategories.find((w) => w.id === activeTodaySplit.planId) ||
      routines[0] ||
      workoutCategories[0]
  }, [routines, activeTodaySplit])

  // Helper to resolve an exercise from id or name
  const resolveExercise = (exIdOrObj) => {
    if (!exIdOrObj) return null
    if (typeof exIdOrObj === 'object' && exIdOrObj !== null && exIdOrObj.name && exIdOrObj.target) {
      return exIdOrObj
    }
    const key = typeof exIdOrObj === 'string' ? exIdOrObj : (exIdOrObj?.id || exIdOrObj?.name)
    if (!key) return null
    const found = exercises.find((e) => e.id === key || e.name?.toLowerCase().trim() === String(key).toLowerCase().trim())
    if (found) return found
    const local = exerciseLibrary.find((e) => e.id === key || e.name?.toLowerCase().trim() === String(key).toLowerCase().trim())
    if (local) return local
    return {
      id: String(key),
      name: String(key).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      target: 'Full Body',
      defaultSets: 3,
      defaultReps: 10,
      equipment: 'Dumbbells',
      imageUrl: ''
    }
  }

  // Extract preview exercises for Today's Workout
  const todayExercisePreviews = useMemo(() => {
    if (!todayCuratedPlan?.exercises) return []
    return todayCuratedPlan.exercises
      .map((idOrName) => resolveExercise(idOrName))
      .filter(Boolean)
      .slice(0, 4)
  }, [todayCuratedPlan, exercises])

  // Helper to immediately start any custom routine in active session player
  const handleLaunchWorkout = (routine) => {
    if (!routine) return
    const rawList = routine.exercises || []
    const mapped = rawList.map(resolveExercise).filter(Boolean)
    const customObj = {
      id: routine.id || `custom-${Date.now()}`,
      name: routine.name || routine.title || "Custom AI Workout",
      duration: routine.duration || '30 min',
      level: routine.level || 'Intermediate',
      color: routine.color || '#39FF6A',
      caloriesEst: routine.caloriesEst || 260,
      exercises: mapped.length > 0 ? mapped : exercises.slice(0, 4)
    }

    try {
      sessionStorage.setItem('fitkart_custom_workout', JSON.stringify(customObj))
    } catch (e) {}

    if (startWorkoutFn) {
      try {
        startWorkoutFn(customObj)
      } catch (err) {}
    }

    navigate('/workouts/custom-gen')
  }

  // Swap / Re-roll handler for weekly days
  const handleSwapWeeklyDay = (dayIndex) => {
    setDaySwaps((prev) => ({
      ...prev,
      [dayIndex]: (prev[dayIndex] || 0) + 1
    }))
  }

  // Compute 7-day schedule with current preset & active swaps
  const currentWeekSchedule = useMemo(() => {
    const preset = WEEKLY_SPLIT_PRESETS[weeklyPreset] || WEEKLY_SPLIT_PRESETS.ppl
    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    const todayName = daysOfWeek[currentDayIndex]

    return preset.schedule.map((dayItem, idx) => {
      const isToday = dayItem.dayName.toLowerCase() === todayName.toLowerCase()
      const swapCount = daySwaps[idx] || 0
      const useAlt = swapCount % 2 === 1 && Array.isArray(dayItem.altExerciseIds) && dayItem.altExerciseIds.length > 0
      const activeIds = useAlt ? dayItem.altExerciseIds : dayItem.exerciseIds

      const resolvedExList = (activeIds || []).map(resolveExercise).filter(Boolean)

      return {
        ...dayItem,
        dayIndex: idx,
        isToday,
        swapCount,
        resolvedExercises: resolvedExList
      }
    })
  }, [weeklyPreset, daySwaps, currentDayIndex, exercises])

  // Dynamic Target-Specific Exercise Selector (Guarantees zero cross-contamination)
  const selectExercisesForTarget = (targetName, desiredCount, allExercises, preferredEquipment = 'all') => {
    const tLower = targetName.toLowerCase().trim()
    const equipLower = preferredEquipment.toLowerCase()

    let pool = allExercises.filter((e) => {
      const et = (e.target || '').toLowerCase().trim()
      const ec = Array.isArray(e.categories) ? e.categories.map((c) => c.toLowerCase().trim()) : []
      const n = (e.name || '').toLowerCase().trim()

      if (tLower === 'chest') {
        return (
          (et === 'chest' || ec.includes('chest') || n.includes('bench press') || n.includes('chest fly') || n.includes('push-up')) &&
          !et.includes('tricep') &&
          !et.includes('bicep') &&
          !n.includes('bicep') &&
          !n.includes('curl')
        )
      }
      if (tLower === 'triceps') {
        return (
          (et === 'triceps' || (ec.includes('triceps') && !ec.includes('chest'))) &&
          !n.includes('bicep') &&
          !n.includes('curl') &&
          !n.includes('bench press')
        )
      }
      if (tLower === 'biceps') {
        return (
          (et === 'biceps' || ec.includes('biceps') || n.includes('bicep') || n.includes('curl') || n.includes('preacher')) &&
          !et.includes('tricep') &&
          !n.includes('tricep') &&
          !n.includes('pushdown')
        )
      }
      if (tLower === 'back') {
        return (
          (et === 'back' || ec.includes('back') || n.includes('lat') || n.includes('row') || n.includes('deadlift') || n.includes('pull-up') || n.includes('pulldown')) &&
          !n.includes('bicep') &&
          !n.includes('tricep')
        )
      }
      if (tLower === 'shoulders') {
        return (
          et === 'shoulders' ||
          ec.includes('shoulders') ||
          n.includes('overhead press') ||
          n.includes('military press') ||
          n.includes('lateral raise') ||
          n.includes('arnold press') ||
          n.includes('face pull')
        )
      }
      if (tLower === 'legs') {
        return (
          et === 'legs' ||
          ec.includes('legs') ||
          n.includes('squat') ||
          n.includes('lunge') ||
          n.includes('leg press') ||
          n.includes('leg extension') ||
          n.includes('leg curl') ||
          n.includes('calf') ||
          n.includes('calves') ||
          n.includes('romanian deadlift')
        )
      }
      if (tLower.includes('core') || tLower.includes('abs')) {
        return (
          et.includes('abs') ||
          et.includes('core') ||
          ec.includes('abs & core') ||
          n.includes('plank') ||
          n.includes('crunch') ||
          n.includes('twist') ||
          n.includes('leg raise') ||
          n.includes('ab roller') ||
          n.includes('dead bug')
        )
      }
      if (tLower.includes('forearm')) {
        return (
          et === 'forearms' ||
          ec.includes('forearms') ||
          n.includes('wrist') ||
          n.includes('grip') ||
          n.includes('farmer')
        )
      }
      if (tLower.includes('hiit')) {
        return (
          n.includes('jumping') ||
          n.includes('mountain') ||
          n.includes('burpee') ||
          n.includes('high knees') ||
          n.includes('plank') ||
          n.includes('bicycle')
        )
      }
      return false
    })

    // Sort: 1) exact primary target matches first; 2) preferred equipment matches first
    pool.sort((a, b) => {
      const aPrimary = (a.target || '').toLowerCase() === tLower ? 1 : 0
      const bPrimary = (b.target || '').toLowerCase() === tLower ? 1 : 0
      if (aPrimary !== bPrimary) return bPrimary - aPrimary

      if (equipLower !== 'all') {
        const aEquip = (a.equipment || '').toLowerCase().includes(equipLower) ? 1 : 0
        const bEquip = (b.equipment || '').toLowerCase().includes(equipLower) ? 1 : 0
        if (aEquip !== bEquip) return bEquip - aEquip
      }
      return 0
    })

    return pool.slice(0, desiredCount)
  }

  // AI Chat handler: conversational advice + dynamic workout routine generation with exact target & count precision
  const handleSendAiChat = async (overrideText) => {
    const text = (overrideText || chatInput || '').trim()
    if (!text || isAiThinking) return

    setChatInput('')
    const userMsgId = `u-${Date.now()}`
    const userMsg = {
      id: userMsgId,
      sender: 'user',
      text,
      timestamp: new Date()
    }

    setChatMessages((prev) => [...prev, userMsg])
    setIsAiThinking(true)

    const lower = text.toLowerCase()

    // 1. Precise Muscle Target Detection
    const detectedTargets = []
    const hasChest = /\b(chest|marbu|pec|pecs|bench)\b/.test(lower)
    const hasTriceps = /\b(tricep|triceps|tri|pushdown|skullcrusher|skull\s*crusher|tricep\s*dips?)\b/.test(lower)
    const hasBiceps = /\b(bicep|biceps|bi|bicep\s*curls?|preacher\s*curl|hammer\s*curl)\b/.test(lower)
    const hasBack = /\b(back|mudhugu|lat|lats|pull|row|rows|deadlift|v-?taper|traps)\b/.test(lower)
    const hasShoulders = /\b(shoulder|shoulders|thozh|delt|delts|overhead|military)\b/.test(lower)
    const hasLegs = /\b(leg|legs|kaal|squat|quad|quads|hamstring|hamstrings|glute|glutes|calf|calves|lower body)\b/.test(lower)
    const hasCore = /\b(abs|core|six\s*pack|sixpack|belly|thoppai|plank|crunch|crunches)\b/.test(lower)
    const hasForearms = /\b(forearm|forearms|wrist|grip)\b/.test(lower)
    const hasHiit = /\b(hiit|fat\s*loss|cardio|burn|weight\s*loss)\b/.test(lower)

    if (hasChest) detectedTargets.push('Chest')
    if (hasTriceps) detectedTargets.push('Triceps')
    if (hasBiceps) detectedTargets.push('Biceps')
    if (hasBack) detectedTargets.push('Back')
    if (hasShoulders) detectedTargets.push('Shoulders')
    if (hasLegs) detectedTargets.push('Legs')
    if (hasCore) detectedTargets.push('Abs & Core')
    if (hasForearms) detectedTargets.push('Forearms')

    // If user said 'arms' without specifying either triceps or biceps
    if (/\b(arm|arms)\b/.test(lower) && !hasTriceps && !hasBiceps) {
      detectedTargets.push('Biceps', 'Triceps')
    }

    if (hasHiit && detectedTargets.length === 0) {
      detectedTargets.push('HIIT')
    }

    // Fallback if no target mentioned
    if (detectedTargets.length === 0) {
      detectedTargets.push('Chest', 'Back', 'Legs', 'Abs & Core')
    }

    // 2. Count & Quantity Parsing
    // Detect expressions like 'rendulaiyum 4', 'rendulayum 4', 'both 4', 'each 4', '4 each'
    let eachCount = null
    const bothMatch = lower.match(/(?:rendu[a-z]*|both|each|ovvoru[a-z]*)\s*(\d+)|(\d+)\s*(?:each|per\s*muscle|workouts?\s*each)/)
    if (bothMatch) {
      eachCount = parseInt(bothMatch[1] || bothMatch[2], 10)
    }

    // Check specific counts per muscle like 'chest 4' or 'triceps 4' or 'chest la 4'
    const specificCounts = {}
    detectedTargets.forEach((t) => {
      const singular = t.toLowerCase().replace(/s$/, '')
      const regex = new RegExp(`(?:${t.toLowerCase()}|${singular})\\s*(?:la|il|laum|ku)?\\s*(\\d+)`)
      const match = lower.match(regex)
      if (match) {
        specificCounts[t] = parseInt(match[1], 10)
      }
    })

    // General count like '4 workouts', '8 exercises'
    const generalCountMatch = lower.match(/(\d+)\s*(?:workout|workouts|exercise|exercises|movements)/)
    const totalCount = generalCountMatch ? parseInt(generalCountMatch[1], 10) : null

    // Determine target counts
    const targetCounts = {}
    detectedTargets.forEach((t) => {
      if (specificCounts[t]) {
        targetCounts[t] = specificCounts[t]
      } else if (eachCount) {
        targetCounts[t] = eachCount
      } else if (detectedTargets.length === 1 && totalCount) {
        targetCounts[t] = totalCount
      } else if (detectedTargets.length > 1 && totalCount) {
        targetCounts[t] = Math.max(2, Math.floor(totalCount / detectedTargets.length))
      } else {
        // Defaults: 1 muscle = 5; 2 muscles = 4 each; 3+ muscles = 2-3 each
        targetCounts[t] = detectedTargets.length === 1 ? 5 : (detectedTargets.length === 2 ? 4 : 3)
      }
    })

    // Equipment preference
    let preferredEquip = 'all'
    if (/\b(dumbbell|dumbbells|db)\b/.test(lower)) preferredEquip = 'dumbbell'
    else if (/\b(barbell|barbells|bb)\b/.test(lower)) preferredEquip = 'barbell'
    else if (/\b(bodyweight|home|no equipment|without equipment)\b/.test(lower)) preferredEquip = 'bodyweight'

    // 3. Collect Exact Exercises For Each Target (ZERO Cross-Contamination!)
    const allAvailable = exercises.length > 0 ? exercises : exerciseLibrary
    const matchedExercises = []

    detectedTargets.forEach((t) => {
      const count = targetCounts[t] || 4
      const selected = selectExercisesForTarget(t, count, allAvailable, preferredEquip)
      matchedExercises.push(...selected)
    })

    // Calculate specs
    const totalExercises = matchedExercises.length
    let duration = Math.max(20, totalExercises * 5)
    const minMatch = lower.match(/(\d+)\s*(?:min|mins|minute|minutes)/)
    if (minMatch) {
      duration = parseInt(minMatch[1], 10)
    }
    const estCalories = Math.round(duration * 8.5)

    // Build Title & Tags
    const targetsSummary = detectedTargets.map((t) => `${t} (${targetCounts[t] || 0})`).join(' + ')
    const routineTitle = `🔥 Precision Split: ${detectedTargets.join(' & ')} (${totalExercises} Movements)`

    const targetTags = detectedTargets.map((t) => `${t.toUpperCase()} (${targetCounts[t] || 0})`)
    targetTags.push(`${duration}M`)

    const generatedRoutine = {
      id: `ai-gen-${Date.now()}`,
      name: routineTitle,
      duration: `${duration} min`,
      caloriesEst: estCalories,
      level: 'All Levels',
      tags: targetTags,
      exercises: matchedExercises.map((e) => e.id)
    }

    // 4. Generate Accurate Coaching Reply
    const isTanglish = lower.includes('bro') || lower.includes('panna') || lower.includes('venum') || lower.includes('la') || lower.includes('iru') || lower.includes('kudu') || lower.includes('enaku') || lower.includes('rendu')
    let aiResponseText = ''

    try {
      const systemPrompt = `You are FitKart AI Workout Coach.
The user asked: "${text}".
We have prepared a customized routine with exactly ${targetsSummary} (Total: ${totalExercises} exercises).
Give an encouraging, direct 2-sentence reply.
CRITICAL:
1. Mention their exact requested muscles and counts (${targetsSummary}).
2. ${isTanglish ? 'You MUST reply in friendly Tanglish (Tamil in English letters).' : 'Reply in enthusiastic English.'}
3. Confirm that NO OTHER muscles were included.
4. Keep it under 35 words. Tell them to tap "Set As Today's Workout" to start immediately.`

      const res = await Promise.race([
        aiApi.chat({ messages: [{ role: 'user', content: systemPrompt }] }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000))
      ])

      if (res?.reply) {
        aiResponseText = res.reply
      } else if (res?.message) {
        aiResponseText = res.message
      }
    } catch (e) {}

    if (!aiResponseText) {
      if (isTanglish) {
        aiResponseText = `Kandippa! Unga request-ku etha maari ${targetsSummary} (Total: ${totalExercises} Movements) crt-ah filter panni ready panniten. Biceps ethuvum ilama unga exact request mattum iruku. Ready na keela iruka button click panni ippove workout start pannunga! 💪🔥`
      } else {
        aiResponseText = `Absolutely! As requested, I have custom-selected exactly ${targetsSummary} (Total: ${totalExercises} movements). Zero unwanted exercises. Tap 'Set As Today\'s Workout' below to jump in!`
      }
    }

    const aiMsg = {
      id: `ai-${Date.now()}`,
      sender: 'ai',
      text: aiResponseText,
      routine: generatedRoutine,
      timestamp: new Date()
    }

    setChatMessages((prev) => [...prev, aiMsg])
    setIsAiThinking(false)

    setTimeout(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
      }
    }, 100)
  }

  // =========================================================================
  // 2. AI WORKOUT GENERATOR
  // =========================================================================
  const generateCustomWorkout = () => {
    let filtered = exercises.filter((ex) => {
      const equipMatch =
        genEquipment === 'All' ||
        ex.equipment.toLowerCase().includes(genEquipment.toLowerCase()) ||
        ex.equipment.toLowerCase() === 'bodyweight' ||
        genEquipment.toLowerCase().includes(ex.equipment.toLowerCase())
      const levelMatch =
        genLevel === 'All' ||
        ex.level.toLowerCase() === genLevel.toLowerCase() ||
        ex.level.toLowerCase() === 'beginner'
      return equipMatch && levelMatch
    })

    if (filtered.length === 0) {
      filtered = exercises.slice(0, 4)
    }

    let count = 4
    if (genDuration.includes('15-20')) count = 3
    else if (genDuration.includes('30-45')) count = 5
    else if (genDuration.includes('45-60')) count = 6

    const exercisesSub = filtered.slice(0, count)

    const customPlan = {
      id: 'custom-gen',
      name: `Custom ${genGoal} (${genLevel})`,
      level: genLevel,
      duration: genDuration,
      color: '#B6FF3C',
      exercises: exercisesSub.map((e) => e.id)
    }

    setCustomWorkoutReady(customPlan)
  }

  const startCustomWorkout = () => {
    if (customWorkoutReady) {
      sessionStorage.setItem('fitkart_custom_workout', JSON.stringify(customWorkoutReady))
      navigate('/workouts/custom-gen')
    }
  }

  // =========================================================================
  // 3. 10 CATEGORIES FILTERING LOGIC
  // =========================================================================
  const workoutCategoriesList = [
    'All',
    'Chest',
    'Back',
    'Biceps',
    'Triceps',
    'Abs & Core',
    'Shoulders',
    'Forearms',
    'Warm-ups',
    'Push-ups',
    'Pull-ups'
  ]

  const isCategoryMatch = (ex, cat) => {
    if (!cat || cat === 'All') return true
    const catLower = cat.toLowerCase().trim()
    const targetLower = (ex.target || '').toLowerCase().trim()

    // Direct target match
    if (targetLower === catLower) return true
    if (catLower === 'abs & core' && (targetLower.includes('core') || targetLower.includes('abs'))) return true

    // Tag array match
    if (Array.isArray(ex.categories) && ex.categories.some((c) => c.toLowerCase().trim() === catLower)) return true

    // Name keyword fallbacks
    const nameLower = (ex.name || '').toLowerCase()
    if (catLower === 'push-ups' && nameLower.includes('push-up')) return true
    if (catLower === 'pull-ups' && (nameLower.includes('pull-up') || nameLower.includes('chin-up'))) return true
    if (catLower === 'warm-ups' && (nameLower.includes('warm-up') || nameLower.includes('stretch') || nameLower.includes('jack') || nameLower.includes('circle'))) return true
    if (catLower === 'abs & core' && (nameLower.includes('crunch') || nameLower.includes('plank') || nameLower.includes('twist') || nameLower.includes('raise') || nameLower.includes('ab'))) return true
    if (catLower === 'forearms' && (nameLower.includes('wrist') || nameLower.includes('grip') || nameLower.includes('farmer') || nameLower.includes('pinch') || nameLower.includes('hang'))) return true

    return false
  }

  // Filter curated workout plans
  const filteredCuratedPlans = useMemo(() => {
    if (curatedFilter === 'All') return routines
    if (curatedFilter === 'Push & Pull') return routines.filter((w) => w.id.includes('push') || w.id.includes('pull') || w.id.includes('chest') || w.id.includes('back'))
    if (curatedFilter === 'Arms & Upper') return routines.filter((w) => w.id.includes('arm') || w.id.includes('upper') || w.id.includes('gym'))
    if (curatedFilter === 'Core & Home') return routines.filter((w) => w.id.includes('home') || w.id.includes('core') || w.id.includes('shred'))
    if (curatedFilter === 'Beginner') return routines.filter((w) => w.level === 'Beginner' || w.id.includes('beginner'))
    return routines
  }, [routines, curatedFilter])

  // =========================================================================
  // 4. ACTION HANDLERS (START & COMPLETE WITH MONGODB SYNC)
  // =========================================================================
  const handleStartExerciseSession = (ex) => {
    if (!ex) return
    const singlePlan = {
      id: 'custom-gen',
      name: ex.name,
      level: ex.level || 'Intermediate',
      duration: '15-20 min',
      color: '#B6FF3C',
      exercises: [ex.id]
    }
    sessionStorage.setItem('fitkart_custom_workout', JSON.stringify(singlePlan))
    setSelectedExerciseInfo(null)
    navigate('/workouts/custom-gen')
  }

  const todayDateKey = getLocalDateString(new Date())

  // Filter workout logs strictly for today's calendar date
  const todaysWorkoutLogs = useMemo(() => {
    return workoutLogs.filter((l) => {
      if (!l) return false
      const logDate = getLocalDateString(l.date || l.completedAt)
      return Boolean(logDate) && logDate === todayDateKey
    })
  }, [workoutLogs, todayDateKey])

  // Real-time daily live stats (resets to 0 on next calendar date)
  const todayLiveStats = useMemo(() => {
    const time = todaysWorkoutLogs.reduce((sum, l) => sum + (Number(l.duration || l.durationMinutes) || 0), 0)
    const calories = todaysWorkoutLogs.reduce((sum, l) => sum + (Number(l.calories || l.caloriesBurned) || 0), 0)
    const done = todaysWorkoutLogs.length
    return { time, calories, done }
  }, [todaysWorkoutLogs])

  // Helper to reliably check if an exercise was performed today (matching ID, Name, or Synonyms)
  const isExerciseDoneToday = (ex) => {
    if (!ex) return false
    const targetName = (ex.name || '').toLowerCase().trim()
    const targetId = (ex.id || '').toLowerCase().trim()
    return todaysWorkoutLogs.some((l) => {
      const logName = (l.workoutName || l.routineName || '').toLowerCase().trim()
      const logId = (l.exerciseId || '').toLowerCase().trim()
      const inNames = Array.isArray(l.exerciseNames) && l.exerciseNames.some(
        (n) => String(n).toLowerCase().trim() === targetName
      )
      return (targetName && logName === targetName) || (targetId && logId === targetId) || inNames
    })
  }

  const handleCompleteExercise = async (ex) => {
    if (!ex) return
    const completedMinutes = 5
    const caloriesBurned = 35

    // 1. DUPLICATE PREVENTION: Prevent double logging within 15 seconds
    const isDuplicate = workoutLogs.some(
      (l) => l.workoutName === ex.name && l.date === todayDateKey && (Date.now() - new Date(l.completedAt || l.date).getTime() < 15000)
    )
    if (isDuplicate) {
      setLogToast(`"${ex.name}" already logged just now!`)
      setTimeout(() => setLogToast(null), 2500)
      return
    }

    // 2. Calculate streak
    let updatedStreak = stats.streak || 0
    if (stats.lastWorkoutDate) {
      const lastDate = new Date(stats.lastWorkoutDate)
      const diffTime = Math.abs(new Date().setHours(0,0,0,0) - lastDate.setHours(0,0,0,0))
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
      if (diffDays === 1) updatedStreak += 1
      else if (diffDays > 1) updatedStreak = 1
    } else {
      updatedStreak = 1
    }

    const nextStats = {
      completed: (stats.completed || 0) + 1,
      time: (stats.time || 0) + completedMinutes,
      calories: (stats.calories || 0) + caloriesBurned,
      streak: updatedStreak,
      lastWorkoutDate: todayDateKey
    }
    setStats(nextStats)
    try { localStorage.setItem('fitkart_workout_stats', JSON.stringify(nextStats)) } catch {}

    // 3. Add unique log entry
    const uniqueLogId = `wlog_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
    const newLog = {
      id: uniqueLogId,
      exerciseId: ex.id || '',
      date: todayDateKey,
      workoutName: ex.name,
      routineName: ex.name,
      duration: completedMinutes,
      durationMinutes: completedMinutes,
      calories: caloriesBurned,
      caloriesBurned: caloriesBurned,
      exercisesCount: 1,
      exerciseNames: [ex.name],
      completedAt: new Date().toISOString()
    }
    const updatedLogs = [newLog, ...workoutLogs.filter(l => l.id !== uniqueLogId)]
    setWorkoutLogs(updatedLogs)
    try { localStorage.setItem('fitkart_workout_logs', JSON.stringify(updatedLogs)) } catch {}

    // 4. Check PR & Achievements
    let updatedAchievements = [...achievements]
    if (!updatedAchievements.includes('first_step')) updatedAchievements.push('first_step')
    if (updatedStreak >= 3 && !updatedAchievements.includes('streak_3')) updatedAchievements.push('streak_3')
    setAchievements(updatedAchievements)
    try { localStorage.setItem('fitkart_achievements', JSON.stringify(updatedAchievements)) } catch {}

    // 5. Update activity stats for Tracker (strictly date-isolated)
    const currentActivity = user?.fitnessStats?.activity || {}
    const isToday = currentActivity.lastUpdatedDate === todayDateKey
    const updatedActivity = {
      todayMinutes: (isToday ? (Number(currentActivity.todayMinutes) || 0) : 0) + completedMinutes,
      todayCaloriesBurned: (isToday ? (Number(currentActivity.todayCaloriesBurned) || 0) : 0) + caloriesBurned,
      workoutsCompletedToday: (isToday ? (Number(currentActivity.workoutsCompletedToday) || 0) : 0) + 1,
      lastUpdatedDate: todayDateKey
    }

    // 6. Persist to MongoDB via updateUser
    if (updateUser) {
      try {
        await updateUser({
          fitnessStats: {
            workoutStats: nextStats,
            workoutLogs: updatedLogs,
            workoutAchievements: updatedAchievements,
            achievements: updatedAchievements,
            activity: updatedActivity,
            streak: {
              current: updatedStreak,
              best: Math.max(updatedStreak, user?.fitnessStats?.streak?.best || 0),
              lastActiveDate: todayDateKey
            }
          }
        })
      } catch (err) {
        console.warn('[Sync to MongoDB]:', err.message)
      }
    }

    setSelectedExerciseInfo(null)
    setLogToast(`Logged "${ex.name}" to your Activity & Tracker!`)
    setTimeout(() => setLogToast(null), 3500)
  }

  // Delete / Undo logged workout
  const handleDeleteLog = async (logId) => {
    const logToDelete = workoutLogs.find((l) => l.id === logId)
    if (!logToDelete) return

    const updatedLogs = workoutLogs.filter((l) => l.id !== logId)
    setWorkoutLogs(updatedLogs)
    try { localStorage.setItem('fitkart_workout_logs', JSON.stringify(updatedLogs)) } catch {}

    const durationMin = Number(logToDelete.duration || logToDelete.durationMinutes) || 5
    const calBurned = Number(logToDelete.calories || logToDelete.caloriesBurned) || 35
    const nextStats = {
      ...stats,
      completed: Math.max(0, (stats.completed || 0) - 1),
      time: Math.max(0, (stats.time || 0) - durationMin),
      calories: Math.max(0, (stats.calories || 0) - calBurned)
    }
    setStats(nextStats)
    try { localStorage.setItem('fitkart_workout_stats', JSON.stringify(nextStats)) } catch {}

    if (updateUser) {
      try {
        await updateUser({
          fitnessStats: {
            workoutStats: nextStats,
            workoutLogs: updatedLogs
          }
        })
      } catch (e) {}
    }

    setLogToast(`Removed "${logToDelete.workoutName || 'Exercise'}" from today's log.`)
    setTimeout(() => setLogToast(null), 2500)
  }

  // =========================================================================
  // 5. ANALYTICS & MUSCLE GROUP METRICS
  // =========================================================================
  // Weekly Last 7 Days Activity Breakdown
  const weeklyActivityData = useMemo(() => {
    const days = []
    const now = new Date()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const dateKey = getLocalDateString(d)
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'narrow' })
      const fullDay = d.toLocaleDateString('en-US', { weekday: 'short' })
      
      const dayLogs = workoutLogs.filter((l) => {
        if (!l) return false
        const logDate = getLocalDateString(l.date || l.completedAt)
        return Boolean(logDate) && logDate === dateKey
      })

      const dayMinutes = dayLogs.reduce((acc, l) => acc + (Number(l.duration || l.durationMinutes) || 0), 0)
      const dayCalories = dayLogs.reduce((acc, l) => acc + (Number(l.calories || l.caloriesBurned) || 0), 0)

      days.push({
        dayLabel,
        fullDay,
        dateKey,
        isToday: i === 0,
        minutes: dayMinutes,
        calories: dayCalories,
        count: dayLogs.length
      })
    }
    return days
  }, [workoutLogs])

  const maxWeeklyMinutes = Math.max(...weeklyActivityData.map((d) => d.minutes), 45)

  // Muscle Group Focus Distribution Breakdown
  const muscleDistribution = useMemo(() => {
    const muscleCounts = {
      Chest: 0,
      Back: 0,
      Arms: 0,
      'Abs & Core': 0,
      Shoulders: 0,
      Legs: 0
    }

    workoutLogs.forEach((log) => {
      const names = Array.isArray(log.exerciseNames) ? log.exerciseNames : [log.workoutName]
      names.forEach((name) => {
        const found = exercises.find((e) => e.name.toLowerCase() === (name || '').toLowerCase())
        if (found) {
          const t = found.target
          if (t === 'Chest' || t === 'Push-ups') muscleCounts.Chest += 1
          else if (t === 'Back' || t === 'Pull-ups') muscleCounts.Back += 1
          else if (t === 'Biceps' || t === 'Triceps' || t === 'Forearms') muscleCounts.Arms += 1
          else if (t === 'Abs & Core') muscleCounts['Abs & Core'] += 1
          else if (t === 'Shoulders') muscleCounts.Shoulders += 1
          else if (t === 'Legs' || t === 'Warm-ups') muscleCounts.Legs += 1
        } else {
          // Heuristic
          const n = (name || '').toLowerCase()
          if (n.includes('chest') || n.includes('push')) muscleCounts.Chest += 1
          else if (n.includes('back') || n.includes('pull') || n.includes('deadlift')) muscleCounts.Back += 1
          else if (n.includes('bicep') || n.includes('tricep') || n.includes('arm')) muscleCounts.Arms += 1
          else if (n.includes('abs') || n.includes('core') || n.includes('plank')) muscleCounts['Abs & Core'] += 1
          else if (n.includes('shoulder')) muscleCounts.Shoulders += 1
          else muscleCounts.Legs += 1
        }
      })
    })

    const total = Object.values(muscleCounts).reduce((a, b) => a + b, 0) || 1
    return Object.entries(muscleCounts).map(([muscle, count]) => ({
      muscle,
      count,
      percentage: Math.round((count / total) * 100)
    }))
  }, [workoutLogs])

  const achievementDefinitions = [
    { id: 'first_step', title: 'First Steps', description: 'Log your first workout session', icon: Award, color: '#39FF6A' },
    { id: 'streak_3', title: 'Consistent', description: 'Hit a 3-day workout streak', icon: Flame, color: '#FF7A00' },
    { id: 'heavy_lifter', title: 'Iron Warrior', description: 'Record a Personal Record above 40kg', icon: Sparkles, color: '#B6FF3C' }
  ]

  return (
    <AppLayout>
      {/* Top Header Section */}
      <div className="page-pad pt-6 pb-4 bg-gradient-to-b from-fit-surface to-fit-bg border-b border-fit-border/40">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-fit-text">Workouts Portal</h1>
            <p className="text-xs text-fit-muted">Personalized training routines & activity tracking</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-fit-primary/10 border border-fit-primary/30 flex items-center justify-center text-fit-primary shadow-glow">
            <Dumbbell size={20} />
          </div>
        </div>

        {/* Global Tracker Live Metrics (Strict Today Calendar Filtered + Active Streak) */}
        <div className="grid grid-cols-4 gap-2 mt-4">
          <div className="card p-2.5 flex flex-col items-center justify-center text-center bg-fit-surface2/70 border border-fit-border/60">
            <Flame size={16} className="text-orange-500 mb-1" />
            <span className="text-base font-extrabold text-fit-text">{user?.fitnessStats?.streak?.current || stats.streak || 0}</span>
            <span className="text-[9px] text-fit-muted uppercase font-bold">Streak</span>
          </div>
          <div className="card p-2.5 flex flex-col items-center justify-center text-center bg-fit-surface2/70 border border-fit-border/60">
            <Clock size={16} className="text-fit-primary mb-1" />
            <span className="text-base font-extrabold text-fit-text">{todayLiveStats.time}m</span>
            <span className="text-[9px] text-fit-muted uppercase font-bold">Today Mins</span>
          </div>
          <div className="card p-2.5 flex flex-col items-center justify-center text-center bg-fit-surface2/70 border border-fit-border/60">
            <Sparkles size={16} className="text-fit-accent mb-1" />
            <span className="text-base font-extrabold text-fit-text">{todayLiveStats.calories}</span>
            <span className="text-[9px] text-fit-muted uppercase font-bold">Today Kcal</span>
          </div>
          <div className="card p-2.5 flex flex-col items-center justify-center text-center bg-fit-surface2/70 border border-fit-border/60">
            <CheckCircle size={16} className="text-blue-400 mb-1" />
            <span className="text-base font-extrabold text-fit-text">{todayLiveStats.done}</span>
            <span className="text-[9px] text-fit-muted uppercase font-bold">Today Done</span>
          </div>
        </div>
      </div>

      {/* Main Tab Controller Bar */}
      <div className="flex border-b border-fit-border bg-fit-surface/50 sticky top-0 z-20 backdrop-blur-md">
        <button
          onClick={() => handleSelectSubTab('hub')}
          className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors ${
            activeSubTab === 'hub' ? 'border-fit-primary text-fit-primary font-bold' : 'border-transparent text-fit-muted hover:text-fit-text'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5">
            <Zap size={14} /> Routines & Plans
          </div>
        </button>
        <button
          onClick={() => handleSelectSubTab('library')}
          className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors ${
            activeSubTab === 'library' ? 'border-fit-primary text-fit-primary font-bold' : 'border-transparent text-fit-muted hover:text-fit-text'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5">
            <Dumbbell size={14} /> Exercise Library
          </div>
        </button>
        <button
          onClick={() => handleSelectSubTab('history')}
          className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors ${
            activeSubTab === 'history' ? 'border-fit-primary text-fit-primary font-bold' : 'border-transparent text-fit-muted hover:text-fit-text'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5">
            <BarChart3 size={14} /> Analytics & Logs
          </div>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB SUB VIEW: HUB (TODAY'S WORKOUT + CURATED PLANS + AI BUILDER) */}
      {/* ========================================================================= */}
      {activeSubTab === 'hub' && (
        <div className="page-pad py-5 space-y-6">
          {/* TODAY'S COMPLETED EXERCISES LIVE ACTIVITY FEED */}
          {todaysWorkoutLogs.length > 0 && (
            <div className="p-4 rounded-3xl border border-emerald-500/40 bg-gradient-to-r from-emerald-500/10 via-fit-surface to-fit-surface2 shadow-glow">
              <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-fit-border/60">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <h3 className="text-xs font-black uppercase text-fit-text tracking-wider flex items-center gap-1.5">
                    <Flame size={14} className="text-fit-primary" /> Today's Logged Activity ({todaysWorkoutLogs.length} Exercise{todaysWorkoutLogs.length > 1 ? 's' : ''} Done)
                  </h3>
                </div>
                <button
                  onClick={() => handleSelectSubTab('history')}
                  className="text-[10px] font-bold text-fit-primary hover:underline flex items-center gap-1"
                >
                  View Full Logs & Analytics <ChevronRight size={11} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {todaysWorkoutLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-2xl bg-fit-surface/90 border border-emerald-500/30 flex items-center justify-between gap-2 shadow-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                        <span className="text-xs font-extrabold text-fit-text truncate">
                          {log.workoutName || log.routineName || 'Completed Exercise'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-fit-muted">
                        <span className="text-fit-primary font-bold">{log.duration || log.durationMinutes || 5}m</span>
                        <span className="text-fit-accent font-bold">{log.calories || log.caloriesBurned || 35} kcal</span>
                        <span>{log.completedAt ? new Date(log.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteLog(log.id)}
                      title="Delete this entry"
                      className="p-1.5 rounded-lg text-fit-muted hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 1. HERO CARD: AI WORKOUT STUDIO (AI COACH + WEEKLY SUGGESTER + TODAY'S SPLIT) */}
          <div className="relative overflow-hidden rounded-3xl border border-fit-primary/40 bg-gradient-to-br from-fit-surface via-fit-surface2/90 to-fit-surface p-4 sm:p-6 shadow-glow">
            {/* Atmospheric background glow */}
            <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
              <Zap size={140} className="text-fit-primary" />
            </div>

            <div className="relative z-10">
              {/* STUDIO HEADER & MODE TABS */}
              <div className="flex items-center justify-between gap-3 flex-wrap mb-4 pb-3 border-b border-fit-border/70">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-fit-primary opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-fit-primary"></span>
                  </span>
                  <span className="text-xs font-black uppercase tracking-wider text-fit-text flex items-center gap-1.5">
                    <Sparkles size={14} className="text-fit-primary" /> FitKart AI Workout Studio
                  </span>
                </div>

                {/* Mode Selector Tabs */}
                <div className="flex items-center gap-1 bg-fit-surface p-1 rounded-2xl border border-fit-border shadow-sm">
                  <button
                    onClick={() => setHeroMode('coach')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                      heroMode === 'coach'
                        ? 'bg-fit-primary text-fit-bg shadow-sm font-black'
                        : 'text-fit-muted hover:text-fit-text'
                    }`}
                  >
                    <Bot size={13} /> Ask AI Coach
                  </button>

                  <button
                    onClick={() => setHeroMode('weekly')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                      heroMode === 'weekly'
                        ? 'bg-fit-primary text-fit-bg shadow-sm font-black'
                        : 'text-fit-muted hover:text-fit-text'
                    }`}
                  >
                    <CalendarDays size={13} /> Weekly Suggester
                  </button>

                  <button
                    onClick={() => setHeroMode('today')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                      heroMode === 'today'
                        ? 'bg-fit-primary text-fit-bg shadow-sm font-black'
                        : 'text-fit-muted hover:text-fit-text'
                    }`}
                  >
                    <Zap size={13} /> Today's Split
                  </button>
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* MODE 1: ASK AI WORKOUT COACH (CHATBOT) */}
              {/* ------------------------------------------------------------- */}
              {heroMode === 'coach' && (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg sm:text-xl font-black text-fit-text tracking-tight flex items-center gap-2">
                        <Bot size={20} className="text-fit-primary" /> Interactive AI Workout Coach
                      </h3>
                      <p className="text-xs text-fit-muted">
                        AI ta kettu ungaluku pudicha routine set pannikkalam. Tap any quick goal or type below to generate & start!
                      </p>
                    </div>
                  </div>

                  {/* Quick Goal Prompt Chips */}
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {QUICK_PROMPTS.map((qp, idx) => (
                      <button
                        key={idx}
                        disabled={isAiThinking}
                        onClick={() => handleSendAiChat(qp.prompt)}
                        className="shrink-0 text-[11px] font-bold px-3 py-1.5 rounded-full bg-fit-surface2/80 hover:bg-fit-primary/15 border border-fit-border hover:border-fit-primary/50 text-fit-text transition-all active:scale-95 disabled:opacity-50"
                      >
                        {qp.label}
                      </button>
                    ))}
                  </div>

                  {/* Chat Messages Feed */}
                  <div
                    ref={chatScrollRef}
                    className="space-y-3 max-h-[380px] overflow-y-auto no-scrollbar pr-1 p-2 rounded-2xl bg-fit-surface/40 border border-fit-border/40"
                  >
                    {chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex gap-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        {msg.sender === 'ai' && (
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-fit-primary to-emerald-400 text-fit-bg flex items-center justify-center shrink-0 shadow-sm font-black text-xs">
                            <Bot size={16} />
                          </div>
                        )}

                        <div
                          className={`max-w-[92%] sm:max-w-[82%] rounded-2xl p-3.5 text-xs relative group ${
                            msg.sender === 'user'
                              ? 'bg-fit-primary text-fit-bg font-bold rounded-tr-sm shadow-sm'
                              : 'bg-fit-surface2/90 border border-fit-border text-fit-text rounded-tl-sm shadow-sm'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="leading-relaxed whitespace-pre-wrap flex-1">{msg.text}</p>
                            {/* Delete Message Button */}
                            <button
                              type="button"
                              onClick={() => handleDeleteChatMessage(msg.id)}
                              title="Delete this message"
                              className={`p-1 rounded-md transition-all shrink-0 ${
                                msg.sender === 'user'
                                  ? 'text-fit-bg/70 hover:text-fit-bg hover:bg-black/20'
                                  : 'text-fit-muted hover:text-red-400 hover:bg-fit-surface'
                              }`}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>

                          {/* Routine Preview Card inside message */}
                          {msg.routine && (
                            <div className="mt-3 p-3 rounded-xl bg-fit-surface border border-fit-border space-y-3">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div>
                                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-fit-primary block">
                                    Crafted AI Routine
                                  </span>
                                  <h4 className="font-black text-sm text-fit-text tracking-tight flex items-center gap-1.5">
                                    <Sparkles size={14} className="text-fit-primary" /> {msg.routine.name}
                                  </h4>
                                  {Array.isArray(msg.routine.tags) && msg.routine.tags.length > 0 && (
                                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                      {msg.routine.tags.map((tag, tIdx) => (
                                        <span
                                          key={tIdx}
                                          className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-fit-primary/10 border border-fit-primary/30 text-fit-primary"
                                        >
                                          {tag}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-fit-muted flex-wrap">
                                  <span className="bg-fit-surface2 px-2 py-0.5 rounded border border-fit-border text-fit-text">
                                    <Clock size={10} className="inline mr-1 text-fit-primary" /> {msg.routine.duration}
                                  </span>
                                  <span className="bg-fit-surface2 px-2 py-0.5 rounded border border-fit-border text-fit-accent">
                                    <Flame size={10} className="inline mr-1" /> ~{msg.routine.caloriesEst} kcal
                                  </span>
                                  <span className="bg-fit-surface2 px-2 py-0.5 rounded border border-fit-border text-fit-text font-black text-fit-primary">
                                    <Layers size={10} className="inline mr-1 text-fit-primary" /> {msg.routine.exercises?.length || 4} Exercises
                                  </span>
                                </div>
                              </div>

                              {/* Exercise Thumbnail Grid - Displays ALL generated exercises with target badges & Live Done state */}
                              {Array.isArray(msg.routine.exercises) && msg.routine.exercises.length > 0 && (() => {
                                const routineExercises = msg.routine.exercises.map(resolveExercise).filter(Boolean)
                                const completedCount = routineExercises.filter(isExerciseDoneToday).length
                                const totalCount = routineExercises.length
                                const percentDone = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

                                return (
                                  <div className="space-y-2">
                                    {/* Live Completion Progress Indicator */}
                                    <div className="bg-fit-surface/90 p-2.5 rounded-xl border border-fit-border/60">
                                      <div className="flex items-center justify-between text-[10px] font-bold mb-1.5">
                                        <span className="flex items-center gap-1.5 text-fit-text font-black">
                                          <CheckCircle2 size={13} className={completedCount > 0 ? 'text-emerald-400' : 'text-fit-muted'} />
                                          {completedCount} of {totalCount} Exercises Done Today
                                        </span>
                                        <span className="font-mono text-fit-primary font-black">
                                          {percentDone}%
                                        </span>
                                      </div>
                                      <div className="w-full bg-fit-surface2 rounded-full h-1.5 overflow-hidden border border-fit-border/40">
                                        <div
                                          className="bg-gradient-to-r from-fit-primary to-emerald-400 h-full transition-all duration-500 rounded-full"
                                          style={{ width: `${percentDone}%` }}
                                        />
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 max-h-[340px] overflow-y-auto no-scrollbar pr-1">
                                      {msg.routine.exercises.map((exItem, eIdx) => {
                                        const ex = resolveExercise(exItem)
                                        if (!ex) return null
                                        const isDone = isExerciseDoneToday(ex)

                                        return (
                                          <div
                                            key={eIdx}
                                            className={`p-2 rounded-xl border flex items-center justify-between gap-1.5 transition-all ${
                                              isDone
                                                ? 'bg-emerald-500/15 border-emerald-500/50 shadow-sm'
                                                : 'bg-fit-surface2/60 border-fit-border/60 hover:border-fit-primary/50'
                                            }`}
                                          >
                                            <div
                                              onClick={() => setSelectedExerciseInfo(ex)}
                                              className="flex items-center gap-2 cursor-pointer min-w-0 flex-1"
                                            >
                                              <img
                                                src={getExerciseThumbnail(ex)}
                                                alt={ex.name}
                                                className="w-8 h-8 rounded-lg object-cover bg-fit-surface shrink-0"
                                                onError={(e) => {
                                                  if (ex.image2Url && e.target.src !== ex.image2Url) {
                                                    e.target.src = ex.image2Url
                                                  } else {
                                                    const ytId = ex.videoUrl?.match(/(?:embed\/|v=)([a-zA-Z0-9_-]+)/)?.[1]
                                                    if (ytId && !e.target.src.includes('img.youtube.com')) {
                                                      e.target.src = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
                                                    } else {
                                                      e.target.style.display = 'none'
                                                    }
                                                  }
                                                }}
                                              />
                                              <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1 mb-0.5">
                                                  <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-fit-primary/15 text-fit-primary border border-fit-primary/30">
                                                    {ex.target || 'General'}
                                                  </span>
                                                  {isDone && (
                                                    <span className="text-[8px] font-black uppercase px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                                                      Done ✓
                                                    </span>
                                                  )}
                                                </div>
                                                <p className={`text-[11px] font-bold truncate ${isDone ? 'text-emerald-300 font-extrabold line-through' : 'text-fit-text'}`}>
                                                  {ex.name}
                                                </p>
                                                <span className="text-[9px] font-medium text-fit-muted block">
                                                  {ex.defaultSets || 3} sets × {ex.defaultReps || 10} reps
                                                </span>
                                              </div>
                                            </div>

                                            {/* Fast 1-Click Checkmark Button */}
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation()
                                                handleCompleteExercise(ex)
                                              }}
                                              title={isDone ? 'Log another set' : 'Mark as Done'}
                                              className={`p-1.5 rounded-lg border transition-all shrink-0 ${
                                                isDone
                                                  ? 'bg-emerald-500 text-fit-bg border-emerald-400 shadow-sm'
                                                  : 'bg-fit-surface border-fit-border text-fit-muted hover:text-fit-primary hover:border-fit-primary'
                                              }`}
                                            >
                                              <Check size={11} className={isDone ? 'stroke-[3]' : ''} />
                                            </button>
                                          </div>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )
                              })()}

                              {/* Set As Today's Workout CTA Button */}
                              <button
                                onClick={() => handleLaunchWorkout(msg.routine)}
                                className="w-full bg-gradient-to-r from-fit-primary to-emerald-400 text-fit-bg font-black py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-glow hover:brightness-110 active:scale-[0.99] transition-all"
                              >
                                <Play size={14} fill="currentColor" /> Set As Today's Workout & Start Now
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    {isAiThinking && (
                      <div className="flex items-center gap-2 text-xs text-fit-muted p-2">
                        <Bot size={16} className="text-fit-primary animate-spin" />
                        <span className="animate-pulse font-medium">FitKart AI Coach is crafting your custom workout...</span>
                      </div>
                    )}
                  </div>

                  {/* Chat Input Field */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleSendAiChat()
                    }}
                    className="flex items-center gap-2 pt-2 border-t border-fit-border/60"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setChatMessages([
                          {
                            id: `welcome-${Date.now()}`,
                            sender: 'ai',
                            text: "Chat reset! Tell me what you'd like to work on today, or pick one of the quick workout goals.",
                            timestamp: new Date()
                          }
                        ])
                      }}
                      title="Reset Chat"
                      className="p-2.5 rounded-xl border border-fit-border bg-fit-surface text-fit-muted hover:text-fit-text transition-colors"
                    >
                      <RotateCcw size={14} />
                    </button>

                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask AI: '30 min dumbbell arm pump' or 'belly fat HIIT routine'..."
                      className="flex-1 bg-fit-surface border border-fit-border rounded-xl px-3.5 py-2.5 text-xs text-fit-text placeholder:text-fit-muted focus:outline-none focus:border-fit-primary transition-colors"
                    />

                    <button
                      type="submit"
                      disabled={!chatInput.trim() || isAiThinking}
                      className="bg-fit-primary text-fit-bg px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-sm hover:bg-fit-primary-dark transition-all disabled:opacity-40 disabled:pointer-events-none"
                    >
                      <Send size={13} /> Ask AI
                    </button>
                  </form>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* MODE 2: WEEKLY SMART SUGGESTER (7-DAY PLAN WITH SWAP) */}
              {/* ------------------------------------------------------------- */}
              {heroMode === 'weekly' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <h3 className="text-lg sm:text-xl font-black text-fit-text tracking-tight flex items-center gap-2">
                        <CalendarDays size={20} className="text-fit-primary" /> This Week's Smart Workout Plan
                      </h3>
                      <p className="text-xs text-fit-muted">
                        Antha week la ena workouts pannalam nu AI suggest panrom. Start any day's workout or swap with 1-click!
                      </p>
                    </div>

                    {/* Split Preset Selector Chips */}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {Object.values(WEEKLY_SPLIT_PRESETS).map((preset) => (
                        <button
                          key={preset.id}
                          onClick={() => setWeeklyPreset(preset.id)}
                          className={`text-[11px] font-bold px-3 py-1.5 rounded-xl border transition-all whitespace-nowrap ${
                            weeklyPreset === preset.id
                              ? 'bg-fit-primary text-fit-bg border-fit-primary shadow-sm font-black'
                              : 'bg-fit-surface border-fit-border text-fit-muted hover:text-fit-text'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 7-Day Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
                    {currentWeekSchedule.map((day, idx) => (
                      <div
                        key={idx}
                        className={`rounded-2xl p-3.5 flex flex-col justify-between transition-all duration-300 border ${
                          day.isToday
                            ? 'bg-gradient-to-b from-fit-primary/15 via-fit-surface to-fit-surface border-fit-primary shadow-glow ring-2 ring-fit-primary/40'
                            : 'bg-fit-surface border-fit-border hover:border-fit-primary/40'
                        }`}
                      >
                        <div>
                          {/* Day Header */}
                          <div className="flex items-center justify-between gap-1 mb-2">
                            <span className="text-[11px] font-black uppercase tracking-wider text-fit-text">
                              {day.dayName.slice(0, 3)}
                            </span>
                            {day.isToday ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-fit-primary text-fit-bg flex items-center gap-1 shadow-sm">
                                <Flame size={10} className="animate-pulse" /> TODAY
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-fit-muted">
                                Day {idx + 1}
                              </span>
                            )}
                          </div>

                          {/* Routine Title */}
                          <h4 className="font-extrabold text-xs text-fit-text line-clamp-2 mb-1">
                            {day.title}
                          </h4>
                          <p className="text-[10px] text-fit-muted line-clamp-1 mb-2.5">
                            {day.focus}
                          </p>

                          {/* Day Specs */}
                          {!day.isRest ? (
                            <div className="flex items-center gap-2 text-[10px] font-bold text-fit-muted mb-3 flex-wrap">
                              <span className="flex items-center gap-1 text-fit-text">
                                <Clock size={10} className="text-fit-primary" /> {day.duration}
                              </span>
                              <span className="text-fit-accent">
                                ~{day.caloriesEst} kcal
                              </span>
                            </div>
                          ) : (
                            <div className="mb-3">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20">
                                <HeartPulse size={10} /> Active Rest
                              </span>
                            </div>
                          )}

                          {/* Exercise preview images */}
                          {day.resolvedExercises.length > 0 && (
                            <div className="flex items-center gap-1 mb-3 overflow-hidden">
                              {day.resolvedExercises.slice(0, 3).map((ex, eIdx) => (
                                <img
                                  key={eIdx}
                                  src={getExerciseThumbnail(ex)}
                                  alt={ex.name}
                                  title={ex.name}
                                  className="w-6 h-6 rounded-md object-cover border border-fit-border bg-fit-surface2 shrink-0"
                                  onError={(e) => {
                                    e.target.style.display = 'none'
                                  }}
                                />
                              ))}
                              {day.resolvedExercises.length > 3 && (
                                <span className="text-[9px] font-extrabold text-fit-muted bg-fit-surface2 px-1 rounded">
                                  +{day.resolvedExercises.length - 3}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Actions: Start & Swap */}
                        <div className="pt-2 border-t border-fit-border/60 flex items-center gap-1.5 mt-1">
                          {!day.isRest ? (
                            <>
                              <button
                                onClick={() =>
                                  handleLaunchWorkout({
                                    name: `${day.dayName}: ${day.title}`,
                                    duration: day.duration,
                                    caloriesEst: day.caloriesEst,
                                    exercises: day.resolvedExercises
                                  })
                                }
                                className={`flex-1 font-black text-[10px] py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 transition-all ${
                                  day.isToday
                                    ? 'bg-fit-primary text-fit-bg hover:bg-fit-primary-dark shadow-sm'
                                    : 'bg-fit-surface2 text-fit-text hover:bg-fit-primary hover:text-fit-bg'
                                }`}
                              >
                                <Play size={10} fill="currentColor" /> Start
                              </button>
                              <button
                                onClick={() => handleSwapWeeklyDay(idx)}
                                title="Swap workout variation"
                                className="p-1.5 rounded-xl border border-fit-border bg-fit-surface text-fit-muted hover:text-fit-primary hover:border-fit-primary transition-colors"
                              >
                                <RefreshCw size={11} />
                              </button>
                            </>
                          ) : (
                            <div className="w-full text-center text-[10px] font-bold text-fit-muted py-1">
                              Rest & Mobility
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* MODE 3: TODAY'S SPLIT FOCUS (FIXED & ACCURATE) */}
              {/* ------------------------------------------------------------- */}
              {heroMode === 'today' && (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] uppercase font-black tracking-wider px-3 py-1 rounded-full bg-fit-primary/15 border border-fit-primary/40 text-fit-primary shadow-sm">
                      <Flame size={12} className="animate-pulse" /> {activeTodaySplit.dayName} Focus
                    </span>

                    {/* Switch Split Dropdown */}
                    <div className="flex items-center gap-1.5">
                      <select
                        value={selectedTodaySplitIndex ?? currentDayIndex}
                        onChange={(e) => setSelectedTodaySplitIndex(Number(e.target.value))}
                        className="bg-fit-surface text-fit-text text-[10px] font-bold px-2 py-1 rounded-lg border border-fit-border outline-none cursor-pointer"
                      >
                        {todayWorkoutSplits.map((split, sIdx) => (
                          <option key={sIdx} value={sIdx}>
                            {split.dayName}: {split.focus.split('(')[0]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black text-fit-text tracking-tight mb-1.5">
                    {activeTodaySplit.focus}
                  </h2>
                  <p className="text-xs text-fit-muted leading-relaxed mb-4 max-w-md">
                    {activeTodaySplit.description}
                  </p>

                  {/* Workout Quick Specs */}
                  <div className="flex items-center gap-3 text-xs font-bold text-fit-muted mb-4 flex-wrap">
                    <span className="inline-flex items-center gap-1 bg-fit-surface px-2.5 py-1 rounded-lg border border-fit-border text-fit-text">
                      <Clock size={12} className="text-fit-primary" /> {activeTodaySplit.duration}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-fit-surface px-2.5 py-1 rounded-lg border border-fit-border text-fit-accent">
                      <Sparkles size={12} /> ~{activeTodaySplit.caloriesEst} kcal
                    </span>
                    <span className="inline-flex items-center gap-1 bg-fit-surface px-2.5 py-1 rounded-lg border border-fit-border text-fit-text">
                      <Layers size={12} className="text-blue-400" /> {todayCuratedPlan.exercises?.length || 5} Movements
                    </span>
                  </div>

                  {/* Exercises Preview Strip */}
                  {todayExercisePreviews.length > 0 && (
                    <div className="mb-5">
                      <span className="text-[10px] uppercase font-bold text-fit-muted block mb-2">
                        Exercise Routine Preview
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {todayExercisePreviews.map((ex) => (
                          <div
                            key={ex.id}
                            onClick={() => setSelectedExerciseInfo(ex)}
                            className="p-2 rounded-xl bg-fit-surface border border-fit-border flex items-center gap-2 cursor-pointer hover:border-fit-primary/40 transition-colors"
                          >
                            <img
                              src={getExerciseThumbnail(ex)}
                              alt={ex.name}
                              className="w-8 h-8 rounded-lg object-cover bg-fit-surface2 shrink-0"
                              onError={(e) => {
                                if (ex.image2Url && e.target.src !== ex.image2Url) {
                                  e.target.src = ex.image2Url
                                } else {
                                  const ytId = ex.videoUrl?.match(/(?:embed\/|v=)([a-zA-Z0-9_-]+)/)?.[1]
                                  if (ytId && !e.target.src.includes('img.youtube.com')) {
                                    e.target.src = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
                                  } else {
                                    e.target.style.display = 'none'
                                  }
                                }
                              }}
                            />
                            <span className="text-[11px] font-bold text-fit-text truncate">{ex.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Start Workout Primary CTA */}
                  <button
                    onClick={() => handleLaunchWorkout(todayCuratedPlan)}
                    className="w-full sm:w-auto bg-fit-primary text-fit-bg font-black px-6 py-3 rounded-2xl text-sm flex items-center justify-center gap-2 shadow-glow hover:bg-fit-primary-dark active:scale-[0.99] transition-all"
                  >
                    <Play size={16} fill="currentColor" /> Start Today's Workout
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 1.5. TODAY'S ACTIVE ROUTINE CHECKLIST (OUTSIDE THE CHAT) */}
          {latestAIRoutine && Array.isArray(latestAIRoutine.exercises) && latestAIRoutine.exercises.length > 0 && (() => {
            const routineExercises = latestAIRoutine.exercises.map(resolveExercise).filter(Boolean)
            const completedCount = routineExercises.filter(isExerciseDoneToday).length
            const totalCount = routineExercises.length
            const percentDone = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
            const isAllDone = completedCount === totalCount && totalCount > 0

            return (
              <div className="card p-4 sm:p-5 border border-fit-primary/40 bg-gradient-to-br from-fit-surface via-fit-surface2/80 to-fit-surface shadow-glow rounded-3xl space-y-4">
                {/* Header */}
                <div className="flex items-center justify-between gap-3 flex-wrap border-b border-fit-border/60 pb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-fit-primary animate-pulse" />
                      <span className="text-[10px] font-black uppercase tracking-wider text-fit-primary">
                        Today's Active Workout Checklist
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-fit-text tracking-tight flex items-center gap-2">
                      <Zap size={18} className="text-fit-primary" /> {latestAIRoutine.name}
                    </h3>
                    <p className="text-xs text-fit-muted">
                      AI prescribed {totalCount} movements for today. Tap any workout to view movement guide & mark as done as you complete them!
                    </p>
                  </div>

                  {/* Progress Badge */}
                  <div className="text-right">
                    <span className="text-xs font-mono font-black text-fit-primary bg-fit-primary/10 px-3 py-1.5 rounded-xl border border-fit-primary/30 inline-block shadow-sm">
                      {completedCount} / {totalCount} Completed ({percentDone}%)
                    </span>
                    {isAllDone && (
                      <span className="block text-[10px] font-black text-emerald-400 mt-1">
                        🔥 Workout Fully Completed!
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-fit-surface rounded-full h-2 overflow-hidden border border-fit-border/60">
                  <div
                    className="bg-gradient-to-r from-fit-primary via-emerald-400 to-green-300 h-full transition-all duration-500 rounded-full"
                    style={{ width: `${percentDone}%` }}
                  />
                </div>

                {/* Exercises Interactive Checklist Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {routineExercises.map((ex, idx) => {
                    const isDone = isExerciseDoneToday(ex)
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 transition-all ${
                          isDone
                            ? 'bg-emerald-500/15 border-emerald-500/50 shadow-sm'
                            : 'bg-fit-surface2/80 border-fit-border/70 hover:border-fit-primary/50'
                        }`}
                      >
                        <div
                          onClick={() => setSelectedExerciseInfo(ex)}
                          className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1"
                        >
                          <img
                            src={getExerciseThumbnail(ex)}
                            alt={ex.name}
                            className="w-10 h-10 rounded-xl object-cover bg-fit-surface shrink-0 border border-fit-border/50"
                            onError={(e) => {
                              if (ex.image2Url && e.target.src !== ex.image2Url) {
                                e.target.src = ex.image2Url
                              } else {
                                const ytId = ex.videoUrl?.match(/(?:embed\/|v=)([a-zA-Z0-9_-]+)/)?.[1]
                                if (ytId && !e.target.src.includes('img.youtube.com')) {
                                  e.target.src = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
                                } else {
                                  e.target.style.display = 'none'
                                }
                              }
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-fit-primary/15 text-fit-primary border border-fit-primary/30">
                                {ex.target || 'General'}
                              </span>
                              {isDone ? (
                                <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                                  Completed ✓
                                </span>
                              ) : (
                                <span className="text-[8px] font-bold text-fit-muted">
                                  Step {idx + 1}
                                </span>
                              )}
                            </div>
                            <p className={`text-xs font-bold truncate ${isDone ? 'text-emerald-300 font-extrabold line-through' : 'text-fit-text'}`}>
                              {ex.name}
                            </p>
                            <span className="text-[10px] font-medium text-fit-muted block">
                              {ex.defaultSets || 3} sets × {ex.defaultReps || 10} reps
                            </span>
                          </div>
                        </div>

                        {/* Fast 1-Click Checkmark Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleCompleteExercise(ex)
                          }}
                          title={isDone ? 'Log another set' : 'Mark as Done'}
                          className={`p-2 rounded-xl border transition-all shrink-0 ${
                            isDone
                              ? 'bg-emerald-500 text-fit-bg border-emerald-400 shadow-sm'
                              : 'bg-fit-surface border-fit-border text-fit-muted hover:text-fit-primary hover:border-fit-primary'
                          }`}
                        >
                          <Check size={14} className={isDone ? 'stroke-[3]' : ''} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })()}

          {/* 2. CURATED WORKOUT PLANS SECTION */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-fit-text flex items-center gap-2">
                  <Layers size={16} className="text-fit-primary" /> Curated Workout Plans
                </h3>
                <p className="text-[11px] text-fit-muted">Targeted muscle-group splits and specialized programs</p>
              </div>
            </div>

            {/* Filter Chips for Plans */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {['All', 'Push & Pull', 'Arms & Upper', 'Core & Home', 'Beginner'].map((filterTag) => (
                <button
                  key={filterTag}
                  onClick={() => setCuratedFilter(filterTag)}
                  className={`chip py-1.5 px-3.5 text-xs font-bold whitespace-nowrap transition-all ${
                    curatedFilter === filterTag ? 'chip-active shadow-glow' : 'hover:border-fit-primary/40'
                  }`}
                >
                  {filterTag}
                </button>
              ))}
            </div>

            {/* Curated Plans Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredCuratedPlans.map((w) => (
                <div
                  key={w.id}
                  onClick={() => navigate(`/workouts/${w.id}`)}
                  className="group relative overflow-hidden rounded-2xl border border-fit-border bg-fit-surface cursor-pointer hover:border-fit-primary/60 active:scale-[0.99] transition-all duration-300 flex flex-col justify-between"
                >
                  {/* Background cover image with gradient */}
                  <div className="absolute inset-0 z-0 overflow-hidden">
                    <img
                      src={w.coverImage}
                      alt=""
                      className="w-full h-full object-cover opacity-25 group-hover:scale-105 transition-transform duration-500 filter brightness-75"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-fit-surface via-fit-surface/85 to-fit-surface/50" />
                  </div>

                  <div className="relative z-10 p-5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className="inline-block text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded bg-fit-surface2 border border-fit-border text-fit-text"
                        style={{ borderColor: `${w.color}40` }}
                      >
                        {w.level}
                      </span>
                      {w.caloriesEst && (
                        <span className="text-[10px] font-bold text-fit-accent bg-fit-surface2/60 px-2 py-0.5 rounded border border-fit-border/40">
                          ~{w.caloriesEst} kcal
                        </span>
                      )}
                    </div>

                    <h4 className="font-extrabold text-base text-fit-text tracking-tight group-hover:text-fit-primary transition-colors">
                      {w.name}
                    </h4>

                    <div className="flex items-center gap-3 mt-2 text-xs text-fit-muted">
                      <span className="flex items-center gap-1">
                        <Clock size={12} className="text-fit-primary" /> {w.duration}
                      </span>
                      <span className="flex items-center gap-1">
                        <Layers size={12} className="text-fit-accent" /> {w.exercises?.length || 4} Exercises
                      </span>
                    </div>

                    {Array.isArray(w.tags) && (
                      <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                        {w.tags.map((t, idx) => (
                          <span key={idx} className="text-[9px] font-semibold text-fit-muted bg-fit-surface2/80 px-2 py-0.5 rounded">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative z-10 px-5 py-3 bg-fit-surface2/50 border-t border-fit-border/40 flex items-center justify-between text-xs">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-fit-muted group-hover:text-fit-text transition-colors">
                      Start routine session
                    </span>
                    <span className="text-fit-primary font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      Begin <Play size={10} fill="currentColor" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. AI WORKOUT BUILDER PANEL */}
          <div className="card p-5 border border-fit-primary/30 bg-fit-surface/80 relative overflow-hidden">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles size={16} className="text-fit-primary animate-pulse" />
              <h3 className="text-sm font-bold text-fit-text tracking-wide uppercase">AI Custom Workout Builder</h3>
            </div>
            <p className="text-[11px] text-fit-muted mb-4">Dynamically assemble a custom tailored workout tailored to your equipment and available time.</p>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="text-[10px] uppercase font-bold text-fit-muted block mb-1">Target Goal</label>
                <select
                  value={genGoal}
                  onChange={(e) => setGenGoal(e.target.value)}
                  className="w-full bg-fit-surface2 border border-fit-border rounded-xl px-2 py-1.5 text-xs text-fit-text outline-none"
                >
                  <option>Muscle Building</option>
                  <option>Cardio Burn</option>
                  <option>Strength Focus</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-fit-muted block mb-1">Fitness Level</label>
                <select
                  value={genLevel}
                  onChange={(e) => setGenLevel(e.target.value)}
                  className="w-full bg-fit-surface2 border border-fit-border rounded-xl px-2 py-1.5 text-xs text-fit-text outline-none"
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-fit-muted block mb-1">Equipment</label>
                <select
                  value={genEquipment}
                  onChange={(e) => setGenEquipment(e.target.value)}
                  className="w-full bg-fit-surface2 border border-fit-border rounded-xl px-2 py-1.5 text-xs text-fit-text outline-none"
                >
                  <option>Dumbbells</option>
                  <option>Barbell</option>
                  <option>Bodyweight</option>
                  <option>All</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-fit-muted block mb-1">Duration</label>
                <select
                  value={genDuration}
                  onChange={(e) => setGenDuration(e.target.value)}
                  className="w-full bg-fit-surface2 border border-fit-border rounded-xl px-2 py-1.5 text-xs text-fit-text outline-none"
                >
                  <option>15-20 min</option>
                  <option>30-45 min</option>
                  <option>45-60 min</option>
                </select>
              </div>
            </div>

            <button
              onClick={generateCustomWorkout}
              className="w-full bg-fit-primary text-fit-bg font-bold py-2.5 rounded-xl text-xs shadow-glow hover:bg-fit-primary-dark transition-all"
            >
              Construct Custom Plan
            </button>

            {customWorkoutReady && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-4 border border-fit-accent/40 bg-fit-accent/5 rounded-2xl flex items-center justify-between"
              >
                <div>
                  <h4 className="text-xs font-bold text-fit-text">{customWorkoutReady.name}</h4>
                  <span className="text-[10px] text-fit-muted">{customWorkoutReady.exercises.length} customized exercises</span>
                </div>
                <button
                  onClick={startCustomWorkout}
                  className="bg-fit-accent text-fit-bg font-black px-4 py-1.5 rounded-xl text-xs hover:bg-fit-accent/90"
                >
                  Start Now
                </button>
              </motion.div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB SUB VIEW: LIBRARY (124 EXERCISES ACROSS 10 CATEGORIES) */}
      {/* ========================================================================= */}
      {activeSubTab === 'library' && (
        <div className="page-pad py-5 space-y-5">
          {/* Horizontal Category Filters for exact 10 categories */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {workoutCategoriesList.map((m) => (
              <button
                key={m}
                onClick={() => setSelectedMuscle(m)}
                className={`chip py-1.5 px-4 text-xs font-extrabold whitespace-nowrap transition-all ${
                  selectedMuscle === m ? 'chip-active shadow-glow' : 'hover:border-fit-primary/40'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-fit-muted px-1">
            <span>
              Showing <strong className="text-fit-primary font-extrabold">{exercises.filter((ex) => isCategoryMatch(ex, selectedMuscle)).length}</strong> exercises for <strong className="text-fit-text font-bold">{selectedMuscle}</strong>
            </span>
          </div>

          {/* Clean Visual Exercise Cards (Hiding sets/reps as requested) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {exercises
              .filter((ex) => isCategoryMatch(ex, selectedMuscle))
              .map((ex) => (
                <div
                  key={ex.id}
                  onClick={() => setSelectedExerciseInfo(ex)}
                  className="card p-3 sm:p-3.5 border border-fit-border hover:border-fit-primary/60 cursor-pointer bg-fit-surface/60 hover:bg-fit-surface/95 transition-all duration-200 rounded-2xl shadow-sm flex items-center gap-3.5 group relative overflow-hidden"
                >
                  {/* High Quality Thumbnail */}
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-fit-border/70 bg-fit-surface2 flex items-center justify-center relative shrink-0 shadow-inner">
                    <img
                      src={getExerciseThumbnail(ex)}
                      alt={ex.name}
                      className="absolute inset-0 w-full h-full object-cover z-10 transition-transform duration-300 group-hover:scale-105"
                      onError={(e) => {
                        if (ex.image2Url && e.target.src !== ex.image2Url) {
                          e.target.src = ex.image2Url
                        } else if (ex.gifUrl && e.target.src !== ex.gifUrl) {
                          e.target.src = ex.gifUrl
                        } else {
                          const ytId = ex.videoUrl?.match(/(?:embed\/|v=)([a-zA-Z0-9_-]+)/)?.[1]
                          if (ytId && !e.target.src.includes('img.youtube.com')) {
                            e.target.src = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
                          } else {
                            e.target.style.display = 'none'
                          }
                        }
                      }}
                    />
                    <Dumbbell size={22} className="text-fit-muted/40" />
                  </div>

                  {/* Clean Card Meta */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <span className="chip text-[9px] px-2 py-0.5 font-extrabold border-fit-primary/40 bg-fit-primary/10 text-fit-primary rounded-md uppercase">
                        {ex.target}
                      </span>
                      <span className={`text-[9px] px-2 py-0.5 font-extrabold rounded-md uppercase border ${
                        ex.level === 'Beginner' ? 'border-green-500/40 bg-green-500/10 text-green-400' :
                        ex.level === 'Intermediate' ? 'border-amber-500/40 bg-amber-500/10 text-amber-300' :
                        'border-red-500/40 bg-red-500/10 text-red-400'
                      }`}>
                        {ex.level}
                      </span>
                      <span className="text-[9px] font-semibold text-fit-muted bg-fit-surface2/80 px-1.5 py-0.5 rounded border border-fit-border/40">
                        {ex.equipment}
                      </span>
                    </div>

                    <h4 className="text-sm font-extrabold text-fit-text leading-snug group-hover:text-fit-primary transition-colors line-clamp-1">
                      {ex.name}
                    </h4>

                    <p className="text-[11px] text-fit-muted flex items-center gap-1 mt-1 group-hover:text-fit-primary/90 transition-colors">
                      <span className="font-semibold">Tap for Movement Guide & Form</span>
                      <ChevronRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                    </p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB SUB VIEW: ANALYTICS (TODAY'S SESSIONS, WEEKLY BREAKDOWN, MUSCLE PROGRESS & LOGS) */}
      {/* ========================================================================= */}
      {activeSubTab === 'history' && (
        <div className="page-pad py-5 space-y-6">
          {/* 1. TODAY'S WORKOUT SESSIONS (STRICT DAILY ISOLATION) */}
          <div className="card p-5 border border-fit-primary/40 bg-gradient-to-br from-fit-surface to-fit-surface2 shadow-glow">
            <div className="flex items-center justify-between border-b border-fit-border/60 pb-3 mb-3">
              <div>
                <h3 className="text-sm font-extrabold uppercase text-fit-text tracking-wider flex items-center gap-2">
                  <Flame size={16} className="text-fit-primary" /> Today's Workout Sessions
                </h3>
                <p className="text-[11px] text-fit-muted">
                  Strictly tracking workouts completed on <strong className="text-fit-text">{todayDateKey}</strong> (resets to 0 tomorrow)
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-fit-primary bg-fit-primary/10 px-2.5 py-1 rounded-lg border border-fit-primary/20">
                {todaysWorkoutLogs.length} session{todaysWorkoutLogs.length !== 1 ? 's' : ''} today
              </span>
            </div>

            {todaysWorkoutLogs.length === 0 ? (
              <div className="py-6 text-center text-xs text-fit-muted space-y-1">
                <Dumbbell size={28} className="mx-auto text-fit-muted/40 mb-2" />
                <p className="font-bold text-fit-text">No workouts completed today yet.</p>
                <p className="text-[11px] max-w-sm mx-auto">
                  Today's log started fresh at 0. Complete a curated routine or log an exercise to track today's minutes and calories burned.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {todaysWorkoutLogs.map((log, idx) => {
                  const title = typeof log.workoutName === 'string' ? log.workoutName : (typeof log.routineName === 'string' ? log.routineName : 'Workout Session')
                  const duration = typeof log.duration === 'object' ? (log.duration?.value || 15) : (Number(log.duration || log.durationMinutes) || 15)
                  const calories = typeof log.calories === 'object' ? (log.calories?.value || 100) : (Number(log.calories || log.caloriesBurned) || 100)
                  const exCount = typeof log.exercisesCount === 'object' ? (log.exercisesCount?.value || 1) : (Number(log.exercisesCount || log.exerciseNames?.length) || 1)

                  return (
                    <div key={log.id || idx} className="p-3.5 rounded-xl bg-fit-surface2/80 border border-fit-primary/30 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-fit-text">{title}</span>
                          <span className="chip text-[9px] px-2 py-0.5 bg-fit-primary/15 text-fit-primary border-fit-primary/30 uppercase font-extrabold">
                            Today
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[11px] text-fit-muted font-medium">
                          <span className="flex items-center gap-1 text-fit-text font-bold">
                            <Clock size={11} className="text-fit-primary" /> {duration}m
                          </span>
                          <span>•</span>
                          <span className="text-fit-accent font-bold">
                            {calories} kcal
                          </span>
                          <span>•</span>
                          <span>{exCount} exercises</span>
                        </div>
                      </div>
                      <CheckCircle size={18} className="text-fit-primary shrink-0" />
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* 2. WEEKLY WORKOUT CONSISTENCY BAR CHART */}
          <div className="card p-5 border border-fit-border bg-fit-surface/80 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xs font-extrabold uppercase text-fit-text tracking-wider flex items-center gap-1.5">
                  <Activity size={14} className="text-fit-primary" /> Last 7 Days Workout Consistency
                </h3>
                <p className="text-[10px] text-fit-muted">Daily active minutes and workout frequency</p>
              </div>
              <span className="text-xs font-mono font-bold text-fit-primary bg-fit-primary/10 px-2.5 py-1 rounded-lg border border-fit-primary/20">
                {weeklyActivityData.reduce((a, b) => a + b.minutes, 0)} min total
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end pt-4 pb-1 border-b border-fit-border/40">
              {weeklyActivityData.map((d, idx) => {
                const heightPercent = d.minutes > 0 ? Math.max(18, Math.round((d.minutes / maxWeeklyMinutes) * 100)) : 8

                return (
                  <div key={idx} className="flex flex-col items-center gap-2">
                    <span className="text-[9px] font-mono font-bold text-fit-muted">
                      {d.minutes > 0 ? `${d.minutes}m` : '-'}
                    </span>
                    <div className="w-full max-w-[28px] h-28 bg-fit-surface2/60 rounded-xl flex items-end p-1 relative overflow-hidden">
                      <div
                        className={`w-full rounded-lg transition-all duration-500 ${
                          d.isToday
                            ? 'bg-gradient-to-t from-fit-primary to-fit-accent shadow-glow'
                            : d.minutes > 0
                            ? 'bg-fit-primary/70'
                            : 'bg-fit-border/30'
                        }`}
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                    <span className={`text-[10px] font-bold ${d.isToday ? 'text-fit-primary' : 'text-fit-muted'}`}>
                      {d.fullDay}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 3. MUSCLE GROUP FOCUS DISTRIBUTION */}
          <div className="card p-5 border border-fit-border bg-fit-surface/80">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xs font-extrabold uppercase text-fit-text tracking-wider flex items-center gap-1.5">
                  <Target size={14} className="text-fit-primary" /> Muscle Group Volume Distribution
                </h3>
                <p className="text-[10px] text-fit-muted">Targeted muscle coverage from your workout logs</p>
              </div>
            </div>

            <div className="space-y-3">
              {muscleDistribution.map((m) => (
                <div key={m.muscle} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-fit-text flex items-center gap-1.5">
                      <Dumbbell size={11} className="text-fit-primary" /> {m.muscle}
                    </span>
                    <span className="font-mono text-[11px] text-fit-muted">
                      {m.count} exercises ({m.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-fit-surface2 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-fit-primary to-fit-accent transition-all duration-500"
                      style={{ width: `${Math.max(5, m.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 p-3 bg-fit-primary/5 border border-fit-primary/20 rounded-xl text-xs text-fit-muted flex items-center gap-2">
              <Sparkles size={16} className="text-fit-primary shrink-0" />
              <span>
                <strong>Coach Recommendation:</strong> Maintain balanced training between Push, Pull and Core to maximize athletic symmetry!
              </span>
            </div>
          </div>

          {/* 4. ACHIEVEMENTS / TROPHIES */}
          <div className="card p-5 border border-fit-border bg-fit-surface/60">
            <h3 className="text-xs font-extrabold uppercase text-fit-muted tracking-wider mb-3 flex items-center gap-1.5">
              <Award size={14} className="text-fit-primary" /> Trophies & Milestones
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {achievementDefinitions.map((ach) => {
                const earned = achievements.some((a) => (typeof a === 'string' ? a === ach.id : a?.id === ach.id))
                const IconComponent = ach.icon

                return (
                  <div
                    key={ach.id}
                    className={`p-3 rounded-2xl border text-center flex flex-col items-center justify-center transition-all ${
                      earned ? 'bg-fit-primary/5 border-fit-primary/30 shadow-sm' : 'bg-fit-bg/40 border-fit-border/30 opacity-40'
                    }`}
                  >
                    <IconComponent size={22} style={{ color: earned ? ach.color : '#8CA398' }} />
                    <span className="text-[10px] font-bold text-fit-text mt-1.5 block leading-tight">{ach.title}</span>
                    <span className="text-[8px] text-fit-muted mt-0.5 line-clamp-1">{ach.description}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 5. PERSONAL RECORDS (PRs) */}
          <div className="card p-4 border border-fit-border">
            <div className="flex items-center gap-1.5 mb-3">
              <TrendingUp size={15} className="text-fit-primary" />
              <h3 className="text-xs font-extrabold uppercase text-fit-muted tracking-wider">Personal Records (PRs)</h3>
            </div>
            {Object.keys(personalRecords).length === 0 ? (
              <p className="text-[11px] text-fit-muted">Log sets in workouts to track your maximum weight loads.</p>
            ) : (
              <div className="divide-y divide-fit-border/40">
                {Object.entries(personalRecords).map(([exName, record]) => {
                  let weightVal = 0
                  let oneRepMaxVal = 0
                  let repsVal = 0
                  let dateStr = ''

                  if (typeof record === 'number') {
                    weightVal = record
                  } else if (record && typeof record === 'object') {
                    if (typeof record.weight === 'object' && record.weight !== null) {
                      weightVal = Number(record.weight.value) || 0
                      if (record.weight.date) dateStr = getLocalDateString(record.weight.date)
                    } else if (record.weight !== undefined) {
                      weightVal = Number(record.weight) || 0
                    }

                    if (typeof record.oneRepMax === 'object' && record.oneRepMax !== null) {
                      oneRepMaxVal = Number(record.oneRepMax.value) || 0
                    } else if (record.oneRepMax !== undefined) {
                      oneRepMaxVal = Number(record.oneRepMax) || 0
                    }

                    if (typeof record.reps === 'object' && record.reps !== null) {
                      repsVal = Number(record.reps.value) || 0
                    } else if (record.reps !== undefined) {
                      repsVal = Number(record.reps) || 0
                    }
                  }

                  return (
                    <div key={exName} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-fit-text block">{exName}</span>
                        {(oneRepMaxVal > 0 || repsVal > 0 || dateStr) && (
                          <span className="text-[10px] text-fit-muted">
                            {oneRepMaxVal > 0 ? `Est. 1RM: ${oneRepMaxVal} kg` : ''}
                            {oneRepMaxVal > 0 && repsVal > 0 ? ' • ' : ''}
                            {repsVal > 0 ? `Best: ${repsVal} reps` : ''}
                            {dateStr ? ` (${dateStr})` : ''}
                          </span>
                        )}
                      </div>
                      <span className="font-extrabold text-fit-primary font-mono">{weightVal} kg</span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* 6. WORKOUT HISTORY LOGS TIMELINE (ALL-TIME PRESERVED) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase text-fit-muted tracking-wider flex items-center gap-1.5">
                <Calendar size={14} className="text-fit-primary" /> Activity History Log (All-Time)
              </h3>
              <span className="text-[11px] text-fit-muted font-bold">
                {workoutLogs.length} total recorded
              </span>
            </div>

            {workoutLogs.length === 0 ? (
              <div className="card p-8 text-center text-fit-muted text-xs border border-dashed border-fit-border">
                No logs recorded yet. Complete a session to log stats.
              </div>
            ) : (
              <div className="space-y-3">
                {workoutLogs.map((log, idx) => {
                  const logDate = getLocalDateString(log.date || log.completedAt)
                  const isTodayLog = Boolean(logDate) && logDate === todayDateKey
                  const title = typeof log.workoutName === 'string' ? log.workoutName : (typeof log.routineName === 'string' ? log.routineName : 'Workout Session')
                  const duration = typeof log.duration === 'object' ? (log.duration?.value || 15) : (Number(log.duration || log.durationMinutes) || 15)
                  const calories = typeof log.calories === 'object' ? (log.calories?.value || 100) : (Number(log.calories || log.caloriesBurned) || 100)
                  const exCount = typeof log.exercisesCount === 'object' ? (log.exercisesCount?.value || 1) : (Number(log.exercisesCount || log.exerciseNames?.length) || 1)
                  const displayDate = typeof log.date === 'string' ? log.date : (logDate || 'Past Session')

                  return (
                    <div key={log.id || idx} className="card p-4 border border-fit-border bg-fit-surface/40 hover:border-fit-primary/40 transition-colors">
                      <div className="flex items-center justify-between border-b border-fit-border/40 pb-2 mb-2.5">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-fit-text">
                          <Calendar size={13} className="text-fit-primary" />
                          {title}
                          {isTodayLog && (
                            <span className="chip text-[8px] px-1.5 py-0.2 bg-fit-primary/20 text-fit-primary border-fit-primary/40 uppercase font-black ml-1">
                              Today
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-fit-muted font-mono">{displayDate}</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center text-[10px] text-fit-muted mb-2">
                        <div>
                          <span className="block font-bold text-fit-text text-xs">{duration}m</span>
                          Duration
                        </div>
                        <div>
                          <span className="block font-bold text-fit-text text-xs">{calories} kcal</span>
                          Burned
                        </div>
                        <div>
                          <span className="block font-bold text-fit-text text-xs">{exCount}</span>
                          Exercises
                        </div>
                      </div>

                      {Array.isArray(log.exerciseNames) && log.exerciseNames.length > 0 && (
                        <div className="text-[10px] text-fit-muted line-clamp-1">
                          Exercises: {log.exerciseNames.filter(e => typeof e === 'string').join(', ')}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FLOATING LOG TOAST NOTIFICATION */}
      {logToast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-fit-surface border border-fit-primary/40 shadow-glow px-4 py-2.5 rounded-2xl flex items-center gap-2.5 backdrop-blur-md">
          <CheckCircle size={16} className="text-fit-primary shrink-0 animate-bounce" />
          <span className="text-xs font-bold text-fit-text">{logToast}</span>
        </div>
      )}

      {/* EXERCISE DETAIL OVERLAY MODAL */}
      {selectedExerciseInfo && (
        <div
          onClick={() => setSelectedExerciseInfo(null)}
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-md overscroll-none animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain border border-fit-border bg-fit-surface p-4 sm:p-6 space-y-4 shadow-2xl rounded-t-3xl sm:rounded-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-fit-border/60 pb-3">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span className="chip px-2 py-0.5 text-[9px] font-bold border-fit-primary/40 bg-fit-primary/10 text-fit-primary rounded-md uppercase">
                    {selectedExerciseInfo.target}
                  </span>
                  <span className={`text-[9px] px-2 py-0.5 font-bold rounded-md uppercase border ${
                    selectedExerciseInfo.level === 'Beginner' ? 'border-green-500/40 bg-green-500/10 text-green-400' :
                    selectedExerciseInfo.level === 'Intermediate' ? 'border-amber-500/40 bg-amber-500/10 text-amber-300' :
                    'border-red-500/40 bg-red-500/10 text-red-400'
                  }`}>
                    {selectedExerciseInfo.level}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-fit-text leading-tight">{selectedExerciseInfo.name}</h3>
              </div>
              <button
                onClick={() => setSelectedExerciseInfo(null)}
                className="w-8 h-8 rounded-xl bg-fit-surface2 border border-fit-border hover:border-fit-primary/50 flex items-center justify-center text-fit-text text-xs font-bold transition-colors shrink-0 ml-2"
              >
                ✕
              </button>
            </div>

            {/* Video / GIF / Animation Player */}
            <div className="space-y-2">
              <span className="text-[10px] uppercase font-extrabold tracking-wider text-fit-muted">Movement Guide & Visual Form</span>
              <ExerciseVideoPlayer
                videoUrl={selectedExerciseInfo.videoUrl}
                imageUrl={selectedExerciseInfo.imageUrl || selectedExerciseInfo.gifUrl}
                image2Url={selectedExerciseInfo.image2Url}
                gifUrl={selectedExerciseInfo.gifUrl || selectedExerciseInfo.imageUrl}
                name={selectedExerciseInfo.name}
                target={selectedExerciseInfo.target}
              />
            </div>

            {/* Grid of Key Exercise Details */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-fit-surface2/70 border border-fit-border/60 text-center">
                <span className="text-[9px] uppercase font-bold text-fit-muted block">Sets & Reps</span>
                <span className="text-xs font-extrabold text-fit-primary mt-0.5 block font-mono">
                  {selectedExerciseInfo.defaultSets || 3} × {selectedExerciseInfo.defaultReps || 10} {selectedExerciseInfo.defaultReps > 30 ? 's' : 'reps'}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-fit-surface2/70 border border-fit-border/60 text-center">
                <span className="text-[9px] uppercase font-bold text-fit-muted block">Equipment</span>
                <span className="text-xs font-extrabold text-fit-text mt-0.5 block truncate">
                  {selectedExerciseInfo.equipment}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-fit-surface2/70 border border-fit-border/60 text-center">
                <span className="text-[9px] uppercase font-bold text-fit-muted block">Difficulty</span>
                <span className={`text-xs font-extrabold mt-0.5 block ${
                  selectedExerciseInfo.level === 'Beginner' ? 'text-green-400' :
                  selectedExerciseInfo.level === 'Intermediate' ? 'text-amber-300' :
                  'text-red-400'
                }`}>
                  {selectedExerciseInfo.level}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-fit-surface2/70 border border-fit-border/60 text-center">
                <span className="text-[9px] uppercase font-bold text-fit-muted block">Target Muscle</span>
                <span className="text-xs font-extrabold text-fit-accent mt-0.5 block truncate">
                  {selectedExerciseInfo.target}
                </span>
              </div>
            </div>

            {/* Secondary Muscles Tag */}
            {selectedExerciseInfo.secondary && (
              <div className="text-[11px] text-fit-muted bg-fit-surface2/40 px-3 py-1.5 rounded-xl border border-fit-border/40">
                <strong className="text-fit-text font-semibold">Synergist Muscles:</strong> {selectedExerciseInfo.secondary}
              </div>
            )}

            {/* Quick 1-Click Log Banner inside Modal */}
            {(() => {
              const isDone = todaysWorkoutLogs.some(
                (l) => l.workoutName === selectedExerciseInfo.name || l.exerciseNames?.includes(selectedExerciseInfo.name)
              )
              return (
                <div className={`p-3 rounded-2xl border flex items-center justify-between gap-3 flex-wrap ${
                  isDone
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-fit-primary/10 border-fit-primary/30'
                }`}>
                  <div>
                    <span className="text-xs font-black text-fit-text block flex items-center gap-1.5">
                      {isDone ? (
                        <>
                          <CheckCircle2 size={15} className="text-emerald-400" />
                          Done for Today! (+ Logged)
                        </>
                      ) : (
                        <>
                          <Flame size={15} className="text-fit-primary" />
                          Did you perform this exercise?
                        </>
                      )}
                    </span>
                    <span className="text-[10px] text-fit-muted">
                      {isDone
                        ? "Recorded in your daily activity & streak count."
                        : "Tap to record 1 completed set (+35 kcal, 5 min active time)"}
                    </span>
                  </div>
                  <button
                    onClick={() => handleCompleteExercise(selectedExerciseInfo)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md transition-all ${
                      isDone
                        ? 'bg-fit-surface border border-fit-border text-fit-text hover:border-fit-primary/60'
                        : 'bg-fit-primary text-fit-bg hover:brightness-110 shadow-glow'
                    }`}
                  >
                    <CheckCircle2 size={13} />
                    {isDone ? "Log Another Set" : "Mark as Completed"}
                  </button>
                </div>
              )
            })()}

            {/* Step-by-Step Instructions */}
            <div>
              <span className="text-[10px] uppercase font-extrabold tracking-wider text-fit-muted block mb-1.5">Step-by-step instructions</span>
              <ol className="list-decimal list-inside text-xs text-fit-muted space-y-1.5 pl-1">
                {selectedExerciseInfo.instructions.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    <span className="text-fit-text">{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Coach Form Tips */}
            <div className="p-3 bg-fit-primary/5 border border-fit-primary/20 rounded-xl">
              <span className="text-[10px] uppercase font-black text-fit-primary block mb-1">💡 Coach form & safety tips</span>
              <p className="text-xs text-fit-muted leading-relaxed">{selectedExerciseInfo.formTips}</p>
            </div>

            {/* Common Mistakes */}
            <div className="p-3 bg-red-500/5 border border-red-500/20 rounded-xl">
              <span className="text-[10px] uppercase font-black text-red-400 block mb-1">⚠️ Common mistakes & precautions</span>
              <p className="text-xs text-fit-muted leading-relaxed">{selectedExerciseInfo.commonMistakes}</p>
            </div>

            {/* Footer Action Buttons */}
            <div className="pt-3 border-t border-fit-border/60 flex items-center gap-2.5">
              <button
                onClick={() => handleStartExerciseSession(selectedExerciseInfo)}
                className="flex-1 bg-fit-primary text-fit-bg font-extrabold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-glow hover:bg-fit-primary-dark transition-all"
              >
                <Play size={14} fill="currentColor" /> Start Workout
              </button>
              <button
                onClick={() => handleCompleteExercise(selectedExerciseInfo)}
                className="btn-secondary py-2.5 px-4 rounded-xl text-xs font-bold text-fit-text hover:text-fit-primary flex items-center justify-center gap-1.5 border border-fit-border hover:border-fit-primary/50"
              >
                <CheckCircle size={14} className="text-fit-primary" /> Complete / Log
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
