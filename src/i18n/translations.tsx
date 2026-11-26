import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AppLanguage, FoodCategory } from '../types';

export const CATEGORY_LABELS_TA: Record<FoodCategory | 'All', string> = {
  All: 'அனைத்தும்',
  'South Indian': 'தென்னிந்திய உணவு',
  'North Indian': 'வடஇந்திய உணவு',
  Chinese: 'சீன உணவு',
  Italian: 'இத்தாலிய உணவு',
  Continental: 'கான்டினென்டல்',
  Breakfast: 'காலை உணவு',
  Lunch: 'மதிய உணவு',
  Dinner: 'இரவு உணவு',
  Snacks: 'சிற்றுண்டி',
  Desserts: 'இனிப்புகள்',
  Beverages: 'பானங்கள்',
  'Healthy food': 'ஆரோக்கிய உணவு',
  Traditional: 'பாரம்பரிய சமையல்',
};

const DICT = {
  en: {
    brand: "Amma's Kitchen",
    brandTamil: 'அம்மாவின் சமையலறை',
    navHome: 'Home',
    navFeatured: 'Featured',
    navDiscover: 'Discover',
    navMemories: "Amma's Memories",
    navCookbook: 'My Cookbook',
    navAddRecipe: 'Add Recipe',
    navSignIn: 'Sign In',
    navProfile: 'Profile',
    navShopping: 'Shopping List',
    heroKicker: 'Living Digital Family Cookbook · Tamil & World Kitchens',
    heroHeadline: 'Every dish has a story.',
    heroSub:
      "From Amma's handwritten notebook to the dishes your family cooks today — preserve cherished recipes, discover global comforts, and bring every flavour together.",
    heroExplore: 'Explore Recipes',
    heroAdd: 'Preserve a Family Recipe',
    heroDigitize: "Digitize Amma's Notebook",
    recipeOfDay: 'Recipe of the Day',
    todaysPick: "Today's Kitchen Recommendation",
    cookThisNow: 'Cook This Recipe',
    searchPlaceholder: 'Search by dish, ingredient (tamarind, paneer, pasta), or cookbook...',
    findRecipes: 'Find Recipes',
    popularSearches: 'Popular searches:',
    exploreCategoriesTitle: 'Explore 13 Kitchen Categories',
    exploreCategoriesSub: 'From Madurai claypot classics to quick weeknight pasta, find food for every table.',
    handwrittenBannerKicker: "New · Bring Amma's Recipe to Life",
    handwrittenBannerTitle: "Turn handwritten kitchen notebooks into living family recipes.",
    handwrittenBannerDesc:
      "Photograph an old recipe card in Tamil, English, or mixed notes. Free-tier Gemini reads ingredients and steps for your review before saving.",
    handwrittenBannerBtn: 'Scan Handwritten Recipe',
    featuredRecipesTitle: 'Featured Family Recipes',
    featuredRecipesSub: 'Editorial highlights chosen for craftsmanship, aroma, and heritage.',
    featuredSeeAll: 'Open Featured Hub',
    trendingTitle: 'Trending Across Kitchens',
    trendingSub: 'Most-loved dishes cooked by families this week.',
    recentTitle: 'Recently Added Recipes',
    recentSub: 'Fresh dishes and family keepsakes added to the cookbook.',
    traditionalTitle: 'Traditional Heirloom Dishes',
    traditionalSub: 'Passed down across grandparents, brass pots, and festival mornings.',
    memoriesSpotlightKicker: "From Amma's Memories",
    readMemories: 'Explore Family Memories',
    ctaHeadline: 'Every recipe has a story. Every story deserves to be saved.',
    ctaSub:
      "Capture your grandmother's measurements by voice, text, or a photo of her handwritten notebook.",
    footerTagline: 'Every recipe has a story. Every story deserves to be saved.',
    footerNav: 'Kitchen Navigation',
    footerZeroBudget: 'Free-Tier AI & Privacy',
    footerFreeNotice:
      'Powered strictly by free-tier Gemini AI for recipe extraction and kitchen help, paired with local curated studio photography and private SQLite storage.',
    discoverKicker: 'All Kitchens & Cravings',
    discoverTitle: 'Discover Recipes',
    discoverSub:
      'Browse across 13 food categories, cuisines, dietary preferences, and cooking times.',
    sortPopular: 'Most Popular',
    sortRating: 'Top Rated',
    sortQuickest: 'Quickest First',
    sortNewest: 'Recently Added',
    featuredHubKicker: 'Curated Editorial Table',
    featuredHubTitle: 'Featured & Seasonal Selections',
    featuredHubSub:
      'Today’s highlight, seasonal picks, traditional favourites, and community cookbooks in one curated edition.',
    seasonalSectionTitle: 'Seasonal & Comforting Table',
    editorsPicksTitle: "Editor's Picks",
    traditionalFavTitle: 'Traditional Family Favourites',
    curatedCollectionsTitle: 'Special Cookbook Collections',
    memoriesTitle: "From Amma's Memories",
    memoriesSubtitle:
      'Warm letters, handwritten notes, elders who taught us, and the kitchen moments that stay with us forever.',
    preserveMemory: 'Share a Family Memory',
    profileTitle: 'My Kitchen Profile',
    profileCommunityTitle: 'Community Cook Profile',
    editProfile: 'Edit Profile',
    saveProfile: 'Save Profile',
    uploadAvatar: 'Upload Photo',
    favCuisinesLabel: 'Favourite Cuisines',
    dietPrefsLabel: 'Dietary Preferences',
    tabCreated: 'Created Recipes',
    tabSaved: 'Saved Recipes',
    tabFavourites: 'Favourites',
    tabCookbooks: 'Cookbooks',
    tabActivity: 'Cooking Activity',
    iMadeThis: 'I Made This!',
    saveToCollection: 'Save Recipe',
    savedToCollection: 'Saved',
    freeTierNoteTitle: 'AI Features & Availability',
    freeTierNoteBody:
      'Enjoy AI-powered recipe recognition for free. AI features may occasionally be unavailable when usage limits are reached. You can still add and manage recipes manually.',
    freeTierNoteDisclaimer: 'AI-generated results may need your review and correction.',
    creatorTitle: "Let's save something delicious.",
    modeVoiceText: 'Voice / Text AI',
    modeHandwritten: "Bring Amma's Recipe to Life",
    modeManual: 'Write Manually',
    photoSectionTitle: 'Dish Photograph (100% Free Options)',
    photoUploadBtn: 'Upload Your Dish Photo',
    photoStudioBtn: 'Match & Pick Studio Dish Photo',
    photoUrlLabel: 'Or paste an image URL',
    shareCardBtn: 'Download Recipe Card PNG',
    shareWhatsApp: 'Share via WhatsApp',
    shareCopy: 'Copy Recipe Link',
    signOut: 'Sign Out',
    all: 'All',
  },
  ta: {
    brand: "Amma's Kitchen",
    brandTamil: 'அம்மாவின் சமையலறை',
    navHome: 'முகப்பு',
    navFeatured: 'சிறப்பு உணவுகள்',
    navDiscover: 'கண்டறியவும்',
    navMemories: 'அம்மாவின் நினைவுகள்',
    navCookbook: 'என் சமையல் புத்தகம்',
    navAddRecipe: 'சமையல் சேர்க்க',
    navSignIn: 'உள்நுழைய',
    navProfile: 'சுயவிவரம்',
    navShopping: 'மளிகைப் பட்டியல்',
    heroKicker: 'குடும்ப சமையல் களஞ்சியம் · தமிழ் & உலக உணவுகள்',
    heroHeadline: 'ஒவ்வொரு சமையலுக்கும் ஒரு கதை உண்டு.',
    heroSub:
      'அம்மாவின் கையெழுத்து குறிப்பு முதல் இன்று நீங்கள் சமைக்கும் உணவுகள் வரை — அனைத்து சுவைகளையும் நினைவுகளையும் ஒரே இடத்தில் பாதுகாக்கலாம்.',
    heroExplore: 'சமையல்களைப் பார்க்க',
    heroAdd: 'குடும்ப சமையலை சேமிக்க',
    heroDigitize: 'கையெழுத்து குறிப்பை மாற்ற',
    recipeOfDay: 'இன்றைய சிறப்பு உணவு',
    todaysPick: 'இன்றைய சமையல் பரிந்துரை',
    cookThisNow: 'இதை சமைக்கவும்',
    searchPlaceholder: 'உணவு, பொருள் (புளி, பன்னீர், பாஸ்தா) அல்லது புத்தகத்தைத் தேடவும்...',
    findRecipes: 'தேடுங்கள்',
    popularSearches: 'பிரபல தேடல்கள்:',
    exploreCategoriesTitle: '13 உணவு வகைகளை ஆராயுங்கள்',
    exploreCategoriesSub: 'மதுரை மண் சட்டி குழம்பு முதல் விரைவான பாஸ்தா வரை உங்கள் விருப்பப்படி தேர்ந்தெடுக்கவும்.',
    handwrittenBannerKicker: 'புதியது · அம்மாவின் கையெழுத்து சமையல்',
    handwrittenBannerTitle: 'பழைய சமையல் குறிப்பேட்டை டிஜிட்டல் குடும்ப பொக்கிஷமாக மாற்றுங்கள்.',
    handwrittenBannerDesc:
      'தமிழ் அல்லது ஆங்கில கையெழுத்து சமையல் குறிப்பைப் புகைப்படம் எடுத்து பதிவேற்றவும். இலவச ஜெமினி AI பொருட்களையும் செய்முறையையும் உங்கள் சரிபார்ப்புக்காக பிரித்தெடுக்கும்.',
    handwrittenBannerBtn: 'கையெழுத்து குறிப்பை ஸ்கேன் செய்க',
    featuredRecipesTitle: 'சிறப்பு குடும்ப சமையல்கள்',
    featuredRecipesSub: 'தனித்துவமான சுவையும் பாரம்பரிய மணமும் கொண்ட தேர்ந்தெடுக்கப்பட்ட உணவுகள்.',
    featuredSeeAll: 'சிறப்புப் பகுதிக்குச் செல்ல',
    trendingTitle: 'தற்போது பிரபலமானவை',
    trendingSub: 'குடும்பங்கள் அதிகம் விரும்பி சமைக்கும் உணவுகள்.',
    recentTitle: 'சமீபத்தில் சேர்க்கப்பட்டவை',
    recentSub: 'புதிதாக பகிரப்பட்ட குடும்ப சமையல் குறிப்புகள்.',
    traditionalTitle: 'பாரம்பரிய குடும்ப சமையல்கள்',
    traditionalSub: 'பாட்டி, அம்மா கைப்பக்குவத்தில் வழிவழியாக வந்த உணவுகள்.',
    memoriesSpotlightKicker: 'அம்மாவின் நினைவுகள்',
    readMemories: 'குடும்ப நினைவுகளைப் படிக்க',
    ctaHeadline: 'ஒவ்வொரு சமையலுக்கும் ஒரு கதை உண்டு. அதைப் பாதுகாப்பது நம் கடமை.',
    ctaSub: 'உங்கள் பாட்டி அல்லது அம்மாவின் கைப்பக்குவத்தை குரல், எழுத்து அல்லது புகைப்படம் மூலம் சேமியுங்கள்.',
    footerTagline: 'ஒவ்வொரு சமையலுக்கும் ஒரு கதை உண்டு. ஒவ்வொரு கதையும் சேமிக்கப்பட வேண்டியது.',
    footerNav: 'பக்க வழிகாட்டி',
    footerZeroBudget: 'இலவச AI & தனியுரிமை',
    footerFreeNotice:
      'முற்றிலும் இலவச ஜெமினி AI மற்றும் உள்ளூர் சமையல் புகைப்படங்களுடன் இயங்குகிறது. கட்டண சேவைகள் எதுவும் இல்லை.',
    discoverKicker: 'அனைத்து உணவுகளும்',
    discoverTitle: 'சமையல்களைக் கண்டறியவும்',
    discoverSub: '13 உணவு வகைகள், உணவுப் பழக்கங்கள் மற்றும் சமையல் நேரத்தின்படி தேடுங்கள்.',
    sortPopular: 'அதிகம் விரும்பப்பட்டது',
    sortRating: 'சிறந்த மதிப்பீடு',
    sortQuickest: 'குறைந்த நேரம்',
    sortNewest: 'புதியவை',
    featuredHubKicker: 'சிறப்புத் தொகுப்பு',
    featuredHubTitle: 'சிறப்பு & பருவகால உணவுகள்',
    featuredHubSub: 'இன்றைய சிறப்பு உணவு, ஆசிரியர் தேர்வுகள் மற்றும் பாரம்பரிய தொகுப்புகள்.',
    seasonalSectionTitle: 'பருவகால & ஆறுதல் உணவுகள்',
    editorsPicksTitle: 'சமையல் கலைஞர் தேர்வுகள்',
    traditionalFavTitle: 'பாரம்பரிய குடும்ப விருப்பங்கள்',
    curatedCollectionsTitle: 'சிறப்பு சமையல் தொகுப்புகள்',
    memoriesTitle: 'அம்மாவின் நினைவுகள்',
    memoriesSubtitle:
      'கையெழுத்து குறிப்புகள், சமையல் கற்றுக்கொடுத்த பெரியவர்கள் மற்றும் சமையலறை நினைவுகளைப் பகிருங்கள்.',
    preserveMemory: 'குடும்ப நினைவைப் பகிரவும்',
    profileTitle: 'என் சமையலறை சுயவிவரம்',
    profileCommunityTitle: 'சமையல்காரர் சுயவிவரம்',
    editProfile: 'சுயவிவரத்தைத் திருத்த',
    saveProfile: 'சேமிக்கவும்',
    uploadAvatar: 'புகைப்படம் மாற்ற',
    favCuisinesLabel: 'பிடித்த உணவு வகைகள்',
    dietPrefsLabel: 'உணவு விருப்பங்கள்',
    tabCreated: 'உருவாக்கியவை',
    tabSaved: 'சேமித்தவை',
    tabFavourites: 'பிடித்தவை',
    tabCookbooks: 'சமையல் புத்தகங்கள்',
    tabActivity: 'சமையல் செயல்பாடு',
    iMadeThis: 'நான் இதை சமைத்தேன்!',
    saveToCollection: 'சேமி',
    savedToCollection: 'சேமிக்கப்பட்டது',
    freeTierNoteTitle: 'AI வசதிகள் & கிடைக்கும் நிலை',
    freeTierNoteBody:
      'AI சமையல் அங்கீகாரத்தை இலவசமாகப் பயன்படுத்துங்கள். பயன்பாட்டு வரம்புகளை எட்டும்போது AI வசதிகள் சில நேரங்களில் கிடைக்காமல் போகலாம். நீங்கள் எப்போதும் கைமுறையாக சமையல்களைச் சேர்த்து நிர்வகிக்கலாம்.',
    freeTierNoteDisclaimer: 'AI உருவாக்கும் முடிவுகளை உங்கள் சரிபார்ப்பு மற்றும் திருத்தம் தேவைப்படலாம்.',
    creatorTitle: 'சுவையான குடும்ப சமையலைச் சேமிப்போம்.',
    modeVoiceText: 'குரல் / எழுத்து AI',
    modeHandwritten: 'கையெழுத்து குறிப்பை மாற்றுக',
    modeManual: 'கைமுறையாக எழுதுக',
    photoSectionTitle: 'உணவுப் புகைப்படம் (100% இலவசம்)',
    photoUploadBtn: 'உங்கள் புகைப்படத்தை பதிவேற்றவும்',
    photoStudioBtn: 'தொகுப்பில் இருந்து தேர்ந்தெடுக்கவும்',
    photoUrlLabel: 'அல்லது பட இணைப்பை ஒட்டவும்',
    shareCardBtn: 'சமையல் அட்டை PNG பதிவிறக்கம்',
    shareWhatsApp: 'WhatsApp வழியாக பகிரவும்',
    shareCopy: 'இணைப்பை நகலெடுக்க',
    signOut: 'வெளியேறு',
    all: 'அனைத்தும்',
  },
} as const;

export type TranslationKey = keyof typeof DICT.en;

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey) => string;
  translateCategory: (cat: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem('ammas_lang');
    return saved === 'ta' ? 'ta' : 'en';
  });

  useEffect(() => {
    window.localStorage.setItem('ammas_lang', language);
    document.documentElement.lang = language === 'ta' ? 'ta' : 'en';
  }, [language]);

  const setLanguage = (lang: AppLanguage) => setLanguageState(lang);
  const toggleLanguage = () => setLanguageState((prev) => (prev === 'en' ? 'ta' : 'en'));
  const t = (key: TranslationKey) => DICT[language][key] || DICT.en[key];
  const translateCategory = (cat: string) => {
    if (language === 'ta' && cat in CATEGORY_LABELS_TA) {
      return CATEGORY_LABELS_TA[cat as keyof typeof CATEGORY_LABELS_TA];
    }
    return cat;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t, translateCategory }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
