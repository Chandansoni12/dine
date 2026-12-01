import React, { useState, useEffect } from 'react';
import { RestaurantProvider, useRestaurant } from './context/RestaurantContext';
import { StaffRole } from './types/restaurant';
import { CustomerHeader } from './components/customer/CustomerHeader';
import { CustomerMenu } from './components/customer/CustomerMenu';
import { CartDrawer } from './components/customer/CartDrawer';
import { CustomerOrderStatusModal } from './components/customer/CustomerOrderStatusModal';
import { LoyaltyWalletModal } from './components/customer/LoyaltyWalletModal';
import { CustomerReviewModal } from './components/customer/CustomerReviewModal';
import { CustomerLoginModal } from './components/customer/CustomerLoginModal';
import { StaffLoginModal } from './components/staff/StaffLoginModal';
import { StaffPortalContainer } from './components/staff/StaffPortalContainer';
import { MobileBottomDock } from './components/customer/MobileBottomDock';
import { RESTAURANT_INFO } from './data/seedData';
import {
  Lock,
  CheckCircle,
  Bell,
  LayoutDashboard,
  ChefHat,
  Receipt,
  PenLine,
  Star,
  MapPin,
} from 'lucide-react';

const CustomerDineInApp: React.FC = () => {
  const {
    currentTable,
    customerSession,
    getCustomerActiveOrder,
    activeStaff,
    isStaffPortalOpen,
    setIsStaffPortalOpen,
    orders,
  } = useRestaurant();

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isOrderStatusOpen, setIsOrderStatusOpen] = useState(false);
  const [isLoyaltyOpen, setIsLoyaltyOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isStaffLoginOpen, setIsStaffLoginOpen] = useState(false);
  const [targetStaffRole, setTargetStaffRole] = useState<StaffRole>('waiter');

  // Handle URL Hash / query navigation cleanly (never bypasses staff auth)
  useEffect(() => {
    const handleNavigation = () => {
      const hash = (window.location.hash || '').toLowerCase();
      const search = new URLSearchParams(window.location.search);
      const roleParam = (search.get('role') || search.get('view') || '').toLowerCase();

      const resolveRole = (): StaffRole | null => {
        if (hash === '#waiter' || roleParam === 'waiter') return 'waiter';
        if (hash === '#admin' || hash === '#manager' || roleParam === 'admin' || roleParam === 'manager') return 'manager';
        if (hash === '#kitchen' || roleParam === 'kitchen') return 'kitchen';
        if (hash === '#cashier' || roleParam === 'cashier') return 'cashier';
        return null;
      };

      const requestedRole = resolveRole();
      if (!requestedRole) return;

      setTargetStaffRole(requestedRole);
      if (activeStaff?.token && (activeStaff.role === requestedRole || activeStaff.role === 'manager')) {
        setIsStaffPortalOpen(true);
      } else {
        setIsStaffLoginOpen(true);
      }
    };

    handleNavigation();
    window.addEventListener('hashchange', handleNavigation);
    return () => window.removeEventListener('hashchange', handleNavigation);
  }, [activeStaff?.token, activeStaff?.role, setIsStaffPortalOpen]);

  const openStaffRole = (role: StaffRole, hash: string) => {
    setTargetStaffRole(role);
    window.location.hash = hash;
    if (activeStaff?.token && (activeStaff.role === role || activeStaff.role === 'manager')) {
      setIsStaffPortalOpen(true);
    } else {
      setIsStaffLoginOpen(true);
    }
  };

  // Only render Staff Operations View when authenticated with a valid token
  if (isStaffPortalOpen && activeStaff?.token) {
    return (
      <>
        <StaffPortalContainer
          initialRole={targetStaffRole}
          onRequestRoleAuth={role => {
            setTargetStaffRole(role);
            setIsStaffLoginOpen(true);
          }}
        />
        <StaffLoginModal
          isOpen={isStaffLoginOpen}
          onClose={() => setIsStaffLoginOpen(false)}
          onSuccess={() => setIsStaffPortalOpen(true)}
          initialRole={targetStaffRole}
        />
      </>
    );
  }

  const activeOrder = getCustomerActiveOrder();
  const publishedReviews = orders.filter(o => o.review);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 flex flex-col font-sans selection:bg-amber-200/70 selection:text-stone-950">
      {/* 1. Customer Header */}
      <CustomerHeader
        onOpenCart={() => setIsCartOpen(true)}
        onOpenLoyalty={() => setIsLoyaltyOpen(true)}
        onOpenOrderStatus={() => setIsOrderStatusOpen(true)}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onOpenReview={() => setIsReviewOpen(true)}
        onOpenStaffLogin={() => {
          if (activeStaff?.token) {
            setTargetStaffRole(activeStaff.role);
            setIsStaffPortalOpen(true);
          } else {
            setIsStaffLoginOpen(true);
          }
        }}
      />

      {/* 2. Table Context & Hospitality Strip */}
      <section className="bg-[#F3ECE1]/80 border-b border-[#E7E0D6] py-4 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-stone-900">
                {customerSession?.name ? `Welcome back, ${customerSession.name}` : `Welcome to Table ${currentTable}`}
              </span>
              {customerSession?.rememberDevice ? (
                <span className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md font-medium flex items-center gap-1">
                  <CheckCircle className="w-3 h-3 text-emerald-700" />
                  <span>Device Remembered</span>
                </span>
              ) : (
                <button
                  onClick={() => setIsLoginModalOpen(true)}
                  className="text-[11px] font-semibold text-amber-800 hover:text-amber-900 underline underline-offset-2"
                >
                  Sign in with phone for stamps
                </button>
              )}
            </div>
            <p className="text-xs text-stone-600 mt-0.5">
              Customize your dishes below — your server confirms every ticket tableside before firing.
            </p>
          </div>

          {activeOrder && (
            <button
              onClick={() => setIsOrderStatusOpen(true)}
              className="bg-white border border-amber-700/30 hover:border-amber-700/60 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-4 text-left transition-colors"
            >
              <div className="text-xs">
                <span className="font-mono font-bold text-stone-900">#{activeOrder.id}</span>
                <span className="mx-1.5 text-stone-300">·</span>
                <span className="font-semibold text-amber-800 capitalize">
                  {activeOrder.orderStatus === 'WAITING_FOR_WAITER'
                    ? 'Awaiting table check'
                    : activeOrder.orderStatus.toLowerCase()}
                </span>
              </div>
              <span className="text-xs text-amber-800 font-bold shrink-0">
                Track →
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 2B. Clean Operations Switcher Strip (No exposed PINs) */}
      <div className="bg-[#EBE3D5]/70 border-b border-[#E2D9C9] px-4 py-1.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-stone-600 font-medium flex items-center gap-1.5">
            <MapPin className="w-3 h-3 text-amber-800" />
            <span>{RESTAURANT_INFO.address}</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-stone-500 font-medium mr-1">Staff Terminals:</span>
            <button
              onClick={() => openStaffRole('waiter', '#waiter')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 hover:bg-white text-stone-800 border border-stone-300/80 font-semibold transition-colors"
            >
              <Bell className="w-3 h-3 text-amber-700" />
              <span>Waiter</span>
            </button>
            <button
              onClick={() => openStaffRole('kitchen', '#kitchen')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 hover:bg-white text-stone-800 border border-stone-300/80 font-semibold transition-colors"
            >
              <ChefHat className="w-3 h-3 text-teal-700" />
              <span>Kitchen</span>
            </button>
            <button
              onClick={() => openStaffRole('cashier', '#cashier')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 hover:bg-white text-stone-800 border border-stone-300/80 font-semibold transition-colors"
            >
              <Receipt className="w-3 h-3 text-emerald-700" />
              <span>Cashier</span>
            </button>
            <button
              onClick={() => openStaffRole('manager', '#admin')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-900 hover:bg-stone-800 text-stone-100 border border-stone-900 font-semibold transition-colors"
            >
              <LayoutDashboard className="w-3 h-3 text-amber-400" />
              <span>Owner / Admin</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Customer Digital Menu */}
      <main className="flex-1">
        <CustomerMenu onOpenCart={() => setIsCartOpen(true)} />

        {/* Verified Guest Reviews */}
        <section className="max-w-5xl mx-auto px-4 pb-12 pt-2">
          <div className="bg-white rounded-2xl border border-[#E7E0D6] p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="font-display text-2xl text-stone-900 tracking-tight">
                    Guest Notes & Reviews
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-bold bg-[#F3ECE1] text-stone-800 border border-[#E2D9C9] px-2.5 py-0.5 rounded-full">
                    <Star className="w-3 h-3 text-amber-600 fill-amber-600" />
                    4.9
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  Verified feedback from recent tables across the dining room
                </p>
              </div>

              <button
                onClick={() => setIsReviewOpen(true)}
                className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors shrink-0"
              >
                <PenLine className="w-3.5 h-3.5 text-amber-400" />
                <span>Write a Review</span>
              </button>
            </div>

            {publishedReviews.length === 0 ? (
              <p className="text-xs text-stone-500 py-4 text-center">
                No guest reviews published yet. Be the first to share your experience after your meal.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {publishedReviews.map(order => (
                  <div
                    key={order.id}
                    className="p-4 bg-[#FAF7F2] rounded-xl border border-[#E7E0D6] space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-stone-900">
                          {order.customerName || 'Verified Diner'}
                        </span>
                        <span className="text-[11px] font-mono text-stone-500">
                          Table {order.tableNumber}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: order.review?.rating || 5 }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
                        ))}
                      </div>
                    </div>

                    <p className="text-stone-700 leading-relaxed">
                      "{order.review?.comment}"
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-stone-400 pt-2 border-t border-[#E7E0D6]">
                      <span className="font-mono">Order #{order.id}</span>
                      <span>{new Date(order.review?.createdAt || order.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* 4. Customer Footer */}
      <footer className="bg-white border-t border-[#E7E0D6] py-6 px-4 mt-auto pb-24 sm:pb-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div className="text-center sm:text-left">
            <p className="font-display text-lg text-stone-900 leading-none">{RESTAURANT_INFO.name}</p>
            <p className="text-[11px] text-stone-500 mt-1">
              {RESTAURANT_INFO.address} · GSTIN: {RESTAURANT_INFO.gstNumber}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px]">
            <button
              onClick={() => setIsLoyaltyOpen(true)}
              className="hover:text-amber-800 transition-colors"
            >
              Loyalty Program
            </button>
            <span className="text-stone-300">·</span>
            <button
              onClick={() => setIsReviewOpen(true)}
              className="hover:text-amber-800 font-medium text-stone-700 transition-colors"
            >
              Leave Feedback
            </button>
            <span className="text-stone-300">·</span>
            <button
              onClick={() => setIsLoginModalOpen(true)}
              className="hover:text-amber-800 transition-colors"
            >
              Guest Profile
            </button>
            <span className="text-stone-300">·</span>
            <button
              onClick={() => {
                if (activeStaff?.token) {
                  setTargetStaffRole(activeStaff.role);
                  setIsStaffPortalOpen(true);
                } else {
                  setTargetStaffRole('waiter');
                  setIsStaffLoginOpen(true);
                }
              }}
              className="flex items-center gap-1 text-stone-700 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 border border-stone-200 px-2.5 py-1 rounded-lg font-semibold transition-colors"
            >
              <Lock className="w-3 h-3 text-stone-500" />
              <span>{activeStaff?.token ? `Staff (${activeStaff.name.split(' ')[0]})` : 'Staff Access'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* 5. Modals & Drawers */}
      <CustomerLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onOpenStaff={() => setIsStaffLoginOpen(true)}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onOrderSubmitted={() => setIsOrderStatusOpen(true)}
        onRequireLogin={() => {
          setIsCartOpen(false);
          setIsLoginModalOpen(true);
        }}
      />

      <CustomerOrderStatusModal
        isOpen={isOrderStatusOpen}
        onClose={() => setIsOrderStatusOpen(false)}
        onOpenReview={() => setIsReviewOpen(true)}
        onOpenLoyalty={() => setIsLoyaltyOpen(true)}
      />

      <LoyaltyWalletModal
        isOpen={isLoyaltyOpen}
        onClose={() => setIsLoyaltyOpen(false)}
      />

      <CustomerReviewModal
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
      />

      <StaffLoginModal
        isOpen={isStaffLoginOpen}
        onClose={() => setIsStaffLoginOpen(false)}
        onSuccess={() => setIsStaffPortalOpen(true)}
        initialRole={targetStaffRole}
      />

      {/* 6. Mobile Bottom Dock */}
      <MobileBottomDock
        onOpenCart={() => setIsCartOpen(true)}
        onOpenOrderStatus={() => setIsOrderStatusOpen(true)}
        onOpenLoyalty={() => setIsLoyaltyOpen(true)}
        onOpenStaff={() => {
          if (activeStaff?.token) {
            setTargetStaffRole(activeStaff.role);
            setIsStaffPortalOpen(true);
          } else {
            setIsStaffLoginOpen(true);
          }
        }}
      />
    </div>
  );
};

export default function App() {
  return (
    <RestaurantProvider>
      <CustomerDineInApp />
    </RestaurantProvider>
  );
}
