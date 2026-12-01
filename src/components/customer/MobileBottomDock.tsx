import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  UtensilsCrossed,
  Clock,
  Award,
  BellRing,
  Droplet,
  Receipt,
  Utensils,
  ChevronRight,
  Check,
  X,
  ShieldCheck,
} from 'lucide-react';
import { ServiceRequestType } from '../../types/restaurant';

interface MobileBottomDockProps {
  onOpenCart: () => void;
  onOpenOrderStatus: () => void;
  onOpenLoyalty: () => void;
  onOpenStaff?: () => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  onOpenCart,
  onOpenOrderStatus,
  onOpenLoyalty,
  onOpenStaff,
}) => {
  const {
    currentTable,
    cartItems,
    cartTotalPaise,
    getCustomerActiveOrder,
    customerSession,
    getLoyaltyForPhone,
    requestService,
  } = useRestaurant();

  const [isServiceSheetOpen, setIsServiceSheetOpen] = useState(false);
  const [serviceFeedback, setServiceFeedback] = useState<string | null>(null);

  const activeOrder = getCustomerActiveOrder();
  const loyalty = customerSession ? getLoyaltyForPhone(customerSession.phone) : null;
  const totalCartCount = cartItems.reduce((acc, curr) => acc + curr.quantity, 0);

  const handleServiceCall = async (type: ServiceRequestType, label: string) => {
    const success = await requestService(type);
    if (success) {
      setServiceFeedback(`${label} requested for Table ${currentTable}`);
      setTimeout(() => {
        setServiceFeedback(null);
        setIsServiceSheetOpen(false);
      }, 1500);
    }
  };

  const scrollToMenu = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* 1. Quick Service Assistance Bottom Sheet */}
      {isServiceSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 backdrop-blur-xs animate-fade-in sm:items-center p-0 sm:p-4">
          <div className="relative w-full max-w-sm bg-white rounded-t-3xl sm:rounded-2xl p-5 shadow-xl border border-stone-200 space-y-4">
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-base text-stone-900 flex items-center gap-1.5">
                  <BellRing className="w-4 h-4 text-amber-800" />
                  <span>Table Assistance</span>
                </h4>
                <p className="text-xs text-stone-500">
                  Table {currentTable} · Floor staff will be notified
                </p>
              </div>

              <button
                onClick={() => setIsServiceSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-100 text-stone-500 flex items-center justify-center hover:bg-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {serviceFeedback && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-900 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700" />
                <span>{serviceFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => handleServiceCall('waiter', 'Waiter call')}
                className="p-3.5 bg-[#FAF7F2] hover:bg-[#F3ECE1] border border-[#E2D9C9] rounded-xl flex flex-col items-center justify-center text-center gap-1.5 transition-colors"
              >
                <BellRing className="w-5 h-5 text-amber-800" />
                <span className="text-xs font-bold text-stone-900">Call Waiter</span>
                <span className="text-[11px] text-stone-500">Tableside visit</span>
              </button>

              <button
                onClick={() => handleServiceCall('water', 'Water request')}
                className="p-3.5 bg-sky-50/70 hover:bg-sky-50 border border-sky-200 rounded-xl flex flex-col items-center justify-center text-center gap-1.5 transition-colors"
              >
                <Droplet className="w-5 h-5 text-sky-700" />
                <span className="text-xs font-bold text-stone-900">Water & Glasses</span>
                <span className="text-[11px] text-stone-500">Fresh bottle or jug</span>
              </button>

              <button
                onClick={() => handleServiceCall('cutlery', 'Cutlery request')}
                className="p-3.5 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-xl flex flex-col items-center justify-center text-center gap-1.5 transition-colors"
              >
                <Utensils className="w-5 h-5 text-stone-700" />
                <span className="text-xs font-bold text-stone-900">Extra Cutlery</span>
                <span className="text-[11px] text-stone-500">Spoons & plates</span>
              </button>

              <button
                onClick={() => handleServiceCall('bill', 'Bill request')}
                className="p-3.5 bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col items-center justify-center text-center gap-1.5 transition-colors"
              >
                <Receipt className="w-5 h-5 text-emerald-700" />
                <span className="text-xs font-bold text-stone-900">Request Bill</span>
                <span className="text-[11px] text-stone-500">Cash / UPI / Card</span>
              </button>

              {onOpenStaff && (
                <button
                  onClick={() => {
                    setIsServiceSheetOpen(false);
                    onOpenStaff();
                  }}
                  className="p-3 bg-stone-900 hover:bg-stone-800 text-white rounded-xl flex items-center justify-center gap-2 transition-colors col-span-2"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold">Staff & Admin Operations</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Floating Cart Bar */}
      {totalCartCount > 0 && (
        <div className="fixed bottom-20 left-3 right-3 z-40 max-w-lg mx-auto sm:left-auto sm:right-6 sm:bottom-6 sm:w-96 animate-slide-up">
          <div
            onClick={onOpenCart}
            className="p-3 bg-stone-900 hover:bg-stone-800 text-white rounded-2xl shadow-lg border border-stone-800 flex items-center justify-between cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center font-mono font-bold text-xs">
                {totalCartCount}
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>View Order Request</span>
                  <span className="text-[11px] font-mono text-stone-300">
                    ({totalCartCount} {totalCartCount === 1 ? 'item' : 'items'})
                  </span>
                </div>
                <div className="text-xs font-mono font-bold text-amber-400">
                  ₹{(cartTotalPaise / 100).toFixed(0)}{' '}
                  <span className="text-[10px] text-stone-400 font-sans font-normal">
                    incl. GST
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 px-3 py-1.5 bg-amber-600 text-white rounded-xl text-xs font-bold">
              <span>Cart</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      )}

      {/* 3. Mobile Bottom Dock */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-t border-[#E7E0D6] px-2 py-2">
        <div className="max-w-md mx-auto grid grid-cols-5 items-center gap-1">
          <button
            onClick={scrollToMenu}
            className="flex flex-col items-center justify-center py-1 text-stone-700 hover:text-amber-800 transition-colors"
          >
            <UtensilsCrossed className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1">Menu</span>
          </button>

          <button
            onClick={() => setIsServiceSheetOpen(true)}
            className="flex flex-col items-center justify-center py-1 text-stone-700 hover:text-amber-800 transition-colors relative"
          >
            <BellRing className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1">Assist</span>
          </button>

          <div className="flex flex-col items-center justify-center">
            <div className="w-10 h-10 -mt-5 rounded-full bg-amber-800 text-white shadow-sm flex items-center justify-center font-mono font-bold text-xs border-2 border-[#FAF7F2]">
              T-{currentTable}
            </div>
            <span className="text-[9px] font-bold text-stone-600 uppercase tracking-wider mt-0.5">
              Table
            </span>
          </div>

          <button
            onClick={onOpenOrderStatus}
            className="flex flex-col items-center justify-center py-1 text-stone-700 hover:text-amber-800 transition-colors relative"
          >
            <Clock className={`w-5 h-5 ${activeOrder ? 'text-amber-800' : ''}`} />
            <span className="text-[10px] font-semibold mt-1">Tracker</span>
            {activeOrder && (
              <span className="absolute top-0.5 right-3.5 w-2 h-2 rounded-full bg-amber-700" />
            )}
          </button>

          <button
            onClick={onOpenLoyalty}
            className="flex flex-col items-center justify-center py-1 text-stone-700 hover:text-amber-800 transition-colors relative"
          >
            <Award className="w-5 h-5 text-amber-800" />
            <span className="text-[10px] font-semibold mt-1">
              {loyalty ? `${loyalty.stampsCount}/6` : 'Stamps'}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
