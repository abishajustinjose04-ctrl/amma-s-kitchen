import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChefHat,
  Edit3,
  Heart,
  ImagePlus,
  LogOut,
  MapPin,
  Plus,
  UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useLanguage } from '../i18n/translations';
import { api, ApiError, setAuthToken } from '../services/api';
import { FOOD_CATEGORIES, type Cookbook, type CookingActivityItem, type Recipe, type User } from '../types';
import { RecipeCard } from './RecipeCard';
import { SafeImage } from './SafeImage';

interface ProfileViewProps {
  currentUser: User | null;
  allRecipes?: Recipe[];
  onProfileUpdated: (user: User) => void;
  onLoggedOut: () => void;
  onOpenAuth: () => void;
  onSelectRecipe: (recipe: Recipe) => void;
  onAddRecipe: () => void;
  onToggleFavourite: (recipeId: number, e: React.MouseEvent) => void;
  onToggleSave: (recipeId: number, e: React.MouseEvent) => void;
  onNotify: (msg: string) => void;
}

const DIET_OPTIONS = ['Vegetarian', 'Vegan', 'Non-vegetarian', 'Gluten-free', 'Low-oil / Healthy'];
const CUISINE_OPTIONS = ['South Indian', 'North Indian', 'Chinese', 'Italian', 'Continental', 'Traditional'];

export function ProfileView({
  currentUser,
  allRecipes = [],
  onProfileUpdated,
  onLoggedOut,
  onOpenAuth,
  onSelectRecipe,
  onAddRecipe,
  onToggleFavourite,
  onToggleSave,
  onNotify,
}: ProfileViewProps) {
  const { language, setLanguage, t, translateCategory } = useLanguage();
  const [activeTab, setActiveTab] = useState<'created' | 'saved' | 'favourites' | 'cookbooks' | 'activity'>('created');
  const [selectedCookbookId, setSelectedCookbookId] = useState<number | null>(null);

  const [created, setCreated] = useState<Recipe[]>([]);
  const [saved, setSaved] = useState<Recipe[]>([]);
  const [favourites, setFavourites] = useState<Recipe[]>([]);
  const [cookbooks, setCookbooks] = useState<Cookbook[]>([]);
  const [activity, setActivity] = useState<CookingActivityItem[]>([]);
  const [loading, setLoading] = useState(false);

  const recipeLookup = useMemo(() => {
    const map = new Map<number, Recipe>();
    for (const r of [...allRecipes, ...created, ...saved, ...favourites]) {
      if (!map.has(r.id)) map.set(r.id, r);
    }
    return map;
  }, [allRecipes, created, saved, favourites]);

  const selectedCookbook = useMemo(
    () => cookbooks.find((cb) => cb.id === selectedCookbookId) || null,
    [cookbooks, selectedCookbookId]
  );

  const selectedCookbookRecipes = useMemo(() => {
    if (!selectedCookbook) return [];
    return (selectedCookbook.recipeIds || [])
      .map((id) => recipeLookup.get(id))
      .filter((r): r is Recipe => Boolean(r));
  }, [selectedCookbook, recipeLookup]);

  // Edit profile state
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(currentUser?.name || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [location, setLocation] = useState(currentUser?.location || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [favCuisines, setFavCuisines] = useState<string[]>(currentUser?.favoriteCuisines || []);
  const [dietPrefs, setDietPrefs] = useState<string[]>(currentUser?.dietaryPreferences || []);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setName(currentUser.name);
    setBio(currentUser.bio);
    setLocation(currentUser.location);
    setAvatarUrl(currentUser.avatarUrl);
    setFavCuisines(currentUser.favoriteCuisines || []);
    setDietPrefs(currentUser.dietaryPreferences || []);

    let active = true;
    setLoading(true);
    api
      .getMyActivity()
      .then((res) => {
        if (!active) return;
        setCreated(res.created);
        setSaved(res.saved);
        setFavourites(res.favourites);
        setCookbooks(res.cookbooks);
        setActivity(res.cookingActivity);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="animate-enter max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <ChefHat className="w-10 h-10 mx-auto text-[#C47752]" aria-hidden="true" />
        <h1 className="font-display text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
          {t('profileTitle')}
        </h1>
        <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF]">
          Sign in to personalise your kitchen profile, track recipes you have cooked, and organise your saved collections.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 rounded-xl bg-[#254735] text-[#FFFDF8] text-sm font-semibold cursor-pointer"
        >
          {t('navSignIn')}
        </button>
      </div>
    );
  }

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      onNotify('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      onNotify('Profile photo must be under 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setUploadingAvatar(true);
      try {
        const up = await api.uploadImage(String(reader.result || ''));
        setAvatarUrl(up.url);
        const res = await api.updateProfile({
          name: name.trim() || currentUser.name,
          bio,
          location,
          avatarUrl: up.url,
          favoriteCuisines: favCuisines,
          dietaryPreferences: dietPrefs,
          preferredLanguage: language,
        });
        onProfileUpdated(res.user);
        onNotify('Profile photo updated.');
      } catch (err) {
        onNotify(err instanceof ApiError ? err.message : 'Unable to upload avatar.');
      } finally {
        setUploadingAvatar(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        location: location.trim(),
        avatarUrl,
        favoriteCuisines: favCuisines,
        dietaryPreferences: dietPrefs,
        preferredLanguage: language,
      });
      onProfileUpdated(res.user);
      setEditing(false);
      onNotify('Kitchen profile saved.');
    } catch (err) {
      onNotify(err instanceof ApiError ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setAuthToken(null);
    onLoggedOut();
  };

  const toggleArr = (arr: string[], val: string, setter: (next: string[]) => void) => {
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-8">
      {/* Header Card */}
      <section className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative">
              <SafeImage
                src={avatarUrl || currentUser.avatarUrl}
                alt={currentUser.name}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-[#E3DDD0] dark:border-[#2C3A32]"
              />
              <label
                title={t('uploadAvatar')}
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#254735] hover:bg-[#183426] text-white flex items-center justify-center shadow-md cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarUpload}
                  aria-label={t('uploadAvatar')}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#C47752] dark:text-[#D48763]">{t('profileTitle')}</p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
                {currentUser.name}
              </h1>
              {currentUser.location && (
                <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {currentUser.location}
                </p>
              )}
              <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] max-w-xl leading-relaxed">
                {currentUser.bio}
              </p>

              {((currentUser.favoriteCuisines && currentUser.favoriteCuisines.length > 0) ||
                (currentUser.dietaryPreferences && currentUser.dietaryPreferences.length > 0)) && (
                <div className="flex flex-wrap gap-2 pt-1 text-xs text-[#254735] dark:text-[#D9AC56]">
                  {currentUser.favoriteCuisines?.map((c) => (
                    <span key={c} className="px-2.5 py-0.5 rounded-md bg-[#F7F3EA] dark:bg-[#121915] border border-[#E3DDD0] dark:border-[#2C3A32]">
                      {translateCategory(c)}
                    </span>
                  ))}
                  {currentUser.dietaryPreferences?.map((d) => (
                    <span key={d} className="px-2.5 py-0.5 rounded-md bg-[#C47752]/10 text-[#9B4E2B] dark:text-[#E59B78]">
                      {d}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] text-xs font-medium cursor-pointer hover:border-[#254735]"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              {editing ? 'Cancel' : t('editProfile')}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C47752]/40 text-xs font-medium text-[#C47752] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              {t('signOut')}
            </button>
          </div>
        </div>

        {uploadingAvatar && <p className="text-xs text-[#254735] dark:text-[#D9AC56]">Uploading profile photo...</p>}

        {/* Quick Kitchen Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-[#E3DDD0] dark:border-[#2C3A32]">
          <div className="animate-enter rounded-xl bg-[#F7F3EA] dark:bg-[#121915] p-3" style={{ '--enter-delay': '60ms' } as CSSProperties}>
            <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">{t('tabCreated')}</p>
            <p className="font-mono-tabular text-xl font-semibold mt-0.5">{created.length}</p>
          </div>
          <div className="animate-enter rounded-xl bg-[#F7F3EA] dark:bg-[#121915] p-3" style={{ '--enter-delay': '110ms' } as CSSProperties}>
            <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">{t('tabSaved')}</p>
            <p className="font-mono-tabular text-xl font-semibold mt-0.5">{saved.length}</p>
          </div>
          <div className="animate-enter rounded-xl bg-[#F7F3EA] dark:bg-[#121915] p-3" style={{ '--enter-delay': '160ms' } as CSSProperties}>
            <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">{t('tabFavourites')}</p>
            <p className="font-mono-tabular text-xl font-semibold mt-0.5">{favourites.length}</p>
          </div>
          <div className="animate-enter rounded-xl bg-[#F7F3EA] dark:bg-[#121915] p-3" style={{ '--enter-delay': '210ms' } as CSSProperties}>
            <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">{t('tabCookbooks')}</p>
            <p className="font-mono-tabular text-xl font-semibold mt-0.5">{cookbooks.length}</p>
          </div>
          <div className="animate-enter rounded-xl bg-[#F7F3EA] dark:bg-[#121915] p-3" style={{ '--enter-delay': '260ms' } as CSSProperties}>
            <p className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">{t('tabActivity')}</p>
            <p className="font-mono-tabular text-xl font-semibold mt-0.5">{activity.length}</p>
          </div>
        </div>

        {/* Interactive Edit Profile Form */}
        {editing && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pv-name" className="block text-xs font-medium mb-1">
                  Display Name
                </label>
                <input
                  id="pv-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-sm"
                />
              </div>

              <div>
                <label htmlFor="pv-loc" className="block text-xs font-medium mb-1">
                  City / Kitchen Location
                </label>
                <input
                  id="pv-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pv-bio" className="block text-xs font-medium mb-1">
                Kitchen Bio
              </label>
              <textarea
                id="pv-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-sm"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium">{t('favCuisinesLabel')}</span>
              <div className="flex flex-wrap gap-1.5">
                {CUISINE_OPTIONS.concat(
                  FOOD_CATEGORIES.filter((c) => !CUISINE_OPTIONS.includes(c)).slice(0, 3)
                ).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleArr(favCuisines, c, setFavCuisines)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                      favCuisines.includes(c)
                        ? 'bg-[#254735] text-white'
                        : 'bg-[#FFFDF8] dark:bg-[#1A231E] border border-[#E3DDD0] dark:border-[#2C3A32]'
                    }`}
                  >
                    {translateCategory(c)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium">{t('dietPrefsLabel')}</span>
              <div className="flex flex-wrap gap-1.5">
                {DIET_OPTIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleArr(dietPrefs, d, setDietPrefs)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                      dietPrefs.includes(d)
                        ? 'bg-[#C47752] text-white'
                        : 'bg-[#FFFDF8] dark:bg-[#1A231E] border border-[#E3DDD0] dark:border-[#2C3A32]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-2 text-xs">
                <span>Preferred Language:</span>
                <button
                  type="button"
                  onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
                  className="px-3 py-1 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] font-semibold cursor-pointer"
                >
                  {language === 'en' ? 'English' : 'தமிழ் (Tamil)'}
                </button>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#254735] hover:bg-[#183426] text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : t('saveProfile')}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Profile Tabs */}
      <div
        className="animate-enter flex flex-wrap items-center justify-between gap-4"
        style={{ '--enter-delay': '140ms' } as CSSProperties}
      >
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#EFE9DC] dark:bg-[#222D27]">
          {[
            { id: 'created' as const, label: `${t('tabCreated')} (${created.length})`, icon: UtensilsCrossed },
            { id: 'saved' as const, label: `${t('tabSaved')} (${saved.length})`, icon: Bookmark },
            { id: 'favourites' as const, label: `${t('tabFavourites')} (${favourites.length})`, icon: Heart },
            { id: 'cookbooks' as const, label: `${t('tabCookbooks')} (${cookbooks.length})`, icon: BookOpen },
            { id: 'activity' as const, label: `${t('tabActivity')} (${activity.length})`, icon: ChefHat },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedCookbookId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#FFFDF8] dark:bg-[#1A231E] text-[#183426] dark:text-[#F4EFE4] shadow-xs'
                    : 'text-[#5A625B] dark:text-[#B0B8AF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onAddRecipe}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#254735] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t('navAddRecipe')}
        </button>
      </div>

      {/* Tab Content */}
      {loading ? (
        <p className="text-sm text-[#5A625B]">Loading your kitchen records...</p>
      ) : activeTab === 'created' ? (
        created.length === 0 ? (
          <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-3">
            <p className="font-display text-xl font-semibold">No recipes created yet</p>
            <p className="text-sm text-[#5A625B]">Add your first dish by voice, text, or handwritten note.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {created.map((r, idx) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                onSelect={onSelectRecipe}
                onToggleFavourite={onToggleFavourite}
                onToggleSave={onToggleSave}
                className="animate-enter"
                style={{ '--enter-delay': `${Math.min(idx, 9) * 45}ms` } as CSSProperties}
              />
            ))}
          </div>
        )
      ) : activeTab === 'saved' ? (
        saved.length === 0 ? (
          <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-2">
            <p className="font-display text-xl font-semibold">No saved recipes yet</p>
            <p className="text-sm text-[#5A625B]">Tap the bookmark icon on any recipe card to save it here for quick cooking.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {saved.map((r, idx) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                onSelect={onSelectRecipe}
                onToggleFavourite={onToggleFavourite}
                onToggleSave={onToggleSave}
                className="animate-enter"
                style={{ '--enter-delay': `${Math.min(idx, 9) * 45}ms` } as CSSProperties}
              />
            ))}
          </div>
        )
      ) : activeTab === 'favourites' ? (
        favourites.length === 0 ? (
          <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-2">
            <p className="font-display text-xl font-semibold">No favourite recipes yet</p>
            <p className="text-sm text-[#5A625B]">Heart the dishes you love most to keep them close.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {favourites.map((r, idx) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                onSelect={onSelectRecipe}
                onToggleFavourite={onToggleFavourite}
                onToggleSave={onToggleSave}
                className="animate-enter"
                style={{ '--enter-delay': `${Math.min(idx, 9) * 45}ms` } as CSSProperties}
              />
            ))}
          </div>
        )
      ) : activeTab === 'cookbooks' ? (
        selectedCookbook ? (
          <div className="space-y-5">
            <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedCookbookId(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Back to Cookbooks
                </button>
                <h2 className="font-display text-2xl font-semibold mt-1">{selectedCookbook.title}</h2>
                {selectedCookbook.description && (
                  <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] mt-0.5">{selectedCookbook.description}</p>
                )}
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-[#C47752]">
                {selectedCookbookRecipes.length} recipes
              </span>
            </div>

            {selectedCookbookRecipes.length === 0 ? (
              <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center text-sm text-[#5A625B]">
                No recipes in this cookbook yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {selectedCookbookRecipes.map((r, idx) => (
                  <RecipeCard
                    key={r.id}
                    recipe={r}
                    onSelect={onSelectRecipe}
                    onToggleFavourite={onToggleFavourite}
                    onToggleSave={onToggleSave}
                    className="animate-enter"
                    style={{ '--enter-delay': `${Math.min(idx, 9) * 45}ms` } as CSSProperties}
                  />
                ))}
              </div>
            )}
          </div>
        ) : cookbooks.length === 0 ? (
          <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-2">
            <p className="font-display text-xl font-semibold">No personal cookbooks yet</p>
            <p className="text-sm text-[#5A625B]">Visit My Cookbook to organise dishes into themed collections.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {cookbooks.map((cb, idx) => (
              <button
                key={cb.id}
                type="button"
                onClick={() => setSelectedCookbookId(cb.id)}
                style={{ '--enter-delay': `${Math.min(idx, 9) * 50}ms` } as CSSProperties}
                className="animate-enter group text-left rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] overflow-hidden hover:border-[#254735] dark:hover:border-[#D9AC56] transition-all cursor-pointer"
              >
                <div className="aspect-[16/10] overflow-hidden">
                  <SafeImage
                    src={cb.coverImage}
                    alt={cb.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-xs text-[#C47752] font-mono-tabular">{cb.recipeCount} recipes</p>
                  <h3 className="font-display text-lg font-semibold group-hover:text-[#254735] dark:group-hover:text-[#D9AC56]">
                    {cb.title}
                  </h3>
                  <p className="text-xs text-[#5A625B] line-clamp-2">{cb.description}</p>
                </div>
              </button>
            ))}
          </div>
        )
      ) : activity.length === 0 ? (
        <div className="animate-enter rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-10 text-center space-y-2">
          <p className="font-display text-xl font-semibold">No cooking check-ins yet</p>
          <p className="text-sm text-[#5A625B]">Tap &ldquo;{t('iMadeThis')}&rdquo; on any recipe page after cooking a meal.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activity.map((item, idx) => {
            const linkedRecipe = recipeLookup.get(item.recipeId);
            return (
              <button
                key={item.id}
                type="button"
                disabled={!linkedRecipe}
                onClick={() => linkedRecipe && onSelectRecipe(linkedRecipe)}
                style={{ '--enter-delay': `${Math.min(idx, 9) * 45}ms` } as CSSProperties}
                className="animate-enter text-left rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-4 flex items-center gap-4 hover:border-[#254735] dark:hover:border-[#D9AC56] transition-colors cursor-pointer disabled:cursor-default"
              >
                <SafeImage src={item.recipeImage} alt={item.recipeTitle} className="w-16 h-16 rounded-lg object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-[#C47752] font-medium">
                    Cooked · {new Date(item.cookedAt).toLocaleDateString()}
                  </p>
                  <p className="font-display text-base font-semibold truncate">{item.recipeTitle}</p>
                  {item.note && <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] truncate mt-0.5">{item.note}</p>}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
