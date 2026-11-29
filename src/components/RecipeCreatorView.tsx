import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  FileImage,
  ImagePlus,
  Link2,
  Mic,
  MicOff,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Type as TypeIcon,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useLanguage } from '../i18n/translations';
import { api, ApiError } from '../services/api';
import {
  FOOD_CATEGORIES,
  type Cookbook,
  type DietaryType,
  type DifficultyLevel,
  type HandwrittenExtraction,
  type Ingredient,
  type MealType,
  type Recipe,
  type RecipeStep,
  type User,
} from '../types';
import {
  categorizeIngredient,
  formatDuration,
  matchStudioPhotosForDish,
  validateStructuredRecipeResponse,
} from '../utils/recipeMath';
import { HandwrittenDigitizer } from './HandwrittenDigitizer';
import { SafeImage } from './SafeImage';
import { SteamLoader } from './SteamLoader';

interface RecipeCreatorViewProps {
  currentUser: User | null;
  userCookbooks: Cookbook[];
  editingRecipe?: Recipe | null;
  initialMode?: 'voice-text' | 'handwriting' | 'manual';
  onSaved: (recipe: Recipe) => void;
  onCancel: () => void;
  onRequireAuth: () => void;
}

export function RecipeCreatorView({
  currentUser,
  userCookbooks,
  editingRecipe,
  initialMode = 'voice-text',
  onSaved,
  onCancel,
  onRequireAuth,
}: RecipeCreatorViewProps) {
  const { t, translateCategory } = useLanguage();

  // Top Creation Mode: Voice/Text AI, Handwritten OCR ("Bring Amma's Recipe to Life"), or Write Manually
  const [creatorMode, setCreatorMode] = useState<'voice-text' | 'handwriting' | 'manual'>(
    editingRecipe ? 'manual' : initialMode
  );

  // Voice & Natural Text Capture
  const [captureMode, setCaptureMode] = useState<'text' | 'voice'>('text');
  const [naturalText, setNaturalText] = useState('');
  const [languageHint, setLanguageHint] = useState<'en-IN' | 'ta-IN' | 'mixed'>('en-IN');

  const SpeechRecCtor =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;
  const supportsVoice = Boolean(SpeechRecCtor);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSecs, setRecordingSecs] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReviewedNotice, setAiReviewedNotice] = useState(false);

  // Handwritten OCR verification & persistent keepsake state
  const [handwritingPreviewDataUrl, setHandwritingPreviewDataUrl] = useState('');
  const [sourceHandwritingImage, setSourceHandwritingImage] = useState(
    editingRecipe?.sourceHandwritingImage || ''
  );
  const [hasHandwritingDraft, setHasHandwritingDraft] = useState(false);
  const [handwritingConfirmed, setHandwritingConfirmed] = useState(false);
  const [refZoomed, setRefZoomed] = useState(false);
  const editorReviewRef = useRef<HTMLDivElement | null>(null);

  // Structured Recipe Form State
  const [title, setTitle] = useState(editingRecipe?.title || '');
  const [tamilTitle, setTamilTitle] = useState(editingRecipe?.tamilTitle || '');
  const [description, setDescription] = useState(editingRecipe?.description || '');
  const [imageUrl, setImageUrl] = useState(
    editingRecipe?.imageUrl || '/src/assets/images/recipe_lemon_rice_1795270947802.jpg'
  );
  const [photoSourceTab, setPhotoSourceTab] = useState<'studio' | 'upload' | 'url'>('studio');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [customUrlInput, setCustomUrlInput] = useState('');

  const [cuisine, setCuisine] = useState(editingRecipe?.cuisine || 'South Indian');
  const [mealType, setMealType] = useState<MealType>(editingRecipe?.mealType || 'Lunch');
  const [dietaryType, setDietaryType] = useState<DietaryType>(editingRecipe?.dietaryType || 'Vegetarian');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(editingRecipe?.difficulty || 'Medium');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    editingRecipe?.categories?.length ? editingRecipe.categories : ['South Indian', 'Lunch']
  );
  const [prepTime, setPrepTime] = useState(editingRecipe?.prepTime ?? 15);
  const [cookTime, setCookTime] = useState(editingRecipe?.cookTime ?? 25);
  const [servings, setServings] = useState(editingRecipe?.servings ?? 4);
  const [isPublic, setIsPublic] = useState(editingRecipe ? editingRecipe.isPublic : true);
  const [cookbookId, setCookbookId] = useState('');

  // Family memory fields
  const [taughtBy, setTaughtBy] = useState(editingRecipe?.taughtBy || '');
  const [recipeOwner, setRecipeOwner] = useState(editingRecipe?.recipeOwner || '');
  const [occasion, setOccasion] = useState(editingRecipe?.occasion || '');
  const [familyMemory, setFamilyMemory] = useState(editingRecipe?.familyMemory || '');
  const [specialNote, setSpecialNote] = useState(editingRecipe?.specialNote || '');

  const [ingredients, setIngredients] = useState<Ingredient[]>(
    editingRecipe?.ingredients?.length
      ? editingRecipe.ingredients
      : [{ name: '', quantity: '', unit: '', category: 'Other' }]
  );
  const [steps, setSteps] = useState<RecipeStep[]>(
    editingRecipe?.steps?.length
      ? editingRecipe.steps
      : [{ stepNumber: 1, instruction: '', durationMinutes: 5, tip: '' }]
  );

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingRecipe) {
      setCreatorMode(initialMode);
    }
  }, [initialMode, editingRecipe]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setRecordingSecs((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Smart matching against 26 bundled food photos (100% free)
  const matchedStudioPhotos = useMemo(() => {
    return matchStudioPhotosForDish({
      title,
      cuisine,
      mealType,
      ingredients: ingredients.map((i) => i.name).filter(Boolean),
    });
  }, [title, cuisine, mealType, ingredients]);

  const startVoiceCapture = () => {
    setVoiceError(null);
    if (!SpeechRecCtor) {
      setVoiceError('Speech recognition is not supported in this browser. Please type your recipe below.');
      return;
    }

    try {
      const rec = new SpeechRecCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = languageHint === 'ta-IN' ? 'ta-IN' : 'en-IN';

      rec.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalTranscript += `${event.results[i][0].transcript} `;
          }
        }
        if (finalTranscript.trim()) {
          setNaturalText((prev) => `${prev}${prev ? ' ' : ''}${finalTranscript.trim()}`);
        }
      };

      rec.onerror = (event: any) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Microphone permission was denied. Allow microphone access or use text input.');
        } else {
          setVoiceError(`Voice capture paused (${event.error}). You can edit or type manually below.`);
        }
        setIsRecording(false);
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setRecordingSecs(0);
      setIsRecording(true);
    } catch {
      setVoiceError('Unable to start microphone recording in this browser.');
      setIsRecording(false);
    }
  };

  const stopVoiceCapture = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsRecording(false);
  };

  const handleStructureWithAi = async () => {
    if (naturalText.trim().length < 10) {
      setAiError('Please describe the dish in at least a sentence before structuring.');
      return;
    }
    setAiLoading(true);
    setAiError(null);

    try {
      const res = await api.aiStructureRecipe({
        rawText: naturalText.trim(),
        languageHint: languageHint === 'ta-IN' ? 'ta' : languageHint === 'mixed' ? 'mixed' : 'en',
      });
      const s = validateStructuredRecipeResponse(res?.structured);
      if (s.title) setTitle(s.title);
      if (s.tamilTitle) setTamilTitle(s.tamilTitle);
      if (s.description) setDescription(s.description);
      if (s.cuisine) setCuisine(s.cuisine);
      if (['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Desserts', 'Beverages'].includes(s.mealType)) {
        setMealType(s.mealType as MealType);
      }
      if (['Vegetarian', 'Non-vegetarian', 'Vegan'].includes(s.dietaryType)) {
        setDietaryType(s.dietaryType as DietaryType);
      }
      if (['Easy', 'Medium', 'Traditional'].includes(s.difficulty)) {
        setDifficulty(s.difficulty as DifficultyLevel);
      }
      if (Number.isFinite(s.prepTime)) setPrepTime(s.prepTime);
      if (Number.isFinite(s.cookTime)) setCookTime(s.cookTime);
      if (Number.isFinite(s.servings)) setServings(s.servings);
      if (s.taughtBy) setTaughtBy(s.taughtBy);
      if (s.occasion) setOccasion(s.occasion);
      if (s.familyMemory) setFamilyMemory(s.familyMemory);

      if (Array.isArray(s.ingredients) && s.ingredients.length > 0) {
        setIngredients(
          s.ingredients.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            unit: i.unit,
            category: (i.category as Ingredient['category']) || categorizeIngredient(i.name),
          }))
        );
      }

      if (Array.isArray(s.steps) && s.steps.length > 0) {
        setSteps(
          s.steps.map((st, idx) => ({
            stepNumber: idx + 1,
            instruction: st.instruction,
            durationMinutes: st.durationMinutes || 5,
            tip: st.tip || '',
          }))
        );
      }
      setAiReviewedNotice(true);
    } catch (err) {
      setAiError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Unable to structure with AI right now. Please complete the form manually.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyHandwriting = (extracted: HandwrittenExtraction, keepsakePhotoUrl: string) => {
    if (extracted.title) setTitle(extracted.title);
    if (extracted.tamilTitle) setTamilTitle(extracted.tamilTitle);
    if (extracted.description) setDescription(extracted.description);
    if (extracted.cuisine) setCuisine(extracted.cuisine);
    if (['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Desserts', 'Beverages'].includes(extracted.mealType)) {
      setMealType(extracted.mealType);
    }
    if (['Vegetarian', 'Non-vegetarian', 'Vegan'].includes(extracted.dietaryType)) {
      setDietaryType(extracted.dietaryType);
    }
    if (['Easy', 'Medium', 'Traditional'].includes(extracted.difficulty)) {
      setDifficulty(extracted.difficulty);
    }
    if (Number.isFinite(extracted.prepTime)) setPrepTime(extracted.prepTime);
    if (Number.isFinite(extracted.cookTime)) setCookTime(extracted.cookTime);
    if (Number.isFinite(extracted.servings)) setServings(extracted.servings);
    if (extracted.taughtBy) setTaughtBy(extracted.taughtBy);
    if (extracted.occasion) setOccasion(extracted.occasion);
    if (extracted.familyMemory) setFamilyMemory(extracted.familyMemory);
    if (keepsakePhotoUrl) setSourceHandwritingImage(keepsakePhotoUrl);

    if (extracted.ingredients.length > 0) {
      setIngredients(
        extracted.ingredients.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
          category: i.category || categorizeIngredient(i.name),
          uncertain: Boolean(i.uncertain),
          uncertainReason: i.uncertainReason,
        }))
      );
    }

    if (extracted.steps.length > 0) {
      setSteps(
        extracted.steps.map((s, idx) => ({
          stepNumber: idx + 1,
          instruction: s.instruction,
          durationMinutes: s.durationMinutes || 5,
          tip: s.tip || '',
          uncertain: Boolean(s.uncertain),
        }))
      );
    }

    // Automatically pick best matching free studio dish photo
    const bestPhoto = matchStudioPhotosForDish({
      title: extracted.title,
      cuisine: extracted.cuisine,
      mealType: extracted.mealType,
      ingredients: extracted.ingredients.map((i) => i.name),
    })[0];
    if (bestPhoto) setImageUrl(bestPhoto.url);

    setHasHandwritingDraft(true);
    setHandwritingConfirmed(false);
    setAiReviewedNotice(true);
    window.setTimeout(() => {
      editorReviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleDishPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    setPhotoError(null);

    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Please choose a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setPhotoError('Photo size must be under 8 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      setPhotoUploading(true);
      try {
        const up = await api.uploadImage(String(reader.result || ''));
        setImageUrl(up.url);
      } catch (err) {
        setPhotoError(err instanceof ApiError ? err.message : 'Unable to upload photo.');
      } finally {
        setPhotoUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleCategoryTag = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat].slice(0, 8)
    );
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }

    if (hasHandwritingDraft && !handwritingConfirmed) {
      setSubmitError('Please check the confirmation box below to approve your reviewed handwritten recipe before saving.');
      return;
    }

    const cleanIngs = ingredients.filter((i) => i.name.trim().length > 0);
    const cleanSteps = steps.filter((s) => s.instruction.trim().length > 0);

    if (title.trim().length < 2) {
      setSubmitError('Please enter a recipe title.');
      return;
    }
    if (description.trim().length < 5) {
      setSubmitError('Please write a short recipe description.');
      return;
    }
    if (cleanIngs.length === 0) {
      setSubmitError('Please add at least one ingredient.');
      return;
    }
    if (cleanSteps.length === 0) {
      setSubmitError('Please add at least one preparation step.');
      return;
    }

    setSaving(true);
    setSubmitError(null);

    let persistedHandwritingUrl = sourceHandwritingImage;
    if (!persistedHandwritingUrl && handwritingPreviewDataUrl) {
      try {
        const up = await api.uploadImage(handwritingPreviewDataUrl);
        persistedHandwritingUrl = up.url;
        setSourceHandwritingImage(up.url);
      } catch (uploadErr) {
        setSaving(false);
        setSubmitError(
          uploadErr instanceof ApiError
            ? `Unable to save your handwritten keepsake photo: ${uploadErr.message}`
            : 'Unable to save your handwritten keepsake photo. Please try again.'
        );
        return;
      }
    }

    const payload = {
      title: title.trim(),
      tamilTitle: tamilTitle.trim(),
      description: description.trim(),
      imageUrl,
      cuisine: cuisine.trim() || 'South Indian',
      mealType,
      dietaryType,
      difficulty,
      categories: selectedCategories,
      prepTime: Number(prepTime) || 10,
      cookTime: Number(cookTime) || 15,
      servings: Math.max(1, Number(servings) || 4),
      isPublic,
      taughtBy: taughtBy.trim(),
      recipeOwner: recipeOwner.trim(),
      occasion: occasion.trim(),
      familyMemory: familyMemory.trim(),
      specialNote: specialNote.trim(),
      sourceHandwritingImage: persistedHandwritingUrl,
      cookbookId: cookbookId ? Number(cookbookId) : undefined,
      ingredients: cleanIngs.map((i) => ({
        name: i.name.trim(),
        quantity: i.quantity,
        unit: i.unit,
        category: i.category === 'Other' ? categorizeIngredient(i.name) : i.category,
      })),
      steps: cleanSteps.map((s, idx) => ({
        stepNumber: idx + 1,
        instruction: s.instruction.trim(),
        durationMinutes: s.durationMinutes,
        tip: s.tip || '',
      })),
    };

    try {
      const res = editingRecipe
        ? await api.updateRecipe(editingRecipe.id, payload)
        : await api.createRecipe(payload);
      onSaved(res.recipe);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Unable to save recipe.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-24 space-y-8">
      <div className="space-y-2">
        <p className="animate-enter text-xs font-medium text-[#C47752] dark:text-[#D48763]">
          {editingRecipe ? 'Edit Family Recipe' : 'Free-Tier AI & Family Recipe Studio'}
        </p>
        <h1
          className="animate-enter font-display text-3xl sm:text-4xl font-semibold text-[#183426] dark:text-[#F4EFE4]"
          style={{ '--enter-delay': '80ms' } as CSSProperties}
        >
          {t('creatorTitle')}
        </h1>
        <p
          className="animate-enter text-sm text-[#5A625B] dark:text-[#B0B8AF]"
          style={{ '--enter-delay': '150ms' } as CSSProperties}
        >
          Preserve a dish by voice, text, or photographing Amma&apos;s handwritten recipe card — or write directly below.
        </p>
      </div>

      {/* Mode Switcher */}
      {!editingRecipe && (
        <div
          className="animate-enter flex flex-wrap gap-2"
          style={{ '--enter-delay': '180ms' } as CSSProperties}
        >
          <button
            type="button"
            onClick={() => setCreatorMode('voice-text')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              creatorMode === 'voice-text'
                ? 'bg-[#254735] text-[#FFFDF8]'
                : 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#5A625B] dark:text-[#B0B8AF] border border-[#E3DDD0] dark:border-[#2C3A32]'
            }`}
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            {t('modeVoiceText')}
          </button>

          <button
            type="button"
            onClick={() => setCreatorMode('handwriting')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              creatorMode === 'handwriting'
                ? 'bg-[#C47752] text-[#FFFDF8]'
                : 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#5A625B] dark:text-[#B0B8AF] border border-[#E3DDD0] dark:border-[#2C3A32]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            {t('modeHandwritten')}
          </button>

          <button
            type="button"
            onClick={() => setCreatorMode('manual')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              creatorMode === 'manual'
                ? 'bg-[#254735] text-[#FFFDF8]'
                : 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#5A625B] dark:text-[#B0B8AF] border border-[#E3DDD0] dark:border-[#2C3A32]'
            }`}
          >
            <TypeIcon className="w-3.5 h-3.5" aria-hidden="true" />
            {t('modeManual')}
          </button>
        </div>
      )}

      {/* Mode: Bring Amma's Recipe to Life (Handwritten OCR) */}
      {!editingRecipe && creatorMode === 'handwriting' && (
        <HandwrittenDigitizer
          languageHint={languageHint}
          isAuthenticated={Boolean(currentUser)}
          previewDataUrl={handwritingPreviewDataUrl}
          uploadedPhotoUrl={sourceHandwritingImage}
          onPreviewChange={setHandwritingPreviewDataUrl}
          onUploadedPhotoChange={setSourceHandwritingImage}
          onRequireAuth={onRequireAuth}
          onApplyExtraction={handleApplyHandwriting}
          onAttachPhotoOnly={(url) => setSourceHandwritingImage(url)}
        />
      )}

      {/* Mode: AI Voice & Text Capture Box */}
      {!editingRecipe && creatorMode === 'voice-text' && (
        <section className="rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg p-1 bg-[#F7F3EA] dark:bg-[#121915] border border-[#E3DDD0] dark:border-[#2C3A32]">
              <button
                type="button"
                onClick={() => setCaptureMode('text')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  captureMode === 'text' ? 'bg-[#254735] text-[#FFFDF8]' : 'text-[#5A625B] dark:text-[#B0B8AF]'
                }`}
              >
                <TypeIcon className="w-3.5 h-3.5" aria-hidden="true" />
                Describe in Text
              </button>
              <button
                type="button"
                onClick={() => setCaptureMode('voice')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  captureMode === 'voice' ? 'bg-[#254735] text-[#FFFDF8]' : 'text-[#5A625B] dark:text-[#B0B8AF]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                Voice Capture
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="capture-lang" className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                Language:
              </label>
              <select
                id="capture-lang"
                value={languageHint}
                onChange={(e) => setLanguageHint(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-xs"
              >
                <option value="en-IN">English</option>
                <option value="ta-IN">Tamil (தமிழ்)</option>
                <option value="mixed">Tamil-English Mixed</option>
              </select>
            </div>
          </div>

          {captureMode === 'voice' && (
            <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-4 space-y-3">
              {!supportsVoice ? (
                <div className="flex items-start gap-2.5 text-xs text-[#C47752]">
                  <MicOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    Browser speech recognition is not supported in this browser environment. Please type or paste your spoken notes below.
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={isRecording ? stopVoiceCapture : startVoiceCapture}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                        isRecording
                          ? 'bg-[#C47752] text-white'
                          : 'bg-[#254735] text-white hover:bg-[#183426]'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          Stop Recording
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                          Start Speaking Recipe
                        </>
                      )}
                    </button>

                    {isRecording && (
                      <div className="flex items-center gap-2.5">
                        <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
                          {[0, 140, 280, 90, 210].map((delay, i) => (
                            <span
                              key={i}
                              className="w-1 h-4 rounded-full bg-[#C47752] animate-soundwave-bar"
                              style={{ animationDelay: `${delay}ms` }}
                            />
                          ))}
                        </div>
                        <span className="font-mono-tabular text-xs font-semibold text-[#C47752]">
                          {formatDuration(recordingSecs)}
                        </span>
                      </div>
                    )}
                  </div>

                  <span className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                    Speak naturally—edit the transcript below before structuring.
                  </span>
                </div>
              )}

              {voiceError && <p className="text-xs text-[#C47752]">{voiceError}</p>}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="raw-recipe-text" className="block text-xs font-medium text-[#5A625B] dark:text-[#B0B8AF]">
              Recipe notes or transcript
            </label>
            <textarea
              id="raw-recipe-text"
              rows={3}
              value={naturalText}
              onChange={(e) => setNaturalText(e.target.value)}
              placeholder="e.g. My Amma makes Madurai fish curry using tamarind, shallots, garlic, sesame oil, coriander powder, and curry leaves..."
              className="w-full px-4 py-3 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm focus:outline-none focus:ring-2 focus:ring-[#254735]"
            />
          </div>

          {aiLoading && (
            <SteamLoader
              compact
              label="Organising your family recipe..."
              sublabel="Extracting ingredients and cooking steps with free-tier Gemini AI"
            />
          )}

          {aiError && (
            <div className="flex items-start gap-2 text-xs text-[#C47752] bg-[#C47752]/10 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{aiError}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-4">
            <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">
              Uses free-tier Gemini AI (~15 req/min limit). Manual form below always works offline.
            </p>
            <button
              type="button"
              onClick={handleStructureWithAi}
              disabled={aiLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {aiLoading ? 'Structuring with Free Gemini AI...' : 'Structure Recipe with AI'}
            </button>
          </div>
        </section>
      )}

      {aiReviewedNotice && (
        <div
          ref={editorReviewRef}
          className="flex items-start gap-2 text-xs text-[#254735] dark:text-[#4B8B68] bg-[#254735]/10 rounded-xl p-3.5 border border-[#254735]/20"
        >
          <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Draft populated below! Any uncertain handwritten items are highlighted in amber for your review before saving.
          </span>
        </div>
      )}

      {/* Full Structured Review & Manual Editor Form */}
      <form onSubmit={handleSaveRecipe} className="space-y-6">
        <section className="rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            Recipe Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-title" className="block text-xs font-medium mb-1">
                Recipe Title *
              </label>
              <input
                id="rec-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Amma's Pepper Rasam"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              />
            </div>

            <div>
              <label htmlFor="rec-tamil" className="block text-xs font-medium mb-1">
                Tamil Title (Optional)
              </label>
              <input
                id="rec-tamil"
                type="text"
                value={tamilTitle}
                onChange={(e) => setTamilTitle(e.target.value)}
                placeholder="e.g. மிளகு ரசம்"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="rec-desc" className="block text-xs font-medium mb-1">
              Short Description *
            </label>
            <textarea
              id="rec-desc"
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What makes this dish comforting, aromatic, or memorable?"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="rec-cuisine" className="block text-xs font-medium mb-1">
                Cuisine
              </label>
              <input
                id="rec-cuisine"
                type="text"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              />
            </div>

            <div>
              <label htmlFor="rec-meal" className="block text-xs font-medium mb-1">
                Meal Type
              </label>
              <select
                id="rec-meal"
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealType)}
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              >
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
                <option value="Snacks">Snacks</option>
                <option value="Desserts">Desserts</option>
                <option value="Beverages">Beverages</option>
              </select>
            </div>

            <div>
              <label htmlFor="rec-diet" className="block text-xs font-medium mb-1">
                Dietary
              </label>
              <select
                id="rec-diet"
                value={dietaryType}
                onChange={(e) => setDietaryType(e.target.value as DietaryType)}
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              >
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Non-vegetarian">Non-vegetarian</option>
              </select>
            </div>

            <div>
              <label htmlFor="rec-diff" className="block text-xs font-medium mb-1">
                Difficulty
              </label>
              <select
                id="rec-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Traditional">Traditional</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="rec-prep" className="block text-xs font-medium mb-1">
                Prep (mins)
              </label>
              <input
                id="rec-prep"
                type="number"
                min={0}
                value={prepTime}
                onChange={(e) => setPrepTime(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="rec-cook" className="block text-xs font-medium mb-1">
                Cook (mins)
              </label>
              <input
                id="rec-cook"
                type="number"
                min={0}
                value={cookTime}
                onChange={(e) => setCookTime(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm font-mono-tabular"
              />
            </div>

            <div>
              <label htmlFor="rec-servings" className="block text-xs font-medium mb-1">
                Servings
              </label>
              <input
                id="rec-servings"
                type="number"
                min={1}
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm font-mono-tabular"
              />
            </div>
          </div>

          {/* 13 Kitchen Categories Selection */}
          <div className="space-y-2 pt-1">
            <span className="block text-xs font-medium">Kitchen Categories (select all that fit)</span>
            <div className="flex flex-wrap gap-1.5">
              {FOOD_CATEGORIES.map((cat) => {
                const active = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategoryTag(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#254735] text-[#FFFDF8]'
                        : 'bg-[#F7F3EA] dark:bg-[#121915] text-[#5A625B] dark:text-[#B0B8AF] border border-[#E3DDD0] dark:border-[#2C3A32]'
                    }`}
                  >
                    {translateCategory(cat)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 100% Free Dish Photograph Selector */}
        <section className="rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              {t('photoSectionTitle')}
            </h2>

            <div className="inline-flex rounded-lg p-1 bg-[#F7F3EA] dark:bg-[#121915] border border-[#E3DDD0] dark:border-[#2C3A32]">
              <button
                type="button"
                onClick={() => setPhotoSourceTab('studio')}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  photoSourceTab === 'studio' ? 'bg-[#254735] text-[#FFFDF8]' : 'text-[#5A625B]'
                }`}
              >
                {t('photoStudioBtn')}
              </button>
              <button
                type="button"
                onClick={() => setPhotoSourceTab('upload')}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  photoSourceTab === 'upload' ? 'bg-[#254735] text-[#FFFDF8]' : 'text-[#5A625B]'
                }`}
              >
                {t('photoUploadBtn')}
              </button>
              <button
                type="button"
                onClick={() => setPhotoSourceTab('url')}
                className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  photoSourceTab === 'url' ? 'bg-[#254735] text-[#FFFDF8]' : 'text-[#5A625B]'
                }`}
              >
                Image URL
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-4 aspect-[4/3] rounded-xl overflow-hidden border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#EFE9DC] dark:bg-[#222D27]">
              <SafeImage src={imageUrl} alt={title || 'Selected dish cover'} className="w-full h-full object-cover" />
            </div>

            <div className="md:col-span-8 space-y-3">
              {photoSourceTab === 'studio' && (
                <>
                  <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                    Best-matched photographs from our 26 local studio kitchen shots based on your title &amp; ingredients:
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-52 overflow-y-auto pr-1">
                    {matchedStudioPhotos.map((item) => {
                      const selected = imageUrl === item.url;
                      return (
                        <button
                          key={item.url}
                          type="button"
                          onClick={() => setImageUrl(item.url)}
                          title={item.label}
                          className={`group rounded-lg overflow-hidden border text-left cursor-pointer ${
                            selected
                              ? 'border-2 border-[#254735] dark:border-[#D9AC56] ring-2 ring-[#254735]/30'
                              : 'border-[#E3DDD0] dark:border-[#2C3A32]'
                          }`}
                        >
                          <div className="aspect-square overflow-hidden">
                            <SafeImage src={item.url} alt={item.label} className="w-full h-full object-cover" />
                          </div>
                          <p className="text-[10px] px-1.5 py-1 truncate font-medium">{item.label}</p>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {photoSourceTab === 'upload' && (
                <div className="space-y-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-xs font-semibold cursor-pointer">
                    <ImagePlus className="w-4 h-4" aria-hidden="true" />
                    <span>{photoUploading ? 'Uploading...' : 'Choose Dish Photo (JPEG, PNG, WebP · max 8MB)'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleDishPhotoUpload}
                      className="sr-only"
                    />
                  </label>
                  {photoError && <p className="text-xs text-[#C47752]">{photoError}</p>}
                  <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                    Uploaded photos are stored safely on the server with binary verification — zero external paid storage required.
                  </p>
                </div>
              )}

              {photoSourceTab === 'url' && (
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#5A625B]" aria-hidden="true" />
                    <input
                      type="url"
                      value={customUrlInput}
                      onChange={(e) => setCustomUrlInput(e.target.value)}
                      placeholder="https://example.com/my-dish.jpg"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (customUrlInput.trim()) setImageUrl(customUrlInput.trim());
                    }}
                    className="px-4 py-2 rounded-xl bg-[#254735] text-white text-xs font-semibold cursor-pointer"
                  >
                    Use Photo
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Ingredients & Steps Editor — Paired Side-by-Side with Handwritten Keepsake whenever present */}
        <div
          className={
            handwritingPreviewDataUrl || sourceHandwritingImage
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
              : 'space-y-6'
          }
        >
          {(handwritingPreviewDataUrl || sourceHandwritingImage) && (
            <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-2xl border border-[#C47752]/40 bg-[#FFFDF8] dark:bg-[#1A231E] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold inline-flex items-center gap-1.5 text-[#183426] dark:text-[#F4EFE4]">
                  <FileImage className="w-3.5 h-3.5 text-[#C47752]" aria-hidden="true" />
                  Handwritten Card Reference
                </span>
                <button
                  type="button"
                  onClick={() => setRefZoomed((z) => !z)}
                  className="inline-flex items-center gap-1 text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
                >
                  {refZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                  {refZoomed ? 'Fit' : 'Zoom'}
                </button>
              </div>
              <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] overflow-auto max-h-[520px]">
                <img
                  src={handwritingPreviewDataUrl || sourceHandwritingImage}
                  alt="Original handwritten recipe keepsake reference"
                  className={`w-full transition-transform duration-200 ${
                    refZoomed ? 'scale-150 origin-top-left' : 'object-contain max-h-[500px]'
                  }`}
                />
              </div>
              <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">
                Compare your handwritten note directly beside the ingredients and steps below. This keepsake stays attached when you save.
              </p>
            </aside>
          )}

          <div className={handwritingPreviewDataUrl || sourceHandwritingImage ? 'lg:col-span-7 space-y-6' : 'space-y-6'}>
            {/* Ingredients Builder */}
            <section className="rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                  Ingredients
                </h2>
            <button
              type="button"
              onClick={() =>
                setIngredients((prev) => [...prev, { name: '', quantity: '', unit: '', category: 'Other' }])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#254735] dark:text-[#D9AC56] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Ingredient
            </button>
          </div>

          <div className="space-y-2.5">
            {ingredients.map((ing, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-2 ${
                  ing.uncertain ? 'border border-amber-500/70 bg-amber-500/10' : ''
                }`}
              >
                <div className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    aria-label={`Ingredient ${idx + 1} name`}
                    value={ing.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setIngredients((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: val, uncertain: false } : item))
                      );
                    }}
                    placeholder="Ingredient (e.g. Toor Dal)"
                    className="col-span-6 sm:col-span-5 px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
                  />
                  <input
                    type="text"
                    aria-label={`Ingredient ${idx + 1} quantity`}
                    value={ing.quantity}
                    onChange={(e) => {
                      const val = e.target.value;
                      setIngredients((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, quantity: val, uncertain: false } : item))
                      );
                    }}
                    placeholder="Qty (e.g. 1/2)"
                    className="col-span-3 sm:col-span-3 px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm font-mono-tabular"
                  />
                  <input
                    type="text"
                    aria-label={`Ingredient ${idx + 1} unit`}
                    value={ing.unit}
                    onChange={(e) => {
                      const val = e.target.value;
                      setIngredients((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, unit: val, uncertain: false } : item))
                      );
                    }}
                    placeholder="Unit (cup, tsp)"
                    className="col-span-2 sm:col-span-3 px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                    }
                    aria-label={`Remove ingredient ${idx + 1}`}
                    className="col-span-1 flex justify-center text-[#5A625B] hover:text-[#C47752] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                {ing.uncertain && (
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    Uncertain handwriting: {ing.uncertainReason || 'Verify measurement against photo'}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Steps Builder */}
        <section className="rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
              Preparation Steps
            </h2>
            <button
              type="button"
              onClick={() =>
                setSteps((prev) => [
                  ...prev,
                  { stepNumber: prev.length + 1, instruction: '', durationMinutes: 5, tip: '' },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#254735] dark:text-[#D9AC56] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Step
            </button>
          </div>

          <div className="space-y-3">
            {steps.map((st, idx) => (
              <div
                key={idx}
                className={`rounded-xl border p-3.5 space-y-2 ${
                  st.uncertain
                    ? 'border-amber-500/70 bg-amber-500/10'
                    : 'border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-[#C47752]">
                    Step {idx + 1} {st.uncertain ? '· Verify Handwriting' : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    <label htmlFor={`step-min-${idx}`} className="text-xs text-[#5A625B]">
                      Timer (mins):
                    </label>
                    <input
                      id={`step-min-${idx}`}
                      type="number"
                      min={0}
                      value={st.durationMinutes}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSteps((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, durationMinutes: val } : item))
                        );
                      }}
                      className="w-16 px-2 py-1 text-xs rounded border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] font-mono-tabular"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSteps((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                      }
                      aria-label={`Remove step ${idx + 1}`}
                      className="text-[#5A625B] hover:text-[#C47752] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  aria-label={`Step ${idx + 1} instruction`}
                  value={st.instruction}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSteps((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, instruction: val, uncertain: false } : item))
                    );
                  }}
                  placeholder="Describe this cooking step clearly..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-sm"
                />
              </div>
            ))}
          </div>
        </section>
          </div>
        </div>

        {/* Family Memory Fields & Visibility */}
        <section className="rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            Family Memory &amp; Cookbook Settings
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="mem-taught" className="block text-xs font-medium mb-1">
                Who taught you this recipe?
              </label>
              <input
                id="mem-taught"
                type="text"
                value={taughtBy}
                onChange={(e) => setTaughtBy(e.target.value)}
                placeholder="e.g. Amma, Paati"
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              />
            </div>

            <div>
              <label htmlFor="mem-owner" className="block text-xs font-medium mb-1">
                Whose recipe is it?
              </label>
              <input
                id="mem-owner"
                type="text"
                value={recipeOwner}
                onChange={(e) => setRecipeOwner(e.target.value)}
                placeholder="e.g. Grandmother's Notebook"
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              />
            </div>

            <div>
              <label htmlFor="mem-occasion" className="block text-xs font-medium mb-1">
                Associated occasion
              </label>
              <input
                id="mem-occasion"
                type="text"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                placeholder="e.g. Pongal, Sunday Lunch"
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mem-story" className="block text-xs font-medium mb-1">
              What memory does it bring back?
            </label>
            <textarea
              id="mem-story"
              rows={2}
              value={familyMemory}
              onChange={(e) => setFamilyMemory(e.target.value)}
              placeholder="Write down the memory or why this dish is special to your family..."
              className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
            />
          </div>

          <div>
            <label htmlFor="mem-note" className="block text-xs font-medium mb-1">
              Special kitchen note / secret
            </label>
            <input
              id="mem-note"
              type="text"
              value={specialNote}
              onChange={(e) => setSpecialNote(e.target.value)}
              placeholder="e.g. Use small shallots instead of large onions"
              className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <span className="block text-xs font-medium mb-1.5">Visibility</span>
              <div className="inline-flex rounded-lg p-1 bg-[#F7F3EA] dark:bg-[#121915] border border-[#E3DDD0] dark:border-[#2C3A32]">
                <button
                  type="button"
                  onClick={() => setIsPublic(true)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                    isPublic ? 'bg-[#254735] text-white' : 'text-[#5A625B]'
                  }`}
                >
                  Public Community
                </button>
                <button
                  type="button"
                  onClick={() => setIsPublic(false)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                    !isPublic ? 'bg-[#C47752] text-white' : 'text-[#5A625B]'
                  }`}
                >
                  Private Only
                </button>
              </div>
            </div>

            {userCookbooks.length > 0 && !editingRecipe && (
              <div>
                <label htmlFor="save-to-cb" className="block text-xs font-medium mb-1.5">
                  Add to Cookbook (Optional)
                </label>
                <select
                  id="save-to-cb"
                  value={cookbookId}
                  onChange={(e) => setCookbookId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
                >
                  <option value="">None (Save to My Recipes)</option>
                  {userCookbooks.map((cb) => (
                    <option key={cb.id} value={cb.id}>
                      {cb.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </section>

        {hasHandwritingDraft && (
          <label className="flex items-start gap-2.5 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-xs text-[#252A26] dark:text-[#F4EFE4] cursor-pointer">
            <input
              type="checkbox"
              checked={handwritingConfirmed}
              onChange={(e) => setHandwritingConfirmed(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>Required Approval:</strong> I have compared the extracted ingredients, quantities, and steps against the handwritten recipe photo and confirm they are accurate.
            </span>
          </label>
        )}

        {submitError && (
          <p className="text-sm text-[#C47752] bg-[#C47752]/10 rounded-xl px-4 py-3">{submitError}</p>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] text-sm font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] dark:bg-[#3E7356] text-[#FFFDF8] text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving Recipe...' : editingRecipe ? 'Save Changes' : 'Save Recipe'}
          </button>
        </div>
      </form>
    </div>
  );
}
