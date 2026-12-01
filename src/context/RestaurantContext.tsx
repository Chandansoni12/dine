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
  enterDemoStaffMode: (role: StaffRole, rememberDevice?: boolean) => void;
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

  // Validate remembered staff token on mount (skip server check for local demo bypass tokens)
  useEffect(() => {
    if (!activeStaff?.token) return;
    if (activeStaff.isDemoBypass || activeStaff.token.startsWith('demo_local_')) return;
    fetch('/api/auth/staff-verify', {
      headers: { 'x-staff-token': activeStaff.token },
    })
      .then(res => {
        if (res.status === 401 || res.status === 403) {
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

  // Staff Auth (Server-Verified, with explicit Demo Bypass option for static previews)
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
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        return {
          success: false,
          message: 'Auth server unavailable on this host. Use Demo Mode below to explore.',
        };
      }
      if (res.ok && data.user) {
        setActiveStaff({ ...data.user, rememberDevice, isDemoBypass: false });
        return {
          success: true,
          message: `Signed in as ${data.user.name}`,
        };
      }
      return { success: false, message: data.message || 'Incorrect PIN or passcode.' };
    } catch {
      return {
        success: false,
        message: 'Unable to reach authentication server. Use Demo Mode below to explore.',
      };
    }
  };

  const buildDemoSampleOrders = (): RestaurantOrder[] => [
    {
      id: 'DEMO-101',
      tableNumber: '04',
      customerPhone: '',
      customerName: 'Table 04 Guest',
      items: [
        {
          itemId: 'M-STR-01',
          name: 'Paneer Tikka',
          quantity: 1,
          selectedAddOns: [],
          itemPricePaise: 22000,
          totalPricePaise: 22000,
        },
        {
          itemId: 'M-BRD-01',
          name: 'Butter Naan',
          quantity: 2,
          selectedAddOns: [],
          itemPricePaise: 5000,
          totalPricePaise: 10000,
        },
      ],
      subtotalPaise: 32000,
      taxPaise: 1600,
      totalPaise: 33600,
      orderStatus: 'WAITING_FOR_WAITER',
      paymentStatus: 'UNPAID',
      createdAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
      stampAwarded: false,
    },
    {
      id: 'DEMO-102',
      tableNumber: '06',
      customerPhone: '',
      customerName: 'Table 06 Guest',
      items: [
        {
          itemId: 'M-MAIN-02',
          name: 'Paneer Butter Masala',
          quantity: 1,
          selectedAddOns: [],
          itemPricePaise: 26000,
          totalPricePaise: 26000,
        },
      ],
      subtotalPaise: 26000,
      taxPaise: 1300,
      totalPaise: 27300,
      orderStatus: 'PREPARING',
      paymentStatus: 'UNPAID',
      createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      waiterAction: {
        staffId: 'ST-W01',
        staffName: 'Rohan Sharma',
        confirmedAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      },
      kitchenAction: {
        startedAt: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
      },
      stampAwarded: false,
    },
  ];

  const enterDemoStaffMode = (role: StaffRole, rememberDevice: boolean = true) => {
    const staffMeta = STAFF_USERS.find(u => u.role === role) || STAFF_USERS[0];
    setActiveStaff({
      id: staffMeta.id,
      name: `${staffMeta.name} (Demo)`,
      role: staffMeta.role,
      token: `demo_local_${staffMeta.role}`,
      rememberDevice,
      isDemoBypass: true,
    });
    if (orders.length === 0) {
      setOrders(buildDemoSampleOrders());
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

  const isDemoMode = Boolean(activeStaff?.isDemoBypass || activeStaff?.token?.startsWith('demo_local_'));

  // Submit Order Request
  const submitOrderRequest = async (specialNotes?: string): Promise<RestaurantOrder | null> => {
    if (cartItems.length === 0 || !customerSession) return null;

    if (!isDemoMode) {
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
      } catch {
        // fall through to local demo order creation if backend unreachable
      }
    }

    const fallbackOrder: RestaurantOrder = {
      id: `R${1040 + orders.length + 1}`,
      tableNumber: currentTable,
      customerPhone: customerSession.phone,
      customerName: customerSession.name,
      customerEmail: customerSession.email,
      items: cartItems.map(item => ({
        ...item,
        notes: specialNotes ? `${item.notes ? item.notes + ' | ' : ''}${specialNotes}` : item.notes,
      })),
      subtotalPaise: cartSubtotalPaise,
      taxPaise: cartTaxPaise,
      totalPaise: cartTotalPaise,
      orderStatus: 'WAITING_FOR_WAITER',
      paymentStatus: 'UNPAID',
      createdAt: new Date().toISOString(),
      stampAwarded: false,
    };
    setOrders(prev => [fallbackOrder, ...prev]);
    clearCart();
    return fallbackOrder;
  };

  const confirmOrder = async (orderId: string) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/orders/${orderId}/confirm`, {
          method: 'PATCH',
          headers: getStaffHeaders(),
        });
        if (res.ok || res.status === 401 || res.status === 403) return;
      } catch {
        // fallback below if backend unreachable
      }
    }
    setOrders(prev =>
      prev.map(o =>
        o.id === orderId
          ? {
              ...o,
              orderStatus: 'CONFIRMED',
              waiterAction: {
                staffId: activeStaff?.id || 'ST-W01',
                staffName: activeStaff?.name || 'Floor Waiter',
                confirmedAt: new Date().toISOString(),
              },
            }
          : o
      )
    );
  };

  const rejectOrder = async (orderId: string, _staffId: string, reason: string) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/orders/${orderId}/reject`, {
          method: 'PATCH',
          headers: getStaffHeaders(),
          body: JSON.stringify({ reason }),
        });
        if (res.ok || res.status === 401 || res.status === 403) return;
      } catch {
        // fallback below
      }
    }
    setOrders(prev =>
      prev.map(o =>
        o.id === orderId
          ? {
              ...o,
              orderStatus: 'REJECTED',
              waiterAction: {
                staffId: activeStaff?.id || 'ST-W01',
                staffName: activeStaff?.name || 'Floor Waiter',
                confirmedAt: new Date().toISOString(),
                rejectionReason: reason,
              },
            }
          : o
      )
    );
  };

  const startPreparingOrder = async (orderId: string) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/orders/${orderId}/prep`, {
          method: 'PATCH',
          headers: getStaffHeaders(),
        });
        if (res.ok || res.status === 401 || res.status === 403) return;
      } catch {
        // fallback below
      }
    }
    setOrders(prev =>
      prev.map(o =>
        o.id === orderId
          ? {
              ...o,
              orderStatus: 'PREPARING',
              kitchenAction: { ...o.kitchenAction, startedAt: new Date().toISOString() },
            }
          : o
      )
    );
  };

  const markOrderReady = async (orderId: string) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/orders/${orderId}/ready`, {
          method: 'PATCH',
          headers: getStaffHeaders(),
        });
        if (res.ok || res.status === 401 || res.status === 403) return;
      } catch {
        // fallback below
      }
    }
    setOrders(prev =>
      prev.map(o =>
        o.id === orderId
          ? {
              ...o,
              orderStatus: 'READY',
              kitchenAction: { ...o.kitchenAction, readyAt: new Date().toISOString() },
            }
          : o
      )
    );
  };

  const markOrderServed = async (orderId: string) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/orders/${orderId}/serve`, {
          method: 'PATCH',
          headers: getStaffHeaders(),
        });
        if (res.ok || res.status === 401 || res.status === 403) return;
      } catch {
        // fallback below
      }
    }
    setOrders(prev => prev.map(o => (o.id === orderId ? { ...o, orderStatus: 'SERVED' } : o)));
  };

  const recordPayment = async (orderId: string, method: PaymentMethod) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/orders/${orderId}/pay`, {
          method: 'POST',
          headers: getStaffHeaders(),
          body: JSON.stringify({ method }),
        });
        if (res.ok || res.status === 401 || res.status === 403) return;
      } catch {
        // fallback below
      }
    }
    setOrders(prev =>
      prev.map(o =>
        o.id === orderId
          ? {
              ...o,
              paymentStatus: 'PAID',
              paymentMethod: method,
              cashierAction: {
                cashierId: activeStaff?.id || 'ST-C01',
                cashierName: activeStaff?.name || 'Cashier Desk',
                paidAt: new Date().toISOString(),
                tenderMethod: method,
              },
            }
          : o
      )
    );
  };

  const submitReview = async (orderId: string, rating: number, comment: string) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/orders/${orderId}/review`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rating, comment }),
        });
        if (res.ok) return;
      } catch {
        // fallback below
      }
    }
    setOrders(prev =>
      prev.map(o =>
        o.id === orderId ? { ...o, review: { rating, comment, createdAt: new Date().toISOString() } } : o
      )
    );
  };

  const requestService = async (type: ServiceRequestType): Promise<boolean> => {
    if (!isDemoMode) {
      try {
        const res = await fetch('/api/service-calls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tableNumber: currentTable, type }),
        });
        if (res.ok) return true;
      } catch {
        // fallback below
      }
    }
    setServiceRequests(prev => [
      {
        id: `SC-${Date.now().toString().slice(-4)}`,
        tableNumber: currentTable,
        type,
        requestedAt: new Date().toISOString(),
        status: 'pending',
      },
      ...prev,
    ]);
    return true;
  };

  const resolveServiceRequest = async (id: string) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/service-calls/${id}/resolve`, {
          method: 'PATCH',
          headers: getStaffHeaders(),
        });
        if (res.ok || res.status === 401 || res.status === 403) return;
      } catch {
        // fallback below
      }
    }
    setServiceRequests(prev => prev.map(s => (s.id === id ? { ...s, status: 'resolved' } : s)));
  };

  const toggleMenuItemAvailability = async (id: string, isAvailable: boolean) => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/menu/${id}/availability`, {
          method: 'PATCH',
          headers: getStaffHeaders(),
          body: JSON.stringify({ isAvailable }),
        });
        if (res.ok || res.status === 401 || res.status === 403) return;
      } catch {
        // fallback below
      }
    }
    setMenuItems(prev => prev.map(m => (m.id === id ? { ...m, isAvailable } : m)));
  };

  const addMenuItem = async (item: Omit<MenuItem, 'id'>): Promise<boolean> => {
    if (!isDemoMode) {
      try {
        const res = await fetch('/api/menu', {
          method: 'POST',
          headers: getStaffHeaders(),
          body: JSON.stringify(item),
        });
        if (res.ok) return true;
        if (res.status === 401 || res.status === 403 || res.status === 400) return false;
      } catch {
        // fallback below
      }
    }
    const localItem: MenuItem = { ...item, id: `M-DEMO-${Date.now().toString().slice(-5)}` };
    setMenuItems(prev => [...prev, localItem]);
    return true;
  };

  const addMenuItemsBulk = async (
    items: ScannedMenuDraft[]
  ): Promise<{ ok: boolean; addedCount?: number; error?: string }> => {
    if (!isDemoMode) {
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
        if (res.ok) return { ok: true, addedCount: data.addedCount };
        if (res.status !== 404) return { ok: false, error: data.error || 'Failed to add dishes.' };
      } catch {
        // fallback below for demo/offline
      }
    }
    const created: MenuItem[] = items.map((d, i) => ({
      id: `M-DEMO-${Date.now().toString().slice(-4)}-${i}`,
      name: d.name,
      category: d.category,
      description: d.description || `Freshly prepared ${d.name}.`,
      pricePaise: Math.round(d.priceRupees * 100),
      isVeg: d.isVeg,
      isAvailable: true,
      spicyLevel: d.spicyLevel,
      image:
        d.image ||
        'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=80',
      portionOptions: [],
      addOns: [],
    }));
    setMenuItems(prev => [...prev, ...created]);
    return { ok: true, addedCount: created.length };
  };

  const scanMenu = async (payload: {
    imageDataUrl?: string;
    menuText?: string;
  }): Promise<{ items: ScannedMenuDraft[]; source?: string; error?: string }> => {
    if (!isDemoMode) {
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
        if (res.ok) return { items: data.items || [], source: data.source };
        if (res.status !== 404) return { items: [], error: data.error || 'Could not scan menu.' };
      } catch (err: any) {
        if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
          return { items: [], error: 'Menu scan timed out. Try a smaller photo or paste menu lines.' };
        }
        // fall through to client-side text parser if in demo/static hosting
      }
    }

    const txt = (payload.menuText || '').trim();
    if (txt) {
      const parsed: ScannedMenuDraft[] = [];
      for (const line of txt.split(/\r?\n/)) {
        const m = line.trim().match(/^([A-Za-z0-9\s&()'\/,-]{2,55}?)\s*(?:[-–:|]\s*|\s+)(?:₹|rs\.?|inr)?\s*(\d{2,5})/i);
        if (m) {
          parsed.push({
            name: m[1].trim(),
            category: 'mains',
            priceRupees: parseInt(m[2], 10),
            description: `Freshly prepared ${m[1].trim()}.`,
            isVeg: !/\b(chicken|mutton|fish|egg)\b/i.test(m[1]),
            spicyLevel: 1,
          });
        }
      }
      if (parsed.length > 0) return { items: parsed, source: 'demo_text_parser' };
    }
    return {
      items: [],
      error: isDemoMode
        ? 'In Demo Mode (no backend), paste menu lines like "Paneer Tikka - 240" to parse dishes locally.'
        : 'Connection interrupted while scanning menu. Please try again.',
    };
  };

  const updateMenuItem = async (id: string, updates: Partial<MenuItem>): Promise<boolean> => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/menu/${id}`, {
          method: 'PUT',
          headers: getStaffHeaders(),
          body: JSON.stringify(updates),
        });
        if (res.ok) return true;
        if (res.status === 401 || res.status === 403 || res.status === 400) return false;
      } catch {
        // fallback below
      }
    }
    setMenuItems(prev => prev.map(m => (m.id === id ? { ...m, ...updates } : m)));
    return true;
  };

  const deleteMenuItem = async (id: string): Promise<boolean> => {
    if (!isDemoMode) {
      try {
        const res = await fetch(`/api/menu/${id}`, {
          method: 'DELETE',
          headers: getStaffHeaders(),
        });
        if (res.ok) return true;
        if (res.status === 401 || res.status === 403) return false;
      } catch {
        // fallback below
      }
    }
    setMenuItems(prev => prev.filter(m => m.id !== id));
    return true;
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
    if (isDemoMode) {
      setOrders(buildDemoSampleOrders());
      setMenuItems(INITIAL_MENU_ITEMS);
      setServiceRequests([]);
      return;
    }
    try {
      await fetch('/api/admin/reset-demo', {
        method: 'POST',
        headers: getStaffHeaders(),
      });
    } catch {
      setOrders(buildDemoSampleOrders());
      setMenuItems(INITIAL_MENU_ITEMS);
      setServiceRequests([]);
    }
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
        enterDemoStaffMode,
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
