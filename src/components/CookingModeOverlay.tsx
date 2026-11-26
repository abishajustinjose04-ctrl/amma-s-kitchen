import {
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Recipe } from '../types';
import { formatDuration, scaleQuantity } from '../utils/recipeMath';

interface CookingModeOverlayProps {
  recipe: Pick<Recipe, 'title' | 'tamilTitle' | 'servings' | 'ingredients' | 'steps'>;
  targetServings: number;
  onClose: () => void;
}

export function CookingModeOverlay({ recipe, targetServings, onClose }: CookingModeOverlayProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [checkedIngs, setCheckedIngs] = useState<Record<number, boolean>>({});
  const [showIngredients, setShowIngredients] = useState(false);

  const steps = recipe.steps.length > 0 ? recipe.steps : [{ stepNumber: 1, instruction: 'Prepare ingredients and cook slowly.', durationMinutes: 10, tip: '' }];
  const currentStep = steps[stepIdx];

  // Timer state
  const defaultSeconds = Math.max(60, (currentStep.durationMinutes || 5) * 60);
  const [secondsLeft, setSecondsLeft] = useState(defaultSeconds);
  const [timerRunning, setTimerRunning] = useState(false);

  // Voice TTS & Wake Lock capabilities
  const supportsSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const supportsWakeLock = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [keepAwake, setKeepAwake] = useState(false);
  const wakeLockRef = useRef<any>(null);

  useEffect(() => {
    setTimerRunning(false);
    setSecondsLeft(Math.max(60, (currentStep.durationMinutes || 5) * 60));
    if (supportsSpeech) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, [stepIdx, currentStep.durationMinutes, supportsSpeech]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    return () => {
      if (supportsSpeech) window.speechSynthesis.cancel();
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
      }
    };
  }, [supportsSpeech]);

  const toggleWakeLock = async () => {
    if (!supportsWakeLock) return;
    if (keepAwake && wakeLockRef.current) {
      await wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      setKeepAwake(false);
      return;
    }
    try {
      wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
      setKeepAwake(true);
    } catch {
      setKeepAwake(false);
    }
  };

  const toggleSpeakStep = () => {
    if (!supportsSpeech) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `Step ${stepIdx + 1} of ${steps.length}. ${currentStep.instruction}`
    );
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const progressPct = Math.round(((stepIdx + 1) / steps.length) * 100);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#121915] text-[#F4EFE4] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Cooking Mode"
    >
      {/* Top Bar */}
      <header className="px-4 sm:px-8 py-4 border-b border-[#2C3A32] flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs text-[#D9AC56] font-medium">Cooking Mode · {targetServings} servings</p>
          <h2 className="font-display text-lg sm:text-xl font-semibold truncate">{recipe.title}</h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {supportsWakeLock && (
            <button
              type="button"
              onClick={toggleWakeLock}
              aria-pressed={keepAwake}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                keepAwake
                  ? 'border-[#D9AC56] bg-[#D9AC56]/15 text-[#D9AC56]'
                  : 'border-[#2C3A32] text-[#B0B8AF] hover:text-[#F4EFE4]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              {keepAwake ? 'Screen Awake On' : 'Keep Screen Awake'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowIngredients((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C3A32] bg-[#1A231E] text-xs font-medium text-[#F4EFE4] hover:border-[#D9AC56] cursor-pointer"
          >
            <ListChecks className="w-4 h-4" aria-hidden="true" />
            <span>Ingredients ({recipe.ingredients.length})</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit cooking mode"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C47752] text-[#FFFDF8] text-xs font-semibold hover:bg-[#b26541] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-[#222D27]">
        <div
          className="h-full bg-[#D9AC56] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Workspace */}
      <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
        <main className={`${showIngredients ? 'lg:col-span-8' : 'lg:col-span-12'} p-6 sm:p-12 flex flex-col justify-between max-w-4xl mx-auto w-full`}>
          <div className="space-y-6 my-auto">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono-tabular text-sm font-semibold text-[#D9AC56]">
                Step {stepIdx + 1} of {steps.length}
              </span>

              {supportsSpeech && (
                <button
                  type="button"
                  onClick={toggleSpeakStep}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2C3A32] bg-[#1A231E] text-xs font-medium text-[#F4EFE4] hover:border-[#D9AC56] cursor-pointer"
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-[#C47752]" aria-hidden="true" />
                      Stop Voice
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#D9AC56]" aria-hidden="true" />
                      Read Step Aloud
                    </>
                  )}
                </button>
              )}
            </div>

            <p className="font-display text-2xl sm:text-4xl leading-snug text-[#F4EFE4] [text-wrap:balance]">
              {currentStep.instruction}
            </p>

            {currentStep.tip && (
              <div className="rounded-xl border border-[#2C3A32] bg-[#1A231E] p-4 text-sm text-[#B0B8AF]">
                <span className="font-semibold text-[#D9AC56]">Amma&apos;s Tip: </span>
                {currentStep.tip}
              </div>
            )}

            {/* Step Timer */}
            <div className="rounded-xl border border-[#2C3A32] bg-[#1A231E] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Timer className="w-5 h-5 text-[#D9AC56]" aria-hidden="true" />
                <div>
                  <p className="text-xs text-[#B0B8AF]">Step Timer</p>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F4EFE4]">
                    {formatDuration(secondsLeft)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#3E7356] hover:bg-[#2B543E] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
                >
                  {timerRunning ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
                  {timerRunning ? 'Pause' : 'Start Timer'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(defaultSeconds);
                  }}
                  aria-label="Reset timer"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#2C3A32] text-xs font-medium text-[#B0B8AF] hover:text-[#F4EFE4] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Reset
                </button>
              </div>
            </div>
          </div>

          {/* Step Navigation Controls */}
          <div className="pt-8 mt-8 border-t border-[#2C3A32] flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              disabled={stepIdx === 0}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#2C3A32] bg-[#1A231E] text-sm font-medium disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Previous Step
            </button>

            {stepIdx < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D9AC56] text-[#121915] text-sm font-semibold hover:bg-[#e5ba67] cursor-pointer"
              >
                Next Step
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#3E7356] text-[#FFFDF8] text-sm font-semibold cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                Finish Cooking
              </button>
            )}
          </div>
        </main>

        {/* Ingredient Checklist Sidebar */}
        {showIngredients && (
          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#2C3A32] bg-[#1A231E] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Ingredient Checklist</h3>
              <button
                type="button"
                onClick={() => setShowIngredients(false)}
                className="text-xs text-[#B0B8AF] hover:text-[#F4EFE4] cursor-pointer"
              >
                Hide
              </button>
            </div>
            <ul className="space-y-2.5">
              {recipe.ingredients.map((ing, idx) => {
                const checked = Boolean(checkedIngs[idx]);
                const qty = scaleQuantity(ing.quantity, recipe.servings, targetServings);
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => setCheckedIngs((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-start gap-2.5 cursor-pointer ${
                        checked
                          ? 'border-[#3E7356]/50 bg-[#3E7356]/15 text-[#B0B8AF] line-through'
                          : 'border-[#2C3A32] bg-[#121915] text-[#F4EFE4]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          checked ? 'bg-[#3E7356] border-[#3E7356] text-white' : 'border-[#5A625B]'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                      </span>
                      <span className="text-sm">
                        <span className="font-medium font-mono-tabular">
                          {[qty, ing.unit].filter(Boolean).join(' ')}{' '}
                        </span>
                        {ing.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}
