import { LogOut, MapPin, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, setAuthToken } from '../services/api';
import type { Cookbook, Recipe, User } from '../types';
import { SafeImage } from './SafeImage';

interface ProfileModalProps {
  userId: number | null;
  currentUser: User | null;
  onClose: () => void;
  onProfileUpdated: (user: User) => void;
  onLoggedOut: () => void;
  onSelectRecipe: (recipe: Recipe) => void;
}

export function ProfileModal({
  userId,
  currentUser,
  onClose,
  onProfileUpdated,
  onLoggedOut,
  onSelectRecipe,
}: ProfileModalProps) {
  const [profile, setProfile] = useState<User | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [cookbooks, setCookbooks] = useState<Cookbook[]>([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);

  const isOwnProfile = Boolean(currentUser && userId === currentUser.id);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setLoading(true);
    api
      .getUserProfile(userId)
      .then((res) => {
        if (!active) return;
        setProfile(res.profile);
        setRecipes(res.recipes);
        setCookbooks(res.cookbooks);
        setName(res.profile.name);
        setBio(res.profile.bio);
        setLocation(res.profile.location);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  if (!userId) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({ name, bio, location });
      setProfile(res.user);
      onProfileUpdated(res.user);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setAuthToken(null);
    onLoggedOut();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Cook Profile"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] shadow-xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            {isOwnProfile ? 'My Kitchen Profile' : 'Community Cook Profile'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="p-1.5 rounded-lg text-[#5A625B] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {loading || !profile ? (
            <p className="text-sm text-[#5A625B]">Loading profile...</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <SafeImage
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-16 h-16 rounded-full object-cover border border-[#E3DDD0] dark:border-[#2C3A32]"
                  />
                  <div>
                    <h3 className="font-display text-2xl font-semibold">{profile.name}</h3>
                    {profile.location && (
                      <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] inline-flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        {profile.location}
                      </p>
                    )}
                    <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] mt-2 max-w-md">{profile.bio}</p>
                  </div>
                </div>

                {isOwnProfile && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing((v) => !v)}
                      className="px-3 py-1.5 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] text-xs font-medium cursor-pointer"
                    >
                      {editing ? 'Cancel' : 'Edit Profile'}
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C47752]/40 text-xs font-medium text-[#C47752] cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>

              {editing && (
                <form
                  onSubmit={handleSaveProfile}
                  className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-4 space-y-3"
                >
                  <div>
                    <label htmlFor="prof-name" className="block text-xs font-medium mb-1">
                      Name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-loc" className="block text-xs font-medium mb-1">
                      Location
                    </label>
                    <input
                      id="prof-loc"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-bio" className="block text-xs font-medium mb-1">
                      Kitchen Bio
                    </label>
                    <textarea
                      id="prof-bio"
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-[#254735] text-white text-xs font-semibold cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              )}

              <div className="space-y-3 pt-2 border-t border-[#E3DDD0] dark:border-[#2C3A32]">
                <h4 className="font-display text-lg font-semibold">
                  Published Recipes ({recipes.length})
                </h4>
                {recipes.length === 0 ? (
                  <p className="text-xs text-[#5A625B]">No recipes published yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {recipes.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          onSelectRecipe(r);
                          onClose();
                        }}
                        className="text-left rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-3 flex items-center gap-3 hover:border-[#254735] cursor-pointer"
                      >
                        <SafeImage src={r.imageUrl} alt={r.title} className="w-14 h-14 rounded-lg object-cover shrink-0" />
                        <div className="min-w-0">
                          <p className="font-display font-semibold text-sm truncate">{r.title}</p>
                          <p className="text-xs text-[#5A625B]">{r.mealType} · {r.prepTime + r.cookTime}m</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {cookbooks.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#E3DDD0] dark:border-[#2C3A32]">
                  <h4 className="font-display text-lg font-semibold">Cookbooks ({cookbooks.length})</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {cookbooks.map((cb) => (
                      <div
                        key={cb.id}
                        className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-3"
                      >
                        <p className="font-display font-semibold text-sm">{cb.title}</p>
                        <p className="text-xs text-[#5A625B] line-clamp-1">{cb.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
