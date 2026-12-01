import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { X, Trash2, Plus, Minus, Send, ShieldAlert, Utensils, UserCheck } from 'lucide-react';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderSubmitted: () => void;
  onRequireLogin?: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  onOrderSubmitted,
  onRequireLogin,
}) => {
  const {
    currentTable,
    customerSession,
    cartItems,
    cartSubtotalPaise,
    cartTaxPaise,
    cartTotalPaise,
    updateCartQuantity,
    removeFromCart,
    submitOrderRequest,
  } = useRestaurant();

  const [specialInstructions, setSpecialInstructions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmitRequest = async () => {
    if (!customerSession) {
      onRequireLogin?.();
      return;
    }
    setIsSubmitting(true);
    try {
      const createdOrder = await submitOrderRequest(specialInstructions);
      setIsSubmitting(false);
      if (createdOrder) {
        onClose();
        onOrderSubmitted();
      }
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-stone-950/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-md bg-[#FAF7F2] h-[94vh] sm:h-full rounded-t-3xl sm:rounded-none flex flex-col shadow-xl border-l border-[#E7E0D6] overflow-hidden">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mt-2 sm:hidden shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E7E0D6] flex items-center justify-between bg-white shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-2xl text-stone-900 leading-none">Your Order</h3>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#F3ECE1] text-stone-900 border border-[#E2D9C9]">
                T-{currentTable}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Guest: {customerSession?.name || customerSession?.phone || 'Not signed in yet'}
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dine-In Verification Notice */}
        <div className="bg-[#F3ECE1] border-b border-[#E7E0D6] px-5 py-3 flex gap-2.5 items-start">
          <ShieldAlert className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
          <p className="text-xs text-stone-700 leading-relaxed">
            <span className="font-semibold text-stone-900">Tableside verification: </span>
            Your server will check in at Table {currentTable} to confirm this request before firing to the kitchen.
          </p>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {cartItems.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-stone-400">
              <Utensils className="w-10 h-10 mb-2 stroke-1 text-stone-300" />
              <p className="text-sm font-semibold text-stone-700">Your tray is empty</p>
              <p className="text-xs text-stone-500 mt-1 max-w-xs">
                Select dishes from the menu to start building your table order.
              </p>
            </div>
          ) : (
            cartItems.map((item, index) => (
              <div
                key={`${item.itemId}-${index}`}
                className="p-3.5 bg-white rounded-xl border border-[#E7E0D6] flex items-start justify-between gap-3"
              >
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-stone-900 truncate">{item.name}</h4>

                  {item.selectedPortion && (
                    <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                      Portion: {item.selectedPortion}
                    </p>
                  )}

                  {item.selectedAddOns.length > 0 && (
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Add-ons: {item.selectedAddOns.join(', ')}
                    </p>
                  )}

                  {item.notes && (
                    <p className="text-[11px] italic text-stone-500 mt-0.5">
                      Note: "{item.notes}"
                    </p>
                  )}

                  <div className="mt-2 font-mono font-bold text-xs text-stone-900">
                    ₹{(item.totalPricePaise / 100).toFixed(0)}
                  </div>
                </div>

                {/* Quantity Controls */}
                <div className="flex items-center gap-1 bg-[#FAF7F2] border border-[#E2D9C9] rounded-lg p-1 shrink-0">
                  <button
                    onClick={() => updateCartQuantity(index, item.quantity - 1)}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-stone-700 hover:bg-white transition-colors"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-mono font-bold text-stone-900">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateCartQuantity(index, item.quantity + 1)}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-stone-700 hover:bg-white transition-colors"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => removeFromCart(index)}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-stone-400 hover:text-rose-700 hover:bg-rose-50 transition-colors ml-0.5"
                    title="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}

          {cartItems.length > 0 && (
            <div className="pt-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Table notes or allergies
              </label>
              <textarea
                value={specialInstructions}
                onChange={e => setSpecialInstructions(e.target.value)}
                placeholder="e.g. Extra plates, serve starters first..."
                rows={2}
                className="w-full p-2.5 bg-white border border-[#E2D9C9] rounded-xl text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:border-amber-700 transition-colors"
              />
            </div>
          )}
        </div>

        {/* Footer Calculation & Submit */}
        {cartItems.length > 0 && (
          <div className="p-5 bg-white border-t border-[#E7E0D6] space-y-3">
            <div className="space-y-1.5 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono font-medium text-stone-800">
                  ₹{(cartSubtotalPaise / 100).toFixed(0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span className="font-mono font-medium text-stone-800">
                  ₹{(cartTaxPaise / 100).toFixed(0)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-stone-900 pt-2 border-t border-stone-100">
                <span>Estimated Total</span>
                <span className="font-mono text-base text-amber-800">
                  ₹{(cartTotalPaise / 100).toFixed(0)}
                </span>
              </div>
            </div>

            <button
              onClick={handleSubmitRequest}
              disabled={isSubmitting}
              className="w-full py-3.5 px-4 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {customerSession ? (
                <>
                  <Send className="w-4 h-4 text-amber-400" />
                  <span>{isSubmitting ? 'Sending Request...' : 'Send Order Request'}</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-4 h-4 text-amber-400" />
                  <span>Sign In to Submit Order</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
