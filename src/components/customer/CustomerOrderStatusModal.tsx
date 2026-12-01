import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  X,
  Clock,
  CheckCircle,
  AlertTriangle,
  ChefHat,
  Utensils,
  Star,
  RefreshCw,
  Award,
  Bell,
  Droplet,
  Receipt,
  Check,
} from 'lucide-react';
import { ServiceRequestType } from '../../types/restaurant';

interface CustomerOrderStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenReview: () => void;
  onOpenLoyalty: () => void;
}

export const CustomerOrderStatusModal: React.FC<CustomerOrderStatusModalProps> = ({
  isOpen,
  onClose,
  onOpenReview,
  onOpenLoyalty,
}) => {
  const { currentTable, getCustomerActiveOrder, requestService } = useRestaurant();
  const activeOrder = getCustomerActiveOrder();
  const [serviceFeedback, setServiceFeedback] = useState<string | null>(null);

  const handleCallService = async (type: ServiceRequestType, label: string) => {
    const success = await requestService(type);
    if (success) {
      setServiceFeedback(`${label} sent for Table ${currentTable}`);
      setTimeout(() => setServiceFeedback(null), 3000);
    }
  };

  if (!isOpen) return null;

  if (!activeOrder) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs animate-fade-in">
        <div className="relative w-full max-w-md bg-white rounded-2xl border border-[#E7E0D6] p-6 text-center shadow-xl">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-stone-400 hover:text-stone-700"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 mx-auto mb-3 bg-[#FAF7F2] border border-[#E7E0D6] rounded-full flex items-center justify-center text-stone-400">
            <Clock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-stone-900">No Active Order for Table {currentTable}</h3>
          <p className="text-xs text-stone-500 mt-1">
            Browse the menu and submit an order request to follow live kitchen progress.
          </p>
        </div>
      </div>
    );
  }

  const { orderStatus, paymentStatus, waiterAction, items, totalPaise, id } = activeOrder;

  const steps = [
    {
      title: 'Order Requested',
      description: 'Submitted from Table ' + currentTable,
      isCompleted: true,
      isActive: orderStatus === 'WAITING_FOR_WAITER',
    },
    {
      title: 'Waiter Verification',
      description:
        orderStatus === 'WAITING_FOR_WAITER'
          ? 'Floor waiter is confirming Table ' + currentTable
          : waiterAction
          ? `Verified by ${waiterAction.staffName}`
          : 'Pending verification',
      isCompleted:
        orderStatus === 'CONFIRMED' ||
        orderStatus === 'PREPARING' ||
        orderStatus === 'READY' ||
        orderStatus === 'SERVED',
      isActive: orderStatus === 'WAITING_FOR_WAITER',
    },
    {
      title: 'Kitchen Preparation',
      description:
        orderStatus === 'PREPARING'
          ? 'Kitchen is preparing your dishes'
          : orderStatus === 'CONFIRMED'
          ? 'Ticket received by kitchen'
          : 'Waiting for floor confirmation',
      isCompleted: orderStatus === 'READY' || orderStatus === 'SERVED',
      isActive: orderStatus === 'CONFIRMED' || orderStatus === 'PREPARING',
    },
    {
      title: 'Ready & Serving',
      description: orderStatus === 'SERVED' ? 'Delivered to Table ' + currentTable : 'Plated at kitchen pass',
      isCompleted: orderStatus === 'SERVED',
      isActive: orderStatus === 'READY',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-md bg-[#FAF7F2] rounded-t-3xl sm:rounded-2xl border border-[#E7E0D6] shadow-xl overflow-hidden max-h-[94vh] flex flex-col">
        <div className="w-10 h-1 bg-stone-400/50 rounded-full mx-auto mt-2 sm:hidden shrink-0" />

        {/* Header */}
        <div className="p-5 bg-stone-900 text-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-amber-400 font-bold">
                Order #{id}
              </span>
              <span className="text-[11px] font-mono bg-stone-800 px-2 py-0.5 rounded text-stone-200">
                Table {currentTable}
              </span>
            </div>
            <h3 className="font-display text-2xl tracking-tight mt-0.5">Live Order Tracker</h3>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Banner */}
        <div
          className={`p-4 border-b flex items-center justify-between ${
            orderStatus === 'WAITING_FOR_WAITER'
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : orderStatus === 'CONFIRMED' || orderStatus === 'PREPARING'
              ? 'bg-teal-50 border-teal-200 text-teal-950'
              : orderStatus === 'READY' || orderStatus === 'SERVED'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-950'
          }`}
        >
          <div className="flex items-center gap-3">
            {orderStatus === 'WAITING_FOR_WAITER' && <Clock className="w-5 h-5 text-amber-700 shrink-0" />}
            {orderStatus === 'CONFIRMED' && <CheckCircle className="w-5 h-5 text-teal-700 shrink-0" />}
            {orderStatus === 'PREPARING' && <ChefHat className="w-5 h-5 text-teal-700 shrink-0" />}
            {orderStatus === 'READY' && <Utensils className="w-5 h-5 text-emerald-700 shrink-0" />}
            {orderStatus === 'SERVED' && <CheckCircle className="w-5 h-5 text-emerald-700 shrink-0" />}
            {orderStatus === 'REJECTED' && <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0" />}

            <div>
              <div className="text-xs font-bold uppercase tracking-wider">
                {orderStatus === 'WAITING_FOR_WAITER'
                  ? 'Waiting for Waiter'
                  : orderStatus === 'CONFIRMED'
                  ? 'Confirmed by Waiter'
                  : orderStatus === 'PREPARING'
                  ? 'Kitchen is Cooking'
                  : orderStatus === 'READY'
                  ? 'Ready at Kitchen Pass'
                  : orderStatus === 'SERVED'
                  ? 'Served to Table'
                  : 'Order Cancelled'}
              </div>
              <p className="text-[11px] opacity-85 mt-0.5">
                {orderStatus === 'WAITING_FOR_WAITER'
                  ? `A server will verify Table ${currentTable} shortly.`
                  : orderStatus === 'PREPARING'
                  ? 'Your dishes are being freshly prepared.'
                  : orderStatus === 'READY'
                  ? 'Your server is bringing your food now.'
                  : orderStatus === 'SERVED'
                  ? 'Enjoy your meal. You can settle the bill at the counter anytime.'
                  : waiterAction?.rejectionReason || 'Please speak with your floor waiter.'}
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Progress Timeline */}
          <div className="bg-white rounded-2xl p-4 border border-[#E7E0D6]">
            <div className="space-y-4 relative pl-6 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
              {steps.map((st, i) => (
                <div key={i} className="relative">
                  <div
                    className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[10px] font-bold ${
                      st.isCompleted
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : st.isActive
                        ? 'bg-amber-700 border-amber-700 text-white'
                        : 'bg-white border-stone-300 text-stone-400'
                    }`}
                  >
                    {st.isCompleted ? <Check className="w-3 h-3" /> : i + 1}
                  </div>
                  <div>
                    <h4
                      className={`text-xs font-bold ${
                        st.isActive
                          ? 'text-amber-900'
                          : st.isCompleted
                          ? 'text-stone-900'
                          : 'text-stone-400'
                      }`}
                    >
                      {st.title}
                    </h4>
                    <p className="text-[11px] text-stone-500 mt-0.5">{st.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ordered Line Items */}
          <div className="bg-white rounded-2xl p-4 border border-[#E7E0D6]">
            <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Ticket Items</span>
              <span className="font-mono text-stone-500">{items.length} items</span>
            </h4>
            <div className="divide-y divide-stone-100 text-xs">
              {items.map((it, idx) => (
                <div key={idx} className="py-2 flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-stone-900">
                      {it.quantity}x {it.name}
                    </span>
                    {it.selectedPortion && (
                      <span className="text-stone-500 text-[11px] ml-1">({it.selectedPortion})</span>
                    )}
                    {it.selectedAddOns.length > 0 && (
                      <p className="text-[10px] text-stone-500">+ {it.selectedAddOns.join(', ')}</p>
                    )}
                    {it.notes && (
                      <p className="text-[10px] italic text-amber-800">Note: {it.notes}</p>
                    )}
                  </div>
                  <span className="font-mono font-medium text-stone-800">
                    ₹{(it.totalPricePaise / 100).toFixed(0)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-stone-200 flex items-center justify-between font-bold text-xs text-stone-900">
              <span>Total Bill (Incl. GST)</span>
              <span className="font-mono text-sm text-stone-900">
                ₹{(totalPaise / 100).toFixed(0)}
              </span>
            </div>
          </div>

          {/* Table Assistance */}
          <div className="bg-[#F3ECE1] border border-[#E2D9C9] rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-amber-800" />
                <span>Need Table Assistance?</span>
              </span>
              {serviceFeedback && (
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  {serviceFeedback}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                onClick={() => handleCallService('waiter', 'Waiter call')}
                className="p-2.5 bg-white hover:bg-stone-50 border border-[#E2D9C9] rounded-xl font-semibold text-stone-800 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Bell className="w-3.5 h-3.5 text-amber-800" />
                <span>Waiter</span>
              </button>
              <button
                onClick={() => handleCallService('water', 'Water request')}
                className="p-2.5 bg-white hover:bg-stone-50 border border-[#E2D9C9] rounded-xl font-semibold text-stone-800 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Droplet className="w-3.5 h-3.5 text-sky-700" />
                <span>Water</span>
              </button>
              <button
                onClick={() => handleCallService('bill', 'Bill request')}
                className="p-2.5 bg-white hover:bg-stone-50 border border-[#E2D9C9] rounded-xl font-semibold text-stone-800 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Receipt className="w-3.5 h-3.5 text-emerald-700" />
                <span>Bill</span>
              </button>
            </div>
          </div>

          {/* Payment & Stamp Status */}
          <div className="p-3.5 bg-white rounded-2xl border border-[#E7E0D6] flex items-center justify-between">
            <div>
              <span className="text-[11px] uppercase tracking-wider font-semibold text-stone-500">
                Payment Status
              </span>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded ${
                    paymentStatus === 'PAID'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {paymentStatus}
                </span>
                {paymentStatus === 'PAID' && (
                  <span className="text-xs text-stone-500">via {activeOrder.paymentMethod}</span>
                )}
              </div>
            </div>

            {paymentStatus === 'PAID' ? (
              <div className="text-right">
                <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 justify-end">
                  <Award className="w-3.5 h-3.5" />
                  Stamp Awarded
                </span>
                <button
                  onClick={onOpenLoyalty}
                  className="text-xs text-amber-800 font-bold hover:underline"
                >
                  View Wallet →
                </button>
              </div>
            ) : (
              <div className="text-right">
                <span className="text-[11px] text-stone-500 block">Settle at counter</span>
                <span className="text-xs font-semibold text-stone-800">Cash / UPI / Card</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white border-t border-[#E7E0D6] flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#FAF7F2] hover:bg-stone-100 border border-[#E2D9C9] rounded-xl text-xs font-semibold text-stone-700 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          {(orderStatus === 'SERVED' || paymentStatus === 'PAID') && (
            <button
              onClick={() => {
                onClose();
                onOpenReview();
              }}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-colors"
            >
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span>{activeOrder.review ? 'View Your Review' : 'Rate Your Meal'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
