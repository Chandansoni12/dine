import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { Phone, User, Mail, CheckCircle2, UtensilsCrossed, Lock, X } from 'lucide-react';
import { RESTAURANT_INFO } from '../../data/seedData';

interface CustomerLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenStaff?: () => void;
}

export const CustomerLoginModal: React.FC<CustomerLoginModalProps> = ({ isOpen, onClose, onOpenStaff }) => {
  const { loginCustomer, currentTable } = useRestaurant();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const cleanEmail = email.trim();

    if (!cleanName || cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }

    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+91 ${cleanPhone.replace(/^0+/, '')}`;
    loginCustomer(formattedPhone, cleanName, cleanEmail, rememberDevice);
    onClose();
  };

  const handleQuickDemoDiner = (demoName: string, demoPhone: string, demoEmail: string) => {
    setName(demoName);
    setPhone(demoPhone);
    setEmail(demoEmail);
    loginCustomer(demoPhone, demoName, demoEmail, true);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-white sm:bg-stone-950/65 sm:backdrop-blur-xs sm:flex sm:items-center sm:justify-center p-0 sm:p-4 animate-fade-in overflow-y-auto">
      <div className="relative w-full sm:max-w-md bg-[#FAF7F2] sm:rounded-2xl sm:shadow-xl sm:border sm:border-[#E7E0D6] flex flex-col justify-between min-h-[100dvh] sm:min-h-0 sm:max-h-[94vh] overflow-hidden">
        {/* Top Header Section */}
        <div className="bg-stone-900 px-5 pt-5 pb-5 text-white shrink-0">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[11px] font-mono uppercase tracking-wider bg-stone-800 border border-stone-700 px-2.5 py-1 rounded-md text-amber-300">
              Table {currentTable} · Check-In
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
              <p className="text-xs text-stone-300 mt-0.5">Sign in to place orders and collect loyalty stamps</p>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 p-5 sm:p-6 flex flex-col justify-between space-y-4 overflow-y-auto bg-white">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-800 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-3.5">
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
                  value={name}
                  onChange={e => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. Priya Sharma"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F2] border border-[#E2D9C9] rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-amber-700 transition-colors"
                  required
                />
              </div>
            </div>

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
                Email Address <span className="text-rose-600">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-stone-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={e => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="priya.sharma@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF7F2] border border-[#E2D9C9] rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-amber-700 transition-colors"
                  required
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
                <span className="text-stone-500 text-[11px] block">Keep my loyalty stamp wallet connected</span>
              </div>
            </label>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="submit"
              className="w-full py-3 px-4 bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Continue to Table {currentTable}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs font-semibold text-stone-500 hover:text-stone-800 transition-colors"
            >
              Browse menu without signing in
            </button>

            {/* Quick Guest Profiles */}
            <div className="pt-3 border-t border-stone-100">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 text-center mb-2">
                Quick Guest Profiles
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickDemoDiner('Amit Verma', '+91 98201 12345', 'amit.verma@example.com')}
                  className="p-2.5 bg-[#FAF7F2] hover:bg-[#F3ECE1] border border-[#E7E0D6] rounded-xl text-left transition-colors"
                >
                  <div className="font-bold text-xs text-stone-900 truncate">Amit Verma</div>
                  <div className="text-[10px] text-stone-500 font-mono truncate">+91 98201 12345</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDemoDiner('Neha Kapoor', '+91 97110 54321', 'neha.kapoor@example.com')}
                  className="p-2.5 bg-[#FAF7F2] hover:bg-[#F3ECE1] border border-[#E7E0D6] rounded-xl text-left transition-colors"
                >
                  <div className="font-bold text-xs text-stone-900 truncate">Neha Kapoor</div>
                  <div className="text-[10px] text-stone-500 font-mono truncate">+91 97110 54321</div>
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
