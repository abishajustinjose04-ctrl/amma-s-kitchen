import { AlertTriangle, Camera, CheckCircle2, FileImage, Sparkles, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLanguage } from '../i18n/translations';
import { api, ApiError } from '../services/api';
import type { HandwrittenExtraction } from '../types';
import { validateHandwrittenExtractionResponse } from '../utils/recipeMath';
import { SteamLoader } from './SteamLoader';

interface HandwrittenDigitizerProps {
  languageHint: 'en-IN' | 'ta-IN' | 'mixed';
  isAuthenticated: boolean;
  previewDataUrl: string;
  uploadedPhotoUrl: string;
  onPreviewChange: (dataUrl: string) => void;
  onUploadedPhotoChange: (url: string) => void;
  onRequireAuth: () => void;
  onApplyExtraction: (extraction: HandwrittenExtraction, keepsakePhotoUrl: string) => void;
  onAttachPhotoOnly: (keepsakePhotoUrl: string) => void;
}

export function HandwrittenDigitizer({
  languageHint,
  isAuthenticated,
  previewDataUrl,
  uploadedPhotoUrl,
  onPreviewChange,
  onUploadedPhotoChange,
  onRequireAuth,
  onApplyExtraction,
  onAttachPhotoOnly,
}: HandwrittenDigitizerProps) {
  const { t } = useLanguage();
  const [zoomed, setZoomed] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<HandwrittenExtraction | null>(null);

  // Deferred authentication upload: if user signed in after selecting a handwritten photo, upload it automatically
  useEffect(() => {
    if (!isAuthenticated || !previewDataUrl || uploadedPhotoUrl) return;
    let active = true;
    setUploadingPhoto(true);
    api
      .uploadImage(previewDataUrl)
      .then((up) => {
        if (!active) return;
        onUploadedPhotoChange(up.url);
        onAttachPhotoOnly(up.url);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? `Could not save keepsake photo to server: ${err.message}`
            : 'Could not upload keepsake photo to server right now. Preview remains available below.'
        );
      })
      .finally(() => {
        if (active) setUploadingPhoto(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, previewDataUrl, uploadedPhotoUrl, onUploadedPhotoChange, onAttachPhotoOnly]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    setError(null);
    setExtraction(null);

    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please choose a JPEG, PNG, or WebP photograph of your handwritten recipe card.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('Image size must be under 8 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      onPreviewChange(dataUrl);
      onUploadedPhotoChange('');
      if (isAuthenticated) {
        setUploadingPhoto(true);
        try {
          const up = await api.uploadImage(dataUrl);
          onUploadedPhotoChange(up.url);
          onAttachPhotoOnly(up.url);
        } catch (err) {
          setError(
            err instanceof ApiError
              ? `Could not save keepsake photo to server: ${err.message}`
              : 'Could not upload keepsake photo to server right now. You can still scan or transcribe below.'
          );
        } finally {
          setUploadingPhoto(false);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleScanHandwriting = async () => {
    if (!previewDataUrl) {
      setError('Please upload a handwritten recipe card photo first.');
      return;
    }
    setScanning(true);
    setError(null);
    try {
      if (!uploadedPhotoUrl && isAuthenticated) {
        try {
          const up = await api.uploadImage(previewDataUrl);
          onUploadedPhotoChange(up.url);
          onAttachPhotoOnly(up.url);
        } catch (err) {
          setError(
            err instanceof ApiError
              ? `Keepsake upload warning: ${err.message}`
              : 'Could not upload keepsake image before OCR.'
          );
        }
      }
      const res = await api.aiDigitizeHandwriting({
        imageDataUrl: previewDataUrl,
        languageHint: languageHint === 'ta-IN' ? 'ta' : languageHint === 'mixed' ? 'mixed' : 'en',
      });
      const validated = validateHandwrittenExtractionResponse(res?.extracted) as HandwrittenExtraction;
      setExtraction(validated);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
          ? err.message
          : 'Free-tier Gemini OCR is unavailable right now. Use the side-by-side view below to transcribe manually.'
      );
    } finally {
      setScanning(false);
    }
  };

  const activePhotoSrc = previewDataUrl || uploadedPhotoUrl;

  return (
    <section className="rounded-2xl border border-[#C47752]/40 bg-[#FFFDF8] dark:bg-[#1A231E] p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-semibold text-[#C47752] dark:text-[#D9AC56]">
            {t('modeHandwritten')}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#183426] dark:text-[#F4EFE4]">
            Digitise Handwritten Kitchen Notes
          </h2>
          <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF] leading-relaxed">
            Upload a clear photo of Amma&apos;s Tamil, English, or mixed recipe card. Free-tier Gemini extracts ingredients &amp; steps side-by-side and flags blurry or smudged lines for your confirmation before saving.
          </p>
        </div>

        <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] px-3 py-2 text-[11px] text-[#5A625B] dark:text-[#B0B8AF] max-w-xs space-y-1">
          <strong className="text-[#183426] dark:text-[#F4EFE4] block">{t('freeTierNoteTitle')}</strong>
          <p>{t('freeTierNoteBody')}</p>
          <p className="italic">{t('freeTierNoteDisclaimer')}</p>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-xs font-semibold cursor-pointer">
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>{activePhotoSrc ? 'Choose Different Photo' : 'Upload Handwritten Recipe Photo'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {previewDataUrl && (
          <button
            type="button"
            onClick={handleScanHandwriting}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C47752] hover:bg-[#b06743] text-[#FFFDF8] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{scanning ? 'Reading Handwriting with Free Gemini AI...' : 'Read Handwriting with Free AI'}</span>
          </button>
        )}

        {activePhotoSrc && !isAuthenticated && (
          <button
            type="button"
            onClick={onRequireAuth}
            className="text-xs font-medium text-[#C47752] hover:underline cursor-pointer"
          >
            Sign in to save photo permanently as a keepsake
          </button>
        )}

        {uploadingPhoto && (
          <span className="text-xs text-[#254735] dark:text-[#D9AC56]">Saving keepsake photo...</span>
        )}
      </div>

      {scanning && (
        <SteamLoader
          compact
          label="Reading handwritten ink..."
          sublabel="Extracting Tamil & English ingredients with free-tier Gemini AI"
        />
      )}

      {error && (
        <div className="rounded-xl border border-[#C47752]/50 bg-[#C47752]/10 p-4 space-y-1.5 text-xs text-[#252A26] dark:text-[#F4EFE4]">
          <p className="font-semibold text-[#C47752] flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            Free-Tier OCR Notice
          </p>
          <p>{error}</p>
          {activePhotoSrc && (
            <p className="text-[#5A625B] dark:text-[#B0B8AF]">
              Your uploaded handwritten photo remains visible below and beside the recipe editor so you can transcribe manually without waiting.
            </p>
          )}
        </div>
      )}

      {/* Side-by-Side Split-Pane Review Workspace */}
      {activePhotoSrc && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pt-2 border-t border-[#E3DDD0] dark:border-[#2C3A32]">
          {/* Left Pane: Original Handwritten Photo */}
          <div className="lg:col-span-6 space-y-2 lg:sticky lg:top-20">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold inline-flex items-center gap-1.5 text-[#183426] dark:text-[#F4EFE4]">
                <FileImage className="w-3.5 h-3.5 text-[#C47752]" aria-hidden="true" />
                Original Handwritten Note
              </span>
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="inline-flex items-center gap-1 text-[#254735] dark:text-[#D9AC56] hover:underline cursor-pointer"
              >
                {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                {zoomed ? 'Fit Frame' : 'Zoom Inspect'}
              </button>
            </div>
            <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] overflow-auto max-h-[420px]">
              <img
                src={activePhotoSrc}
                alt="Uploaded handwritten family recipe card"
                className={`w-full transition-transform duration-200 ${zoomed ? 'scale-150 origin-top-left' : 'object-contain max-h-[400px]'}`}
              />
            </div>
          </div>

          {/* Right Pane: Extracted Fields & Uncertainty Highlights */}
          <div className="lg:col-span-6 space-y-4">
            {!extraction ? (
              <div className="rounded-xl border border-dashed border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA]/70 dark:bg-[#121915]/70 p-6 space-y-3 text-center">
                <Camera className="w-8 h-8 mx-auto text-[#C47752]" aria-hidden="true" />
                <p className="font-display text-lg font-semibold text-[#183426] dark:text-[#F4EFE4]">
                  Ready to Digitize
                </p>
                <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">
                  Click &ldquo;Read Handwriting with Free AI&rdquo; above to extract ingredients &amp; steps here, or type directly into the Recipe Editor below while looking at your photo.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E3DDD0] dark:border-[#2C3A32] bg-[#F7F3EA] dark:bg-[#121915] p-4 space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#254735] dark:text-[#D9AC56] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Extracted Draft Ready for Review
                    </span>
                    <span className="text-[11px] text-[#5A625B] dark:text-[#B0B8AF]">
                      {(extraction.ingredients || []).length} ingredients · {(extraction.steps || []).length} steps
                    </span>
                  </div>
                  <p className="font-display text-lg font-semibold text-[#183426] dark:text-[#F4EFE4]">
                    {extraction.title}
                  </p>
                  {extraction.tamilTitle && (
                    <p className="text-xs text-[#C47752]">{extraction.tamilTitle}</p>
                  )}
                  {extraction.confidenceSummary && (
                    <p className="text-xs text-[#5A625B] dark:text-[#B0B8AF]">{extraction.confidenceSummary}</p>
                  )}
                </div>

                {/* Highlight Uncertain Handwriting Fields */}
                {((extraction.uncertainFields || []).length > 0 ||
                  (extraction.ingredients || []).some((i) => i.uncertain) ||
                  (extraction.steps || []).some((s) => s.uncertain)) && (
                  <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 space-y-1.5 text-xs">
                    <p className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Uncertain Handwriting — Please Verify Highlighted Items
                    </p>
                    {(extraction.uncertainFields || []).length > 0 && (
                      <p className="text-[#5A625B] dark:text-[#B0B8AF]">
                        Fields to double-check: {(extraction.uncertainFields || []).join(', ')}
                      </p>
                    )}
                    <ul className="space-y-1 pt-1">
                      {(extraction.ingredients || [])
                        .filter((i) => i.uncertain)
                        .map((i, idx) => (
                          <li key={idx} className="text-amber-900 dark:text-amber-200">
                            • Ingredient: <strong>{i.name}</strong> ({i.quantity} {i.unit}) — {i.uncertainReason || 'Check illegible span'}
                          </li>
                        ))}
                      {(extraction.steps || [])
                        .filter((s) => s.uncertain)
                        .map((s) => (
                          <li key={s.stepNumber} className="text-amber-900 dark:text-amber-200">
                            • Step {s.stepNumber}: check wording against original card
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

                {extraction.rawTranscription && (
                  <details className="text-xs">
                    <summary className="cursor-pointer font-medium text-[#254735] dark:text-[#D9AC56]">
                      View Raw OCR Transcription
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-[#FFFDF8] dark:bg-[#1A231E] p-3 border border-[#E3DDD0] dark:border-[#2C3A32] text-[11px] font-sans">
                      {extraction.rawTranscription}
                    </pre>
                  </details>
                )}

                <button
                  type="button"
                  onClick={() => onApplyExtraction(extraction, uploadedPhotoUrl)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#254735] hover:bg-[#183426] text-[#FFFDF8] text-xs font-semibold cursor-pointer"
                >
                  Load into Side-by-Side Editor for Final Approval
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
