import React, { useState, useMemo } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MenuItem, CategoryId, OrderItem } from '../../types/restaurant';
import { Search, Flame, Plus, Minus } from 'lucide-react';
import { ItemCustomizationModal } from './ItemCustomizationModal';

const CATEGORIES: { id: CategoryId | 'all'; label: string }[] = [
  { id: 'all', label: 'All Dishes' },
  { id: 'starters', label: 'Starters' },
  { id: 'mains', label: 'Main Course' },
  { id: 'breads', label: 'Breads & Rice' },
  { id: 'beverages', label: 'Beverages' },
  { id: 'desserts', label: 'Desserts' },
];

interface CustomerMenuProps {
  onOpenCart: () => void;
}

export const CustomerMenu: React.FC<CustomerMenuProps> = () => {
  const { menuItems, addToCart, cartItems, updateCartQuantity, removeFromCart } = useRestaurant();
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);

  const filteredItems = useMemo(() => {
    return menuItems.filter(item => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (vegOnly && !item.isVeg) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        return (
          item.name.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [menuItems, selectedCategory, vegOnly, searchQuery]);

  const getItemCartQuantity = (itemId: string) => {
    return cartItems
      .filter(c => c.itemId === itemId)
      .reduce((sum, c) => sum + c.quantity, 0);
  };

  const handleDecrement = (itemId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const idx = cartItems.findIndex(c => c.itemId === itemId);
    if (idx !== -1) {
      if (cartItems[idx].quantity <= 1) {
        removeFromCart(idx);
      } else {
        updateCartQuantity(idx, cartItems[idx].quantity - 1);
      }
    }
  };

  const handleQuickAdd = (item: MenuItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (
      (item.portionOptions && item.portionOptions.length > 0) ||
      (item.addOns && item.addOns.length > 0)
    ) {
      setCustomizingItem(item);
      return;
    }

    const orderItem: OrderItem = {
      itemId: item.id,
      name: item.name,
      quantity: 1,
      selectedAddOns: [],
      itemPricePaise: item.pricePaise,
      totalPricePaise: item.pricePaise,
    };
    addToCart(orderItem);
  };

  const activeCategoryLabel =
    CATEGORIES.find(c => c.id === selectedCategory)?.label || 'All Dishes';

  return (
    <div className="pb-28 sm:pb-12 max-w-5xl mx-auto px-4 pt-6">
      {/* Editorial Section Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-amber-800 font-semibold">
            Today's Kitchen Menu
          </span>
          <h1 className="font-display text-3xl sm:text-4xl text-stone-900 tracking-tight leading-tight">
            {activeCategoryLabel}
          </h1>
        </div>
        <span className="text-xs font-mono text-stone-500">
          {filteredItems.length} {filteredItems.length === 1 ? 'dish' : 'dishes'} available
        </span>
      </div>

      {/* Search and Filters Bar */}
      <div className="mb-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search dishes, spices, or ingredients..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E2D9C9] rounded-xl text-xs sm:text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:border-amber-700 transition-colors"
            />
          </div>

          <button
            onClick={() => setVegOnly(v => !v)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold shrink-0 transition-colors ${
              vegOnly
                ? 'bg-emerald-50 border-emerald-600/50 text-emerald-900'
                : 'bg-white border-[#E2D9C9] text-stone-700 hover:border-stone-400'
            }`}
          >
            <span className="w-3.5 h-3.5 border border-emerald-700 rounded-xs flex items-center justify-center bg-white">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-700" />
            </span>
            <span>Pure Veg</span>
          </button>
        </div>
      </div>

      {/* Sticky Category Tabs Strip */}
      <div className="sticky top-[61px] z-30 bg-[#FAF7F2]/95 backdrop-blur-sm py-2.5 -mx-4 px-4 border-b border-[#E7E0D6] mb-5 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
        {CATEGORIES.map(cat => {
          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-colors shrink-0 ${
                isActive
                  ? 'bg-stone-900 text-[#FAF7F2]'
                  : 'bg-white text-stone-600 hover:text-stone-950 border border-[#E2D9C9]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Menu Item Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E7E0D6] p-12 text-center">
          <p className="text-stone-600 text-sm">No dishes found matching your current filter.</p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setVegOnly(false);
            }}
            className="mt-3 text-xs text-amber-800 font-semibold hover:underline"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map(item => {
            const isSoldOut = item.isAvailable === false;
            const inCartCount = getItemCartQuantity(item.id);
            const hasOptions =
              (item.portionOptions && item.portionOptions.length > 0) ||
              (item.addOns && item.addOns.length > 0);

            return (
              <div
                key={item.id}
                onClick={() => !isSoldOut && setCustomizingItem(item)}
                className={`group bg-white rounded-2xl border p-4 flex gap-4 items-center justify-between transition-colors relative ${
                  isSoldOut
                    ? 'opacity-60 border-stone-200 cursor-not-allowed bg-stone-50'
                    : 'border-[#E7E0D6] hover:border-stone-400 cursor-pointer'
                }`}
              >
                {/* Left: Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    {/* Veg / Non-Veg indicator */}
                    <span
                      className={`w-3.5 h-3.5 border rounded-xs flex items-center justify-center shrink-0 ${
                        item.isVeg ? 'border-emerald-700' : 'border-rose-700'
                      }`}
                      title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          item.isVeg ? 'bg-emerald-700' : 'bg-rose-700'
                        }`}
                      />
                    </span>

                    {/* Spice Meter */}
                    {item.spicyLevel !== undefined && item.spicyLevel > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-800 bg-rose-50 border border-rose-200/80 px-1.5 py-0.5 rounded"
                        title={
                          item.spicyLevel === 1
                            ? 'Mild Spice'
                            : item.spicyLevel === 2
                            ? 'Medium Spice'
                            : 'Hot Spice'
                        }
                      >
                        {Array.from({ length: item.spicyLevel }).map((_, i) => (
                          <Flame key={i} className="w-2.5 h-2.5 text-rose-600 fill-rose-600" />
                        ))}
                        <span className="ml-0.5">
                          {item.spicyLevel === 1 ? 'Mild' : item.spicyLevel === 2 ? 'Medium' : 'Hot'}
                        </span>
                      </span>
                    )}

                    {hasOptions && !isSoldOut && (
                      <span className="text-[10px] font-medium text-amber-900 bg-[#F3ECE1] border border-[#E2D9C9] px-1.5 py-0.5 rounded">
                        Customizable
                      </span>
                    )}

                    {isSoldOut && (
                      <span className="text-[10px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                        Sold Out
                      </span>
                    )}
                  </div>

                  <h4 className="font-bold text-[15px] text-stone-900 group-hover:text-amber-800 transition-colors truncate">
                    {item.name}
                  </h4>
                  <p className="text-xs text-stone-500 line-clamp-2 mt-1 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-stone-900">
                      ₹{(item.pricePaise / 100).toFixed(0)}
                    </span>
                  </div>
                </div>

                {/* Right: Image & Action */}
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-stone-100 border border-[#E7E0D6] flex items-center justify-center shrink-0">
                  <img
                    src={item.image}
                    alt={item.name}
                    className={`w-full h-full object-cover transition-transform duration-300 ${
                      isSoldOut ? 'grayscale contrast-75' : 'group-hover:scale-105'
                    }`}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={e => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  <div className="absolute inset-0 -z-1 flex flex-col items-center justify-center text-stone-400 p-2 text-center pointer-events-none">
                    <span className="font-mono font-bold text-[10px] uppercase tracking-wider">
                      {item.category}
                    </span>
                  </div>

                  {isSoldOut ? (
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 bg-stone-900/90 text-white rounded-md text-[10px] font-mono font-bold tracking-wider">
                      86'D
                    </span>
                  ) : inCartCount > 0 && !hasOptions ? (
                    <div
                      onClick={e => e.stopPropagation()}
                      className="absolute bottom-2 right-2 bg-stone-900 text-white rounded-lg border border-stone-800 flex items-center overflow-hidden text-xs font-bold font-mono"
                    >
                      <button
                        onClick={e => handleDecrement(item.id, e)}
                        className="px-2 py-1 hover:bg-stone-800 text-amber-400 transition-colors"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-1.5 text-white min-w-[20px] text-center text-xs">
                        {inCartCount}
                      </span>
                      <button
                        onClick={e => handleQuickAdd(item, e)}
                        className="px-2 py-1 hover:bg-stone-800 text-amber-400 transition-colors"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={e => handleQuickAdd(item, e)}
                      className="absolute bottom-2 right-2 px-3 py-1 bg-white hover:bg-stone-50 text-stone-900 rounded-lg text-xs font-bold border border-stone-300 flex items-center gap-1 transition-colors"
                      aria-label={`Add ${item.name} to order`}
                    >
                      <Plus className="w-3 h-3 text-amber-800" />
                      <span>Add</span>
                      {inCartCount > 0 && (
                        <span className="ml-0.5 text-[10px] text-amber-800 font-mono">
                          ({inCartCount})
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customization Modal */}
      <ItemCustomizationModal
        item={customizingItem}
        isOpen={Boolean(customizingItem)}
        onClose={() => setCustomizingItem(null)}
        onAddToCart={addToCart}
      />
    </div>
  );
};
