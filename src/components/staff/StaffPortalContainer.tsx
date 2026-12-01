import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { StaffRole } from '../../types/restaurant';
import { WaiterView } from './WaiterView';
import { KitchenView } from './KitchenView';
import { CashierView } from './CashierView';
import { ManagerView } from './ManagerView';
import {
  Bell,
  ChefHat,
  Receipt,
  LayoutDashboard,
  LogOut,
  ArrowLeft,
  User,
  Lock,
} from 'lucide-react';
import { RESTAURANT_INFO } from '../../data/seedData';

interface StaffPortalContainerProps {
  initialRole?: StaffRole;
  onRequestRoleAuth?: (role: StaffRole) => void;
}

export const StaffPortalContainer: React.FC<StaffPortalContainerProps> = ({
  initialRole,
  onRequestRoleAuth,
}) => {
  const { activeStaff, exitStaffToGuestView, logoutStaff, orders } = useRestaurant();
  const isManager = activeStaff?.role === 'manager';

  const [currentRoleView, setCurrentRoleView] = useState<StaffRole>(() => {
    if (isManager && initialRole) return initialRole;
    return activeStaff?.role || initialRole || 'waiter';
  });

  const pendingWaiterCount = orders.filter(o => o.orderStatus === 'WAITING_FOR_WAITER').length;
  const kitchenCount = orders.filter(
    o => o.orderStatus === 'CONFIRMED' || o.orderStatus === 'PREPARING'
  ).length;
  const unpaidCount = orders.filter(o => o.paymentStatus !== 'PAID').length;

  const handleRoleChange = (role: StaffRole) => {
    if (!isManager && activeStaff?.role !== role) {
      onRequestRoleAuth?.(role);
      return;
    }
    setCurrentRoleView(role);
    if (typeof window !== 'undefined') {
      const targetHash = role === 'manager' ? '#admin' : `#${role}`;
      window.history.replaceState(null, '', targetHash);
    }
  };

  const handleBackToGuestMenu = () => {
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    exitStaffToGuestView();
  };

  const handleLockAndSignOut = async () => {
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    await logoutStaff();
  };

  const renderRoleButton = (
    role: StaffRole,
    label: string,
    icon: React.ReactNode,
    activeClasses: string,
    badge?: number,
    badgeClasses?: string
  ) => {
    const allowed = isManager || activeStaff?.role === role;
    const isActive = currentRoleView === role;
    return (
      <button
        onClick={() => handleRoleChange(role)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
          isActive
            ? activeClasses
            : allowed
            ? 'text-stone-400 hover:text-white'
            : 'text-stone-600 hover:text-stone-300'
        }`}
        title={allowed ? `Switch to ${label}` : `Sign in as ${label} to unlock`}
      >
        {icon}
        <span>{label}</span>
        {!allowed && <Lock className="w-2.5 h-2.5 opacity-60" />}
        {badge !== undefined && badge > 0 && allowed && (
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${badgeClasses}`}>
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans">
      {/* Staff Master Header */}
      <header className="sticky top-0 z-40 bg-stone-900/95 backdrop-blur-sm border-b border-stone-800">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Return to Guest Menu & Brand */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleBackToGuestMenu}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl text-xs font-semibold transition-colors"
              title="Switch to Guest Menu (keeps terminal remembered)"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
              <span>Guest Menu</span>
            </button>

            <div className="flex items-center gap-2">
              <span className="font-display text-xl text-white tracking-tight">
                {RESTAURANT_INFO.name}
              </span>
              <span className="text-[10px] uppercase font-mono font-bold tracking-wider bg-stone-800 text-amber-300 border border-stone-700 px-2 py-0.5 rounded-md">
                {currentRoleView === 'manager' ? 'Owner Studio' : 'Operations'}
              </span>
              {activeStaff?.isDemoBypass && (
                <span className="text-[10px] uppercase font-mono font-bold tracking-wider bg-amber-600/20 text-amber-300 border border-amber-600/40 px-2 py-0.5 rounded-md">
                  Demo Mode
                </span>
              )}
            </div>
          </div>

          {/* Center: Role Switcher Tabs */}
          <nav className="flex items-center gap-1 bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs font-semibold overflow-x-auto max-w-full no-scrollbar shrink-0">
            {renderRoleButton(
              'waiter',
              'Waiter Floor',
              <Bell className="w-3.5 h-3.5" />,
              'bg-amber-600 text-white',
              pendingWaiterCount,
              currentRoleView === 'waiter' ? 'bg-stone-950 text-amber-300' : 'bg-amber-600 text-white'
            )}
            {renderRoleButton(
              'kitchen',
              'Kitchen KDS',
              <ChefHat className="w-3.5 h-3.5" />,
              'bg-teal-600 text-white',
              kitchenCount,
              currentRoleView === 'kitchen' ? 'bg-white text-teal-800' : 'bg-teal-600/30 text-teal-300'
            )}
            {renderRoleButton(
              'cashier',
              'Cashier',
              <Receipt className="w-3.5 h-3.5" />,
              'bg-emerald-600 text-white',
              unpaidCount,
              currentRoleView === 'cashier' ? 'bg-white text-emerald-800' : 'bg-emerald-600/25 text-emerald-300'
            )}
            {renderRoleButton(
              'manager',
              'Admin Studio',
              <LayoutDashboard className="w-3.5 h-3.5" />,
              'bg-stone-100 text-stone-950'
            )}
          </nav>

          {/* Right: Active Staff User & Lock/Sign Out */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-stone-950 border border-stone-800 rounded-lg text-xs text-stone-300">
              <User className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-semibold text-white">{activeStaff?.name || 'Staff'}</span>
              <span className="text-[10px] text-stone-500 capitalize">({activeStaff?.role})</span>
            </div>

            <button
              onClick={handleLockAndSignOut}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-stone-800 hover:bg-rose-950 hover:text-rose-300 text-stone-300 rounded-lg text-xs font-semibold transition-colors"
              title="Lock & Sign Out of this terminal"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Staff Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {currentRoleView === 'waiter' && <WaiterView />}
        {currentRoleView === 'kitchen' && <KitchenView />}
        {currentRoleView === 'cashier' && <CashierView />}
        {currentRoleView === 'manager' && <ManagerView />}
      </main>
    </div>
  );
};
