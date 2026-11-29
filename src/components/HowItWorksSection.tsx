import { BookOpenCheck, Camera, Mic, Sparkles } from 'lucide-react';
import { useLanguage } from '../i18n/translations';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';

interface HowItWorksSectionProps {
  onOpenVoiceCreator: () => void;
  onOpenHandwrittenDigitizer: () => void;
  onExploreRecipes: () => void;
}

export function HowItWorksSection({
  onOpenVoiceCreator,
  onOpenHandwrittenDigitizer,
  onExploreRecipes,
}: HowItWorksSectionProps) {
  const { language } = useLanguage();
  const { ref, visible } = useRevealOnScroll<HTMLElement>(0.1);

  const steps =
    language === 'ta'
      ? [
          {
            num: '01',
            icon: Mic,
            title: 'பேசவும் அல்லது புகைப்படம் எடுக்கவும்',
            desc: 'அம்மாவின் கையெழுத்து குறிப்பைப் புகைப்படம் எடுக்கலாம் அல்லது உங்கள் சமையலை குரல் மூலம் பதிவு செய்யலாம்.',
            action: 'குரல் / குறிப்பு சேர்க்க',
            onClick: onOpenVoiceCreator,
          },
          {
            num: '02',
            icon: Camera,
            title: 'சரிபார்த்து அளவுகளை மாற்றவும்',
            desc: 'இலவச ஜெமினி AI பிரித்தெடுக்கும் பொருட்களை அசல் குறிப்போடு ஒப்பிட்டு உறுதிப்படுத்தி, பரிமாறும் எண்ணிக்கைக்கு ஏற்ப மாற்றலாம்.',
            action: 'கையெழுத்து குறிப்பை ஸ்கேன் செய்க',
            onClick: onOpenHandwrittenDigitizer,
          },
          {
            num: '03',
            icon: BookOpenCheck,
            title: 'சமைத்து குடும்பத்தோடு பகிரவும்',
            desc: 'படிப்படியான சமையல் முறை, மளிகைப் பட்டியல் மற்றும் அழகான தட்டு அலங்காரத்துடன் அடுத்த தலைமுறைக்கு சேமியுங்கள்.',
            action: 'சமையல்களைப் பார்க்க',
            onClick: onExploreRecipes,
          },
        ]
      : [
          {
            num: '01',
            icon: Mic,
            title: 'Speak or Snap the Memory',
            desc: "Record Amma's kitchen method in your own words, or upload a photo of a handwritten notebook page in Tamil, English, or mixed notes.",
            action: 'Record by Voice or Text',
            onClick: onOpenVoiceCreator,
          },
          {
            num: '02',
            icon: Sparkles,
            title: 'Check Side-by-Side & Scale',
            desc: 'Review every extracted quantity right beside the original handwritten photo—with uncertain ink clearly flagged for confirmation.',
            action: 'Scan Handwritten Card',
            onClick: onOpenHandwrittenDigitizer,
          },
          {
            num: '03',
            icon: BookOpenCheck,
            title: 'Cook, Plate & Pass It On',
            desc: 'Follow step timers in Cooking Mode, turn ingredients into a shopping list, and keep private or shared cookbooks for generations.',
            action: 'Browse Community Kitchen',
            onClick: onExploreRecipes,
          },
        ];

  return (
    <section
      ref={ref}
      aria-labelledby="how-it-works-heading"
      className={`reveal-section ${visible ? 'is-visible' : ''} rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] p-6 sm:p-10 space-y-8`}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-[#C47752] dark:text-[#D48763]">
            {language === 'ta' ? 'செயல்படும் விதம்' : 'How Amma’s Kitchen Works'}
          </p>
          <h2
            id="how-it-works-heading"
            className="font-display text-2xl sm:text-3xl font-semibold text-[#183426] dark:text-[#F4EFE4] [text-wrap:balance]"
          >
            {language === 'ta'
              ? 'கைப்பட எழுதிய சமையல் குறிப்பு முதல் குடும்ப புத்தகம் வரை'
              : 'From faded kitchen notes to a living heirloom cookbook'}
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <div
              key={step.num}
              style={{ '--enter-delay': `${idx * 100}ms` } as React.CSSProperties}
              className="reveal-child rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-6 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-xs font-semibold text-[#C47752] dark:text-[#D9AC56]">
                    {step.num}
                  </span>
                  <span className="w-9 h-9 rounded-lg bg-[#FFFDF8] dark:bg-[#1A231E] border border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-center text-[#254735] dark:text-[#D9AC56]">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#183426] dark:text-[#F4EFE4]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed">{step.desc}</p>
              </div>

              <button
                type="button"
                onClick={step.onClick}
                className="text-left text-xs font-semibold text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
              >
                {step.action} →
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
