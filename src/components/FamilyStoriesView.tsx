import { BookHeart, ImagePlus, Plus, Sparkles, X } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { useLanguage } from '../i18n/translations';
import { api, ApiError } from '../services/api';
import type { FamilyStory, Recipe, User } from '../types';
import { SafeImage } from './SafeImage';

interface FamilyStoriesViewProps {
  stories: FamilyStory[];
  recipes: Recipe[];
  currentUser: User | null;
  onStoryAdded: (story: FamilyStory) => void;
  onSelectRecipeId: (recipeId: number) => void;
  onRequireAuth: () => void;
}

export function FamilyStoriesView({
  stories,
  recipes,
  currentUser,
  onStoryAdded,
  onSelectRecipeId,
  onRequireAuth,
}: FamilyStoriesViewProps) {
  const { t } = useLanguage();
  const [occasionFilter, setOccasionFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [familyMember, setFamilyMember] = useState('');
  const [occasion, setOccasion] = useState('');
  const [region, setRegion] = useState('');
  const [recipeId, setRecipeId] = useState('');
  const [imageUrl, setImageUrl] = useState('/src/assets/images/story_family_kitchen_1795270947475.jpg');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [storyText, setStoryText] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [refining, setRefining] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const occasions = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const s of stories) {
      if (s.occasion) set.add(s.occasion);
    }
    return Array.from(set);
  }, [stories]);

  const filteredStories = useMemo(() => {
    if (occasionFilter === 'All') return stories;
    return stories.filter((s) => s.occasion.toLowerCase() === occasionFilter.toLowerCase());
  }, [stories, occasionFilter]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please choose a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Photo size must be under 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setUploadingPhoto(true);
      setError(null);
      try {
        const up = await api.uploadImage(String(reader.result || ''));
        setImageUrl(up.url);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to upload photo.');
      } finally {
        setUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRefineStory = async () => {
    if (storyText.trim().length < 15) {
      setError('Write a brief memory first before asking free-tier Gemini to gently polish the wording.');
      return;
    }
    setRefining(true);
    setError(null);
    try {
      const selectedDish = recipes.find((r) => String(r.id) === recipeId)?.title || '';
      const res = await api.aiRefineStory({
        draftStory: storyText.trim(),
        familyMember,
        occasion,
        dishName: selectedDish,
      });
      setStoryText(res.refinedStory);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'AI refinement is unavailable right now. Your words are preserved as typed.');
    } finally {
      setRefining(false);
    }
  };

  const handleSaveStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api.createStory({
        title: title.trim(),
        storyText: storyText.trim(),
        familyMember: familyMember.trim(),
        occasion: occasion.trim(),
        region: region.trim(),
        imageUrl,
        recipeId: recipeId ? Number(recipeId) : null,
        isPublic,
      });
      onStoryAdded(res.story);
      setTitle('');
      setFamilyMember('');
      setOccasion('');
      setRegion('');
      setRecipeId('');
      setImageUrl('/src/assets/images/story_family_kitchen_1795270947475.jpg');
      setStoryText('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save family story.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-10">
      {/* Warm Nostalgic Editorial Header */}
      <div className="animate-enter rounded-2xl border border-[#C47752]/30 bg-gradient-to-br from-[#FFFDF8] via-[#F7F3EA] to-[#EFE4D0] dark:from-[#1A231E] dark:via-[#17201B] dark:to-[#121915] p-6 sm:p-10 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <p
            className="animate-enter text-xs font-semibold text-[#C47752] dark:text-[#D9AC56]"
            style={{ '--enter-delay': '60ms' } as CSSProperties}
          >
            Heirloom Keepsakes · அம்மாவின் நினைவுகள்
          </p>
          <h1
            className="animate-enter font-display text-3xl sm:text-5xl font-semibold text-[#183426] dark:text-[#F4EFE4] [text-wrap:balance]"
            style={{ '--enter-delay': '120ms' } as CSSProperties}
          >
            {t('memoriesTitle')}
          </h1>
          <p
            className="animate-enter text-sm sm:text-base text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed"
            style={{ '--enter-delay': '180ms' } as CSSProperties}
          >
            {t('memoriesSubtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!currentUser) {
              onRequireAuth();
              return;
            }
            setShowForm(true);
          }}
          style={{ '--enter-delay': '200ms' } as CSSProperties}
          className="animate-enter inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t('preserveMemory')}
        </button>
      </div>

      {/* Filter by Occasion */}
      <div className="animate-enter flex flex-wrap gap-2" style={{ '--enter-delay': '160ms' } as CSSProperties}>
        {occasions.map((occ) => (
          <button
            key={occ}
            type="button"
            onClick={() => setOccasionFilter(occ)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
              occasionFilter === occ
                ? 'bg-[#C47752] text-[#FFFDF8]'
                : 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#5A625B] dark:text-[#B0B8AF] border border-[#E3DDD0] dark:border-[#2C3A32]'
            }`}
          >
            {occ}
          </button>
        ))}
      </div>

      {/* Heirloom Memory Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {filteredStories.map((story, idx) => (
          <article
            key={story.id}
            style={{ '--enter-delay': `${Math.min(idx, 6) * 65}ms` } as CSSProperties}
            className="animate-enter-media rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] overflow-hidden flex flex-col shadow-xs"
          >
            <div className="aspect-[16/10] overflow-hidden">
              <SafeImage
                src={story.imageUrl}
                alt={story.title}
                fallbackTitle={story.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#C47752] dark:text-[#D9AC56] font-medium">
                  <span>{story.familyMember}</span>
                  <span aria-hidden="true">·</span>
                  <span>{story.occasion}</span>
                  {story.region && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{story.region}</span>
                    </>
                  )}
                </div>

                <h2 className="font-display text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                  {story.title}
                </h2>

                <blockquote className="border-l-2 border-[#D9AC56] pl-4 font-display italic text-sm sm:text-base text-[#252A26] dark:text-[#F4EFE4]/90 leading-relaxed">
                  {story.storyText}
                </blockquote>
              </div>

              <div className="pt-4 border-t border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-between text-xs">
                <span className="text-[#5A625B] dark:text-[#B0B8AF]">Preserved by {story.authorName}</span>
                {story.recipeId && (
                  <button
                    type="button"
                    onClick={() => onSelectRecipeId(story.recipeId!)}
                    className="font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
                  >
                    Cook {story.recipeTitle || 'Related Dish'} →
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Add Story Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveStory}
            className="w-full max-w-xl rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookHeart className="w-5 h-5 text-[#C47752]" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold">{t('preserveMemory')}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close"
                className="p-1.5 text-[#5A625B] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label htmlFor="st-title" className="block text-xs font-medium mb-1">
                Memory Title *
              </label>
              <input
                id="st-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sunday Dosas on Grandma's Iron Tawa"
                className="w-full px-3.5 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="st-member" className="block text-xs font-medium mb-1">
                  Family Member
                </label>
                <input
                  id="st-member"
                  type="text"
                  value={familyMember}
                  onChange={(e) => setFamilyMember(e.target.value)}
                  placeholder="e.g. Paati"
                  className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
                />
              </div>
              <div>
                <label htmlFor="st-occasion" className="block text-xs font-medium mb-1">
                  Festival / Occasion
                </label>
                <input
                  id="st-occasion"
                  type="text"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  placeholder="e.g. Pongal"
                  className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
                />
              </div>
              <div>
                <label htmlFor="st-region" className="block text-xs font-medium mb-1">
                  Region
                </label>
                <input
                  id="st-region"
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="e.g. Thanjavur"
                  className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
                />
              </div>
            </div>

            {/* Family Keepsake Photo Upload */}
            <div className="flex flex-wrap items-center gap-3">
              <SafeImage src={imageUrl} alt="Memory preview" className="w-16 h-12 rounded-lg object-cover border border-[#E3DDD0]" />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-xs font-medium cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#C47752]" aria-hidden="true" />
                <span>{uploadingPhoto ? 'Uploading...' : 'Upload Family Photo (Optional)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div>
              <label htmlFor="st-recipe" className="block text-xs font-medium mb-1">
                Linked Dish (Optional)
              </label>
              <select
                id="st-recipe"
                value={recipeId}
                onChange={(e) => setRecipeId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              >
                <option value="">None</option>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="st-body" className="block text-xs font-medium">
                  Your Family Memory *
                </label>
                <button
                  type="button"
                  onClick={handleRefineStory}
                  disabled={refining}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {refining ? 'Polishing...' : 'Gently Polish with Free AI'}
                </button>
              </div>
              <textarea
                id="st-body"
                rows={4}
                required
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                placeholder="Write down the sights, sounds, ingredients, or childhood moments behind this dish..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
              Share this memory with the Amma&apos;s Kitchen community
            </label>

            {error && <p className="text-xs text-[#C47752]">{error}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl border border-[#E3DDD0] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#254735] text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Memory'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
