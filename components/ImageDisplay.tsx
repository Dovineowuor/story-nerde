
import React, { useState, useEffect } from 'react';
import LoadingIndicator from './LoadingIndicator';

interface ImageDisplayProps {
  imageUrls: string[] | null; 
  altText: string; // Theme will be passed here for alt text
  isLoading: boolean;
  themeForFilename?: string; // Optional: for naming downloaded files
}

const SLIDESHOW_INTERVAL = 3500; 

const downloadImage = (base64Image: string, fileName: string) => {
  const link = document.createElement('a');
  link.href = `data:image/jpeg;base64,${base64Image}`;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const ImageDisplay: React.FC<ImageDisplayProps> = ({ imageUrls, altText, isLoading, themeForFilename = "themed-image" }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (isLoading || !imageUrls || imageUrls.length <= 1) {
      return; 
    }
    const intervalId = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % imageUrls.length);
    }, SLIDESHOW_INTERVAL);
    return () => clearInterval(intervalId);
  }, [imageUrls, isLoading]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [imageUrls]);

  const handleDownload = () => {
    if (imageUrls && imageUrls[currentIndex]) {
      // Sanitize theme for filename
      const safeThemeName = themeForFilename.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      downloadImage(imageUrls[currentIndex], `${safeThemeName}_${currentIndex + 1}.jpeg`);
    }
  };

  return (
    <div className="w-full aspect-video bg-gray-700 rounded-lg shadow-xl overflow-hidden flex items-center justify-center relative">
      {isLoading && <LoadingIndicator message="Generating visuals..." />}
      {!isLoading && imageUrls && imageUrls.length > 0 && (
        <img
          key={`${imageUrls[currentIndex]}-${currentIndex}`} 
          src={`data:image/jpeg;base64,${imageUrls[currentIndex]}`}
          alt={`${altText} - Frame ${currentIndex + 1}`}
          className="w-full h-full object-cover transition-opacity duration-500 ease-in-out"
        />
      )}
      {!isLoading && (!imageUrls || imageUrls.length === 0) && (
        <div className="text-gray-400 p-4 text-center">No images generated for this theme.</div>
      )}
      
      {/* Controls and Download Button */}
      {!isLoading && imageUrls && imageUrls.length > 0 && (
        <>
          {/* Slideshow Dots */}
          {imageUrls.length > 1 && (
            <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 flex space-x-2">
              {imageUrls.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentIndex(index)}
                  className={`w-3 h-3 rounded-full ${currentIndex === index ? 'bg-blue-500 ring-2 ring-blue-300' : 'bg-gray-400 hover:bg-gray-300'} transition-all`}
                  aria-label={`Go to image ${index + 1}`}
                />
              ))}
            </div>
          )}
          {/* Download Button */}
          <button
            onClick={handleDownload}
            className="absolute top-3 right-3 bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-full shadow-lg transition-colors"
            aria-label="Download current image"
            title="Download current image"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
};

export default ImageDisplay;
