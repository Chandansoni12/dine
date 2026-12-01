import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  MenuItem,
  RestaurantOrder,
  CustomerSession,
  CustomerLoyalty,
  CustomerProfile,
  StaffUser,
  StaffRole,
  OrderItem,
  PaymentMethod,
  ServiceRequest,
  ServiceRequestType,
  ScannedMenuDraft,
} from '../types/restaurant';
import {
  INITIAL_MENU_ITEMS,
  STAFF_USERS,
  RESTAURANT_INFO,
} from '../data/seedData';
import { getOrCreateDeviceId, normalizePhoneNumber } from '../utils/validation';

export const playNotificationSound = (type: 'alert' | 'success' | 'ready') => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    if (type === 'alert') {
      const osc1 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc1.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc1.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc1.stop(ctx.currentTime + 0.4);
    } else if (type === 'ready') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    }
  } catch {
    // ignore audio autoplay restriction
  }
};

interface RecallResult {
  found: boolean;
  profile?: { phone: string; name: string; email?: string };
  loyalty?: CustomerLoyalty;
}

interface RestaurantContextType {
  currentTable: string;
  setCurrentTable: (table: string) => void;
  deviceId: string;
  customerSession: CustomerSession | null;
  loginCustomer: (
    phone: string,
    name?: string,
    email?: string,
    rememberDevice?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  recallCustomerByPhone: (phone: string) => Promise<RecallResult>;
  logoutCustomer: () => void;

  activeStaff: StaffUser | null;
  loginStaffWithPin: (
    pin: string,
    preferredRole?: StaffRole,
    rememberDevice?: boolean
  ) => Promise<{ success: boolean; message: string }>;
  switchStaffRole: (role: StaffRole) => void;
  exitStaffToGuestView: () => void;
  logoutStaff: () => Promise<void>;
  isStaffPortalOpen: boolean;
  setIsStaffPortalOpen: (open: boolean) => void;

  menuItems: MenuItem[];
  orders: RestaurantOrder[];
  loyaltyAccounts: Record<string, CustomerLoyalty>;
  customers: CustomerProfile[];
  serviceRequests: ServiceRequest[];

  cartItems: OrderItem[];
  addToCart: (item: OrderItem) => void;
  removeFromCart: (index: number) => void;
  updateCartQuantity: (index: number, quantity: number) => void;
  clearCart: () => void;
  cartSubtotalPaise: number;
  cartTaxPaise: number;
  cartTotalPaise: number;

  submitOrderRequest: (specialNotes?: string) => Promise<RestaurantOrder | null>;
  confirmOrder: (orderId: string, staffId?: string) => Promise<void>;
  rejectOrder: (orderId: string, staffId: string, reason: string) => Promise<void>;
  startPreparingOrder: (orderId: string) => Promise<void>;
  markOrderReady: (orderId: string) => Promise<void>;
  markOrderServed: (orderId: string) => Promise<void>;
  recordPayment: (orderId: string, method: PaymentMethod, cashierId?: string) => Promise<void>;
  submitReview: (orderId: string, rating: number, comment: string) => Promise<void>;

  requestService: (type: ServiceRequestType) => Promise<boolean>;
  resolveServiceRequest: (id: string) => Promise<void>;

  toggleMenuItemAvailability: (id: string, isAvailable: boolean) => Promise<void>;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => Promise<boolean>;
  addMenuItemsBulk: (items: ScannedMenuDraft[]) => Promise<{ ok: boolean; addedCount?: number; error?: string }>;
  scanMenu: (payload: {
    imageDataUrl?: string;
    menuText?: string;
  }) => Promise<{ items: ScannedMenuDraft[]; source?: string; error?: string }>;
  updateMenuItem: (id: string, updates: Partial<MenuItem>) => Promise<boolean>;
  deleteMenuItem: (id: string) => Promise<boolean>;

  getActiveOrderByTable: (table: string) => RestaurantOrder | undefined;
  getCustomerActiveOrder: () => RestaurantOrder | undefined;
  getLoyaltyForPhone: (phone: string) => CustomerLoyalty;
  resetDemoData: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  isRealTimeConnected: boolean;
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(undefined);

const STORAGE_KEYS = {
  CUSTOMER: 'qr_dine_customer_session_v4',
  STAFF: 'qr_dine_active_staff_v4',
};

export const RestaurantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deviceId] = useState<string>(() => getOrCreateDeviceId());

  const [currentTable, setCurrentTableState] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const paramTable = params.get('table');
      return paramTable ? paramTable.padStart(2, '0') : '08';
    } catch {
      return '08';
    }
  });

  const [customerSession, setCustomerSession] = useState<CustomerSession | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CUSTOMER);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return null;
  });

  const [activeStaff, setActiveStaff] = useState<StaffUser | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.STAFF);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return null;
  });

  const [isStaffPortalOpen, setIsStaffPortalOpen] = useState(false);

  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_MENU_ITEMS);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [loyaltyAccounts, setLoyaltyAccounts] = useState<Record<string, CustomerLoyalty>>({});
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [isRealTimeConnected, setIsRealTimeConnected] = useState(false);
  const [cartItems, setCartItems] = useState<OrderItem[]>([]);

  const setCurrentTable = (table: string) => {
    const formatted = table.padStart(2, '0');
    setCurrentTableState(formatted);
    setCustomerSession(curr => (curr ? { ...curr, tableNumber: formatted } : null));
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('table', formatted);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  };

  const getStaffHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (activeStaff?.token) {
      headers['x-staff-token'] = activeStaff.token;
    }
    return headers;
  }, [activeStaff?.token]);

  const fetchBootstrapState = useCallback(async () => {
    try {
      const headers: Record<string, string> = { 'x-device-id': deviceId };
      if (activeStaff?.token) {
        headers['x-staff-token'] = activeStaff.token;
      }
      const res = await fetch('/api/bootstrap', { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (data.orders) setOrders(data.orders);
      if (data.menuItems) setMenuItems(data.menuItems);
      if (data.serviceRequests) setServiceRequests(data.serviceRequests);
      if (data.loyaltyAccounts) {
        setLoyaltyAccounts(prev => ({ ...prev, ...data.loyaltyAccounts }));
      }
      if (data.customers) setCustomers(data.customers);

      // Restore remembered customer session from server device recall if not set locally
      if (data.rememberedCustomer) {
        setCustomerSession(prev =>
          prev || {
            phone: data.rememberedCustomer.phone,
            name: data.rememberedCustomer.name,
            email: data.rememberedCustomer.email || '',
            deviceId,
            rememberDevice: true,
            tableNumber: currentTable,
            sessionStartedAt: new Date().toISOString(),
          }
        );
      }
    } catch {
      // ignore transient startup failure
    }
  }, [activeStaff?.token, deviceId, currentTable]);

  // Validate remembered staff token on mount
  useEffect(() => {
    if (!activeStaff?.token) return;
    fetch('/api/auth/staff-verify', {
      headers: { 'x-staff-token': activeStaff.token },
    })
      .then(res => {
        if (!res.ok) {
          setActiveStaff(null);
          setIsStaffPortalOpen(false);
          localStorage.removeItem(STORAGE_KEYS.STAFF);
        }
      })
      .catch(() => {});
  }, []);

  // Bootstrap + SSE Real-Time Sync (re-connects when staff auth state changes)
  useEffect(() => {
    let isMounted = true;
    fetchBootstrapState();

    const sseUrl = activeStaff?.token
      ? `/api/events?staffToken=${encodeURIComponent(activeStaff.token)}`
      : '/api/events';
    const eventSource = new EventSource(sseUrl);

    eventSource.onopen = () => {
      if (isMounted) {
        setIsRealTimeConnected(true);
        fetchBootstrapState();
      }
    };

    eventSource.onerror = () => {
      if (isMounted) setIsRealTimeConnected(false);
    };

    eventSource.addEventListener('orders_updated', (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload.orders) {
          setOrders(payload.orders);
          if (payload.newOrder) playNotificationSound('alert');
          if (payload.updatedOrder?.orderStatus === 'READY') playNotificationSound('ready');
        }
      } catch {
        // ignore
      }
    });

    eventSource.addEventListener('menu_updated', (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload.menuItems) setMenuItems(payload.menuItems);
      } catch {
        // ignore
      }
    });

    eventSource.addEventListener('service_requested', (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload.serviceRequests) {
          setServiceRequests(payload.serviceRequests);
          if (payload.newCall) playNotificationSound('alert');
        }
      } catch {
        // ignore
      }
    });

    eventSource.addEventListener('loyalty_updated', (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload.accounts) setLoyaltyAccounts(payload.accounts);
      } catch {
        // ignore
      }
    });

    return () => {
      isMounted = false;
      eventSource.close();
    };
  }, [activeStaff?.token, fetchBootstrapState]);

  // Persist customer session when rememberDevice is enabled
  useEffect(() => {
    try {
      if (customerSession?.rememberDevice) {
        localStorage.setItem(STORAGE_KEYS.CUSTOMER, JSON.stringify(customerSession));
      } else {
        localStorage.removeItem(STORAGE_KEYS.CUSTOMER);
      }
    } catch {
      // ignore
    }
  }, [customerSession]);

  // Persist staff session when rememberDevice is enabled
  useEffect(() => {
    try {
      if (activeStaff && activeStaff.rememberDevice !== false) {
        localStorage.setItem(STORAGE_KEYS.STAFF, JSON.stringify(activeStaff));
      } else {
        localStorage.removeItem(STORAGE_KEYS.STAFF);
      }
    } catch {
      // ignore
    }
  }, [activeStaff]);

  // Cart operations
  const addToCart = (item: OrderItem) => {
    setCartItems(prev => {
      const existingIdx = prev.findIndex(
        p =>
          p.itemId === item.itemId &&
          p.selectedPortion === item.selectedPortion &&
          JSON.stringify([...(p.selectedAddOns || [])].sort()) ===
            JSON.stringify([...(item.selectedAddOns || [])].sort()) &&
          (p.notes || '') === (item.notes || '')
      );
      if (existingIdx > -1) {
        const copy = [...prev];
        const updated = copy[existingIdx];
        const newQty = updated.quantity + item.quantity;
        copy[existingIdx] = {
          ...updated,
          quantity: newQty,
          totalPricePaise: updated.itemPricePaise * newQty,
        };
        return copy;
      }
      return [...prev, item];
    });
  };

  const removeFromCart = (index: number) => {
    setCartItems(prev => prev.filter((_, idx) => idx !== index));
  };

  const updateCartQuantity = (index: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(index);
      return;
    }
    setCartItems(prev =>
      prev.map((item, idx) =>
        idx === index ? { ...item, quantity, totalPricePaise: item.itemPricePaise * quantity } : item
      )
    );
  };

  const clearCart = () => setCartItems([]);

  const cartSubtotalPaise = cartItems.reduce((acc, curr) => acc + curr.totalPricePaise, 0);
  const cartTaxPaise = Math.round(cartSubtotalPaise * RESTAURANT_INFO.gstRate);
  const cartTotalPaise = cartSubtotalPaise + cartTaxPaise;

  // Recall customer by phone number (or device)
  const recallCustomerByPhone = async (phone: string): Promise<RecallResult> => {
    try {
      const res = await fetch('/api/customers/recall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          deviceId,
          tableNumber: currentTable,
          rememberDevice: true,
        }),
      });
      if (!res.ok) return { found: false };
      const data = await res.json();
      if (data.found && data.loyalty && data.profile?.phone) {
        setLoyaltyAccounts(prev => ({ ...prev, [data.profile.phone]: data.loyalty }));
      }
      return data;
    } catch {
      return { found: false };
    }
  };

  const loginCustomer = async (
    phone: string,
    name?: string,
    email?: string,
    rememberDevice: boolean = true
  ): Promise<{ ok: boolean; error?: string }> => {
    const normalizedPhone = normalizePhoneNumber(phone);
    try {
      const res = await fetch('/api/customers/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalizedPhone,
          name,
          email,
          deviceId,
          rememberDevice,
          tableNumber: currentTable,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Unable to verify guest details.' };
      }

      if (data.loyalty && data.profile?.phone) {
        setLoyaltyAccounts(prev => ({ ...prev, [data.profile.phone]: data.loyalty }));
      }

      setCustomerSession({
        phone: data.profile.phone,
        name: data.profile.name,
        email: data.profile.email || '',
        deviceId,
        rememberDevice,
        tableNumber: currentTable,
        sessionStartedAt: new Date().toISOString(),
      });
      return { ok: true };
    } catch {
      setCustomerSession({
        phone: normalizedPhone,
        name: name || 'Guest Diner',
        email: email || '',
        deviceId,
        rememberDevice,
        tableNumber: currentTable,
        sessionStartedAt: new Date().toISOString(),
      });
      return { ok: true };
    }
  };

  const logoutCustomer = () => {
    setCustomerSession(null);
    localStorage.removeItem(STORAGE_KEYS.CUSTOMER);
  };

  // Staff Auth (Server-Verified Only)
  const loginStaffWithPin = async (
    pin: string,
    preferredRole?: StaffRole,
    rememberDevice: boolean = true
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch('/api/auth/staff-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, preferredRole, rememberDevice }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setActiveStaff({ ...data.user, rememberDevice });
        return {
          success: true,
          message: `Signed in as ${data.user.name}`,
        };
      }
      return { success: false, message: data.message || 'Incorrect PIN or passcode.' };
    } catch {
      return { success: false, message: 'Unable to reach authentication server.' };
    }
  };

  const switchStaffRole = (role: StaffRole) => {
    // Only managers may switch across views under their manager session token
    if (activeStaff?.role === 'manager') {
      return;
    }
    const user = STAFF_USERS.find(u => u.role === role);
    if (user && activeStaff?.role === role) {
      return;
    }
  };

  const exitStaffToGuestView = () => {
    setIsStaffPortalOpen(false);
  };

  const logoutStaff = async () => {
    if (activeStaff?.token) {
      fetch('/api/auth/staff-logout', {
        method: 'POST',
        headers: { 'x-staff-token': activeStaff.token },
      }).catch(() => {});
    }
    setActiveStaff(null);
    setIsStaffPortalOpen(false);
    localStorage.removeItem(STORAGE_KEYS.STAFF);
  };

  // Submit Order Request
  const submitOrderRequest = async (specialNotes?: string): Promise<RestaurantOrder | null> => {
    if (cartItems.length === 0 || !customerSession) return null;

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableNumber: currentTable,
          customerPhone: customerSession.phone,
          customerName: customerSession.name,
          customerEmail: customerSession.email,
          items: cartItems,
          notes: specialNotes,
        }),
      });

      if (res.ok) {
        const createdOrder: RestaurantOrder = await res.json();
        clearCart();
        return createdOrder;
      }
    } catch (err) {
      console.error('Order submission error:', err);
    }
    return null;
  };

  const confirmOrder = async (orderId: string) => {
    await fetch(`/api/orders/${orderId}/confirm`, {
      method: 'PATCH',
      headers: getStaffHeaders(),
    });
  };

  const rejectOrder = async (orderId: string, _staffId: string, reason: string) => {
    await fetch(`/api/orders/${orderId}/reject`, {
      method: 'PATCH',
      headers: getStaffHeaders(),
      body: JSON.stringify({ reason }),
    });
  };

  const startPreparingOrder = async (orderId: string) => {
    await fetch(`/api/orders/${orderId}/prep`, {
      method: 'PATCH',
      headers: getStaffHeaders(),
    });
  };

  const markOrderReady = async (orderId: string) => {
    await fetch(`/api/orders/${orderId}/ready`, {
      method: 'PATCH',
      headers: getStaffHeaders(),
    });
  };

  const markOrderServed = async (orderId: string) => {
    await fetch(`/api/orders/${orderId}/serve`, {
      method: 'PATCH',
      headers: getStaffHeaders(),
    });
  };

  const recordPayment = async (orderId: string, method: PaymentMethod) => {
    await fetch(`/api/orders/${orderId}/pay`, {
      method: 'POST',
      headers: getStaffHeaders(),
      body: JSON.stringify({ method }),
    });
  };

  const submitReview = async (orderId: string, rating: number, comment: string) => {
    await fetch(`/api/orders/${orderId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, comment }),
    });
  };

  const requestService = async (type: ServiceRequestType): Promise<boolean> => {
    try {
      const res = await fetch('/api/service-calls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tableNumber: currentTable, type }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const resolveServiceRequest = async (id: string) => {
    await fetch(`/api/service-calls/${id}/resolve`, {
      method: 'PATCH',
      headers: getStaffHeaders(),
    });
  };

  const toggleMenuItemAvailability = async (id: string, isAvailable: boolean) => {
    await fetch(`/api/menu/${id}/availability`, {
      method: 'PATCH',
      headers: getStaffHeaders(),
      body: JSON.stringify({ isAvailable }),
    });
  };

  const addMenuItem = async (item: Omit<MenuItem, 'id'>): Promise<boolean> => {
    try {
      const res = await fetch('/api/menu', {
        method: 'POST',
        headers: getStaffHeaders(),
        body: JSON.stringify(item),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const addMenuItemsBulk = async (
    items: ScannedMenuDraft[]
  ): Promise<{ ok: boolean; addedCount?: number; error?: string }> => {
    try {
      const res = await fetch('/api/menu/bulk', {
        method: 'POST',
        headers: getStaffHeaders(),
        body: JSON.stringify({ items }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (res.status === 401) {
        return { ok: false, error: 'Admin session expired. Please lock and sign in again.' };
      }
      if (!res.ok) return { ok: false, error: data.error || 'Failed to add dishes.' };
      return { ok: true, addedCount: data.addedCount };
    } catch {
      return { ok: false, error: 'Could not reach server while saving menu items.' };
    }
  };

  const scanMenu = async (payload: {
    imageDataUrl?: string;
    menuText?: string;
  }): Promise<{ items: ScannedMenuDraft[]; source?: string; error?: string }> => {
    try {
      const res = await fetch('/api/admin/scan-menu', {
        method: 'POST',
        headers: getStaffHeaders(),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(35000),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (res.status === 401) {
        return { items: [], error: 'Admin session expired. Please lock and sign in again.' };
      }
      if (!res.ok) return { items: [], error: data.error || 'Could not scan menu.' };
      return { items: data.items || [], source: data.source };
    } catch (err: any) {
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        return { items: [], error: 'Menu scan timed out. Try a smaller photo or paste menu lines.' };
      }
      return { items: [], error: 'Connection interrupted while scanning menu. Please try again.' };
    }
  };

  const updateMenuItem = async (id: string, updates: Partial<MenuItem>): Promise<boolean> => {
    try {
      const res = await fetch(`/api/menu/${id}`, {
        method: 'PUT',
        headers: getStaffHeaders(),
        body: JSON.stringify(updates),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const deleteMenuItem = async (id: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/menu/${id}`, {
        method: 'DELETE',
        headers: getStaffHeaders(),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const getActiveOrderByTable = (table: string): RestaurantOrder | undefined => {
    const formatted = table.padStart(2, '0');
    return orders.find(
      o => o.tableNumber === formatted && o.orderStatus !== 'SERVED' && o.orderStatus !== 'REJECTED'
    );
  };

  const getCustomerActiveOrder = (): RestaurantOrder | undefined => {
    const tableOrder = getActiveOrderByTable(currentTable);
    if (tableOrder) return tableOrder;

    if (customerSession?.phone) {
      return orders.find(
        o =>
          o.customerPhone === customerSession.phone &&
          o.orderStatus !== 'SERVED' &&
          o.orderStatus !== 'REJECTED'
      );
    }
    return undefined;
  };

  const getLoyaltyForPhone = (phone: string): CustomerLoyalty => {
    const matched = loyaltyAccounts[phone];
    if (matched) return matched;
    return {
      phone,
      stampsCount: 0,
      threshold: RESTAURANT_INFO.stampTarget,
      rewardTitle: RESTAURANT_INFO.stampReward,
      history: [],
    };
  };

  const resetDemoData = async () => {
    await fetch('/api/admin/reset-demo', {
      method: 'POST',
      headers: getStaffHeaders(),
    });
  };

  return (
    <RestaurantContext.Provider
      value={{
        currentTable,
        setCurrentTable,
        deviceId,
        customerSession,
        loginCustomer,
        recallCustomerByPhone,
        logoutCustomer,
        activeStaff,
        loginStaffWithPin,
        switchStaffRole,
        exitStaffToGuestView,
        logoutStaff,
        isStaffPortalOpen,
        setIsStaffPortalOpen,
        menuItems,
        orders,
        loyaltyAccounts,
        customers,
        serviceRequests,
        cartItems,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        cartSubtotalPaise,
        cartTaxPaise,
        cartTotalPaise,
        submitOrderRequest,
        confirmOrder,
        rejectOrder,
        startPreparingOrder,
        markOrderReady,
        markOrderServed,
        recordPayment,
        submitReview,
        requestService,
        resolveServiceRequest,
        toggleMenuItemAvailability,
        addMenuItem,
        addMenuItemsBulk,
        scanMenu,
        updateMenuItem,
        deleteMenuItem,
        getActiveOrderByTable,
        getCustomerActiveOrder,
        getLoyaltyForPhone,
        resetDemoData,
        refreshBootstrap: fetchBootstrapState,
        isRealTimeConnected,
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
};

export const useRestaurant = () => {
  const context = useContext(RestaurantContext);
  if (!context) {
    throw new Error('useRestaurant must be used within a RestaurantProvider');
  }
  return context;
};
