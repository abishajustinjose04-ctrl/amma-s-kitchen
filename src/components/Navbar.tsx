import {
  BookHeart,
  BookOpen,
  Compass,
  Heart,
  Home,
  Moon,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useLanguage } from '../i18n/translations';
import type { User } from '../types';
import { SafeImage } from './SafeImage';

export type NavTab =
  | 'home'
  | 'featured'
  | 'discover'
  | 'stories'
  | 'cookbook'
  | 'profile'
  | 'create'
  | 'community';

interface NavbarProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  user: User | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  shoppingCount: number;
  onOpenShopping: () => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenFavourites: () => void;
}

export function Navbar({
  activeTab,
  onNavigate,
  user,
  theme,
  onToggleTheme,
  shoppingCount,
  onOpenShopping,
  onOpenAuth,
  onOpenProfile,
  onOpenFavourites,
}: NavbarProps) {
  const { language, setLanguage, t } = useLanguage();

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'home', label: t('navHome') },
    { id: 'featured', label: t('navFeatured') },
    { id: 'discover', label: t('navDiscover') },
    { id: 'stories', label: t('navMemories') },
    { id: 'cookbook', label: t('navCookbook') },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA]/95 dark:bg-[#121915]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-base sm:text-xl font-semibold tracking-tight text-[#183426] dark:text-[#F4EFE4] whitespace-nowrap min-w-0 truncate cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#254735] rounded"
          >
            {language === 'ta' ? t('brandTamil') : t('brand')}
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#254735] rounded ${
                    isActive
                      ? 'text-[#183426] dark:text-[#F4EFE4]'
                      : 'text-[#5A625B] dark:text-[#B0B8AF] hover:text-[#183426] dark:hover:text-[#F4EFE4]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-[#254735] dark:bg-[#D9AC56] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Switcher, Actions & Primary CTA */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Persistent EN / தமிழ் Switcher */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                className={`px-1.5 sm:px-2 py-1 rounded-md text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-[#254735] text-[#FFFDF8]'
                    : 'text-[#5A625B] dark:text-[#B0B8AF] hover:text-[#183426] dark:hover:text-[#F4EFE4]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                aria-pressed={language === 'ta'}
                className={`px-1.5 sm:px-2 py-1 rounded-md text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer ${
                  language === 'ta'
                    ? 'bg-[#254735] text-[#FFFDF8]'
                    : 'text-[#5A625B] dark:text-[#B0B8AF] hover:text-[#183426] dark:hover:text-[#F4EFE4]'
                }`}
              >
                தமிழ்
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('discover')}
              aria-label={t('navDiscover')}
              title={t('navDiscover')}
              className="hidden sm:inline-flex p-2 rounded-lg text-[#5A625B] dark:text-[#B0B8AF] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] hover:text-[#183426] dark:hover:text-[#F4EFE4] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenFavourites}
              aria-label="Saved favourites"
              title="Saved favourites"
              className="hidden md:inline-flex p-2 rounded-lg text-[#5A625B] dark:text-[#B0B8AF] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] hover:text-[#C47752] transition-colors cursor-pointer"
            >
              <Heart className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenShopping}
              aria-label={`${t('navShopping')} (${shoppingCount})`}
              title={t('navShopping')}
              className="relative p-1.5 sm:p-2 rounded-lg text-[#5A625B] dark:text-[#B0B8AF] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] hover:text-[#183426] dark:hover:text-[#F4EFE4] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              {shoppingCount > 0 && (
                <span className="font-mono-tabular absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C47752] text-[#FFFDF8] text-[10px] font-semibold flex items-center justify-center">
                  {shoppingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="p-1.5 sm:p-2 rounded-lg text-[#5A625B] dark:text-[#B0B8AF] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] hover:text-[#183426] dark:hover:text-[#F4EFE4] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('create')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#254735] hover:bg-[#183426] dark:bg-[#3E7356] dark:hover:bg-[#2B543E] text-[#FFFDF8] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {t('navAddRecipe')}
            </button>

            {user ? (
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label={`${t('navProfile')}: ${user.name}`}
                className={`inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'profile'
                    ? 'border-[#254735] bg-[#254735]/10 text-[#183426] dark:text-[#F4EFE4]'
                    : 'border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-[#252A26] dark:text-[#F4EFE4] hover:border-[#254735]'
                }`}
              >
                {user.avatarUrl ? (
                  <SafeImage
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[#254735] dark:bg-[#D9AC56] text-[#FFFDF8] dark:text-[#121915] flex items-center justify-center text-[11px] font-semibold">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden md:inline max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] text-xs font-medium text-[#252A26] dark:text-[#F4EFE4] hover:border-[#254735] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('navSignIn')}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8]/95 dark:bg-[#1A231E]/95 backdrop-blur-sm grid grid-cols-5"
      >
        {[
          { id: 'home' as NavTab, label: t('navHome'), icon: Home },
          { id: 'featured' as NavTab, label: t('navFeatured'), icon: Sparkles },
          { id: 'discover' as NavTab, label: t('navDiscover'), icon: Compass },
          { id: 'create' as NavTab, label: t('navAddRecipe'), icon: Plus },
          { id: 'stories' as NavTab, label: language === 'ta' ? 'நினைவுகள்' : 'Memories', icon: BookHeart },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer px-1 ${
                active
                  ? 'text-[#254735] dark:text-[#D9AC56]'
                  : 'text-[#5A625B] dark:text-[#B0B8AF]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
