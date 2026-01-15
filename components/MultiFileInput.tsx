
import React, { useRef, useState, DragEvent, ClipboardEvent } from 'react';

interface MultiFileInputProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  maxFiles?: number;
}

const FilePreview: React.FC<{ file: File; onRemove: () => void }> = ({ file, onRemove }) => {
  const [previewUrl] = useState(() => URL.createObjectURL(file));

  return (
    <div className="relative aspect-square group">
      <img src={previewUrl} alt={file.name} className="w-full h-full object-cover rounded-lg" />
      <button 
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity z-10"
        aria-label="Remove image"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
};

export const MultiFileInput: React.FC<MultiFileInputProps> = ({ files, onFilesChange, maxFiles = 5 }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const handleFiles = (incomingFiles: FileList | null) => {
    if (!incomingFiles) return;
    const newFiles = Array.from(incomingFiles).filter(file => file.type.startsWith('image/'));
    onFilesChange([...files, ...newFiles].slice(0, maxFiles));
  };
  
  const handleRemove = (index: number) => {
    const newFiles = [...files];
    newFiles.splice(index, 1);
    onFilesChange(newFiles);
  };
  
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault(); e.stopPropagation(); setIsDraggingOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault(); e.stopPropagation();
    handleFiles(e.clipboardData.files);
  };

  const baseClasses = "relative w-full h-full bg-slate-900 border-2 border-dashed rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-400 transition-all duration-300 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-indigo-500";
  const dynamicClasses = isDraggingOver
    ? 'border-indigo-500 text-indigo-400 scale-105'
    : 'border-slate-600 hover:border-indigo-500';

  return (
    <div className="w-full h-full grid grid-cols-3 gap-2" onPaste={handlePaste}>
      {files.map((file, index) => (
        <FilePreview key={index} file={file} onRemove={() => handleRemove(index)} />
      ))}
      
      {files.length < maxFiles && (
        <div
          className={`${baseClasses} ${dynamicClasses} aspect-square`}
          onClick={() => inputRef.current?.click()}
          onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingOver(true); }}
          onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsDraggingOver(false); }}
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onDrop={handleDrop}
          tabIndex={0}
          role="button"
          aria-label="Add image"
        >
          <input
            type="file"
            ref={inputRef}
            onChange={(e) => handleFiles(e.target.files)}
            className="hidden"
            accept="image/*"
            multiple
          />
          <div className="text-center pointer-events-none p-1">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
            </svg>
            <span className="mt-1 text-xs block">{isDraggingOver ? "Drop here" : "Add Image"}</span>
          </div>
        </div>
      )}
    </div>
  );
};
