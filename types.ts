// types.ts

export interface PlayerChoice {
  id: string;
  text: string;
}

export interface StoryResponseFormat {
  sceneDescription: string; // For Imagen
  storyText: string;        // Narrative text to display to the user
  choices: PlayerChoice[];    // Array of choices for the player
  gameOver: boolean;          // Flag indicating if the game has ended
  victory?: boolean;         // Optional flag for win condition
  // Add any other fields the AI might consistently return or you find useful
}

export enum GameState {
  THEME_INPUT = "THEME_INPUT", // User is inputting the initial theme
  GENERATING_STORY = "GENERATING_STORY", // AI is generating story/images
  PLAYING = "PLAYING",         // User is actively playing
  GAME_OVER = "GAME_OVER",       // Game has ended
}

// Ensure the file is treated as a module, even if it only contains types for now.
// export {}; // Not strictly necessary if interfaces/enums are exported.
