
import React from 'react';
import LoadingIndicator from './LoadingIndicator';

interface VideoDisplayProps {
  videoUrl: string | null;
  altText: string;
  isLoading: boolean;
}

const VideoDisplay: React.FC<VideoDisplayProps> = ({ videoUrl, altText, isLoading }) => {
  return (
    <div className="w-full aspect-video bg-gray-700 rounded-lg shadow-xl overflow-hidden flex items-center justify-center">
      {isLoading && <LoadingIndicator message="Generating video scene..." />}
      {!isLoading && videoUrl && (
        <video
          key={videoUrl} // Helps React efficiently update if URL changes to a new video
          src={`data:video/mp4;base64,${videoUrl}`}
          controls
          autoPlay
          muted // Autoplay often requires muted
          loop
          playsInline // Important for iOS
          className="w-full h-full object-cover"
          aria-label={altText}
        >
          Your browser does not support the video tag.
        </video>
      )}
      {!isLoading && !videoUrl && (
        <div className="text-gray-400 p-4 text-center">No video available for this scene.</div>
      )}
    </div>
  );
};

export default VideoDisplay;
