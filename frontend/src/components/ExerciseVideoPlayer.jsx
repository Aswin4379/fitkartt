import { useState, useEffect } from 'react'
import {
  Play,
  Pause,
  ExternalLink,
  Dumbbell,
  Film,
  Image as ImageIcon,
  RefreshCw,
  Sparkles,
  Volume2,
  CheckCircle2,
  RotateCcw,
  Info
} from 'lucide-react'

/**
 * ExerciseVideoPlayer — High-performance Exercise Motion & Form Player:
 * 1. 🎬 Real Action Video (Autoplay & Continuous Rep Loop) — Live video showing real exercise execution
 * 2. 📐 Form Breakdown (Start ⇄ Peak Pose) — Anatomical posture check with slow cycling & cues
 * 3. 📸 Side-by-Side Stance — Simultaneous Start vs Peak contraction comparison
 */
export default function ExerciseVideoPlayer({ videoUrl, imageUrl, image2Url, gifUrl, name, target }) {
  const [activeTab, setActiveTab] = useState('video') // 'video' | 'breakdown' | 'photos'
  const [iframeKey, setIframeKey] = useState(0) // Used to restart / replay action video
  const [motionFrame, setMotionFrame] = useState(0) // 0 = start, 1 = peak
  const [isMotionPlaying, setIsMotionPlaying] = useState(true)
  const [motionSpeed, setMotionSpeed] = useState('slow') // 'slow' (2800ms) | 'normal' (1800ms)
  const [imgError, setImgError] = useState(false)
  const [videoError, setVideoError] = useState(false)

  const speedDurations = {
    slow: 2800,
    normal: 1800
  }

  // Extract YouTube ID reliably from embed, watch, or youtu.be URLs
  const getVideoId = (url) => {
    if (!url) return null
    const embedMatch = url.match(/youtube(?:-nocookie)?\.com\/embed\/([a-zA-Z0-9_-]+)/)
    if (embedMatch) return embedMatch[1]
    const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]+)/)
    if (watchMatch) return watchMatch[1]
    const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]+)/)
    if (shortMatch) return shortMatch[1]
    return null
  }

  const videoId = getVideoId(videoUrl)
  
  // Construct embed URL with autoplay, muted (required by browser autoplay policy),
  // loop (via playlist=videoId), and native controls for volume, speed & scrub.
  const embedUrl = videoId
    ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&controls=1&playsinline=1&rel=0&modestbranding=1`
    : null

  const watchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : (videoUrl || '#')
  const ytThumbnail = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null
  const primaryImg = imageUrl || gifUrl || ytThumbnail
  const peakImg = image2Url || imageUrl || gifUrl || ytThumbnail

  // Auto-cycle between Start and Peak pose for the Form Breakdown tab
  useEffect(() => {
    if (activeTab !== 'breakdown' || !isMotionPlaying) return

    const duration = speedDurations[motionSpeed] || 2800
    const interval = setInterval(() => {
      setMotionFrame((prev) => (prev === 0 ? 1 : 0))
    }, duration)

    return () => clearInterval(interval)
  }, [activeTab, isMotionPlaying, motionSpeed])

  const restartVideo = () => {
    setIframeKey((prev) => prev + 1)
  }

  return (
    <div className="space-y-3">
      {/* Visual Mode Selector Tabs */}
      <div className="flex bg-fit-surface2 p-1 rounded-xl border border-fit-border/60 text-xs shadow-sm">
        <button
          onClick={() => setActiveTab('video')}
          className={`flex-1 py-1.5 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'video'
              ? 'bg-fit-primary text-fit-bg shadow-sm font-extrabold'
              : 'text-fit-muted hover:text-fit-text'
          }`}
        >
          <Film size={13} /> Real Action Video
        </button>
        <button
          onClick={() => setActiveTab('breakdown')}
          className={`flex-1 py-1.5 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'breakdown'
              ? 'bg-fit-primary text-fit-bg shadow-sm font-extrabold'
              : 'text-fit-muted hover:text-fit-text'
          }`}
        >
          <RefreshCw size={13} className={activeTab === 'breakdown' && isMotionPlaying ? 'animate-spin' : ''} /> Form Breakdown
        </button>
        <button
          onClick={() => setActiveTab('photos')}
          className={`flex-1 py-1.5 px-2 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'photos'
              ? 'bg-fit-primary text-fit-bg shadow-sm font-extrabold'
              : 'text-fit-muted hover:text-fit-text'
          }`}
        >
          <ImageIcon size={13} /> Side-by-Side
        </button>
      </div>

      {/* Main Display Container */}
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-fit-surface border border-fit-border/80 shadow-inner">
        {/* TAB 1: REAL ACTION VIDEO (AUTOPLAY CONTINUOUS REP LOOP) */}
        {activeTab === 'video' && (
          embedUrl && !videoError ? (
            <div className="relative w-full h-full bg-black group">
              <iframe
                key={iframeKey}
                src={embedUrl}
                title={`${name} exercise action demonstration`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="eager"
                onError={() => setVideoError(true)}
              />

              {/* Floating Top Header Badges */}
              <div className="absolute top-2 left-2 z-20 flex items-center gap-1.5 pointer-events-none">
                <span className="inline-flex items-center gap-1.5 bg-black/80 backdrop-blur-md text-emerald-400 border border-emerald-500/40 text-[9px] font-black px-2.5 py-1 rounded-full shadow-lg">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  REAL MOVEMENT ACTION
                </span>
                <span className="hidden sm:inline-flex items-center text-[9px] font-bold text-white/90 bg-black/70 backdrop-blur-md px-2 py-1 rounded-full border border-white/10">
                  Continuous Rep Loop
                </span>
              </div>

              {/* Quick Actions (Restart Action Video) */}
              <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
                <button
                  onClick={restartVideo}
                  title="Replay action video from start"
                  className="p-1.5 rounded-lg bg-black/75 hover:bg-black/95 text-white/90 hover:text-white border border-white/20 backdrop-blur-md transition-all shadow-md flex items-center gap-1 text-[10px] font-bold"
                >
                  <RotateCcw size={12} />
                  <span className="hidden sm:inline">Replay</span>
                </button>
              </div>
            </div>
          ) : (
            /* Fallback if no video available or video failed */
            <div className="absolute inset-0 w-full h-full">
              {!imgError && primaryImg ? (
                <img
                  src={primaryImg}
                  alt={name}
                  className="w-full h-full object-cover filter brightness-95"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-fit-surface2 via-fit-surface to-fit-bg flex flex-col items-center justify-center p-4 text-center">
                  <div className="w-12 h-12 rounded-full bg-fit-primary/10 border border-fit-primary/30 flex items-center justify-center text-fit-primary mb-2">
                    <Dumbbell size={24} />
                  </div>
                  <span className="text-xs font-bold text-fit-text">{name}</span>
                  {target && <span className="text-[10px] text-fit-primary mt-1 font-semibold">{target}</span>}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-fit-bg/90 via-fit-bg/40 to-transparent flex flex-col items-center justify-end p-4 text-center">
                <a
                  href={watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-fit-primary hover:bg-fit-primary-hover text-fit-bg font-extrabold text-xs px-4 py-2 rounded-xl shadow-lg transition-all"
                >
                  <Play size={14} fill="currentColor" /> Watch Action on YouTube <ExternalLink size={12} />
                </a>
              </div>
            </div>
          )
        )}

        {/* TAB 2: FORM & POSTURE BREAKDOWN (START ⇄ PEAK CONTRACTION) */}
        {activeTab === 'breakdown' && (
          <div className="absolute inset-0 w-full h-full bg-fit-surface2 flex items-center justify-center relative overflow-hidden">
            {/* Phase 1: Starting Pose */}
            <img
              src={primaryImg}
              alt={`${name} Phase 1: Starting Setup`}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${
                motionFrame === 0 ? 'opacity-100 z-10' : 'opacity-0 z-0'
              }`}
              onError={(e) => {
                if (peakImg && e.target.src !== peakImg) e.target.src = peakImg
                else if (ytThumbnail) e.target.src = ytThumbnail
              }}
            />
            {/* Phase 2: Peak Contraction */}
            <img
              src={peakImg}
              alt={`${name} Phase 2: Peak Contraction`}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${
                motionFrame === 1 ? 'opacity-100 z-10' : 'opacity-0 z-0'
              }`}
              onError={(e) => {
                if (primaryImg && e.target.src !== primaryImg) e.target.src = primaryImg
                else if (ytThumbnail) e.target.src = ytThumbnail
              }}
            />
            
            {/* Overlay indicators: Phase & Technique Guidance Cues */}
            <div className="absolute top-2.5 left-2.5 z-20 flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 bg-fit-bg/95 backdrop-blur-md border border-fit-primary/50 px-2.5 py-1.5 rounded-xl shadow-lg">
                <span className="w-2.5 h-2.5 rounded-full bg-fit-primary animate-pulse" />
                <span className="text-[10px] sm:text-[11px] font-black text-fit-primary uppercase tracking-wider">
                  {motionFrame === 0 ? 'Phase 1: Starting Setup & Grip' : 'Phase 2: Peak Contraction & Squeeze'}
                </span>
              </div>
              <span className="text-[9px] font-bold text-white bg-black/80 px-2 py-0.5 rounded-md backdrop-blur-sm w-fit border border-white/10 shadow-sm">
                {motionFrame === 0 ? '🎯 Brace core, set joint angle, controlled descent' : '🔥 Full muscular contraction, hold 1 sec, exhale'}
              </span>
            </div>

            {/* Top Right: Cycle Speed Selector */}
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 bg-fit-bg/95 backdrop-blur-md border border-fit-border p-1 rounded-xl shadow-sm">
              <span className="text-[9px] font-black uppercase text-fit-muted px-1">Hold:</span>
              <button
                onClick={() => setMotionSpeed('slow')}
                className={`text-[9px] font-black px-2 py-0.5 rounded-lg transition-all ${
                  motionSpeed === 'slow'
                    ? 'bg-fit-primary text-fit-bg shadow-sm'
                    : 'text-fit-muted hover:text-fit-text'
                }`}
                title="Slow Pace (2.8s) - Best to clearly study technique"
              >
                Slow (2.8s)
              </button>
              <button
                onClick={() => setMotionSpeed('normal')}
                className={`text-[9px] font-black px-2 py-0.5 rounded-lg transition-all ${
                  motionSpeed === 'normal'
                    ? 'bg-fit-primary text-fit-bg shadow-sm'
                    : 'text-fit-muted hover:text-fit-text'
                }`}
                title="Normal Speed (1.8s)"
              >
                1.8s
              </button>
            </div>

            {/* Bottom Controls: Manual Phase Stepper & Play/Pause */}
            <div className="absolute bottom-2.5 inset-x-2.5 z-20 flex items-center justify-between gap-2 flex-wrap">
              {/* Manual Phase Switcher Buttons */}
              <div className="flex items-center gap-1 bg-fit-bg/95 backdrop-blur-md border border-fit-border p-1 rounded-xl shadow-sm">
                <button
                  onClick={() => {
                    setMotionFrame(0)
                    setIsMotionPlaying(false)
                  }}
                  className={`text-[10px] font-extrabold px-2.5 py-1 rounded-lg transition-all ${
                    motionFrame === 0
                      ? 'bg-fit-primary text-fit-bg font-black shadow-sm'
                      : 'text-fit-muted hover:text-fit-text'
                  }`}
                >
                  Phase 1: Setup
                </button>
                <button
                  onClick={() => {
                    setMotionFrame(1)
                    setIsMotionPlaying(false)
                  }}
                  className={`text-[10px] font-extrabold px-2.5 py-1 rounded-lg transition-all ${
                    motionFrame === 1
                      ? 'bg-fit-primary text-fit-bg font-black shadow-sm'
                      : 'text-fit-muted hover:text-fit-text'
                  }`}
                >
                  Phase 2: Peak
                </button>
              </div>

              {/* Play / Pause Toggle */}
              <button
                onClick={() => setIsMotionPlaying(!isMotionPlaying)}
                className="bg-fit-bg/95 hover:bg-fit-bg text-fit-text text-[10px] font-bold px-3 py-1.5 rounded-xl border border-fit-border shadow-sm flex items-center gap-1.5 backdrop-blur-md transition-colors"
              >
                {isMotionPlaying ? (
                  <>
                    <Pause size={12} className="text-fit-primary" /> Pause Motion
                  </>
                ) : (
                  <>
                    <Play size={12} fill="currentColor" className="text-fit-primary" /> Auto Play Loop
                  </>
                )}
              </button>
            </div>

            {/* Bottom Progress Bar */}
            <div className="absolute bottom-0 inset-x-0 h-1 bg-fit-border/80 z-30">
              <div
                className="h-full bg-gradient-to-r from-fit-primary to-emerald-400 transition-all duration-700 ease-out"
                style={{ width: motionFrame === 0 ? '50%' : '100%' }}
              />
            </div>
          </div>
        )}

        {/* TAB 3: STEP-BY-STEP SIDE-BY-SIDE PHOTOS */}
        {activeTab === 'photos' && (
          <div className="absolute inset-0 w-full h-full flex bg-fit-surface2 divide-x divide-fit-border">
            <div className="flex-1 h-full relative overflow-hidden group">
              <img
                src={primaryImg}
                alt={`${name} Start Pose`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                onError={(e) => {
                  if (peakImg && e.target.src !== peakImg) e.target.src = peakImg
                  else if (ytThumbnail) e.target.src = ytThumbnail
                }}
              />
              <div className="absolute bottom-2 left-2 flex flex-col gap-0.5">
                <span className="text-[9px] font-black uppercase bg-fit-bg/95 backdrop-blur-sm text-fit-primary px-2 py-0.5 rounded border border-fit-primary/40 shadow-sm w-fit">
                  1. Setup & Starting Stance
                </span>
                <span className="text-[8px] font-semibold text-white/90 bg-black/75 px-1.5 py-0.5 rounded w-fit">
                  Full extension & joint alignment
                </span>
              </div>
            </div>
            <div className="flex-1 h-full relative overflow-hidden group">
              <img
                src={peakImg}
                alt={`${name} Peak Form`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                onError={(e) => {
                  if (primaryImg && e.target.src !== primaryImg) e.target.src = primaryImg
                  else if (ytThumbnail) e.target.src = ytThumbnail
                }}
              />
              <div className="absolute bottom-2 left-2 flex flex-col gap-0.5">
                <span className="text-[9px] font-black uppercase bg-fit-bg/95 backdrop-blur-sm text-fit-accent px-2 py-0.5 rounded border border-fit-accent/40 shadow-sm w-fit">
                  2. Peak Contraction & Squeeze
                </span>
                <span className="text-[8px] font-semibold text-white/90 bg-black/75 px-1.5 py-0.5 rounded w-fit">
                  Target muscle under maximum tension
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Helpful Guidance Footer */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between text-[10px] text-fit-muted px-1 gap-2 bg-fit-surface2/40 p-2 rounded-xl border border-fit-border/40">
        <div className="flex items-center gap-1.5 text-fit-text/90 font-medium">
          {activeTab === 'video' && (
            <>
              <Volume2 size={13} className="text-fit-primary shrink-0" />
              <span>
                Playing real exercise movement loop. Unmute speaker in player for trainer guidance.
              </span>
            </>
          )}
          {activeTab === 'breakdown' && (
            <>
              <CheckCircle2 size={13} className="text-fit-primary shrink-0" />
              <span>
                Anatomical form comparison between Setup stance and Peak muscle contraction.
              </span>
            </>
          )}
          {activeTab === 'photos' && (
            <>
              <Info size={13} className="text-fit-primary shrink-0" />
              <span>
                Side-by-side posture verification to ensure accurate grip, stance, and elbows.
              </span>
            </>
          )}
        </div>

        {watchUrl && (
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-fit-primary hover:underline font-bold bg-fit-primary/10 hover:bg-fit-primary/20 px-2 py-1 rounded-lg border border-fit-primary/20 shrink-0 transition-colors"
          >
            Open in YouTube <ExternalLink size={10} />
          </a>
        )}
      </div>
    </div>
  )
}
