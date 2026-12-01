import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { StaffRole } from '../../types/restaurant';
import { X, Bell, LayoutDashboard, ChefHat, Receipt, ShieldCheck, Eye, EyeOff, KeyRound } from 'lucide-react';

interface StaffLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialRole?: StaffRole;
}

const ROLE_CONFIG: Record<
  StaffRole,
  {
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    dotClass: string;
    buttonClass: string;
  }
> = {
  waiter: {
    title: 'Floor Waiter POS',
    subtitle: 'Verify tables, confirm guest orders, and attend calls',
    icon: <Bell className="w-5 h-5 text-amber-400" />,
    dotClass: 'bg-amber-500 border-amber-500',
    buttonClass: 'bg-amber-600 hover:bg-amber-500 text-white',
  },
  manager: {
    title: 'Owner & Admin Studio',
    subtitle: 'Manage menu, scan menu cards, inspect floor & orders',
    icon: <LayoutDashboard className="w-5 h-5 text-stone-200" />,
    dotClass: 'bg-stone-100 border-stone-100',
    buttonClass: 'bg-stone-100 hover:bg-white text-stone-950',
  },
  kitchen: {
    title: 'Kitchen Display (KDS)',
    subtitle: 'Active prep queue, ticket timers, and stock toggles',
    icon: <ChefHat className="w-5 h-5 text-teal-400" />,
    dotClass: 'bg-teal-500 border-teal-500',
    buttonClass: 'bg-teal-600 hover:bg-teal-500 text-white',
  },
  cashier: {
    title: 'Cashier & Billing',
    subtitle: 'Settle checks and issue loyalty stamps',
    icon: <Receipt className="w-5 h-5 text-emerald-400" />,
    dotClass: 'bg-emerald-500 border-emerald-500',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  },
};

export const StaffLoginModal: React.FC<StaffLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialRole = 'waiter',
}) => {
  const { loginStaffWithPin, enterDemoStaffMode } = useRestaurant();
  const [pin, setPin] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [selectedRole, setSelectedRole] = useState<StaffRole>(initialRole);
  const [errorMsg, setErrorMsg] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedRole(initialRole || 'waiter');
      setPin('');
      setErrorMsg('');
      setShowPasscode(false);
    }
  }, [isOpen, initialRole]);

  if (!isOpen) return null;

  const currentConfig = ROLE_CONFIG[selectedRole] || ROLE_CONFIG.waiter;

  const verifyPin = async (pinToTest: string, roleToTest: StaffRole) => {
    if (!pinToTest || pinToTest.trim().length < 4) {
      setErrorMsg('Enter at least 4 characters for your staff PIN or passcode.');
      return;
    }
    setIsVerifying(true);
    setErrorMsg('');
    try {
      const result = await loginStaffWithPin(pinToTest.trim(), roleToTest, rememberDevice);
      if (result.success) {
        onSuccess();
        onClose();
      } else {
        setErrorMsg(result.message);
        setPin('');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleKeyClick = (digit: string) => {
    if (isVerifying) return;
    const nextPin = pin + digit;
    setPin(nextPin);
    setErrorMsg('');
    if (nextPin.length === 4 && /^\d{4}$/.test(nextPin)) {
      verifyPin(nextPin, selectedRole);
    }
  };

  const handleClear = () => {
    setPin('');
    setErrorMsg('');
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
    setErrorMsg('');
  };

  const handleQuickRoleSelect = (role: StaffRole) => {
    setSelectedRole(role);
    setPin('');
    setErrorMsg('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    verifyPin(pin, selectedRole);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/75 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-sm bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 text-white shadow-xl overflow-y-auto max-h-[96vh] flex flex-col">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-400 flex items-center justify-center transition-colors z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Role Picker */}
        <div className="flex bg-stone-950 p-1 rounded-xl border border-stone-800 mb-4 mt-1 text-xs font-semibold pr-8 sm:pr-1">
          <button
            type="button"
            onClick={() => handleQuickRoleSelect('waiter')}
            className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
              selectedRole === 'waiter'
                ? 'bg-amber-600 text-white'
                : 'text-stone-400 hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Waiter</span>
          </button>
          <button
            type="button"
            onClick={() => handleQuickRoleSelect('manager')}
            className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
              selectedRole === 'manager'
                ? 'bg-stone-100 text-stone-950'
                : 'text-stone-400 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
          <button
            type="button"
            onClick={() => handleQuickRoleSelect('kitchen')}
            className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
              selectedRole === 'kitchen'
                ? 'bg-teal-600 text-white'
                : 'text-stone-400 hover:text-white'
            }`}
          >
            <ChefHat className="w-3.5 h-3.5" />
            <span>Kitchen</span>
          </button>
          <button
            type="button"
            onClick={() => handleQuickRoleSelect('cashier')}
            className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
              selectedRole === 'cashier'
                ? 'bg-emerald-600 text-white'
                : 'text-stone-400 hover:text-white'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Cashier</span>
          </button>
        </div>

        {/* Selected Role Header */}
        <div className="text-center mb-4">
          <div className="w-11 h-11 rounded-xl bg-stone-800 border border-stone-700 flex items-center justify-center mx-auto mb-2">
            {currentConfig.icon}
          </div>
          <h3 className="text-base font-bold tracking-tight text-white">{currentConfig.title}</h3>
          <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">{currentConfig.subtitle}</p>
        </div>

        {/* Masked Password / PIN Input */}
        <form onSubmit={handleFormSubmit} className="space-y-3">
          <div className="bg-stone-950 rounded-xl p-3 border border-stone-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-stone-500 font-bold">
                Staff Passcode / PIN
              </span>
              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3].map(idx => (
                  <div
                    key={idx}
                    className={`w-2.5 h-2.5 rounded-full border transition-colors ${
                      pin.length > idx ? currentConfig.dotClass : 'border-stone-700 bg-stone-900'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="relative flex items-center">
              <KeyRound className="w-4 h-4 text-stone-500 absolute left-3" />
              <input
                type={showPasscode ? 'text' : 'password'}
                autoComplete="current-password"
                value={pin}
                onChange={e => {
                  setPin(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Enter PIN or passcode"
                className="w-full pl-9 pr-9 py-2 bg-stone-900 border border-stone-800 rounded-lg text-sm font-mono text-white placeholder-stone-500 focus:outline-none focus:border-amber-600"
              />
              <button
                type="button"
                onClick={() => setShowPasscode(s => !s)}
                className="absolute right-2.5 text-stone-400 hover:text-white p-1"
                aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
              >
                {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {errorMsg && <p className="text-xs text-rose-400 font-medium">{errorMsg}</p>}
          </div>

          {/* POS Touch Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
              <button
                key={num}
                type="button"
                onClick={() => handleKeyClick(num)}
                className="py-2.5 bg-stone-800 hover:bg-stone-700 active:bg-stone-600 rounded-xl font-mono text-base font-bold text-stone-100 transition-colors"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClear}
              className="py-2.5 bg-stone-800/50 hover:bg-stone-800 text-stone-400 rounded-xl text-xs font-semibold transition-colors"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleKeyClick('0')}
              className="py-2.5 bg-stone-800 hover:bg-stone-700 active:bg-stone-600 rounded-xl font-mono text-base font-bold text-stone-100 transition-colors"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="py-2.5 bg-stone-800/50 hover:bg-stone-800 text-stone-400 rounded-xl text-base font-semibold transition-colors"
            >
              ⌫
            </button>
          </div>

          {/* Remember Device Option */}
          <label className="flex items-center gap-2.5 p-2.5 bg-stone-950 rounded-xl border border-stone-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={e => setRememberDevice(e.target.checked)}
              className="w-4 h-4 rounded border-stone-700 bg-stone-900 text-amber-600 focus:ring-amber-600"
            />
            <div className="text-xs">
              <span className="font-semibold text-stone-200">Remember this staff terminal</span>
              <span className="text-[10px] text-stone-400 block">
                Stay signed in on this device until locked
              </span>
            </div>
          </label>

          <button
            type="submit"
            disabled={isVerifying || pin.trim().length < 4}
            className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 ${currentConfig.buttonClass}`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isVerifying ? 'Verifying...' : `Unlock ${currentConfig.title.split(' ')[0]} Portal`}</span>
          </button>

          {/* Demo Bypass Section (For Demo Purpose Only) */}
          <div className="pt-2.5 border-t border-stone-800 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-stone-400">
              <span className="uppercase tracking-wider font-semibold">For Demo Purpose Only</span>
              <span>No backend required</span>
            </div>
            <button
              type="button"
              onClick={() => {
                enterDemoStaffMode(selectedRole, rememberDevice);
                onSuccess();
                onClose();
              }}
              className="w-full py-2 px-3 rounded-xl border border-stone-700 bg-stone-950 hover:bg-stone-800 text-stone-200 text-xs font-semibold transition-colors"
            >
              Demo Bypass: Open {currentConfig.title.split(' ')[0]} View
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
