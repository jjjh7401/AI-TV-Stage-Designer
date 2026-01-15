
import React, { useRef, useState, useEffect, DragEvent, ClipboardEvent } from 'react';

interface FileInputProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  label?: string;
}

export const FileInput: React.FC<FileInputProps> = ({ file, onFileChange, label = "레퍼런스 이미지" }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  useEffect(() => {
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    } else {
      setPreviewUrl(null);
    }
  }, [file]);

  const handleClick = () => {
    inputRef.current?.click();
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    onFileChange(selectedFile || null);
  };
  
  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFileChange(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const processFile = (file: File | null) => {
    if (file && file.type.startsWith('image/')) {
        onFileChange(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };
  
  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
        setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };
  
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    
    const droppedFile = e.dataTransfer.files?.[0];
    processFile(droppedFile || null);
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    // FIX: Cast the array to DataTransferItem[] to correctly infer the type of `item` and resolve the error.
    const pastedFile = (Array.from(e.clipboardData.items) as DataTransferItem[])
      .find(item => item.kind === 'file' && item.type.startsWith('image/'))
      ?.getAsFile();
      
    processFile(pastedFile || null);
  };

  const baseClasses = "relative w-full h-full aspect-square bg-slate-900 border-2 border-dashed rounded-lg flex items-center justify-center text-slate-500 hover:text-indigo-400 transition-all duration-300 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-indigo-500";
  const dynamicClasses = isDraggingOver
    ? 'border-indigo-500 text-indigo-400 scale-105'
    : 'border-slate-600 hover:border-indigo-500';

  return (
    <div
      className={`${baseClasses} ${dynamicClasses}`}
      onClick={handleClick}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onPaste={handlePaste}
      tabIndex={0}
      role="button"
      aria-label={`${label}. Click, paste, or drag and drop an image.`}
    >
      <input
        type="file"
        ref={inputRef}
        onChange={handleChange}
        className="hidden"
        accept="image/*"
      />
      {previewUrl ? (
        <>
          <img src={previewUrl} alt="Preview" className="w-full h-full object-cover rounded-lg" />
           <button onClick={handleClear} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
            </button>
        </>
      ) : (
        <div className="text-center pointer-events-none p-2">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
          </svg>
          <span className="mt-1 text-xs block">{isDraggingOver ? "Drop image here" : label}</span>
        </div>
      )}
    </div>
  );
};
