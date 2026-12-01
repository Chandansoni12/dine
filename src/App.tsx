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
  ChevronDown,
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
    setCurrentTable,
    customerSession,
    getCustomerActiveOrder,
    activeStaff,
    isStaffPortalOpen,
    setIsStaffPortalOpen,
    orders,
  } = useRestaurant();

  // Modals state
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isOrderStatusOpen, setIsOrderStatusOpen] = useState(false);
  const [isLoyaltyOpen, setIsLoyaltyOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isStaffLoginOpen, setIsStaffLoginOpen] = useState(false);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [targetStaffRole, setTargetStaffRole] = useState<StaffRole>('waiter');

  // Handle URL Hash / query navigation to staff screens
  useEffect(() => {
    const handleNavigation = () => {
      const hash = (window.location.hash || '').toLowerCase();
      const search = new URLSearchParams(window.location.search);
      const roleParam = (search.get('role') || search.get('view') || '').toLowerCase();

      if (hash === '#waiter' || roleParam === 'waiter') {
        setTargetStaffRole('waiter');
        setIsStaffPortalOpen(true);
        return;
      }
      if (hash === '#admin' || hash === '#manager' || roleParam === 'admin' || roleParam === 'manager') {
        setTargetStaffRole('manager');
        setIsStaffPortalOpen(true);
        return;
      }
      if (hash === '#kitchen' || roleParam === 'kitchen') {
        setTargetStaffRole('kitchen');
        setIsStaffPortalOpen(true);
        return;
      }
      if (hash === '#cashier' || roleParam === 'cashier') {
        setTargetStaffRole('cashier');
        setIsStaffPortalOpen(true);
        return;
      }
    };

    handleNavigation();
    window.addEventListener('hashchange', handleNavigation);
    return () => window.removeEventListener('hashchange', handleNavigation);
  }, [setIsStaffPortalOpen]);

  // If staff is authenticated or portal is toggled open, render Staff Operations View
  if (isStaffPortalOpen || activeStaff) {
    return <StaffPortalContainer initialRole={targetStaffRole} />;
  }

  const activeOrder = getCustomerActiveOrder();
  const publishedReviews = orders.filter(o => o.review);

  const openStaffRole = (role: StaffRole, hash: string) => {
    setTargetStaffRole(role);
    window.location.hash = hash;
    setIsStaffLoginOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 flex flex-col font-sans selection:bg-amber-200/70 selection:text-stone-950">
      {/* 1. Customer Header */}
      <CustomerHeader
        onOpenCart={() => setIsCartOpen(true)}
        onOpenLoyalty={() => setIsLoyaltyOpen(true)}
        onOpenOrderStatus={() => setIsOrderStatusOpen(true)}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onOpenReview={() => setIsReviewOpen(true)}
        onOpenStaffLogin={() => setIsStaffLoginOpen(true)}
      />

      {/* 2. Table Context & Hospitality Strip */}
      <section className="bg-[#F3ECE1]/80 border-b border-[#E7E0D6] py-4 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="relative">
              <button
                onClick={() => setShowTablePicker(p => !p)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-stone-300 rounded-xl font-mono font-bold text-stone-900 text-xs hover:border-amber-700/60 transition-colors"
                title="Change Table Number"
              >
                <span>TABLE {currentTable}</span>
                <ChevronDown className="w-3.5 h-3.5 text-stone-500" />
              </button>

              {showTablePicker && (
                <div className="absolute left-0 top-full mt-1.5 w-48 bg-white border border-stone-200 rounded-xl shadow-lg p-2 z-50 grid grid-cols-3 gap-1">
                  {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(
                    t => (
                      <button
                        key={t}
                        onClick={() => {
                          setCurrentTable(t);
                          setShowTablePicker(false);
                        }}
                        className={`p-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                          currentTable === t
                            ? 'bg-amber-800 text-white'
                            : 'hover:bg-stone-100 text-stone-700'
                        }`}
                      >
                        T-{t}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-stone-900">
                  {customerSession?.name ? `Welcome back, ${customerSession.name}` : 'Welcome to your table'}
                </span>
                {customerSession?.rememberDevice ? (
                  <span className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md font-medium flex items-center gap-1">
                    <CheckCircle className="w-3 h-3 text-emerald-700" />
                    <span>Checked In</span>
                  </span>
                ) : (
                  <button
                    onClick={() => setIsLoginModalOpen(true)}
                    className="text-[11px] font-semibold text-amber-800 hover:text-amber-900 underline underline-offset-2"
                  >
                    Sign in for stamps
                  </button>
                )}
              </div>
              <p className="text-xs text-stone-600 mt-0.5">
                Customize your dishes below — your server confirms every ticket tableside before firing.
              </p>
            </div>
          </div>

          {/* Active Order Tracker Callout */}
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

      {/* 2B. Understated Operations Quick-Switch Strip */}
      <div className="bg-[#EBE3D5]/70 border-b border-[#E2D9C9] px-4 py-1.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-stone-600 font-medium flex items-center gap-1.5">
            <MapPin className="w-3 h-3 text-amber-800" />
            <span>{RESTAURANT_INFO.address}</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-stone-500 font-medium mr-1">Staff Views:</span>
            <button
              onClick={() => openStaffRole('waiter', '#waiter')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 hover:bg-white text-stone-800 border border-stone-300/80 font-semibold transition-colors"
            >
              <Bell className="w-3 h-3 text-amber-700" />
              <span>Waiter (1111)</span>
            </button>
            <button
              onClick={() => openStaffRole('kitchen', '#kitchen')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 hover:bg-white text-stone-800 border border-stone-300/80 font-semibold transition-colors"
            >
              <ChefHat className="w-3 h-3 text-teal-700" />
              <span>Kitchen (2222)</span>
            </button>
            <button
              onClick={() => openStaffRole('cashier', '#cashier')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 hover:bg-white text-stone-800 border border-stone-300/80 font-semibold transition-colors"
            >
              <Receipt className="w-3 h-3 text-emerald-700" />
              <span>Cashier (3333)</span>
            </button>
            <button
              onClick={() => openStaffRole('manager', '#admin')}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-900 hover:bg-stone-800 text-stone-100 border border-stone-900 font-semibold transition-colors"
            >
              <LayoutDashboard className="w-3 h-3 text-amber-400" />
              <span>Admin (4444)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Customer Digital Menu */}
      <main className="flex-1">
        <CustomerMenu onOpenCart={() => setIsCartOpen(true)} />

        {/* 3B. Verified Guest Reviews Section */}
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
                setTargetStaffRole('waiter');
                setIsStaffLoginOpen(true);
              }}
              className="flex items-center gap-1 text-stone-700 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 border border-stone-200 px-2.5 py-1 rounded-lg font-semibold transition-colors"
            >
              <Lock className="w-3 h-3 text-stone-500" />
              <span>Staff Access</span>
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

      {/* 6. Mobile Bottom Dock Navigation */}
      <MobileBottomDock
        onOpenCart={() => setIsCartOpen(true)}
        onOpenOrderStatus={() => setIsOrderStatusOpen(true)}
        onOpenLoyalty={() => setIsLoyaltyOpen(true)}
        onOpenStaff={() => setIsStaffLoginOpen(true)}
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
