import React, { useState, useEffect, useRef, MouseEvent } from 'react';

interface ModalProps {
  isOpen: boolean;
  imageUrl: string | null;
  onClose: () => void;
  onModify: (prompt: string, mask: { base64: string; mimeType: string } | null) => void;
  isModifying: boolean;
}

export const Modal: React.FC<ModalProps> = ({ isOpen, imageUrl, onClose, onModify, isModifying }) => {
  const [prompt, setPrompt] = useState('');
  const [brushSize, setBrushSize] = useState(40);
  const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 });
  const [isMouseOverCanvas, setIsMouseOverCanvas] = useState(false);

  const imageRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef({ isDrawing: false, lastX: 0, lastY: 0 });

  // Reset state when modal opens/closes or image changes
  useEffect(() => {
    if (isOpen && imageUrl) {
      const image = new Image();
      image.crossOrigin = "anonymous"; // Important for canvas operations
      image.src = imageUrl;
      image.onload = () => {
        imageRef.current = image;
        const canvas = canvasRef.current;
        if (canvas) {
          const context = canvas.getContext('2d');
          if (context) {
             // Set canvas size to match image's natural dimensions
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            // Clear canvas for new image/mask
            context.clearRect(0, 0, canvas.width, canvas.height);
          }
        }
      };
    } else {
        setPrompt('');
        drawingRef.current.isDrawing = false;
        setIsMouseOverCanvas(false);
    }
  }, [isOpen, imageUrl]);

  // Handle Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
      window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  const getCoords = (e: MouseEvent<HTMLElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    // Calculate scale factor between displayed size and natural size
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = (e: MouseEvent<HTMLCanvasElement>) => {
    const coords = getCoords(e);
    if (!coords) return;
    drawingRef.current.isDrawing = true;
    drawingRef.current.lastX = coords.x;
    drawingRef.current.lastY = coords.y;
  };

  const draw = (e: MouseEvent<HTMLCanvasElement>) => {
    // Update custom cursor position
    if (canvasWrapperRef.current) {
        const rect = canvasWrapperRef.current.getBoundingClientRect();
        setCursorPosition({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        });
    }

    // Drawing logic
    if (!drawingRef.current.isDrawing) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const coords = getCoords(e);
    if (!context || !coords) return;

    context.strokeStyle = 'rgba(255, 0, 255, 0.7)';
    context.fillStyle = 'rgba(255, 0, 255, 0.7)';
    context.lineWidth = brushSize;
    context.lineCap = 'round';
    context.lineJoin = 'round';

    context.beginPath();
    context.moveTo(drawingRef.current.lastX, drawingRef.current.lastY);
    context.lineTo(coords.x, coords.y);
    context.stroke();
    
    drawingRef.current.lastX = coords.x;
    drawingRef.current.lastY = coords.y;
  };
  
  const stopDrawing = () => {
    drawingRef.current.isDrawing = false;
  };

  const handleClearMask = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const context = canvas.getContext('2d');
      context?.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const handleSubmit = () => {
    const canvas = canvasRef.current;
    if (!canvas || !prompt.trim()) return;

    // Check if the canvas is empty
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if(!context) return;
    const pixelBuffer = new Uint32Array(context.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
    const isMaskEmpty = !pixelBuffer.some(color => color !== 0);

    let mask: { base64: string; mimeType: string } | null = null;
    if (!isMaskEmpty) {
        const dataUrl = canvas.toDataURL('image/png');
        const base64Data = dataUrl.split(',')[1];
        mask = { base64: base64Data, mimeType: 'image/png' };
    }

    onModify(prompt, mask);
  };

  if (!isOpen || !imageUrl) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center z-50 p-4" onClick={onClose} role="dialog" aria-modal="true">
        <div className="w-full max-w-7xl h-[95vh] flex flex-col bg-slate-900 rounded-lg shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
            {/* Header / Toolbar */}
            <div className="flex-shrink-0 bg-slate-800 p-3 flex items-center justify-between border-b border-slate-700">
                <div className="flex items-center space-x-4">
                     <label htmlFor="brush-size" className="text-sm font-medium text-slate-300 whitespace-nowrap">Brush Size: {brushSize}px</label>
                     <input
                        id="brush-size"
                        type="range"
                        min="5"
                        max="150"
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="w-48"
                    />
                    <button onClick={handleClearMask} className="px-3 py-1 bg-rose-600 text-white text-sm font-semibold rounded hover:bg-rose-500 transition">Clear Mask</button>
                </div>
                <button onClick={onClose} className="text-slate-400 hover:text-white transition" aria-label="Close editor">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
            </div>

            {/* Canvas Area */}
            <div className="flex-grow relative overflow-auto p-4 flex items-center justify-center bg-gray-900/50">
                 <div ref={canvasWrapperRef} className="relative" style={{ lineHeight: 0, cursor: 'none' }}>
                    <img src={imageUrl} alt="Edit preview" className="max-w-full max-h-full object-contain pointer-events-none rounded-md" />
                    <canvas
                        ref={canvasRef}
                        className="absolute top-0 left-0 w-full h-full"
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseEnter={() => setIsMouseOverCanvas(true)}
                        onMouseLeave={() => { stopDrawing(); setIsMouseOverCanvas(false); }}
                    />
                    {isMouseOverCanvas && (
                        <div
                            className="absolute pointer-events-none rounded-full"
                            style={{
                                width: `${brushSize}px`,
                                height: `${brushSize}px`,
                                left: `${cursorPosition.x}px`,
                                top: `${cursorPosition.y}px`,
                                transform: 'translate(-50%, -50%)',
                                backgroundColor: 'rgba(255, 0, 255, 0.2)',
                                border: '2px solid rgba(255, 0, 255, 0.9)',
                                mixBlendMode: 'normal'
                            }}
                        />
                    )}
                 </div>
            </div>

            {/* Footer / Input Area */}
            <div className="flex-shrink-0 bg-slate-800 p-4 border-t border-slate-700 flex items-center space-x-4">
                <textarea
                    rows={2}
                    className="flex-grow bg-slate-900 border border-slate-600 rounded-md p-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., '소파를 빨간색으로 바꿔줘 (Change the sofa to red)', '창문을 추가해줘 (Add a window)'"
                    disabled={isModifying}
                />
                <button
                    onClick={handleSubmit}
                    disabled={isModifying || !prompt.trim()}
                    className="px-8 py-3 bg-amber-600 text-white font-bold rounded-lg shadow-lg hover:bg-amber-500 disabled:bg-slate-700 disabled:cursor-not-allowed transition-all"
                >
                    {isModifying ? '수정 중...' : '이미지 수정'}
                </button>
            </div>
        </div>
    </div>
  );
};