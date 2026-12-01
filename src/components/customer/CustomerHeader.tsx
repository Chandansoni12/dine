import React from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { ShoppingBag, Award, Clock, UtensilsCrossed, User, Star, ShieldCheck } from 'lucide-react';
import { RESTAURANT_INFO } from '../../data/seedData';

interface CustomerHeaderProps {
  onOpenCart: () => void;
  onOpenLoyalty: () => void;
  onOpenOrderStatus: () => void;
  onOpenLogin: () => void;
  onOpenReview: () => void;
  onOpenStaffLogin: () => void;
}

export const CustomerHeader: React.FC<CustomerHeaderProps> = ({
  onOpenCart,
  onOpenLoyalty,
  onOpenOrderStatus,
  onOpenLogin,
  onOpenReview,
  onOpenStaffLogin,
}) => {
  const {
    currentTable,
    customerSession,
    cartItems,
    cartTotalPaise,
    getCustomerActiveOrder,
    getLoyaltyForPhone,
    isRealTimeConnected,
  } = useRestaurant();

  const activeOrder = getCustomerActiveOrder();
  const loyalty = customerSession ? getLoyaltyForPhone(customerSession.phone) : null;
  const totalItemsCount = cartItems.reduce((acc, curr) => acc + curr.quantity, 0);

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E7E0D6]">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        {/* Left: Restaurant Brand & Table Context */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-800 flex items-center justify-center text-amber-50 shrink-0">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-xl sm:text-2xl text-stone-900 tracking-tight leading-none">
                {RESTAURANT_INFO.name}
              </span>
              <span className="text-[11px] font-mono font-semibold bg-white text-stone-800 border border-[#E2D9C9] px-2 py-0.5 rounded-md flex items-center gap-1.5">
                <span>T-{currentTable}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isRealTimeConnected ? 'bg-emerald-600' : 'bg-stone-300'
                  }`}
                  title={isRealTimeConnected ? 'Live sync active' : 'Connecting...'}
                />
              </span>
            </div>
            <p className="text-xs text-stone-500 hidden sm:block mt-0.5">
              {RESTAURANT_INFO.tagline}
            </p>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={onOpenReview}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-stone-50 border border-[#E2D9C9] text-stone-800 text-xs font-semibold transition-colors"
            title="Share dining feedback"
          >
            <Star className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
            <span className="hidden sm:inline">Review</span>
          </button>

          {activeOrder && (
            <button
              onClick={onOpenOrderStatus}
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                activeOrder.orderStatus === 'WAITING_FOR_WAITER'
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : activeOrder.orderStatus === 'CONFIRMED' || activeOrder.orderStatus === 'PREPARING'
                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                  : activeOrder.orderStatus === 'READY'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-stone-100 text-stone-700 border-stone-300'
              }`}
              title="View live order status"
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="hidden lg:inline font-mono">#{activeOrder.id}</span>
              <span className="capitalize">
                {activeOrder.orderStatus === 'WAITING_FOR_WAITER'
                  ? 'Verifying'
                  : activeOrder.orderStatus.toLowerCase()}
              </span>
            </button>
          )}

          {customerSession ? (
            <button
              onClick={onOpenLoyalty}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F3ECE1] hover:bg-[#EAE0D0] border border-[#E2D9C9] text-stone-900 text-xs font-semibold transition-colors"
              title="Open Loyalty Stamps Wallet"
            >
              <Award className="w-3.5 h-3.5 text-amber-800" />
              <span className="font-mono">{loyalty?.stampsCount ?? 0}/6</span>
              <span>Stamps</span>
            </button>
          ) : (
            <button
              onClick={onOpenLogin}
              className="px-3 py-1.5 text-xs font-semibold text-stone-700 hover:text-stone-950 bg-white hover:bg-stone-50 border border-[#E2D9C9] rounded-lg transition-colors"
            >
              Sign In
            </button>
          )}

          <button
            onClick={onOpenCart}
            className="hidden sm:flex relative items-center gap-2 px-3.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold transition-colors"
            aria-label="View Cart"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <span>Cart</span>
            {totalItemsCount > 0 && (
              <>
                <span className="bg-amber-600 text-white px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold">
                  {totalItemsCount}
                </span>
                <span className="font-mono text-[11px] text-amber-300">
                  ₹{(cartTotalPaise / 100).toFixed(0)}
                </span>
              </>
            )}
          </button>

          <button
            onClick={onOpenStaffLogin}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-stone-100 text-stone-800 border border-[#E2D9C9] text-xs font-semibold transition-colors"
            title="Open Staff Portal"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-800" />
            <span className="text-[11px] hidden md:inline">Staff</span>
          </button>

          {customerSession && (
            <button
              onClick={onOpenLogin}
              className="w-8 h-8 rounded-full bg-white border border-[#E2D9C9] flex items-center justify-center text-stone-700 hover:bg-stone-50 transition-colors"
              title={`Signed in as ${customerSession.name || customerSession.phone}`}
            >
              <User className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
