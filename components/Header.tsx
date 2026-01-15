
import React from 'react';
import { MultiFileInput } from './MultiFileInput';
import { PRODUCT_CATEGORIES } from '../constants';

interface HeaderProps {
  productCategory: string;
  onCategoryChange: (value: string) => void;
  productDescription: string;
  setProductDescription: (value: string) => void;
  designConcept: string;
  setDesignConcept: (value:string) => void;
  globalReferences: File[];
  setGlobalReferences: (files: File[]) => void;
  onGenerateConceptAndMainPrompt: () => void;
  onClearAll: () => void;
  isGeneratingConcept: boolean;
  isLoading: boolean;
  onChangeApiKey: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  productCategory,
  onCategoryChange,
  productDescription,
  setProductDescription,
  designConcept,
  setDesignConcept,
  globalReferences,
  setGlobalReferences,
  onGenerateConceptAndMainPrompt,
  onClearAll,
  isGeneratingConcept,
  isLoading,
  onChangeApiKey,
}) => {
  return (
    <header className="bg-slate-800/50 p-6 rounded-xl shadow-md border border-slate-700 relative">
      <div className="absolute top-2 right-2">
         <button 
           onClick={onChangeApiKey}
           className="text-xs text-slate-500 hover:text-indigo-400 underline transition-colors"
         >
           Change API Key
         </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="md:col-span-2 space-y-4">
          <div>
            <label htmlFor="product-category" className="block text-sm font-medium text-slate-300 mb-1">
              상품 카테고리 (Product Category)
            </label>
            <select
              id="product-category"
              className="w-full bg-slate-900 border border-slate-600 rounded-md p-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
              value={productCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              {PRODUCT_CATEGORIES.map(category => (
                <option key={category.name} value={category.name}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="product-description" className="block text-sm font-medium text-slate-300 mb-1">
              상품/방송 설명 (Product/Broadcast Description)
            </label>
            <textarea
              id="product-description"
              rows={3}
              className="w-full bg-slate-900 border border-slate-600 rounded-md p-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
              value={productDescription}
              onChange={(e) => setProductDescription(e.target.value)}
              placeholder="e.g., 'Live broadcast for a new line of luxury winter coats.'"
            />
          </div>
          <div>
            <label htmlFor="design-concept" className="block text-sm font-medium text-slate-300 mb-1">
              디자인 컨셉 (Design Concept)
            </label>
            <textarea
              id="design-concept"
              rows={3}
              className="w-full bg-slate-900 border border-slate-600 rounded-md p-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
              value={designConcept}
              onChange={(e) => setDesignConcept(e.target.value)}
              placeholder="e.g., 'A modern, minimalist space with cool tones, featuring marble textures and soft, ambient lighting.'"
            />
          </div>
        </div>
        <div className="md:col-span-2 flex flex-col">
           <label className="block text-sm font-medium text-slate-300 mb-1">
              레퍼런스 이미지 (Reference Images - Max 5)
            </label>
          <MultiFileInput files={globalReferences} onFilesChange={setGlobalReferences} maxFiles={5} />
        </div>
        <div className="flex flex-col justify-end h-full space-y-2">
            <button
              onClick={onGenerateConceptAndMainPrompt}
              disabled={isGeneratingConcept || isLoading}
              className="w-full px-4 py-3 bg-teal-600 text-white text-lg font-bold rounded-lg shadow-lg hover:bg-teal-500 disabled:bg-slate-700 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-4 focus:ring-teal-500 focus:ring-opacity-50 flex items-center justify-center text-center"
            >
              컨셉 및 Main 프롬프트<br/>생성
            </button>
            <button
              onClick={onClearAll}
              disabled={isGeneratingConcept || isLoading}
              className="w-full px-4 py-2 bg-rose-700 text-white font-semibold rounded-lg shadow-lg hover:bg-rose-600 disabled:bg-slate-700 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center text-center"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clipRule="evenodd" />
              </svg>
              Clear All
            </button>
        </div>
      </div>
    </header>
  );
};
