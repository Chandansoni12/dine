import React, { useState, useRef } from 'react';
import { Upload, Image as ImageIcon, X } from 'lucide-react';
import { compressImageFileToDataUrl, validateImageSource } from '../../utils/validation';

export const PRESET_DISH_IMAGES = [
  { name: 'Paneer Tikka', url: 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?w=500&auto=format&fit=crop&q=80' },
  { name: 'Biryani Feast', url: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=500&auto=format&fit=crop&q=80' },
  { name: 'Butter Naan', url: 'https://images.unsplash.com/photo-1626074353765-517a681e40be?w=500&auto=format&fit=crop&q=80' },
  { name: 'Dal Makhani', url: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=80' },
  { name: 'Gulab Jamun', url: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=500&auto=format&fit=crop&q=80' },
  { name: 'Masala Chai', url: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=500&auto=format&fit=crop&q=80' },
  { name: 'Cold Shake', url: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&auto=format&fit=crop&q=80' },
  { name: 'Crispy Starters', url: 'https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?w=500&auto=format&fit=crop&q=80' },
];

interface ImageDropzoneProps {
  value: string;
  onChange: (nextUrl: string) => void;
}

export const ImageDropzone: React.FC<ImageDropzoneProps> = ({ value, onChange }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    setIsProcessing(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, 720, 0.82);
      onChange(compressed);
    } catch (err: any) {
      setUploadError(err?.message || 'Could not process image file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const selectedPreset = PRESET_DISH_IMAGES.find(p => p.url === value)?.url || '';

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider">
          Dish Photo
        </label>
        <select
          value={selectedPreset}
          onChange={e => {
            if (e.target.value) {
              setUploadError('');
              onChange(e.target.value);
            }
          }}
          className="px-2.5 py-1 bg-stone-950 border border-stone-700 rounded-lg text-[11px] text-stone-200 focus:outline-none focus:border-amber-600"
          aria-label="Choose preset dish photo"
        >
          <option value="">Choose preset photo...</option>
          {PRESET_DISH_IMAGES.map(p => (
            <option key={p.url} value={p.url}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Drag & Drop Zone + Live Preview */}
      <div
        onDragOver={e => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative rounded-xl border-2 border-dashed p-3 flex items-center gap-3 cursor-pointer transition-colors ${
          isDragging
            ? 'border-amber-500 bg-amber-500/10'
            : 'border-stone-700 bg-stone-950 hover:border-stone-500'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={e => handleFile(e.target.files?.[0])}
        />

        <div className="w-16 h-16 rounded-lg overflow-hidden bg-stone-900 border border-stone-800 shrink-0 flex items-center justify-center">
          {value && validateImageSource(value) ? (
            <img src={value} alt="Dish preview" className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-6 h-6 text-stone-600" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-200">
            <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{isProcessing ? 'Optimizing image...' : 'Drop photo here or click to browse'}</span>
          </div>
          <p className="text-[11px] text-stone-400 mt-0.5">
            PNG, JPG, or WebP · Automatically resized for fast guest loading
          </p>
        </div>

        {value && (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onChange('');
            }}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white shrink-0"
            title="Clear photo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Optional Direct URL Input */}
      <input
        type="url"
        value={value.startsWith('data:') ? '' : value}
        onChange={e => {
          setUploadError('');
          onChange(e.target.value);
        }}
        placeholder={value.startsWith('data:') ? 'Uploaded custom photo attached' : 'Or paste an image URL (https://...)'}
        className="w-full px-3 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-[11px] font-mono text-stone-300 placeholder-stone-500 focus:outline-none focus:border-amber-600"
      />

      {uploadError && <p className="text-[11px] text-rose-400 font-medium">{uploadError}</p>}
    </div>
  );
};
