import React from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { X, Award, Gift, CheckCircle, Info, ShieldCheck } from 'lucide-react';
import { RESTAURANT_INFO } from '../../data/seedData';

interface LoyaltyWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LoyaltyWalletModal: React.FC<LoyaltyWalletModalProps> = ({ isOpen, onClose }) => {
  const { customerSession, getLoyaltyForPhone } = useRestaurant();

  if (!isOpen) return null;

  if (!customerSession) {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/60 backdrop-blur-xs animate-fade-in">
        <div className="relative w-full max-w-sm bg-white rounded-t-3xl sm:rounded-2xl border border-[#E7E0D6] shadow-xl p-6 text-center space-y-3">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-stone-400 hover:text-stone-700"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 mx-auto bg-[#F3ECE1] border border-[#E2D9C9] rounded-full flex items-center justify-center text-amber-800">
            <Award className="w-6 h-6" />
          </div>
          <h3 className="font-display text-2xl text-stone-900">Your Loyalty Stamp Card</h3>
          <p className="text-xs text-stone-600 leading-relaxed">
            Sign in with your mobile number to view your earned stamps or start collecting toward a complimentary dessert.
          </p>
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const phone = customerSession.phone;
  const loyalty = getLoyaltyForPhone(phone);
  const stamps = loyalty.stampsCount;
  const threshold = loyalty.threshold;
  const stampsRemaining = Math.max(0, threshold - (stamps % threshold));
  const isRewardUnlocked = stamps >= threshold;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-md bg-[#FAF7F2] rounded-t-3xl sm:rounded-2xl border border-[#E7E0D6] shadow-xl overflow-hidden max-h-[94vh] flex flex-col">
        <div className="w-10 h-1 bg-white/30 rounded-full mx-auto mt-2 sm:hidden shrink-0 absolute top-0 left-0 right-0 z-10" />

        {/* Header */}
        <div className="p-6 bg-stone-900 text-white relative shrink-0 pt-7 sm:pt-6">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 mb-1">
            <Award className="w-4 h-4 text-amber-400" />
            <span className="text-[11px] uppercase tracking-widest font-bold text-amber-300">
              Loyalty Stamp Card
            </span>
          </div>

          <h3 className="font-display text-3xl tracking-tight">
            {stamps} / {threshold} Stamps Earned
          </h3>
          <p className="text-xs text-stone-300 mt-1">
            {isRewardUnlocked
              ? 'Reward unlocked. Show this card to your server or cashier.'
              : `${stampsRemaining} more qualifying dine-in order${stampsRemaining > 1 ? 's' : ''} to unlock your reward.`}
          </p>

          <div className="mt-3 inline-flex items-center gap-2 bg-stone-800 border border-stone-700 px-3 py-1 rounded-md text-[11px] text-stone-200 font-mono">
            <span>{phone}</span>
          </div>
        </div>

        {/* Punch Card Display */}
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-[#D8CBB8]">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-800">
                {RESTAURANT_INFO.stampReward}
              </span>
              <Gift className="w-4 h-4 text-amber-800 shrink-0" />
            </div>

            {/* 6 Stamp Circles Grid */}
            <div className="grid grid-cols-3 gap-3">
              {Array.from({ length: threshold }).map((_, index) => {
                const isStamped = index < stamps;
                return (
                  <div
                    key={index}
                    className={`aspect-square rounded-xl flex flex-col items-center justify-center transition-colors ${
                      isStamped
                        ? 'bg-amber-800 text-amber-50'
                        : 'bg-[#FAF7F2] border border-dashed border-[#D2C5B2] text-stone-400'
                    }`}
                  >
                    {isStamped ? (
                      <>
                        <CheckCircle className="w-6 h-6 text-amber-200 stroke-[2.2]" />
                        <span className="text-[10px] font-mono font-bold mt-1">STAMP {index + 1}</span>
                      </>
                    ) : (
                      <>
                        <span className="text-sm font-bold font-mono text-stone-400">#{index + 1}</span>
                        <span className="text-[9px] uppercase tracking-wider text-stone-400 mt-0.5">Open</span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-600">
              <span className="font-semibold text-stone-800">Qualifying spend</span>
              <span className="text-[11px] font-mono">Min ₹200 per settled order</span>
            </div>
          </div>

          <div className="p-3 bg-white rounded-xl border border-[#E7E0D6] flex gap-2.5 items-start text-xs text-stone-600">
            <Info className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <span className="font-semibold text-stone-900">Automatic settlement credit: </span>
              Stamps are added once your bill is settled at the counter.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2">
              Stamp History
            </h4>
            {loyalty.history.length === 0 ? (
              <p className="text-xs text-stone-500 italic">No stamp activity recorded yet.</p>
            ) : (
              <div className="divide-y divide-stone-100 border border-[#E7E0D6] rounded-xl overflow-hidden bg-white text-xs">
                {loyalty.history.map((ev, i) => (
                  <div key={i} className="p-3 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-stone-900">{ev.note}</div>
                      <div className="text-[10px] text-stone-400 font-mono mt-0.5">
                        Order #{ev.orderId} · {ev.date}
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                      +{ev.stampsDelta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-[#E7E0D6] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>Verified Stamp Ledger</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
