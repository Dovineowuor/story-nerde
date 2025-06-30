
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { generateInitialStorySegment, generateNextStorySegment } from './services/geminiService';
import { APP_TITLE } from './constants';
import { GameState, StoryResponseFormat, PlayerChoice } from './types';

import LoadingIndicator from './components/LoadingIndicator';
import ErrorAlert from './components/ErrorAlert';
import ImageDisplay from './components/ImageDisplay';
import StoryDisplay from './components/StoryDisplay';
import ChoiceButtons from './components/ChoiceButtons';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.THEME_INPUT);
  const [userThemeInput, setUserThemeInput] = useState<string>("");
  const [activeTheme, setActiveTheme] = useState<string | null>(null);
  
  const [storyHistory, setStoryHistory] = useState<StoryResponseFormat[]>([]);
  const [currentStory, setCurrentStory] = useState<StoryResponseFormat | null>(null);
  const [generatedImageUrls, setGeneratedImageUrls] = useState<string[] | null>(null);
  
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Narration state
  const [canNarrate, setCanNarrate] = useState<boolean>(false);
  const [isNarrating, setIsNarrating] = useState<boolean>(false);
  const [narrationError, setNarrationError] = useState<string | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Voice Customization State
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string | null>(null);

  // Audio Recording State
  const [recordNarrationToggle, setRecordNarrationToggle] = useState<boolean>(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState<boolean>(false);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [audioRecordingError, setAudioRecordingError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);


  const clearError = useCallback(() => {
    setError(null);
    setNarrationError(null);
    setAudioRecordingError(null);
  }, []);

  // Speech Synthesis & Voices Setup
  useEffect(() => {
    if (typeof window.speechSynthesis !== 'undefined') {
      setCanNarrate(true);
      const updateVoices = () => {
        const voices = speechSynthesis.getVoices();
        setAvailableVoices(voices);
        // Do not automatically select a voice URI here, allow browser default unless user picks
      };
      updateVoices(); // Initial fetch
      speechSynthesis.addEventListener('voiceschanged', updateVoices);

      return () => {
        speechSynthesis.removeEventListener('voiceschanged', updateVoices);
        if (speechSynthesis.speaking || speechSynthesis.pending) {
          speechSynthesis.cancel();
        }
        if (utteranceRef.current) {
          utteranceRef.current.onstart = null;
          utteranceRef.current.onend = null;
          utteranceRef.current.onerror = null;
          utteranceRef.current = null; // Clear ref
        }
      };
    } else {
      console.warn("Speech synthesis not supported by this browser.");
      setCanNarrate(false);
    }
  }, []); // Run once on mount

  const stopCurrentNarration = useCallback(() => {
    if (window.speechSynthesis && (speechSynthesis.speaking || speechSynthesis.pending)) {
      speechSynthesis.cancel(); // This will trigger utterance.onend or onerror
    }
    // isNarrating will be set to false in utterance.onend/onerror
  }, []);

  // Stop recording and narration if story changes
  useEffect(() => {
    if (currentStory) { 
        stopCurrentNarration();
        if (isRecordingAudio) {
            stopAudioRecording(); // This ensures MediaRecorder is stopped.
        }
        setRecordedAudioBlob(null); // Clear previous recording
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStory?.storyText]); // Only depend on storyText

  const handleVoiceChange = (voiceURI: string) => {
    setSelectedVoiceURI(voiceURI === "" ? null : voiceURI);
  };

  const handleRecordNarrationToggle = (enabled: boolean) => {
    setRecordNarrationToggle(enabled);
    if (!enabled && isRecordingAudio) { 
      stopAudioRecording();
    }
    if (enabled) {
      setRecordedAudioBlob(null); 
      setAudioRecordingError(null);
    }
  };

  const startAudioRecording = async (): Promise<boolean> => {
    if (!recordNarrationToggle || isRecordingAudio) return false;
    clearError(); // Clear previous recording errors specifically

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setAudioRecordingError("Audio recording (getUserMedia API) is not supported by your browser.");
      return false;
    }
    if (!window.MediaRecorder) {
      setAudioRecordingError("MediaRecorder API is not supported by your browser.");
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        },
        video: false
      });
      mediaStreamRef.current = stream;
      
      stream.getTracks().forEach(track => {
        track.onended = () => {
          stopAudioRecording();
          if (recordNarrationToggle && isRecordingAudio) {
            setAudioRecordingError("Microphone access was revoked during recording.");
            setRecordNarrationToggle(false);
          }
        };
      });

      const options = { mimeType: 'audio/webm' };
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        console.warn(`${options.mimeType} is not supported by MediaRecorder. Recording might fail or use a different format.`);
      }
      mediaRecorderRef.current = new MediaRecorder(stream, options);
      recordedChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        if (recordedChunksRef.current.length > 0) {
          const blob = new Blob(recordedChunksRef.current, { type: options.mimeType });
          setRecordedAudioBlob(blob);
          recordedChunksRef.current = [];
        }
        setIsRecordingAudio(false);
        mediaStreamRef.current?.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
      };
      
      mediaRecorderRef.current.onerror = (event: Event) => {
        console.error("MediaRecorder error:", event);
        let specificErrorMessage = 'An unknown error occurred while trying to record audio.';
        
        const error = (event as any).error as DOMException | undefined;
        if (error) {
          if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
            specificErrorMessage = 'Microphone access was denied. Please allow microphone access to record audio.';
          } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
            specificErrorMessage = 'No microphone found. Please connect a microphone to record audio.';
          } else if (error.name === 'NotReadableError') {
            specificErrorMessage = 'Microphone is already in use by another application.';
          } else if (error.name === 'SecurityError') {
            specificErrorMessage = 'Microphone access is not allowed due to security restrictions.';
          } else if (error.name === 'NotSupportedError') {
            specificErrorMessage = `Audio recording is not supported (${error.name}): ${error.message || 'No specific message'}`;
          } else if (error.message && (error.message.toLowerCase().includes("permission") || error.message.toLowerCase().includes("policy"))) {
            specificErrorMessage = `Cannot record audio due to permissions policy (${error.name}). Please check your browser settings.`;
          } else {
            specificErrorMessage = `Failed to start audio recording (${error.name}): ${error.message || 'No specific message'}`;
          }
        } else {
          const errorString = String(event);
          if (errorString.toLowerCase().includes('not supported')) {
            specificErrorMessage = `Audio recording failed: The operation is not supported by your browser.`;
          } else {
            specificErrorMessage = `An unknown error occurred during audio recording.`;
          }
        }
        
        setAudioRecordingError(specificErrorMessage);
        setIsRecordingAudio(false);
        mediaStreamRef.current?.getTracks().forEach(track => track.stop()); 
        mediaStreamRef.current = null;
      };

      mediaRecorderRef.current.start();
      setIsRecordingAudio(true);
      return true;
    } catch (err: unknown) {
      console.error("Error starting audio recording:", err);
      let specificErrorMessage = 'An unknown error occurred while trying to record audio.';
      
      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          specificErrorMessage = 'Microphone access was denied. Please allow microphone access to record audio.';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          specificErrorMessage = 'No microphone found. Please connect a microphone to record audio.';
        } else if (err.name === 'NotReadableError') {
          specificErrorMessage = 'Microphone is already in use by another application.';
        } else if (err.name === 'SecurityError') {
          specificErrorMessage = 'Microphone access is not allowed due to security restrictions.';
        } else if (err.name === 'NotSupportedError') {
          specificErrorMessage = `Audio recording is not supported (${err.name}): ${err.message || 'No specific message'}`;
        } else if (err.message && (err.message.toLowerCase().includes("permission") || err.message.toLowerCase().includes("policy"))) {
          specificErrorMessage = `Cannot record audio due to permissions policy (${err.name}). Please check your browser settings.`;
        } else {
          specificErrorMessage = `Failed to start audio recording (${err.name}): ${err.message || 'No specific message'}`;
        }
      } else if (err instanceof Error) {
        if (err.message && err.message.toLowerCase().includes("not supported")) {
          specificErrorMessage = 'Audio recording is not supported by your browser or is disabled.';
        } else if (err.message && (err.message.toLowerCase().includes("permission") || err.message.toLowerCase().includes("policy"))) {
          specificErrorMessage = 'Cannot record audio due to permissions policy. Please check your browser settings.';
        } else {
          specificErrorMessage = `Failed to start audio recording: ${err.message || 'Unknown error'}`;
        }
      } else {
        const errorString = String(err);
        if (errorString.toLowerCase().includes('not supported')) {
          specificErrorMessage = 'Audio recording is not supported by your browser.';
        } else {
          specificErrorMessage = 'An unknown error occurred while trying to record audio.';
        }
      }
      
      setAudioRecordingError(specificErrorMessage);
      setIsRecordingAudio(false);
      mediaStreamRef.current?.getTracks().forEach(track => track.stop()); 
      mediaStreamRef.current = null;
      return false;
    }
  };

  const stopAudioRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop(); // This will trigger onstop
    } else { 
        setIsRecordingAudio(false); 
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
    }
  };

  const handleToggleNarration = useCallback(async () => {
    if (!canNarrate || !currentStory?.storyText) return;
    // Clear only narration error, not audio recording error which might be from a separate attempt
    setNarrationError(null); 

    if (speechSynthesis.speaking || speechSynthesis.pending) {
      speechSynthesis.cancel(); 
    } else {
      let recordingWasAttemptedAndFailed = false;
      if (recordNarrationToggle && !isRecordingAudio) {
        setRecordedAudioBlob(null); 
        const successfullyStartedRecording = await startAudioRecording();
        if (!successfullyStartedRecording) {
          recordingWasAttemptedAndFailed = true;
        }
      }

      if (recordingWasAttemptedAndFailed) {
        // Error message is set by startAudioRecording
        // Optionally untoggle if recording failed:
        // setRecordNarrationToggle(false); 
        return; 
      }

      const utterance = new SpeechSynthesisUtterance(currentStory.storyText);
      utteranceRef.current = utterance;

      if (selectedVoiceURI) {
        const voice = availableVoices.find(v => v.voiceURI === selectedVoiceURI);
        if (voice) utterance.voice = voice;
      }
      
      utterance.onstart = () => {
        setIsNarrating(true);
        setNarrationError(null);
      };
      utterance.onend = () => {
        setIsNarrating(false);
        if (isRecordingAudio) { 
           setTimeout(() => { 
            stopAudioRecording();
          }, 250); 
        }
        utteranceRef.current = null;
      };
      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        console.error('Speech synthesis error:', event.error, event);
        setNarrationError(`Speech error: ${event.error}.`);
        setIsNarrating(false);
        if (isRecordingAudio) { 
          stopAudioRecording();
          setAudioRecordingError("Narration error occurred, recording stopped.");
        }
        utteranceRef.current = null;
      };
      speechSynthesis.speak(utterance);
    }
  }, [canNarrate, currentStory?.storyText, recordNarrationToggle, isRecordingAudio, selectedVoiceURI, availableVoices, startAudioRecording ]);


  const handleDownloadRecordedAudio = () => {
    if (!recordedAudioBlob) {
      setAudioRecordingError("No recorded audio available to download.");
      return;
    }
    const url = URL.createObjectURL(recordedAudioBlob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    const filename = activeTheme ? activeTheme.replace(/[^a-z0-9]/gi, '_').toLowerCase() : 'narrated_story';
    a.download = `${filename}_narration.webm`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    setRecordedAudioBlob(null); 
    setRecordNarrationToggle(false); 
  };


  useEffect(() => {
    if (gameState === GameState.THEME_INPUT && !process.env.GEMINI_API_KEY) {
      setError(`Welcome to ${APP_TITLE}! To begin, please ensure your GEMINI_API_KEY is configured (see index.html).`);
    }
  }, [gameState]);

  const handleStartAdventure = useCallback(async () => {
    if (!userThemeInput.trim()) {
      setError("Please enter your story theme or premise.");
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      setError("GEMINI_API_KEY is not configured. Please set it in index.html.");
      return;
    }

    clearError();
    stopCurrentNarration();
    if (isRecordingAudio) stopAudioRecording();
    setRecordNarrationToggle(false);
    setRecordedAudioBlob(null);

    setIsLoading(true);
    setGameState(GameState.GENERATING_STORY);
    setActiveTheme(userThemeInput);
    setStoryHistory([]);
    setCurrentStory(null);
    setGeneratedImageUrls(null);

    try {
      const initialSegment = await generateInitialStorySegment(userThemeInput);
      setCurrentStory(initialSegment);
      setStoryHistory([initialSegment]);

      // Image generation is currently disabled as it requires billing
      // Keeping this as a placeholder for when image generation is re-enabled
      setGeneratedImageUrls([]);
      
      setGameState(initialSegment.gameOver ? GameState.GAME_OVER : GameState.PLAYING);
    } catch (e) {
      console.error("Error starting adventure:", e);
      const errorMessage = e instanceof Error ? e.message : "An unknown error occurred.";
      setError(`Failed to start adventure: ${errorMessage}`);
      setGameState(GameState.THEME_INPUT);
    } finally {
      setIsLoading(false);
    }
  }, [userThemeInput, clearError, stopCurrentNarration, isRecordingAudio]);

  const handleChoiceSelected = useCallback(async (choice: PlayerChoice) => {
    if (!activeTheme || !currentStory || currentStory.gameOver) return;

    clearError();
    stopCurrentNarration();
    if (isRecordingAudio) stopAudioRecording();
    setRecordedAudioBlob(null); 


    setIsLoading(true);
    setGameState(GameState.GENERATING_STORY);

    try {
      const nextSegment = await generateNextStorySegment(activeTheme, storyHistory, choice.text);
      setCurrentStory(nextSegment);
      setStoryHistory(prev => [...prev, nextSegment]);

      // Image generation is currently disabled as it requires billing
      // Keeping this as a placeholder for when image generation is re-enabled
      setGeneratedImageUrls(nextSegment.sceneDescription ? [] : null);
      
      setGameState(nextSegment.gameOver ? GameState.GAME_OVER : GameState.PLAYING);
    } catch (e) {
      console.error("Error processing choice:", e);
      const errorMessage = e instanceof Error ? e.message : "An unknown error occurred.";
      setError(`Failed to advance story: ${errorMessage}`);
      setGameState(GameState.PLAYING); 
    } finally {
      setIsLoading(false);
    }
  }, [activeTheme, storyHistory, currentStory, clearError, stopCurrentNarration, isRecordingAudio]);
  
  const handleRestart = () => {
    stopCurrentNarration();
    if (isRecordingAudio) stopAudioRecording();
    setGameState(GameState.THEME_INPUT);
    setUserThemeInput("");
    setActiveTheme(null);
    setStoryHistory([]);
    setCurrentStory(null);
    setGeneratedImageUrls(null);
    setError(null);
    setNarrationError(null);
    setAudioRecordingError(null);
    setIsLoading(false);
    setRecordNarrationToggle(false);
    setRecordedAudioBlob(null);
    setSelectedVoiceURI(null); 
  };

  const renderContent = () => {
    if (gameState === GameState.THEME_INPUT || (isLoading && !activeTheme) ) {
      return (
        <div className="bg-gray-800 p-6 rounded-lg shadow-xl">
          <label htmlFor="themeInput" className="block text-xl font-semibold mb-3 text-gray-200">
            Enter Your Adventure Theme:
          </label>
          <textarea
            id="themeInput"
            value={userThemeInput}
            onChange={(e) => setUserThemeInput(e.target.value)}
            placeholder="e.g., 'A detective solving a mystery in a city where dreams are currency' or 'Knights on a quest for a legendary artifact in a cursed land'"
            className="w-full h-32 p-3 bg-gray-700 text-gray-100 border border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow resize-y"
            disabled={isLoading}
            aria-label="Adventure theme input"
          />
          <button
            onClick={handleStartAdventure}
            disabled={isLoading || !process.env.GEMINI_API_KEY}
            className="mt-4 w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-500 text-white font-bold py-3 px-6 rounded-lg shadow-md text-lg transition-all duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-purple-400 focus:ring-opacity-75 transform hover:scale-105 disabled:transform-none"
          >
            {isLoading ? "Starting..." : "Start Adventure"}
          </button>
          {!process.env.GEMINI_API_KEY && (
              <p className="text-yellow-400 text-sm mt-3 text-center">GEMINI_API_KEY not detected. Please configure it in index.html.</p>
            )}
        </div>
      );
    }

    return (
      <>
        {activeTheme && (
            <div className="mb-6 p-4 bg-gray-800 rounded-lg shadow-md">
                <p className="text-sm text-gray-400">Current Theme:</p>
                <p className="text-lg text-teal-400 italic">"{activeTheme}"</p>
            </div>
        )}
        {(isLoading && gameState === GameState.GENERATING_STORY) && <LoadingIndicator message="Crafting the next chapter..." size="lg" />}
        
        {generatedImageUrls && (!isLoading || gameState !== GameState.GENERATING_STORY || storyHistory.length > 0) && (
          <div className="mb-6">
            <ImageDisplay 
              imageUrls={generatedImageUrls}
              altText={`Visuals for: ${currentStory?.sceneDescription || activeTheme || 'Current scene'}`}
              isLoading={isLoading && !generatedImageUrls && gameState === GameState.GENERATING_STORY} 
              themeForFilename={activeTheme?.replace(/[^a-z0-9]/gi, '_').toLowerCase() || "story_scene"}
            />
          </div>
        )}

        {currentStory && (
          <StoryDisplay 
            storyText={currentStory.storyText}
            isNarrating={isNarrating}
            onToggleNarration={handleToggleNarration}
            canNarrate={canNarrate}
            narrationError={narrationError}
            // Voice selection props
            availableVoices={availableVoices}
            selectedVoiceURI={selectedVoiceURI}
            onVoiceChange={handleVoiceChange}
            // Recording props
            recordNarrationToggle={recordNarrationToggle}
            onRecordNarrationToggle={handleRecordNarrationToggle}
            isRecordingAudio={isRecordingAudio}
            recordedAudioBlob={recordedAudioBlob}
            onDownloadRecordedAudio={handleDownloadRecordedAudio}
            audioRecordingError={audioRecordingError}
          />
        )}

        {gameState === GameState.PLAYING && currentStory && !currentStory.gameOver && (
          <ChoiceButtons choices={currentStory.choices} onChoiceSelect={handleChoiceSelected} disabled={isLoading} />
        )}

        {gameState === GameState.GAME_OVER && currentStory && (
          <div className="mt-8 text-center p-6 bg-gray-800 rounded-lg shadow-xl">
            <h2 className="text-3xl font-bold mb-4 text-red-500">
              {currentStory.victory ? "Victory!" : "Game Over"}
            </h2>
             <StoryDisplay // Display final story segment again for narration
              storyText={currentStory.storyText} 
              isNarrating={isNarrating}
              onToggleNarration={handleToggleNarration}
              canNarrate={canNarrate}
              narrationError={narrationError}
              availableVoices={availableVoices}
              selectedVoiceURI={selectedVoiceURI}
              onVoiceChange={handleVoiceChange}
              recordNarrationToggle={recordNarrationToggle}
              onRecordNarrationToggle={handleRecordNarrationToggle}
              isRecordingAudio={isRecordingAudio}
              recordedAudioBlob={recordedAudioBlob}
              onDownloadRecordedAudio={handleDownloadRecordedAudio}
              audioRecordingError={audioRecordingError}
            />
            <button
              onClick={handleRestart}
              className="mt-6 bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg shadow-md text-lg transition-colors"
            >
              Start New Adventure
            </button>
          </div>
        )}
         {(gameState === GameState.PLAYING || gameState === GameState.GENERATING_STORY) && (
             <button
              onClick={handleRestart}
              className="mt-8 w-full bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded-lg shadow-md text-sm transition-colors"
            >
              Restart with New Theme
            </button>
         )}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center p-4 sm:p-8">
      <header className="w-full max-w-4xl mb-8 text-center">
        <h1 className="text-5xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 py-2">
          {APP_TITLE}
        </h1>
        <p className="text-lg text-gray-400 mt-2">Craft a theme, and embark on an AI-generated visual and audio adventure!</p>
      </header>
      
      <main className="w-full max-w-4xl space-y-6">
        {error && <ErrorAlert message={error} onClear={clearError} />}
        {narrationError && <ErrorAlert message={`Narration issue: ${narrationError}`} onClear={() => setNarrationError(null)} />}
        {audioRecordingError && <ErrorAlert message={`Audio recording issue: ${audioRecordingError}`} onClear={() => setAudioRecordingError(null)} />}
        {renderContent()}
      </main>

      <footer className="w-full max-w-4xl mt-12 text-center text-gray-500 text-sm">
        <p>Powered by Gemini and Imagen. All story elements and visuals are AI-generated. Narration by browser Speech Synthesis.</p>
        <p>Audio recording functionality may require screen/tab audio sharing permission. Ensure your browser supports these features.</p>
      </footer>
    </div>
  );
};

export default App;
