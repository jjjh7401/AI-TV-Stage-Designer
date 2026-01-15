
import React from 'react';
import type { SectionImageState } from '../App';

interface IntermediatePreviewsProps {
  images: {
    'Side_L': SectionImageState;
    'Main Stage': SectionImageState;
    'Side_R': SectionImageState;
  };
  prompts: {
    'Side_L': string;
    'Main Stage': string;
    'Side_R': string;
  };
  onGenerateSectionImage: (sectionName: 'Side_L' | 'Main Stage' | 'Side_R') => void;
  isBusy: boolean;
  onImageClick: (imageUrl: string) => void;
  onGenerateSidePrompts: () => void;
  isGeneratingSidePrompts: boolean;
}

const SectionPreview: React.FC<{
  title: string;
  image: SectionImageState;
  prompt: string;
  onGenerate: () => void;
  isBusy: boolean;
  onImageClick: (imageUrl: string) => void;
  isDisabled: boolean;
}> = ({ title, image, prompt, onGenerate, isBusy, onImageClick, isDisabled }) => {
  const hasPrompt = prompt && prompt.trim().length > 0;
  const displayName = title.replace('_', ' ');
  const isClickable = !!image.url;
  
  return (
    <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700 flex flex-col space-y-3">
      <h3 className="text-xl font-bold text-center text-slate-300">{displayName}</h3>
      <div 
        className={`aspect-[21/9] bg-slate-900 rounded-md flex items-center justify-center relative overflow-hidden group ${isClickable ? 'cursor-pointer' : ''}`}
        onClick={() => isClickable && onImageClick(image.url!)}
        role={isClickable ? 'button' : undefined}
        aria-label={isClickable ? `Enlarge ${displayName} image` : undefined}
        tabIndex={isClickable ? 0 : -1}
      >
        {image.isLoading && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-10">
            <div className="w-8 h-8 border-2 border-slate-500 border-t-indigo-400 rounded-full animate-spin"></div>
          </div>
        )}
        {image.url ? (
          <img src={image.url} alt={`${displayName} Preview`} className="w-full h-full object-cover" />
        ) : (
          <div className="text-slate-600 text-center p-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="mt-1 text-sm">Generate an image</p>
          </div>
        )}
        {isClickable && !image.isLoading && (
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
        )}
      </div>
      <button
        onClick={onGenerate}
        disabled={isBusy || image.isLoading || !hasPrompt || isDisabled}
        className="w-full px-4 py-2 bg-sky-600 text-white font-semibold rounded-lg shadow-md hover:bg-sky-500 disabled:bg-slate-700 disabled:cursor-not-allowed disabled:text-slate-400 transition-colors"
        title={!hasPrompt ? "Generate prompts first" : isDisabled ? "Generate Main Stage first" : `Generate ${displayName} image`}
      >
        {image.isLoading ? 'Generating...' : `Generate ${displayName}`}
      </button>
    </div>
  );
};


export const IntermediatePreviews: React.FC<IntermediatePreviewsProps> = ({ images, prompts, onGenerateSectionImage, isBusy, onImageClick, onGenerateSidePrompts, isGeneratingSidePrompts }) => {
  const mainStageExists = !!images['Main Stage'].url;
  
  return (
    <section>
      <h2 className="text-2xl font-bold text-center mb-6">1. Generate Individual Stage Sections (21:9)</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SectionPreview 
          title="Side_L"
          image={images['Side_L']}
          prompt={prompts['Side_L']}
          onGenerate={() => onGenerateSectionImage('Side_L')}
          isBusy={isBusy}
          onImageClick={onImageClick}
          isDisabled={!mainStageExists}
        />
        <SectionPreview 
          title="Main Stage"
          image={images['Main Stage']}
          prompt={prompts['Main Stage']}
          onGenerate={() => onGenerateSectionImage('Main Stage')}
          isBusy={isBusy}
          onImageClick={onImageClick}
          isDisabled={false}
        />
        <SectionPreview 
          title="Side_R"
          image={images['Side_R']}
          prompt={prompts['Side_R']}
          onGenerate={() => onGenerateSectionImage('Side_R')}
          isBusy={isBusy}
          onImageClick={onImageClick}
          isDisabled={!mainStageExists}
        />
      </div>
      <div className="text-center mt-6">
        <button
          onClick={onGenerateSidePrompts}
          disabled={isBusy || isGeneratingSidePrompts || !mainStageExists}
          className="px-8 py-3 bg-violet-600 text-white font-bold rounded-lg shadow-md hover:bg-violet-500 disabled:bg-slate-700 disabled:cursor-not-allowed disabled:text-slate-400 transition-all duration-300 transform hover:scale-105"
          title={!mainStageExists ? "Generate Main Stage image first to enable this" : "Generate prompts for Side L and Side R"}
        >
          {isGeneratingSidePrompts ? 'Generating...' : 'Side 프롬프트 생성 (Generate Side Prompts)'}
        </button>
      </div>
    </section>
  );
};
