import React, { useState } from 'react';
import { MenuItem, OrderItem } from '../../types/restaurant';
import { X, Plus, Minus, Flame } from 'lucide-react';

interface ItemCustomizationModalProps {
  item: MenuItem | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (orderItem: OrderItem) => void;
}

export const ItemCustomizationModal: React.FC<ItemCustomizationModalProps> = ({
  item,
  isOpen,
  onClose,
  onAddToCart,
}) => {
  if (!isOpen || !item) return null;

  const [quantity, setQuantity] = useState(1);
  const [selectedPortion, setSelectedPortion] = useState<string>(
    item.portionOptions && item.portionOptions.length > 0 ? item.portionOptions[0].name : ''
  );
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [cookingNotes, setCookingNotes] = useState('');

  const portionExtra = item.portionOptions?.find(p => p.name === selectedPortion)?.priceDeltaPaise || 0;
  const addOnsExtra = (item.addOns || [])
    .filter(a => selectedAddOns.includes(a.name))
    .reduce((acc, curr) => acc + curr.pricePaise, 0);

  const singleItemPricePaise = item.pricePaise + portionExtra + addOnsExtra;
  const totalPricePaise = singleItemPricePaise * quantity;

  const handleToggleAddOn = (addonName: string) => {
    setSelectedAddOns(prev =>
      prev.includes(addonName) ? prev.filter(name => name !== addonName) : [...prev, addonName]
    );
  };

  const handleAdd = () => {
    const orderItem: OrderItem = {
      itemId: item.id,
      name: item.name,
      quantity,
      selectedPortion: selectedPortion || undefined,
      selectedAddOns,
      itemPricePaise: singleItemPricePaise,
      totalPricePaise,
      notes: cookingNotes.trim() || undefined,
    };
    onAddToCart(orderItem);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E7E0D6] shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Dish Header */}
        <div className="relative h-44 sm:h-52 w-full bg-stone-900 shrink-0">
          <img
            src={item.image}
            alt={item.name}
            className="w-full h-full object-cover opacity-85"
            referrerPolicy="no-referrer"
            onError={e => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/45 to-transparent" />

          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-stone-950/60 hover:bg-stone-950/80 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-3.5 left-4 right-4 text-white">
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`w-3.5 h-3.5 border rounded-xs flex items-center justify-center bg-stone-950/60 ${
                  item.isVeg ? 'border-emerald-400' : 'border-rose-400'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    item.isVeg ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}
                />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-200">
                {item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
              </span>
              {item.spicyLevel && item.spicyLevel > 0 ? (
                <span className="flex items-center gap-1 text-xs text-amber-300 ml-2">
                  <Flame className="w-3 h-3 text-rose-400 fill-rose-400" />
                  <span className="text-[10px] font-semibold">
                    {item.spicyLevel === 3 ? 'Spicy' : item.spicyLevel === 2 ? 'Medium Spice' : 'Mild'}
                  </span>
                </span>
              ) : null}
            </div>
            <h3 className="font-display text-2xl tracking-tight">{item.name}</h3>
            <p className="text-xs text-stone-300 line-clamp-1 mt-0.5">{item.description}</p>
          </div>
        </div>

        {/* Customization Options */}
        <div className="p-5 overflow-y-auto space-y-5 text-stone-800 bg-[#FAF7F2]">
          {item.portionOptions && item.portionOptions.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                  Portion Size
                </span>
                <span className="text-[11px] text-amber-900 bg-[#F3ECE1] border border-[#E2D9C9] px-2 py-0.5 rounded font-medium">
                  Required
                </span>
              </div>
              <div className="space-y-2">
                {item.portionOptions.map(p => {
                  const isSelected = selectedPortion === p.name;
                  return (
                    <label
                      key={p.name}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-amber-700 bg-white'
                          : 'border-[#E7E0D6] hover:border-stone-400 bg-white/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="portion"
                          checked={isSelected}
                          onChange={() => setSelectedPortion(p.name)}
                          className="text-amber-800 focus:ring-amber-700"
                        />
                        <span className="text-sm font-medium text-stone-900">{p.name}</span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-stone-700">
                        {p.priceDeltaPaise === 0 ? 'Base' : `+₹${(p.priceDeltaPaise / 100).toFixed(0)}`}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {item.addOns && item.addOns.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                  Add-Ons
                </span>
                <span className="text-[11px] text-stone-500">Optional</span>
              </div>
              <div className="space-y-2">
                {item.addOns.map(addon => {
                  const isChecked = selectedAddOns.includes(addon.name);
                  return (
                    <label
                      key={addon.id}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${
                        isChecked
                          ? 'border-amber-700 bg-white'
                          : 'border-[#E7E0D6] hover:border-stone-400 bg-white/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleAddOn(addon.name)}
                          className="rounded border-stone-300 text-amber-800 focus:ring-amber-700"
                        />
                        <span className="text-sm font-medium text-stone-900">{addon.name}</span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-stone-700">
                        +₹{(addon.pricePaise / 100).toFixed(0)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-900 uppercase tracking-wider mb-1.5">
              Kitchen Notes
            </label>
            <input
              type="text"
              value={cookingNotes}
              onChange={e => setCookingNotes(e.target.value)}
              placeholder="e.g. Less spicy, extra crisp, no onions"
              className="w-full px-3.5 py-2.5 bg-white border border-[#E2D9C9] rounded-xl text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:border-amber-700 transition-colors"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-[#E7E0D6] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center bg-[#FAF7F2] border border-[#E2D9C9] rounded-xl p-1">
            <button
              onClick={() => setQuantity(q => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-700 hover:bg-white disabled:opacity-30 transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-8 text-center text-sm font-mono font-bold text-stone-900">
              {quantity}
            </span>
            <button
              onClick={() => setQuantity(q => q + 1)}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-700 hover:bg-white transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={handleAdd}
            className="flex-1 py-3 px-4 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-sm font-semibold transition-colors flex items-center justify-between"
          >
            <span>Add to Order</span>
            <span className="font-mono font-bold text-amber-300">
              ₹{(totalPricePaise / 100).toFixed(0)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
