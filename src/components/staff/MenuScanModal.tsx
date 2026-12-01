import React, { useState, useRef } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { CategoryId, ScannedMenuDraft } from '../../types/restaurant';
import { X, ScanLine, Upload, Check, Trash2, Plus, FileText } from 'lucide-react';
import { compressImageFileToDataUrl } from '../../utils/validation';

interface MenuScanModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAMPLE_MENU_TEXT = `Paneer Tikka - 240
Crispy Corn Pepper - 180
Dal Makhani - 260
Kadai Paneer - 275
Garlic Butter Naan - 65
Masala Chaas - 70
Gulab Jamun (2 Pcs) - 110`;

export const MenuScanModal: React.FC<MenuScanModalProps> = ({ isOpen, onClose }) => {
  const { scanMenu, addMenuItemsBulk } = useRestaurant();
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [menuText, setMenuText] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Array<ScannedMenuDraft & { selected: boolean }>>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleImageFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFileToDataUrl(file, 1024, 0.8);
      setImageDataUrl(compressed);
    } catch (err: any) {
      setError(err?.message || 'Failed to load menu image.');
    }
  };

  const handleRunScan = async () => {
    if (!imageDataUrl && !menuText.trim()) {
      setError('Upload a menu photo or paste menu lines first.');
      return;
    }
    setIsScanning(true);
    setError('');
    try {
      const result = await scanMenu({
        imageDataUrl: imageDataUrl || undefined,
        menuText: menuText.trim() || undefined,
      });
      if (result.error || result.items.length === 0) {
        setError(result.error || 'No dishes could be extracted. Try pasting lines like "Paneer Tikka - 240".');
        return;
      }
      setDrafts(result.items.map(item => ({ ...item, selected: true })));
    } finally {
      setIsScanning(false);
    }
  };

  const handleUpdateDraft = (index: number, patch: Partial<ScannedMenuDraft & { selected: boolean }>) => {
    setDrafts(prev => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  };

  const handleRemoveDraft = (index: number) => {
    setDrafts(prev => prev.filter((_, i) => i !== index));
  };

  const handlePublishSelected = async () => {
    const selected = drafts.filter(d => d.selected && d.name.trim().length >= 2 && d.priceRupees > 0);
    if (selected.length === 0) {
      setError('Select at least one valid dish to publish.');
      return;
    }
    setIsPublishing(true);
    setError('');
    try {
      const res = await addMenuItemsBulk(selected);
      if (!res.ok) {
        setError(res.error || 'Failed to publish dishes.');
        return;
      }
      setDrafts([]);
      setImageDataUrl('');
      setMenuText('');
      onClose();
    } finally {
      setIsPublishing(false);
    }
  };

  const selectedCount = drafts.filter(d => d.selected).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/75 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-2xl bg-stone-900 border border-stone-800 rounded-2xl p-5 sm:p-6 text-white shadow-xl max-h-[92vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-400 flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-amber-600/20 border border-amber-600/30 flex items-center justify-center text-amber-400">
            <ScanLine className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white tracking-tight">Quick Menu Scanner</h3>
            <p className="text-xs text-stone-400">
              Snap or drop a printed menu photo — or paste items — to add multiple dishes at once
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-3 bg-rose-950/40 border border-rose-700/60 rounded-xl text-xs text-rose-200 shrink-0">
            {error}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {drafts.length === 0 ? (
            <>
              {/* Image Drop / Camera Capture */}
              <div
                onDragOver={e => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={e => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleImageFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileRef.current?.click()}
                className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-stone-700 bg-stone-950 hover:border-stone-500'
                }`}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={e => handleImageFile(e.target.files?.[0])}
                />

                {imageDataUrl ? (
                  <div className="space-y-2">
                    <img
                      src={imageDataUrl}
                      alt="Uploaded menu card"
                      className="max-h-48 mx-auto rounded-lg border border-stone-800 object-contain"
                    />
                    <div className="flex items-center justify-center gap-3 text-xs">
                      <span className="text-emerald-400 font-semibold">Menu photo ready</span>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setImageDataUrl('');
                        }}
                        className="text-stone-400 hover:text-white underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Upload className="w-7 h-7 text-amber-400 mx-auto" />
                    <div className="text-sm font-semibold text-stone-200">
                      Drop a photo of your printed menu, or tap to take a photo
                    </div>
                    <p className="text-[11px] text-stone-400">
                      Supports PNG, JPG, WebP menu cards & rate lists
                    </p>
                  </div>
                )}
              </div>

              {/* Paste Menu Text Option */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-300 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-amber-400" />
                    <span>Or Paste Menu Lines</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setMenuText(SAMPLE_MENU_TEXT)}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold"
                  >
                    Insert sample list
                  </button>
                </div>
                <textarea
                  value={menuText}
                  onChange={e => setMenuText(e.target.value)}
                  rows={5}
                  placeholder={'Paneer Tikka - 240\nDal Makhani - 260\nButter Naan - 50'}
                  className="w-full p-3 bg-stone-950 border border-stone-800 rounded-xl text-xs font-mono text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-600"
                />
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-300">
                  Review & edit extracted dishes ({selectedCount} selected)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDrafts(prev => [
                        ...prev,
                        {
                          name: 'New Dish',
                          category: 'mains',
                          priceRupees: 200,
                          description: 'Freshly prepared.',
                          isVeg: true,
                          spicyLevel: 1,
                          selected: true,
                        },
                      ])
                    }
                    className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 rounded-lg text-[11px] font-semibold text-stone-200 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Row</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrafts([])}
                    className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 rounded-lg text-[11px] font-semibold text-stone-300"
                  >
                    Rescan
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {drafts.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border transition-colors flex flex-wrap sm:flex-nowrap items-center gap-2.5 ${
                      item.selected
                        ? 'bg-stone-950 border-stone-700'
                        : 'bg-stone-950/40 border-stone-800/60 opacity-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={e => handleUpdateDraft(idx, { selected: e.target.checked })}
                      className="w-4 h-4 rounded border-stone-700 text-amber-600"
                    />

                    <input
                      type="text"
                      value={item.name}
                      onChange={e => handleUpdateDraft(idx, { name: e.target.value })}
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 bg-stone-900 border border-stone-800 rounded-lg text-xs text-white focus:outline-none focus:border-amber-600"
                      placeholder="Dish name"
                    />

                    <select
                      value={item.category}
                      onChange={e => handleUpdateDraft(idx, { category: e.target.value as CategoryId })}
                      className="px-2 py-1.5 bg-stone-900 border border-stone-800 rounded-lg text-xs text-stone-200 capitalize focus:outline-none focus:border-amber-600"
                    >
                      <option value="starters">Starters</option>
                      <option value="mains">Mains</option>
                      <option value="breads">Breads</option>
                      <option value="beverages">Beverages</option>
                      <option value="desserts">Desserts</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => handleUpdateDraft(idx, { isVeg: !item.isVeg })}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                        item.isVeg
                          ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                          : 'bg-rose-950/60 border-rose-700 text-rose-300'
                      }`}
                    >
                      {item.isVeg ? 'Veg' : 'Non-Veg'}
                    </button>

                    <div className="flex items-center bg-stone-900 border border-stone-800 rounded-lg px-2 py-1.5 w-24">
                      <span className="text-xs text-stone-400 mr-1">₹</span>
                      <input
                        type="number"
                        min="1"
                        value={item.priceRupees}
                        onChange={e => handleUpdateDraft(idx, { priceRupees: Number(e.target.value) })}
                        className="w-full bg-transparent text-xs font-mono text-white focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveDraft(idx)}
                      className="p-1.5 text-stone-500 hover:text-rose-400"
                      title="Remove row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 mt-4 border-t border-stone-800 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold"
          >
            Cancel
          </button>

          {drafts.length === 0 ? (
            <button
              type="button"
              onClick={handleRunScan}
              disabled={isScanning}
              className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <ScanLine className="w-4 h-4" />
              <span>{isScanning ? 'Extracting dishes...' : 'Extract Dishes'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePublishSelected}
              disabled={isPublishing || selectedCount === 0}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isPublishing ? 'Publishing...' : `Publish ${selectedCount} Dishes`}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
