import React from 'react';
import { UI_SECTIONS } from '../constants';

interface StagePreviewProps {
  groupedPreviewImages: Record<string, string | null>;
  onImageClick: (imageUrl: string) => void;
}

export const StagePreview: React.FC<StagePreviewProps> = ({ groupedPreviewImages, onImageClick }) => {
  const colSpanClasses: { [key: number]: string } = {
    2: 'md:col-span-2',
    3: 'md:col-span-3',
  };

  return (
    <section>
      <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
        {UI_SECTIONS.map(group => {
          const generatedImage = groupedPreviewImages[group.name];
          const isClickable = !!generatedImage;
          
          return (
            <div 
              key={group.name} 
              className={`${colSpanClasses[group.colSpan]} bg-slate-900 border border-slate-700 rounded-lg overflow-hidden flex flex-col items-center justify-center relative group transition-transform duration-200 ${isClickable ? 'cursor-pointer hover:scale-105' : ''}`}
              style={{ aspectRatio: group.ratio }}
              onClick={() => isClickable && onImageClick(generatedImage!)}
              role={isClickable ? 'button' : undefined}
              aria-label={isClickable ? `Enlarge ${group.name.replace('_', ' ')} image` : undefined}
              tabIndex={isClickable ? 0 : -1}
            >
              {generatedImage ? (
                <img src={generatedImage} alt={`${group.name} Preview`} className="w-full h-full object-cover" />
              ) : (
                <div className="text-slate-600 text-center p-4">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="mt-2 font-semibold text-lg">{group.name.replace('_', ' ')}</p>
                </div>
              )}
              {isClickable && (
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};