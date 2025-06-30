import React from 'react';

interface SpeechSynthesisVoice {
  voiceURI: string;
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

interface StoryDisplayProps {
  storyText: string | null;
  // Narration props
  isNarrating?: boolean;
  onToggleNarration?: () => void;
  canNarrate?: boolean;
  narrationError?: string | null;
  // Voice selection props
  availableVoices?: SpeechSynthesisVoice[];
  selectedVoiceURI?: string | null;
  onVoiceChange?: (voiceURI: string) => void;
  // Audio recording props
  recordNarrationToggle?: boolean;
  onRecordNarrationToggle?: (enabled: boolean) => void;
  isRecordingAudio?: boolean;
  recordedAudioBlob?: Blob | null;
  onDownloadRecordedAudio?: () => void;
  audioRecordingError?: string | null;
}

const StoryDisplay: React.FC<StoryDisplayProps> = ({ 
  storyText, 
  isNarrating, 
  onToggleNarration,
  canNarrate,
  narrationError,
  availableVoices = [],
  selectedVoiceURI,
  onVoiceChange,
  recordNarrationToggle,
  onRecordNarrationToggle,
  isRecordingAudio,
  recordedAudioBlob,
  onDownloadRecordedAudio,
  audioRecordingError
}) => {
  if (!storyText) {
    return null;
  }

  return (
    <div className="bg-gray-800 p-6 rounded-lg shadow-xl prose prose-invert prose-lg max-w-none">
      <p className="text-gray-300 whitespace-pre-line leading-relaxed">
        {storyText}
      </p>
      
      {/* Narration and Recording Controls Section */}
      {canNarrate && (
        <div className="mt-6 pt-4 border-t border-gray-700 space-y-4">
          {/* Voice Selection */}
          {onVoiceChange && availableVoices.length > 0 && (
            <div className="flex items-center space-x-3">
              <label htmlFor="voiceSelect" className="text-sm font-medium text-gray-300">Narration Voice:</label>
              <select
                id="voiceSelect"
                value={selectedVoiceURI || ""}
                onChange={(e) => onVoiceChange(e.target.value)}
                disabled={isNarrating || isRecordingAudio}
                className="bg-gray-700 border border-gray-600 text-gray-200 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 shadow-sm appearance-none"
                aria-label="Select narration voice"
              >
                <option value="">Browser Default</option>
                {availableVoices.map((voice: SpeechSynthesisVoice) => {
                  const voiceName = voice.name || 'Unnamed Voice';
                  const voiceLang = voice.lang ? `(${voice.lang})` : '';
                  return (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {`${voiceName} ${voiceLang}`.trim()}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* Narration Button */}
          {onToggleNarration && (
            <button
              onClick={onToggleNarration}
              disabled={!storyText || (isRecordingAudio && !isNarrating)} // Disable if recording but not narrating (i.e. recording setup phase)
              className={`px-4 py-2 rounded-md font-semibold text-sm transition-colors w-full sm:w-auto
                ${isNarrating 
                  ? 'bg-red-600 hover:bg-red-700 text-white' 
                  : 'bg-teal-500 hover:bg-teal-600 text-white'
                }
                disabled:bg-gray-500 disabled:cursor-not-allowed`}
              aria-live="polite"
              aria-label={isNarrating ? "Stop narration" : "Narrate story text"}
            >
              {isNarrating ? (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 inline mr-2" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1zm4 0a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  Stop Narration
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 inline mr-2" viewBox="0 0 20 20" fill="currentColor">
                    {/* Speaker icon (simplified) */}
                    <path d="M7 10a3 3 0 013-3h1a3 3 0 013 3v1a3 3 0 01-3 3H10a3 3 0 01-3-3v-1zm1 0a2 2 0 012-2h1a2 2 0 012 2v1a2 2 0 01-2 2H9a2 2 0 01-2-2v-1z" />
                     <path d="M10 3a1 1 0 011 1v1.07A7.001 7.001 0 0117.071 10h1.07A8.002 8.002 0 005.071 3.93L4.364 3.222a1 1 0 111.414-1.414l.707.707A7.963 7.963 0 0010 3zm0 14a7.001 7.001 0 01-6.071-3.07H2.858A8.002 8.002 0 0014.929 17.778l.707.707a1 1 0 101.414-1.414l-.707-.707A7.963 7.963 0 0010 17z" />
                  </svg>
                  Narrate Story
                </>
              )}
            </button>
          )}
          {narrationError && <p className="text-xs text-red-400 mt-1">Narration Error: {narrationError}</p>}
          
          {/* Recording Controls */}
          {onRecordNarrationToggle && (
            <div className="mt-3 space-y-2">
              <label htmlFor="recordToggle" className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  id="recordToggle"
                  checked={recordNarrationToggle}
                  onChange={(e) => onRecordNarrationToggle(e.target.checked)}
                  disabled={isNarrating}
                  className="form-checkbox h-5 w-5 text-blue-600 rounded disabled:opacity-50"
                />
                <span className="text-sm text-gray-300">Record narration for download</span>
              </label>
              {isRecordingAudio && <p className="text-xs text-yellow-400">Recording active... Please complete narration.</p>}
              {audioRecordingError && <p className="text-xs text-red-400 mt-1">Recording Error: {audioRecordingError}</p>}
              {!isRecordingAudio && recordNarrationToggle && !recordedAudioBlob && <p className="text-xs text-blue-400">Recording is armed. Start narration to begin recording via screen/tab audio share.</p>}

              {recordedAudioBlob && onDownloadRecordedAudio && (
                <button
                  onClick={onDownloadRecordedAudio}
                  className="mt-2 px-4 py-2 rounded-md font-semibold text-sm bg-green-600 hover:bg-green-700 text-white transition-colors w-full sm:w-auto"
                  aria-label="Download recorded audio"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 inline mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download Recorded Audio (.webm)
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {!canNarrate && onToggleNarration !== undefined && ( 
         <div className="mt-4 pt-4 border-t border-gray-700">
            <p className="text-sm text-yellow-500">Story narration features (including voice selection and download) are not supported by your browser.</p>
         </div>
      )}
    </div>
  );
};

export default StoryDisplay;
