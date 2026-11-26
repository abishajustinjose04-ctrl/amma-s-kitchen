import { GoogleGenAI, Type } from '@google/genai';
import {
  normalizeAiRecommendations,
  validateHandwrittenExtractionResponse,
  validateStructuredRecipeResponse,
} from '../src/utils/recipeMath';

// Strictly free-tier Gemini text & multimodal vision model (zero billing / zero paid image generation)
const FREE_TIER_MODEL = 'gemini-4-hydrogen';

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class AiServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 503, code = 'AI_UNAVAILABLE') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function mapGeminiError(err: unknown): AiServiceError {
  if (err instanceof SyntaxError) {
    return new AiServiceError(
      'Free-tier Gemini AI returned an unreadable response. Please retry or continue manually.',
      422,
      'INVALID_AI_RESPONSE'
    );
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403') || msg.includes('401')) {
    return new AiServiceError(
      'Gemini API key is missing or invalid. Please verify GEMINI_API_KEY in Settings > Secrets, or continue using manual entry.',
      503,
      'API_KEY_INVALID'
    );
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return new AiServiceError(
      'Free-tier Gemini AI rate limit reached (approx. 15 requests/min or daily free quota). Please wait a minute and retry, or continue typing/editing manually.',
      429,
      'RATE_LIMITED'
    );
  }
  return new AiServiceError(
    'Free-tier Gemini AI is temporarily unavailable. You can still browse, upload photos, and transcribe or enter recipes manually.',
    503,
    'AI_UNAVAILABLE'
  );
}

export async function generateIngredientRecommendations(params: {
  ingredients: string[];
  mealType: string;
  dietaryPreference: string;
  maxPrepTime: number;
  allergies: string[];
}) {
  const ai = getClient();
  if (!ai) {
    throw new AiServiceError(
      'Free-tier Gemini AI requires GEMINI_API_KEY in Settings > Secrets. Matching recipes from our local cookbook are shown below.',
      503,
      'AI_UNAVAILABLE'
    );
  }

  try {
    const prompt = `
You are an expert South Indian and global home-cooking mentor for Amma's Kitchen.
Available kitchen ingredients: ${params.ingredients.join(', ')}
Meal type preference: ${params.mealType || 'Any'}
Dietary preference: ${params.dietaryPreference || 'Any'}
Maximum total preparation & cooking time: ${params.maxPrepTime || 45} minutes
Strict allergies / ingredients to avoid completely: ${params.allergies.length > 0 ? params.allergies.join(', ') : 'None'}

Safety & honesty rules:
1. NEVER recommend any dish containing the listed allergies or violating the dietary preference.
2. NEVER recommend unsafe food combinations or raw/undercooked hazards.
3. Clearly distinguish which ingredients from the user's list are used ("availableIngredientsUsed") vs what additional ingredients or pantry staples they still need ("missingIngredients"). Do NOT claim the user has ingredients they did not list.
4. Suggest 3 practical, comforting, authentic recipes well-suited to these ingredients.
`;

    const response = await ai.models.generateContent({
      model: FREE_TIER_MODEL,
      contents: prompt,
      config: {
        systemInstruction:
          'Respond strictly in valid JSON matching the schema. Prioritize warm, practical home cooking and South Indian / Indian family favorites where ingredients fit naturally.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  tamilTitle: { type: Type.STRING },
                  description: { type: Type.STRING },
                  prepTimeMinutes: { type: Type.INTEGER },
                  cookTimeMinutes: { type: Type.INTEGER },
                  difficulty: { type: Type.STRING },
                  servings: { type: Type.INTEGER },
                  availableIngredientsUsed: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  missingIngredients: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  steps: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        stepNumber: { type: Type.INTEGER },
                        instruction: { type: Type.STRING },
                        durationMinutes: { type: Type.INTEGER },
                      },
                      required: ['stepNumber', 'instruction', 'durationMinutes'],
                    },
                  },
                  whyRecommended: { type: Type.STRING },
                  safetyNote: { type: Type.STRING },
                  mealType: { type: Type.STRING },
                  dietaryType: { type: Type.STRING },
                  cuisine: { type: Type.STRING },
                },
                required: [
                  'title',
                  'description',
                  'prepTimeMinutes',
                  'cookTimeMinutes',
                  'difficulty',
                  'servings',
                  'availableIngredientsUsed',
                  'missingIngredients',
                  'steps',
                  'whyRecommended',
                  'safetyNote',
                  'mealType',
                  'dietaryType',
                  'cuisine',
                ],
              },
            },
          },
          required: ['recommendations'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '').trim());
    const validated = normalizeAiRecommendations(parsed);
    if (validated.length === 0) {
      throw new AiServiceError(
        'Free-tier Gemini AI did not return complete dish suggestions for these ingredients. Please try again or broaden your ingredients.',
        422,
        'INVALID_AI_RESPONSE'
      );
    }
    return validated;
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export async function structureNaturalRecipe(rawText: string, languageHint: string) {
  const ai = getClient();
  if (!ai) {
    throw new AiServiceError(
      'Free-tier Gemini AI structuring is unavailable without GEMINI_API_KEY. Please fill in the manual recipe form below.',
      503,
      'AI_UNAVAILABLE'
    );
  }

  try {
    const prompt = `
Convert this spoken or written family recipe description (language hint: ${languageHint}) into a clean, accurate, structured recipe ready for review and editing. Preserve any Tamil terms or family warmth.

Description:
"""
${rawText}
"""
`;

    const response = await ai.models.generateContent({
      model: FREE_TIER_MODEL,
      contents: prompt,
      config: {
        systemInstruction:
          'Extract a structured recipe in JSON. Never fabricate extreme measurements; use sensible traditional home-kitchen quantities when approximate. If Tamil text or mixed Tamil-English appears, provide an English title and an optional Tamil title.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            tamilTitle: { type: Type.STRING },
            description: { type: Type.STRING },
            cuisine: { type: Type.STRING },
            mealType: { type: Type.STRING },
            dietaryType: { type: Type.STRING },
            difficulty: { type: Type.STRING },
            prepTime: { type: Type.INTEGER },
            cookTime: { type: Type.INTEGER },
            servings: { type: Type.INTEGER },
            taughtBy: { type: Type.STRING },
            occasion: { type: Type.STRING },
            familyMemory: { type: Type.STRING },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            ingredients: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  quantity: { type: Type.STRING },
                  unit: { type: Type.STRING },
                  category: { type: Type.STRING },
                },
                required: ['name', 'quantity', 'unit', 'category'],
              },
            },
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepNumber: { type: Type.INTEGER },
                  instruction: { type: Type.STRING },
                  durationMinutes: { type: Type.INTEGER },
                  tip: { type: Type.STRING },
                },
                required: ['stepNumber', 'instruction', 'durationMinutes'],
              },
            },
          },
          required: [
            'title',
            'description',
            'cuisine',
            'mealType',
            'dietaryType',
            'difficulty',
            'prepTime',
            'cookTime',
            'servings',
            'ingredients',
            'steps',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '').trim());
    try {
      return validateStructuredRecipeResponse(parsed);
    } catch (validationErr) {
      throw new AiServiceError(
        validationErr instanceof Error ? validationErr.message : 'Incomplete AI recipe structure.',
        422,
        'INVALID_AI_RESPONSE'
      );
    }
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export async function extractHandwrittenRecipeFromImage(params: {
  base64Data: string;
  mimeType: string;
  languageHint: string;
}) {
  const ai = getClient();
  if (!ai) {
    throw new AiServiceError(
      'Handwritten OCR requires GEMINI_API_KEY configured in Settings > Secrets. You can still upload your notebook photo as a keepsake and transcribe the recipe manually beside it.',
      503,
      'AI_UNAVAILABLE'
    );
  }

  try {
    const response = await ai.models.generateContent({
      model: FREE_TIER_MODEL,
      contents: [
        {
          inlineData: {
            data: params.base64Data,
            mimeType: params.mimeType,
          },
        },
        {
          text: `Read this photographed or scanned handwritten recipe card carefully (language hint: ${params.languageHint}). It may be written in English, Tamil, or mixed Tamil-English ("Tanglish"), often with traditional measurements like tumblers, pinches, handfuls, or smudged ink.

CRITICAL HONESTY & OCR RULES:
1. Extract the raw transcription faithfully in "rawTranscription".
2. Populate title, tamilTitle, description, cuisine, mealType, dietaryType, difficulty, prepTime, cookTime, servings, taughtBy, occasion, familyMemory, ingredients, and steps.
3. NEVER silently guess illegible words or blurred quantities! Whenever a handwriting word, measurement, spice name, or cooking step is smudged, faded, or ambiguous, set "uncertain": true on that ingredient or step, add a clear "uncertainReason" (e.g. "Ink smudged on quantity"), and include the field name in "uncertainFields".
4. Provide a short honest "confidenceSummary" explaining overall legibility so the user can review and confirm before saving.`,
        },
      ],
      config: {
        systemInstruction:
          'Respond strictly in JSON matching the schema. Preserve Tamil script accurately when present. Flag uncertain handwriting explicitly instead of inventing details.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            tamilTitle: { type: Type.STRING },
            description: { type: Type.STRING },
            cuisine: { type: Type.STRING },
            mealType: { type: Type.STRING },
            dietaryType: { type: Type.STRING },
            difficulty: { type: Type.STRING },
            prepTime: { type: Type.INTEGER },
            cookTime: { type: Type.INTEGER },
            servings: { type: Type.INTEGER },
            taughtBy: { type: Type.STRING },
            occasion: { type: Type.STRING },
            familyMemory: { type: Type.STRING },
            rawTranscription: { type: Type.STRING },
            confidenceSummary: { type: Type.STRING },
            uncertainFields: { type: Type.ARRAY, items: { type: Type.STRING } },
            ingredients: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  quantity: { type: Type.STRING },
                  unit: { type: Type.STRING },
                  category: { type: Type.STRING },
                  uncertain: { type: Type.BOOLEAN },
                  uncertainReason: { type: Type.STRING },
                },
                required: ['name', 'quantity', 'unit', 'category', 'uncertain'],
              },
            },
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepNumber: { type: Type.INTEGER },
                  instruction: { type: Type.STRING },
                  durationMinutes: { type: Type.INTEGER },
                  tip: { type: Type.STRING },
                  uncertain: { type: Type.BOOLEAN },
                },
                required: ['stepNumber', 'instruction', 'durationMinutes', 'uncertain'],
              },
            },
          },
          required: [
            'title',
            'description',
            'cuisine',
            'mealType',
            'dietaryType',
            'difficulty',
            'prepTime',
            'cookTime',
            'servings',
            'rawTranscription',
            'confidenceSummary',
            'uncertainFields',
            'ingredients',
            'steps',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '').trim());
    try {
      return validateHandwrittenExtractionResponse(parsed);
    } catch (validationErr) {
      throw new AiServiceError(
        validationErr instanceof Error ? validationErr.message : 'Could not parse handwritten recipe details.',
        422,
        'INVALID_AI_RESPONSE'
      );
    }
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export async function generateIngredientSubstitutions(params: {
  recipeTitle: string;
  ingredient: string;
  dietaryNotes: string;
}) {
  const ai = getClient();
  if (!ai) {
    throw new AiServiceError(
      'Free-tier Gemini AI is unavailable right now. Please configure GEMINI_API_KEY in Settings > Secrets.',
      503,
      'AI_UNAVAILABLE'
    );
  }

  try {
    const response = await ai.models.generateContent({
      model: FREE_TIER_MODEL,
      contents: `Suggest 3 practical kitchen substitutions for "${params.ingredient}" when cooking "${params.recipeTitle}". Dietary notes: ${params.dietaryNotes || 'None'}. Explain ratio and flavor difference concisely.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            substitutions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  substitute: { type: Type.STRING },
                  ratio: { type: Type.STRING },
                  flavorNote: { type: Type.STRING },
                },
                required: ['substitute', 'ratio', 'flavorNote'],
              },
            },
          },
          required: ['substitutions'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '').trim());
    const list = Array.isArray(parsed?.substitutions)
      ? parsed.substitutions.filter(
          (s: any) => s && typeof s === 'object' && String(s.substitute ?? '').trim().length > 0
        )
      : [];
    if (list.length === 0) {
      throw new AiServiceError('No ingredient substitutions were returned. Please retry.', 422, 'INVALID_AI_RESPONSE');
    }
    return list;
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export async function generatePlatingGuide(params: {
  title: string;
  cuisine: string;
  mealType: string;
  ingredients: string[];
  servingStyle: 'banana_leaf' | 'modern_plate' | 'brass_thali';
}) {
  const ai = getClient();
  if (!ai) {
    throw new AiServiceError(
      'Free-tier Gemini AI plating assistant requires GEMINI_API_KEY. Local plating guide remains available.',
      503,
      'AI_UNAVAILABLE'
    );
  }

  try {
    const response = await ai.models.generateContent({
      model: FREE_TIER_MODEL,
      contents: `Design a thoughtful visual plating guide for "${params.title}" (${params.cuisine}, ${params.mealType}) served on a ${params.servingStyle.replace('_', ' ')}. Key ingredients: ${params.ingredients.join(', ')}. Include 4 to 5 positioned zones (center, top-left, top-right, bottom-left, bottom-right) with tone values strictly from [forest, saffron, terracotta, cream, spice].`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            zones: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  position: { type: Type.STRING },
                  label: { type: Type.STRING },
                  item: { type: Type.STRING },
                  description: { type: Type.STRING },
                  tone: { type: Type.STRING },
                },
                required: ['position', 'label', 'item', 'description', 'tone'],
              },
            },
            steps: { type: Type.ARRAY, items: { type: Type.STRING } },
            garnishes: { type: Type.ARRAY, items: { type: Type.STRING } },
            tips: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['title', 'zones', 'steps', 'garnishes', 'tips'],
        },
      },
    });

    const data = JSON.parse((response.text ?? '').trim());
    if (!data || typeof data !== 'object' || !Array.isArray(data.zones) || data.zones.length === 0) {
      throw new AiServiceError('AI returned an incomplete plating layout.', 422, 'INVALID_AI_RESPONSE');
    }
    return {
      servingStyle: params.servingStyle,
      ...data,
      isAiGenerated: true,
    };
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export async function refineFamilyStory(params: {
  draftStory: string;
  familyMember: string;
  occasion: string;
  dishName: string;
}) {
  const ai = getClient();
  if (!ai) {
    throw new AiServiceError('Free-tier Gemini AI story refinement is unavailable without GEMINI_API_KEY.', 503, 'AI_UNAVAILABLE');
  }

  try {
    const response = await ai.models.generateContent({
      model: FREE_TIER_MODEL,
      contents: `Gently polish this family cooking memory into warm, evocative editorial prose (120-160 words) while keeping every personal detail authentic and untouched. Dish: ${params.dishName || 'Family Dish'}. Family member: ${params.familyMember || 'Amma'}. Occasion: ${params.occasion || 'Family meal'}.\n\nDraft:\n${params.draftStory}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            refinedStory: { type: Type.STRING },
          },
          required: ['refinedStory'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return parsed.refinedStory || params.draftStory;
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    throw mapGeminiError(err);
  }
}
