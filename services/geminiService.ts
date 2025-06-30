
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GEMINI_MODEL_NAME, STORY_GENERATION_WITH_THEME_PROMPT_SYSTEM_INSTRUCTION, MAX_RETRIES, INITIAL_RETRY_DELAY_MS } from '../constants';
import { StoryResponseFormat, PlayerChoice } from "../types";

let ai: GoogleGenerativeAI | null = null;

const getAi = (): GoogleGenerativeAI => {
  if (!ai) {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      console.error("Gemini Service: VITE_GEMINI_API_KEY environment variable not set.");
      throw new Error("API key not configured. Please check your .env file.");
    }
    ai = new GoogleGenerativeAI(apiKey);
  }
  return ai;
};

const parseJsonSafely = (jsonString: string): StoryResponseFormat | null => {
  let cleanJsonString = jsonString.trim();

  const fenceRegex = /^```(?:json)?\s*\n?(.*?)\n?\s*```$/s;
  const match = cleanJsonString.match(fenceRegex);
  if (match && match[1]) {
    cleanJsonString = match[1].trim();
  }

  const knownBadTokens = [
    "조회가능", 
    "Tapioca:", 
    "configured.\"",
    "thawing your",
    'synergistic to "2",',
    "callback:", 
    "maxillary wall and floor and the zygomatic arch."
  ];

  for (const token of knownBadTokens) {
    const tokenRegex = new RegExp(`^\\s*${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*?$`, "gm");
    cleanJsonString = cleanJsonString.replace(tokenRegex, '');
  }
  cleanJsonString = cleanJsonString.split('\n').filter(line => line.trim() !== '').join('\n');


  try {
    const parsed = JSON.parse(cleanJsonString);

    if (
      parsed &&
      typeof parsed.sceneDescription === 'string' &&
      typeof parsed.storyText === 'string' &&
      Array.isArray(parsed.choices) &&
      typeof parsed.gameOver === 'boolean' &&
      parsed.choices.every((c: PlayerChoice) => c && typeof c.id === 'string' && typeof c.text === 'string')
    ) {
      return parsed as StoryResponseFormat;
    }
    console.error("Gemini Service: Parsed JSON does not match StoryResponseFormat:", parsed);
    console.error("Gemini Service: Cleaned string before parsing attempted (problematic parsing):\n", cleanJsonString);
    return null;
  } catch (error) {
    console.error("Gemini Service: Failed to parse JSON response:", error);
    console.error("Gemini Service: Original raw string before cleaning:\n", jsonString);
    console.error("Gemini Service: Attempted clean string before parsing:\n", cleanJsonString);
    return null;
  }
};


const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const generateStoryContent = async (prompt: string, attempt = 1): Promise<StoryResponseFormat> => {
  const genAI = getAi();
  
  try {
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL_NAME,
      generationConfig: {
        temperature: 0.75,
        responseMimeType: "application/json",
      },
      systemInstruction: {
        role: "model",
        parts: [{ text: STORY_GENERATION_WITH_THEME_PROMPT_SYSTEM_INSTRUCTION }],
      },
    });

    console.log(`Attempt ${attempt} to generate story content...`);
    
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const rawText = response.text();
    
    if (!rawText) {
      throw new Error("Received empty response from the AI model");
    }
    
    console.log("Raw API response:", rawText);
    
    let storyData = parseJsonSafely(rawText);
    
    // If first parse fails, try to extract JSON from markdown code blocks
    if (!storyData) {
      console.log("Initial parse failed, trying to extract JSON from markdown...");
      const jsonMatch = rawText.match(/```(?:json)?\n([\s\S]*?)\n```/);
      if (jsonMatch && jsonMatch[1]) {
        storyData = parseJsonSafely(jsonMatch[1]);
      }
    }

    if (!storyData) {
      console.error("Gemini Service: Invalid story format from Gemini. Raw response text was:\n", rawText);
      throw new Error("Received invalid story format from AI. The AI's response could not be reliably parsed into the expected JSON structure even after cleaning attempts.");
    }
    
    return storyData;

  } catch (error: any) {
    console.error(`Gemini Service: Error during story content generation (Attempt ${attempt}):`, error);
    
    // Check if we should retry
    const isRetryable = 
      error.message?.includes('overloaded') || 
      error.message?.includes('503') || 
      error.message?.includes('429') ||
      error.message?.includes('RESOURCE_EXHAUSTED');
    
    if (isRetryable && attempt < MAX_RETRIES) {
      const delayMs = INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt - 1);
      console.log(`Retrying in ${delayMs}ms... (Attempt ${attempt + 1}/${MAX_RETRIES})`);
      await delay(delayMs);
      return generateStoryContent(prompt, attempt + 1);
    }

    let finalErrorMessage: string;

    if (error instanceof Error) {
      let currentErrorMessage = error.message;

      // Prioritize specific errors already formatted well
      if (currentErrorMessage.startsWith("Received invalid story format from AI") || 
          currentErrorMessage.startsWith("API_KEY environment variable not set")) {
          throw error;
      }

      // Handle API errors
      try {
        if (typeof currentErrorMessage === 'string' && currentErrorMessage.trim().startsWith('{')) {
          const parsedError = JSON.parse(currentErrorMessage);
          if (parsedError.error?.message) {
            if (parsedError.error.code === 429 || parsedError.error.status === "RESOURCE_EXHAUSTED") {
              currentErrorMessage = `Gemini API Quota/Overloaded: ${parsedError.error.message}. Please try again later or check your Google AI plan and billing details.`;
            } else {
              currentErrorMessage = `Gemini API Error: ${parsedError.error.message} (Status: ${parsedError.error.status || 'N/A'})`;
            }
          }
        }
      } catch (parseError) {
        console.warn("Could not parse error message:", parseError);
      }
      
      // Handle specific error cases
      if (currentErrorMessage.includes("overloaded") || currentErrorMessage.includes("503")) {
        currentErrorMessage = "The AI model is currently overloaded. Please try again in a few moments.";
      } else if (currentErrorMessage.includes("candidate.safetyRatings") || currentErrorMessage.toUpperCase().includes("SAFETY")) {
        currentErrorMessage = "Story generation failed due to content safety filters. Please adjust your theme or try a different approach.";
      } else if (currentErrorMessage.includes("API key not valid")) {
        currentErrorMessage = "Invalid API key. Please check your Google AI API key in the .env file.";
      }
      
      finalErrorMessage = currentErrorMessage;
    } else {
      finalErrorMessage = `An error occurred: ${String(error)}`;
    }
    
    throw new Error(finalErrorMessage);
  }
}

export const generateInitialStorySegment = async (theme: string): Promise<StoryResponseFormat> => {
  const prompt = `${STORY_GENERATION_WITH_THEME_PROMPT_SYSTEM_INSTRUCTION}\n\nUser's Theme: "${theme}"\n\nGenerate the opening story segment.`;
  return generateStoryContent(prompt);
};

export const generateNextStorySegment = async (
  theme: string,
  storyHistory: StoryResponseFormat[],
  userChoiceText: string
): Promise<StoryResponseFormat> => {
  const lastSegment = storyHistory[storyHistory.length - 1];
  const historyContext = `Previously: ${lastSegment.storyText.substring(0,150)}...\nPlayer chose: "${userChoiceText}"`;

  const prompt = `${STORY_GENERATION_WITH_THEME_PROMPT_SYSTEM_INSTRUCTION}\n\nUser's Theme: "${theme}"\n\n${historyContext}\n\nGenerate the next story segment.`;
  return generateStoryContent(prompt);
};
