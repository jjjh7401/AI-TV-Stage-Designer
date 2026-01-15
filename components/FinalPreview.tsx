
import React from 'react';

interface FinalPreviewProps {
  stitchedImage: string | null;
  onImageClick: (imageUrl: string) => void;
}

export const FinalPreview: React.FC<FinalPreviewProps> = ({ stitchedImage, onImageClick }) => {
  if (!stitchedImage) {
    return null;
  }

  return (
    <section className="mt-12">
      <h2 className="text-2xl font-bold text-center mb-4">최종 파노라마 디자인 (Final Panoramic Design)</h2>
      <div 
        className="bg-slate-800 rounded-lg overflow-hidden border border-slate-700 p-2 group relative cursor-pointer"
        onClick={() => onImageClick(stitchedImage)}
        role="button"
        aria-label="Enlarge and edit final design"
        tabIndex={0}
      >
        <img 
          src={stitchedImage} 
          alt="Final stitched panoramic stage design" 
          className="w-full h-auto object-contain"
        />
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-white mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            <span className="text-white text-lg font-bold">Edit Image</span>
        </div>
      </div>
       <div className="text-center mt-4">
        <a
          href={stitchedImage}
          download="ai-stage-panorama.png"
          className="px-6 py-2 bg-green-600 text-white font-bold rounded-lg shadow-md hover:bg-green-500 transition-colors"
        >
          Download Panorama
        </a>
      </div>
    </section>
  );
};
