import { GoogleGenerativeAI } from "@google/generative-ai";
import { NUMBER_OF_IMAGES_PER_SCENE } from '../constants';

// Flag to track if Imagen API is available
let isImagenAvailable = true;

let ai: GoogleGenerativeAI | null = null;

/**
 * Get or initialize the Google Generative AI client
 */
const getAi = (): GoogleGenerativeAI => {
  if (!ai) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("Imagen Service: API_KEY environment variable not set.");
      throw new Error("API_KEY environment variable not set. Please set it to use the application.");
    }
    ai = new GoogleGenerativeAI(apiKey);
  }
  return ai;
};

/**
 * Generate images for a given scene description
 * Currently returns an empty array as image generation requires billing
 * 
 * @param sceneDescription - Description of the scene to generate images for
 * @returns Promise that resolves to an array of image URLs (currently empty)
 */
export const generateImagesForScene = async (sceneDescription: string): Promise<string[]> => {
  // If we've previously determined Imagen is not available, return an empty array immediately
  if (!isImagenAvailable) {
    console.log("Imagen Service: Image generation is disabled (billing required).");
    return [];
  }

  try {
    // Initialize AI client (though we won't use it for now)
    getAi();
    
    // Log the image generation attempt with scene description
    console.log(`Imagen Service: Image generation requested for scene: "${sceneDescription}"`);
    console.log(`Would generate ${NUMBER_OF_IMAGES_PER_SCENE} images if billing was enabled`);
    
    // For now, we'll return an empty array since Imagen API requires billing
    // This will effectively disable image generation
    console.log("Imagen Service: Image generation is disabled (billing required).");
    isImagenAvailable = false;
    return [];
  } catch (error: unknown) {
    console.error("Imagen Service: Error during image generation initialization:", error);
    isImagenAvailable = false;
    
    let errorMessage = 'Failed to initialize image generation';
    
    if (error instanceof Error) {
      errorMessage = error.message;
      
      // Handle API key errors specifically
      if (errorMessage.includes('API_KEY')) {
        throw error; // Re-throw API key errors as they're already well-formatted
      }
    }
    
    throw new Error(errorMessage);
  }
};
