
import React, { useState, useCallback, useEffect } from 'react';
import { Header } from './components/Header';
import { SectionInputs } from './components/SectionInputs';
import { Loader } from './components/Loader';
import { FinalPreview } from './components/FinalPreview';
import { Modal } from './components/Modal';
import { IntermediatePreviews } from './components/IntermediatePreviews';
import { UI_SECTIONS, PRODUCT_CATEGORIES } from './constants';
import type { GroupSectionData } from './types';
import { generateWideImage, generateAdjacentImage, editPanorama, generateConceptAndMainPrompt, generateSidePrompts, synthesizePanoramaFromParts } from './services/geminiService';

const initialUiSections = UI_SECTIONS.reduce<Record<string, GroupSectionData>>((acc, section) => {
  acc[section.name] = { referenceImages: [], prompt: '' };
  return acc;
}, {});

export interface SectionImageState {
  url: string | null;
  base64: string | null;
  mimeType: string | null;
  isLoading: boolean;
}

const initialImageState: Record<string, SectionImageState> = {
  'Side_L': { url: null, base64: null, mimeType: null, isLoading: false },
  'Main Stage': { url: null, base64: null, mimeType: null, isLoading: false },
  'Side_R': { url: null, base64: null, mimeType: null, isLoading: false },
};

function App() {
  const [hasApiKey, setHasApiKey] = useState(false);
  const [productCategory, setProductCategory] = useState(PRODUCT_CATEGORIES[0].name);
  const [productDescription, setProductDescription] = useState('');
  const [designConcept, setDesignConcept] = useState('');
  const [globalReferences, setGlobalReferences] = useState<File[]>([]);
  const [uiSectionsData, setUiSectionsData] = useState<Record<string, GroupSectionData>>(initialUiSections);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingConcept, setIsGeneratingConcept] = useState(false);
  const [isGeneratingSidePrompts, setIsGeneratingSidePrompts] = useState(false);
  const [isGeneratingSectionImage, setIsGeneratingSectionImage] = useState(false);
  const [isModifyingPanorama, setIsModifyingPanorama] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [finalPanorama, setFinalPanorama] = useState<string | null>(null);
  const [modalImageUrl, setModalImageUrl] = useState<string | null>(null);
  const [intermediateImages, setIntermediateImages] = useState(initialImageState);

  useEffect(() => {
    const checkKey = async () => {
      if ((window as any).aistudio && (window as any).aistudio.hasSelectedApiKey) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      } else {
        setHasApiKey(true); // Fallback for local dev
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    if ((window as any).aistudio && (window as any).aistudio.openSelectKey) {
        await (window as any).aistudio.openSelectKey();
        setHasApiKey(true);
    }
  };

  const handleCategoryChange = (categoryName: string) => {
    setProductCategory(categoryName);
  };

  const handleOpenModal = (imageUrl: string) => {
    setModalImageUrl(imageUrl);
  };

  const handleCloseModal = () => {
    setModalImageUrl(null);
  };

  const handleUiSectionDataChange = useCallback((sectionName: string, data: Partial<GroupSectionData>) => {
    setUiSectionsData(prev => ({
      ...prev,
      [sectionName]: { ...prev[sectionName], ...data }
    }));
  }, []);
  
  const handleGenerateConceptAndMainPrompt = async () => {
    if (!productDescription || globalReferences.length === 0) {
      setError("Please provide a product description and at least one global reference image before generating.");
      return;
    }
    setIsGeneratingConcept(true);
    setError(null);
    setFinalPanorama(null);
    setIntermediateImages(initialImageState);
    setLoadingMessage("AI is creating a design concept and main stage prompt...");

    try {
      const { designConcept: newDesignConcept, mainPrompt } = await generateConceptAndMainPrompt(
        productCategory,
        productDescription,
        globalReferences,
        uiSectionsData['Main Stage']
      );

      setDesignConcept(newDesignConcept);
      setUiSectionsData(prev => ({
        ...prev,
        'Main Stage': { ...prev['Main Stage'], prompt: mainPrompt },
        // Clear old side prompts as they are now invalid
        'Side_L': { ...prev['Side_L'], prompt: '' },
        'Side_R': { ...prev['Side_R'], prompt: '' },
      }));

    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(`Failed to generate concept and main prompt: ${errorMessage}`);
    } finally {
      setIsGeneratingConcept(false);
    }
  };

  const handleGenerateSidePrompts = async () => {
    const mainStageImage = intermediateImages['Main Stage'];
    if (!mainStageImage.base64 || !mainStageImage.mimeType) {
        setError('Please generate the Main Stage image before generating side prompts.');
        return;
    }
    
    setIsGeneratingSidePrompts(true);
    setError(null);
    setLoadingMessage("AI is analyzing the main stage to generate side prompts...");
    
    try {
        const { side_l, side_r } = await generateSidePrompts(
            designConcept,
            { base64: mainStageImage.base64, mimeType: mainStageImage.mimeType },
            uiSectionsData['Side_L'],
            uiSectionsData['Side_R']
        );
        
        setUiSectionsData(prev => ({
            ...prev,
            'Side_L': { ...prev['Side_L'], prompt: side_l },
            'Side_R': { ...prev['Side_R'], prompt: side_r },
        }));

    } catch (err) {
        console.error(err);
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        setError(`Failed to generate side prompts: ${errorMessage}`);
    } finally {
        setIsGeneratingSidePrompts(false);
    }
  };

  const handleGenerateSectionImage = async (sectionName: 'Side_L' | 'Main Stage' | 'Side_R') => {
    const sectionData = uiSectionsData[sectionName];
    const prompt = sectionData.prompt;
    if (!prompt) {
      setError(`Please generate or write a prompt for ${sectionName} first.`);
      return;
    }
    
    setIsGeneratingSectionImage(true);
    setIntermediateImages(prev => ({ ...prev, [sectionName]: { ...prev[sectionName], isLoading: true } }));
    setError(null);

    try {
      let result: { base64: string; mimeType: string; };

      if (sectionName === 'Main Stage') {
        result = await generateWideImage(prompt);
      } else {
        const mainStageImage = intermediateImages['Main Stage'];
        if (!mainStageImage.base64 || !mainStageImage.mimeType) {
          setError('Please generate the Main Stage image first.');
          setIntermediateImages(prev => ({ ...prev, [sectionName]: { ...prev[sectionName], isLoading: false } }));
          return;
        }
        const direction = sectionName === 'Side_L' ? 'left' : 'right';
        result = await generateAdjacentImage(
          { base64: mainStageImage.base64, mimeType: mainStageImage.mimeType },
          prompt,
          direction,
          sectionData.referenceImages // Pass reference images
        );
      }
      
      const { base64, mimeType } = result;
      const url = `data:${mimeType};base64,${base64}`;
      setIntermediateImages(prev => ({
        ...prev,
        [sectionName]: { url, base64, mimeType, isLoading: false }
      }));

    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(`Failed to generate image for ${sectionName}: ${errorMessage}`);
      setIntermediateImages(prev => ({ ...prev, [sectionName]: { ...prev[sectionName], isLoading: false } }));
    } finally {
        setIsGeneratingSectionImage(false);
    }
  };

  const handleSynthesizePanorama = async () => {
    const { 'Main Stage': main, 'Side_L': side_l, 'Side_R': side_r } = intermediateImages;
    if (!main.base64 || !side_l.base64 || !side_r.base64) {
      setError("Please generate all three individual section images first.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setFinalPanorama(null);
    setLoadingMessage('Synthesizing panoramic image...');

    try {
      const finalResult = await synthesizePanoramaFromParts(
        { base64: main.base64, mimeType: main.mimeType! },
        { base64: side_l.base64, mimeType: side_l.mimeType! },
        { base64: side_r.base64, mimeType: side_r.mimeType! },
        designConcept,
        globalReferences
      );

      const dataUrl = `data:${finalResult.mimeType};base64,${finalResult.base64}`;
      setFinalPanorama(dataUrl);
      setLoadingMessage('Synthesis complete!');

    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(`Synthesis failed: ${errorMessage}`);
      setLoadingMessage('Synthesis failed.');
    } finally {
      setTimeout(() => setIsLoading(false), 3000);
    }
  };

  const handleModifyPanorama = async (prompt: string, mask: { base64: string; mimeType: string } | null) => {
    if (!finalPanorama || !prompt) {
      setError("No panorama image or edit prompt provided.");
      return;
    }

    setIsModifyingPanorama(true);
    setLoadingMessage('Applying modifications to panorama...');
    setError(null);

    try {
      const [header, base64Data] = finalPanorama.split(',');
      const mimeType = header.match(/:(.*?);/)?.[1] || 'image/png';

      const result = await editPanorama(
        { base64: base64Data, mimeType: mimeType },
        prompt,
        mask ?? undefined
      );

      const dataUrl = `data:${result.mimeType};base64,${result.base64}`;
      setFinalPanorama(dataUrl);
      setLoadingMessage('Modification complete!');
      handleCloseModal(); // Close modal on success
    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(`Panorama modification failed: ${errorMessage}`);
      setLoadingMessage('Modification failed.');
    } finally {
      // Use a timeout to let user see "complete" message
      setTimeout(() => setIsModifyingPanorama(false), 2000);
    }
  };

  const handleClearAll = () => {
    setProductCategory(PRODUCT_CATEGORIES[0].name);
    setProductDescription('');
    setDesignConcept('');
    setGlobalReferences([]);
    setUiSectionsData(initialUiSections);
    setFinalPanorama(null);
    setError(null);
    setIntermediateImages(initialImageState);
  };

  const areAllSectionsGenerated = intermediateImages['Main Stage'].url && intermediateImages['Side_L'].url && intermediateImages['Side_R'].url;
  const isBusy = isLoading || isGeneratingConcept || isGeneratingSidePrompts || isGeneratingSectionImage || isModifyingPanorama;

  if (!hasApiKey) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-white text-center">
        <h1 className="text-4xl font-bold mb-6 tracking-tight">AI TV Stage Designer</h1>
        <div className="max-w-xl bg-slate-800 p-8 rounded-xl shadow-2xl border border-slate-700">
          <p className="text-xl text-slate-200 mb-6 font-medium">
            API Key Selection Required
          </p>
          <p className="text-slate-400 mb-8 leading-relaxed">
             To use the high-quality <b>Nano Banana Pro</b> (Gemini 3 Pro) model for image generation, you must select a valid, paid API key from your Google Cloud project.
          </p>
          <button 
            onClick={handleSelectKey}
            className="w-full px-8 py-4 bg-indigo-600 text-white text-lg font-bold rounded-lg hover:bg-indigo-500 transition-all transform hover:scale-105 shadow-lg"
          >
            Select API Key
          </button>
          <div className="mt-8 text-sm text-slate-500">
            <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="inline-flex items-center hover:text-indigo-400 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Learn more about billing
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 font-sans p-4 sm:p-6 lg:p-8">
      {isBusy && <Loader message={loadingMessage} />}
      <Modal 
        isOpen={!!modalImageUrl} 
        imageUrl={modalImageUrl} 
        onClose={handleCloseModal} 
        onModify={handleModifyPanorama}
        isModifying={isModifyingPanorama}
      />
      <div className="max-w-screen-2xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white tracking-tight">AI TV Stage Designer <span className="text-indigo-400 text-2xl">(Pro)</span></h1>
          <p className="text-lg text-slate-400 mt-2">Generate high-quality stage backgrounds for your broadcast.</p>
        </div>
        
        <Header
          productCategory={productCategory}
          onCategoryChange={handleCategoryChange}
          productDescription={productDescription}
          setProductDescription={setProductDescription}
          designConcept={designConcept}
          setDesignConcept={setDesignConcept}
          globalReferences={globalReferences}
          setGlobalReferences={setGlobalReferences}
          onGenerateConceptAndMainPrompt={handleGenerateConceptAndMainPrompt}
          onClearAll={handleClearAll}
          isGeneratingConcept={isGeneratingConcept}
          isLoading={isBusy}
          onChangeApiKey={handleSelectKey}
        />
        
        <main className="mt-8 space-y-12">
           <IntermediatePreviews
              images={{
                'Side_L': intermediateImages['Side_L'],
                'Main Stage': intermediateImages['Main Stage'],
                'Side_R': intermediateImages['Side_R'],
              }}
              prompts={{
                'Side_L': uiSectionsData['Side_L'].prompt,
                'Main Stage': uiSectionsData['Main Stage'].prompt,
                'Side_R': uiSectionsData['Side_R'].prompt,
              }}
              onGenerateSectionImage={handleGenerateSectionImage}
              isBusy={isBusy}
              onImageClick={handleOpenModal}
              onGenerateSidePrompts={handleGenerateSidePrompts}
              isGeneratingSidePrompts={isGeneratingSidePrompts}
            />
          
          <SectionInputs 
            sections={uiSectionsData} 
            onSectionChange={handleUiSectionDataChange}
            isBusy={isBusy}
          />
          
          <FinalPreview
            stitchedImage={finalPanorama}
            onImageClick={handleOpenModal}
          />

          {error && <div className="text-center p-4 bg-red-900/50 border border-red-700 rounded-lg text-red-300">{error}</div>}

          <div className="flex justify-center mt-12">
            <button
              onClick={handleSynthesizePanorama}
              disabled={isBusy || !areAllSectionsGenerated}
              className="px-12 py-4 bg-indigo-600 text-white text-xl font-bold rounded-lg shadow-lg hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-indigo-500 focus:ring-opacity-50"
            >
              파노라마 합성 (Synthesize Panorama)
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
