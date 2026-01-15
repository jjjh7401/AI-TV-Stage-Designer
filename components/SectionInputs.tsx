

import React from 'react';
import { UI_SECTIONS } from '../constants';
import type { GroupSectionData } from '../types';
import { MultiFileInput } from './MultiFileInput';

interface SectionInputsProps {
  sections: Record<string, GroupSectionData>;
  onSectionChange: (sectionName: string, data: Partial<GroupSectionData>) => void;
  isBusy: boolean;
}

export const SectionInputs: React.FC<SectionInputsProps> = ({ 
    sections, 
    onSectionChange, 
    isBusy 
}) => {
  const colSpanClasses: { [key: number]: string } = { 2: 'md:col-span-2', 3: 'md:col-span-3' };

  return (
    <section>
        <h2 className="text-2xl font-bold text-center mb-4">2. 프롬프트 수정 및 세부 레퍼런스 추가 (Refine Prompts & Add Detail References)</h2>
        <p className="text-center text-slate-400 text-sm mb-8 max-w-3xl mx-auto">
            이 섹션의 레퍼런스 이미지는 전체적인 구조를 바꾸지 않으며, 각 공간의 재질, 조명, 특정 소품과 같은 디자인 디테일을 지정하는 데 사용됩니다.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-7 gap-4 items-stretch">
            {UI_SECTIONS.map(group => {
              return (
              <div key={group.name} className={`${colSpanClasses[group.colSpan]} bg-slate-800/50 p-4 rounded-lg border border-slate-700 flex flex-col space-y-4`}>
                <div className="flex justify-between items-center">
                  <h3 className="text-xl font-bold text-center text-slate-300">{group.name.replace('_', ' ')}</h3>
                </div>
                
                <div className="flex-grow">
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    레퍼런스 이미지 (Max 3)
                  </label>
                  <MultiFileInput
                    files={sections[group.name].referenceImages}
                    onFilesChange={(files) => onSectionChange(group.name, { referenceImages: files })}
                    maxFiles={3}
                  />
                </div>

                <div className="flex-grow">
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    프롬프트 (Prompt)
                  </label>
                  <textarea
                    className="w-full h-48 bg-slate-900 border border-slate-600 rounded-md p-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                    placeholder={`e.g., 'A cozy seating area with velvet armchairs and a neon art piece.' or use "Generate Prompts"`}
                    value={sections[group.name].prompt}
                    onChange={(e) => onSectionChange(group.name, { prompt: e.target.value })}
                  />
                </div>
              </div>
            ))}
        </div>
    </section>
  );
};
