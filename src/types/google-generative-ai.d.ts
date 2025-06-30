declare module '@google/generative-ai' {
  export class GoogleGenerativeAI {
    constructor(apiKey: string);
    getGenerativeModel(params: {
      model: string;
      generationConfig?: {
        temperature?: number;
        responseMimeType?: string;
      };
      systemInstruction?: {
        role: string;
        parts: Array<{ text: string }>;
      };
    }): {
      generateContent: (prompt: string) => Promise<{
        response: {
          text: () => string;
        };
      }>;
    };
  }
}
