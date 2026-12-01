import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { Phone, User, Mail, CheckCircle2, UtensilsCrossed, Lock, X, Award } from 'lucide-react';
import { RESTAURANT_INFO } from '../../data/seedData';
import { validatePhoneInput, validateNameInput, validateEmailInput } from '../../utils/validation';

interface CustomerLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenStaff?: () => void;
}

export const CustomerLoginModal: React.FC<CustomerLoginModalProps> = ({ isOpen, onClose, onOpenStaff }) => {
  const { loginCustomer, recallCustomerByPhone, customerSession, currentTable } = useRestaurant();
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recalledSummary, setRecalledSummary] = useState<{ name: string; stamps: number } | null>(null);

  useEffect(() => {
    if (isOpen && customerSession) {
      setPhone(customerSession.phone || '');
      setName(customerSession.name || '');
      setEmail(customerSession.email || '');
      setRememberDevice(customerSession.rememberDevice);
    }
  }, [isOpen, customerSession]);

  // Automatic returning-guest recognition as they type a valid 10-digit phone number
  useEffect(() => {
    if (!isOpen) return;
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setRecalledSummary(null);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await recallCustomerByPhone(phone);
      if (res.found && res.profile) {
        setRecalledSummary({
          name: res.profile.name,
          stamps: res.loyalty?.stampsCount ?? 0,
        });
        if (!name.trim()) setName(res.profile.name);
        if (!email.trim() && res.profile.email) setEmail(res.profile.email);
      } else {
        setRecalledSummary(null);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [phone, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phoneCheck = validatePhoneInput(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Invalid mobile number.');
      return;
    }

    const nameCheck = validateNameInput(name);
    if (!nameCheck.valid) {
      setError(nameCheck.error || 'Invalid full name.');
      return;
    }

    const emailCheck = validateEmailInput(email, false);
    if (!emailCheck.valid) {
      setError(emailCheck.error || 'Invalid email address.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      const result = await loginCustomer(
        phoneCheck.normalized,
        nameCheck.cleaned,
        emailCheck.cleaned,
        rememberDevice
      );
      if (!result.ok) {
        setError(result.error || 'Could not complete check-in.');
        return;
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-white sm:bg-stone-950/65 sm:backdrop-blur-xs sm:flex sm:items-center sm:justify-center p-0 sm:p-4 animate-fade-in overflow-y-auto">
      <div className="relative w-full sm:max-w-md bg-[#FAF7F2] sm:rounded-2xl sm:shadow-xl sm:border sm:border-[#E7E0D6] flex flex-col justify-between min-h-[100dvh] sm:min-h-0 sm:max-h-[94vh] overflow-hidden">
        {/* Top Header */}
        <div className="bg-stone-900 px-5 pt-5 pb-5 text-white shrink-0">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[11px] font-mono uppercase tracking-wider bg-stone-800 border border-stone-700 px-2.5 py-1 rounded-md text-amber-300">
              Table {currentTable} · Guest Check-In
            </span>
            <div className="flex items-center gap-2">
              {onOpenStaff && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenStaff();
                  }}
                  className="flex items-center gap-1 text-[11px] font-semibold bg-stone-800 hover:bg-stone-700 text-stone-200 px-2.5 py-1 rounded-md transition-colors"
                >
                  <Lock className="w-3 h-3 text-amber-400" />
                  <span>Staff</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-800 flex items-center justify-center text-amber-50 shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl text-white leading-tight">{RESTAURANT_INFO.name}</h2>
              <p className="text-xs text-stone-300 mt-0.5">
                Enter your mobile number — returning guests are recognized automatically
              </p>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 p-5 sm:p-6 flex flex-col justify-between space-y-4 overflow-y-auto bg-white">
          <div className="space-y-3.5">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-800 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {recalledSummary && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Welcome back, <strong>{recalledSummary.name}</strong>
                  </span>
                </div>
                <span className="font-mono font-bold text-[11px] bg-white border border-emerald-200 px-2 py-0.5 rounded-md">
                  {recalledSummary.stamps}/6 Stamps
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Mobile Number <span className="text-rose-600">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-stone-400">
                  <Phone className="w-4 h-4" />
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={e => {
                    setPhone(e.target.value);
                    setError('');
                  }}
                  placeholder="10-digit mobile number"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F2] border border-[#E2D9C9] rounded-xl text-sm font-mono text-stone-900 focus:bg-white focus:outline-none focus:border-amber-700 transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Full Name <span className="text-rose-600">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-stone-400">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={e => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="Your full name"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F2] border border-[#E2D9C9] rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-amber-700 transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Email Address <span className="text-stone-400 font-normal">(optional, for digital bill)</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-stone-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F2] border border-[#E2D9C9] rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-amber-700 transition-colors"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 bg-[#FAF7F2] rounded-xl border border-[#E7E0D6] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={e => setRememberDevice(e.target.checked)}
                className="w-4 h-4 rounded border-stone-300 text-amber-800 focus:ring-amber-700 shrink-0"
              />
              <div className="text-xs">
                <span className="font-semibold text-stone-900">Remember this device</span>
                <span className="text-stone-500 text-[11px] block">
                  Recognize my phone & loyalty card on future visits
                </span>
              </div>
            </label>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{isSubmitting ? 'Checking in...' : `Continue to Table ${currentTable}`}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs font-semibold text-stone-500 hover:text-stone-800 transition-colors"
            >
              Browse menu without signing in
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
