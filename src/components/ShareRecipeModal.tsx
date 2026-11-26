import { Check, Copy, Download, MessageCircle, Share2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLanguage } from '../i18n/translations';
import type { Recipe } from '../types';
import { renderRecipeCardDataUrl } from '../utils/recipeCardCanvas';

interface ShareRecipeModalProps {
  recipe: Recipe;
  onClose: () => void;
}

export function ShareRecipeModal({ recipe, onClose }: ShareRecipeModalProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [cardUrl, setCardUrl] = useState<string>('');
  const [rendering, setRendering] = useState(true);

  const shareUrl = `${window.location.origin}/?recipe=${recipe.id}`;
  const shareText = `${recipe.title}${recipe.tamilTitle ? ` (${recipe.tamilTitle})` : ''} — saved on Amma's Kitchen: "${recipe.description.slice(0, 110)}"`;
  const supportsNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    let active = true;
    setRendering(true);
    renderRecipeCardDataUrl(recipe)
      .then((url) => {
        if (active) setCardUrl(url);
      })
      .finally(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [recipe]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadCard = () => {
    if (!cardUrl) return;
    const link = document.createElement('a');
    link.href = cardUrl;
    link.download = `${recipe.slug || 'ammas-kitchen-recipe'}-card.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleNativeShare = async () => {
    if (!supportsNativeShare) return;
    try {
      if (cardUrl && typeof navigator.canShare === 'function') {
        const res = await fetch(cardUrl);
        const blob = await res.blob();
        const file = new File([blob], `${recipe.slug || 'recipe'}-card.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${recipe.title} · Amma's Kitchen`,
            text: shareText,
            url: shareUrl,
            files: [file],
          });
          return;
        }
      }
      await navigator.share({
        title: `${recipe.title} · Amma's Kitchen`,
        text: shareText,
        url: shareUrl,
      });
    } catch {
      // user cancelled native share
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#FFFDF8] dark:bg-[#1A231E] shadow-xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-[#E3DDD0] dark:border-[#2C3A32] flex items-center justify-between">
          <h2 id="share-modal-title" className="font-display text-xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            Share Recipe Card
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 rounded-lg text-[#5A625B] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Rendered Canvas Recipe Card Preview */}
          <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-3 flex flex-col items-center">
            {rendering ? (
              <div className="w-full aspect-[4/5] rounded-lg bg-[#E3DDD0]/60 dark:bg-[#222D27] animate-pulse flex items-center justify-center text-xs text-[#5A625B]">
                Preparing crisp editorial card...
              </div>
            ) : cardUrl ? (
              <img
                src={cardUrl}
                alt={`Shareable recipe card for ${recipe.title}`}
                className="w-full max-w-[340px] rounded-lg shadow-sm border border-[#E3DDD0] dark:border-[#2C3A32]"
              />
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleDownloadCard}
            disabled={!cardUrl}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {t('shareCardBtn')}
          </button>

          {!recipe.isPublic && (
            <div className="rounded-xl border border-[#C47752]/50 bg-[#C47752]/10 p-3 text-xs text-[#252A26] dark:text-[#F4EFE4]">
              This recipe is currently <strong>Private</strong>. You can still download its PNG card for family chats, or switch visibility to Public to share the community link.
            </div>
          )}

          {recipe.isPublic && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm font-medium text-[#252A26] dark:text-[#F4EFE4] hover:border-[#254735] cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[#254735]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                {copied ? 'Link Copied' : t('shareCopy')}
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] text-sm font-medium text-[#252A26] dark:text-[#F4EFE4] hover:border-[#254735]"
              >
                <MessageCircle className="w-4 h-4 text-[#254735] dark:text-[#4B8B68]" aria-hidden="true" />
                {t('shareWhatsApp')}
              </a>
            </div>
          )}

          {supportsNativeShare && recipe.isPublic && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] text-sm font-medium text-[#252A26] dark:text-[#F4EFE4] hover:bg-[#EFE9DC] dark:hover:bg-[#222D27] cursor-pointer"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              Share Image &amp; Link
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
