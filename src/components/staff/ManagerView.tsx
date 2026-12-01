import React, { useState, useEffect } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { MenuItem, CategoryId } from '../../types/restaurant';
import { RESTAURANT_TABLES, RESTAURANT_INFO } from '../../data/seedData';
import { ImageDropzone, PRESET_DISH_IMAGES } from './ImageDropzone';
import { MenuScanModal } from './MenuScanModal';
import QRCode from 'qrcode';
import {
  TrendingUp,
  UtensilsCrossed,
  Clock,
  Award,
  RefreshCw,
  Plus,
  Trash2,
  Edit2,
  Search,
  X,
  Flame,
  ScanLine,
  QrCode,
  Users,
  Printer,
  Download,
  CheckCircle2,
  LayoutGrid,
  ClipboardList,
} from 'lucide-react';
import { validateImageSource } from '../../utils/validation';

const SPICE_LEVELS: { level: 0 | 1 | 2 | 3; label: string }[] = [
  { level: 0, label: 'None' },
  { level: 1, label: 'Mild' },
  { level: 2, label: 'Med' },
  { level: 3, label: 'Hot' },
];

export const ManagerView: React.FC = () => {
  const {
    orders,
    loyaltyAccounts,
    customers,
    resetDemoData,
    menuItems,
    toggleMenuItemAvailability,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    activeStaff,
  } = useRestaurant();

  const [activeTab, setActiveTab] = useState<'overview' | 'menu' | 'orders' | 'qrs'>('overview');
  const [selectedTableNumber, setSelectedTableNumber] = useState<string | null>(null);

  // Menu Filters
  const [menuSearch, setMenuSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'sold_out'>('all');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [addForm, setAddForm] = useState({
    name: '',
    category: 'mains' as CategoryId,
    priceRupees: '',
    description: '',
    isVeg: true,
    spicyLevel: 1 as 0 | 1 | 2 | 3,
    image: PRESET_DISH_IMAGES[0].url,
  });

  // Edit Modal
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editPriceRupees, setEditPriceRupees] = useState('');
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<CategoryId>('mains');
  const [editIsVeg, setEditIsVeg] = useState(true);
  const [editSpicyLevel, setEditSpicyLevel] = useState<0 | 1 | 2 | 3>(1);
  const [editImage, setEditImage] = useState('');
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);

  // Orders & Guests sub-view
  const [ledgerSubTab, setLedgerSubTab] = useState<'orders' | 'guests'>('orders');

  // Table QRs state
  const [qrBaseUrl, setQrBaseUrl] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
  );
  const [tableQrs, setTableQrs] = useState<Record<string, string>>({});
  const [systemStatus, setSystemStatus] = useState<{ connected: boolean; databaseType: string } | null>(null);

  // Fetch server config & health cleanly for authenticated owner
  useEffect(() => {
    if (!activeStaff?.token) return;
    if (activeTab === 'qrs') {
      fetch('/api/config', { headers: { 'x-staff-token': activeStaff.token } })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (data?.sharedAppUrl) setQrBaseUrl(data.sharedAppUrl);
        })
        .catch(() => {});

      fetch('/api/admin/db-status', { headers: { 'x-staff-token': activeStaff.token } })
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (data) setSystemStatus({ connected: Boolean(data.connected), databaseType: data.databaseType });
        })
        .catch(() => {});
    }
  }, [activeTab, activeStaff?.token]);

  // Generate QR codes for all 12 tables when QR tab is opened or base URL changes
  useEffect(() => {
    if (activeTab !== 'qrs') return;
    let cancelled = false;
    const generateAll = async () => {
      const cleanBase = qrBaseUrl.replace(/\/+$/, '');
      const next: Record<string, string> = {};
      for (const table of RESTAURANT_TABLES) {
        try {
          const url = `${cleanBase}/?table=${table.tableNumber}`;
          next[table.tableNumber] = await QRCode.toDataURL(url, { width: 220, margin: 1 });
        } catch {
          // ignore
        }
      }
      if (!cancelled) setTableQrs(next);
    };
    generateAll();
    return () => {
      cancelled = true;
    };
  }, [activeTab, qrBaseUrl]);

  // Operational Metrics
  const paidOrders = orders.filter(o => o.paymentStatus === 'PAID');
  const totalRevenuePaise = paidOrders.reduce((acc, curr) => acc + curr.totalPaise, 0);
  const activeOrders = orders.filter(o => o.orderStatus !== 'SERVED' && o.orderStatus !== 'REJECTED');
  const waitingCount = orders.filter(o => o.orderStatus === 'WAITING_FOR_WAITER').length;
  const inStockCount = menuItems.filter(m => m.isAvailable !== false).length;
  const totalLoyaltyMembers = Math.max(customers.length, Object.keys(loyaltyAccounts).length);

  const handleAddDishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseFloat(addForm.priceRupees);
    if (!addForm.name.trim() || addForm.name.trim().length < 2) {
      setFormError('Dish name must be at least 2 characters.');
      return;
    }
    if (isNaN(priceNum) || priceNum < 1 || priceNum > 50000) {
      setFormError('Enter a valid price between ₹1 and ₹50,000.');
      return;
    }
    if (addForm.image && !validateImageSource(addForm.image)) {
      setFormError('Please provide a valid http(s) image URL or upload a photo.');
      return;
    }

    setFormError('');
    setIsSubmitting(true);
    try {
      const success = await addMenuItem({
        name: addForm.name.trim(),
        category: addForm.category,
        description: addForm.description.trim() || 'Freshly prepared specialty dish.',
        pricePaise: Math.round(priceNum * 100),
        isVeg: addForm.isVeg,
        isAvailable: true,
        spicyLevel: addForm.spicyLevel,
        image: addForm.image || PRESET_DISH_IMAGES[0].url,
        portionOptions: [],
        addOns: [],
      });

      if (success) {
        setIsAddModalOpen(false);
        setAddForm({
          name: '',
          category: 'mains',
          priceRupees: '',
          description: '',
          isVeg: true,
          spicyLevel: 1,
          image: PRESET_DISH_IMAGES[0].url,
        });
      } else {
        setFormError('Could not save dish. Please check your inputs and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (item: MenuItem) => {
    setFormError('');
    setEditingItem(item);
    setEditName(item.name);
    setEditPriceRupees((item.pricePaise / 100).toString());
    setEditDescription(item.description || '');
    setEditCategory(item.category);
    setEditIsVeg(item.isVeg);
    setEditSpicyLevel(item.spicyLevel || 0);
    setEditImage(item.image || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const priceNum = parseFloat(editPriceRupees);
    if (!editName.trim() || editName.trim().length < 2) {
      setFormError('Dish name must be at least 2 characters.');
      return;
    }
    if (isNaN(priceNum) || priceNum < 1 || priceNum > 50000) {
      setFormError('Enter a valid price between ₹1 and ₹50,000.');
      return;
    }
    if (editImage && !validateImageSource(editImage)) {
      setFormError('Please provide a valid http(s) image URL or upload a photo.');
      return;
    }

    setFormError('');
    setIsSubmitting(true);
    try {
      const success = await updateMenuItem(editingItem.id, {
        name: editName.trim(),
        category: editCategory,
        pricePaise: Math.round(priceNum * 100),
        description: editDescription.trim(),
        isVeg: editIsVeg,
        spicyLevel: editSpicyLevel,
        image: editImage || PRESET_DISH_IMAGES[0].url,
      });

      if (success) {
        setEditingItem(null);
      } else {
        setFormError('Could not save changes.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    await deleteMenuItem(id);
    setDeletingItemId(null);
  };

  const filteredMenuItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'in_stock' && item.isAvailable !== false) ||
      (stockFilter === 'sold_out' && item.isAvailable === false);
    const matchesSearch =
      item.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(menuSearch.toLowerCase()));
    return matchesCategory && matchesStock && matchesSearch;
  });

  const selectedTableOrder = selectedTableNumber
    ? activeOrders.find(o => o.tableNumber === selectedTableNumber)
    : undefined;

  return (
    <div className="space-y-5 pb-16">
      {/* Owner Workspace Header */}
      <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Restaurant Owner Studio</h2>
          <p className="text-xs text-stone-400 mt-0.5">
            Manage floor operations, publish menu items, scan printed menus, and generate table QRs
          </p>
        </div>

        {/* Clean App Navigation */}
        <div className="flex items-center gap-1 bg-stone-950 p-1 rounded-xl border border-stone-800 overflow-x-auto no-scrollbar shrink-0">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'overview' ? 'bg-stone-100 text-stone-950' : 'text-stone-400 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Overview</span>
          </button>

          <button
            onClick={() => setActiveTab('menu')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'menu' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-white'
            }`}
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>Menu ({menuItems.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'orders' ? 'bg-teal-600 text-white' : 'text-stone-400 hover:text-white'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Orders & Guests</span>
          </button>

          <button
            onClick={() => setActiveTab('qrs')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'qrs' ? 'bg-emerald-600 text-white' : 'text-stone-400 hover:text-white'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Table QRs</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW (FAST DAILY PULSE + QUICK ACTIONS + INTERACTIVE FLOOR)     */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* Quick Actions Strip */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-stone-300">
              <span className="font-semibold text-white">Quick Actions:</span> Jump straight into menu updates or table QR setup.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setFormError('');
                  setIsAddModalOpen(true);
                }}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Dish</span>
              </button>
              <button
                onClick={() => setIsScanModalOpen(true)}
                className="px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-100 border border-stone-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <ScanLine className="w-3.5 h-3.5 text-amber-400" />
                <span>Scan Menu</span>
              </button>
              <button
                onClick={() => setActiveTab('qrs')}
                className="px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-100 border border-stone-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                <span>Table QR Codes</span>
              </button>
            </div>
          </div>

          {/* 4 Business KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-stone-900 border border-stone-800 p-4 rounded-2xl">
              <div className="flex items-center justify-between text-stone-400 text-xs mb-1">
                <span>Settled Revenue</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold font-mono text-emerald-400">
                ₹{(totalRevenuePaise / 100).toFixed(0)}
              </div>
              <div className="text-[11px] text-stone-400 mt-1">
                {paidOrders.length} paid {paidOrders.length === 1 ? 'bill' : 'bills'}
              </div>
            </div>

            <div className="bg-stone-900 border border-stone-800 p-4 rounded-2xl">
              <div className="flex items-center justify-between text-stone-400 text-xs mb-1">
                <span>Active Tables</span>
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-bold font-mono text-amber-300">
                {activeOrders.length}
              </div>
              <div className="text-[11px] text-stone-400 mt-1">
                {waitingCount > 0 ? `${waitingCount} awaiting waiter` : 'All tables verified'}
              </div>
            </div>

            <div className="bg-stone-900 border border-stone-800 p-4 rounded-2xl">
              <div className="flex items-center justify-between text-stone-400 text-xs mb-1">
                <span>Menu Availability</span>
                <UtensilsCrossed className="w-4 h-4 text-teal-400" />
              </div>
              <div className="text-2xl font-bold font-mono text-teal-300">
                {inStockCount}/{menuItems.length}
              </div>
              <div className="text-[11px] text-stone-400 mt-1">
                Dishes currently in stock
              </div>
            </div>

            <div className="bg-stone-900 border border-stone-800 p-4 rounded-2xl">
              <div className="flex items-center justify-between text-stone-400 text-xs mb-1">
                <span>Loyalty Guests</span>
                <Award className="w-4 h-4 text-stone-300" />
              </div>
              <div className="text-2xl font-bold font-mono text-white">
                {totalLoyaltyMembers}
              </div>
              <div className="text-[11px] text-stone-400 mt-1">
                Remembered guest profiles
              </div>
            </div>
          </div>

          {/* Interactive Dining Floor Map */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">Live Floor Map (12 Tables)</h3>
                <p className="text-xs text-stone-400">Click any table to inspect its active ticket</p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-stone-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> Occupied
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Available
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {RESTAURANT_TABLES.map(table => {
                const activeOrder = activeOrders.find(o => o.tableNumber === table.tableNumber);
                const isSelected = selectedTableNumber === table.tableNumber;
                return (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => setSelectedTableNumber(isSelected ? null : table.tableNumber)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'border-white bg-stone-800'
                        : activeOrder
                        ? 'border-amber-600/80 bg-amber-600/10 hover:bg-amber-600/15'
                        : 'border-stone-800 bg-stone-950/60 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-bold text-sm text-white">T-{table.tableNumber}</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          activeOrder ? 'bg-amber-400' : 'bg-emerald-500'
                        }`}
                      />
                    </div>
                    <div className="text-[10px] text-stone-400 truncate">{table.section}</div>
                    <div className="mt-2 pt-2 border-t border-stone-800 flex items-center justify-between text-[10px]">
                      <span className="text-stone-500">{table.capacity} seats</span>
                      <span className={activeOrder ? 'font-bold text-amber-300 capitalize' : 'text-emerald-400 font-medium'}>
                        {activeOrder ? activeOrder.orderStatus.toLowerCase() : 'Open'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Table Details Drawer */}
            {selectedTableNumber && (
              <div className="p-4 bg-stone-950 border border-stone-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {selectedTableOrder ? (
                  <>
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-amber-300">
                          Table {selectedTableNumber} · #{selectedTableOrder.id}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-stone-800 text-stone-200 text-[10px] font-bold uppercase">
                          {selectedTableOrder.orderStatus}
                        </span>
                      </div>
                      <p className="text-stone-300">
                        Guest: <strong>{selectedTableOrder.customerName || 'Guest'}</strong> ·{' '}
                        {selectedTableOrder.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-base text-white">
                        ₹{(selectedTableOrder.totalPaise / 100).toFixed(0)}
                      </div>
                      <div className="text-[10px] text-stone-400">{selectedTableOrder.paymentStatus}</div>
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-stone-400 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Table {selectedTableNumber} is currently open with no active order.</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MENU MANAGER (MANUAL DROPZONE + DROPDOWN + SCANNER)                */}
      {/* ========================================================================= */}
      {activeTab === 'menu' && (
        <div className="space-y-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={menuSearch}
                  onChange={e => setMenuSearch(e.target.value)}
                  placeholder="Search dish by name or description..."
                  className="w-full pl-9 pr-4 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsScanModalOpen(true)}
                  className="px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-100 border border-stone-700 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors"
                >
                  <ScanLine className="w-4 h-4 text-amber-400" />
                  <span>Scan Menu</span>
                </button>
                <button
                  onClick={() => {
                    setFormError('');
                    setIsAddModalOpen(true);
                  }}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Dish</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-800">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-xs">
                {['all', 'starters', 'mains', 'breads', 'beverages', 'desserts'].map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg font-semibold capitalize whitespace-nowrap transition-colors ${
                      selectedCategory === cat
                        ? 'bg-amber-600 text-white'
                        : 'bg-stone-950 text-stone-400 hover:text-white border border-stone-800'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex bg-stone-950 p-0.5 rounded-lg border border-stone-800 text-[11px]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'in_stock', label: 'In Stock' },
                    { id: 'sold_out', label: "86'd" },
                  ] as const
                ).map(st => (
                  <button
                    key={st.id}
                    onClick={() => setStockFilter(st.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                      stockFilter === st.id ? 'bg-stone-800 text-white' : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredMenuItems.map(item => {
              const inStock = item.isAvailable !== false;
              return (
                <div
                  key={item.id}
                  className={`bg-stone-900 border rounded-2xl overflow-hidden transition-colors flex flex-col justify-between ${
                    inStock ? 'border-stone-800 hover:border-stone-700' : 'border-rose-900/60 bg-rose-950/10'
                  }`}
                >
                  <div className="p-3.5 flex gap-3">
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-stone-950 shrink-0 border border-stone-800">
                      <img
                        src={item.image}
                        alt={item.name}
                        className={`w-full h-full object-cover ${!inStock ? 'opacity-40 grayscale' : ''}`}
                      />
                      <div className="absolute top-1.5 left-1.5 bg-white/95 rounded p-0.5">
                        <span
                          className={`block w-2.5 h-2.5 rounded-full ${
                            item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-sm text-white truncate leading-tight">{item.name}</h4>
                      <p className="text-[11px] text-stone-400 mt-1 line-clamp-2 leading-relaxed">
                        {item.description || 'Prepared fresh on order.'}
                      </p>

                      <div className="flex items-center gap-2 mt-2">
                        <span className="font-mono font-bold text-amber-400 text-sm">
                          ₹{(item.pricePaise / 100).toFixed(0)}
                        </span>
                        <span className="text-[10px] text-stone-500 uppercase tracking-wider font-semibold capitalize">
                          {item.category}
                        </span>
                        {item.spicyLevel && item.spicyLevel > 0 ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-rose-400">
                            <Flame className="w-3 h-3 fill-rose-500 text-rose-500" />
                            <span>{item.spicyLevel}</span>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="px-3.5 py-2.5 bg-stone-950/80 border-t border-stone-800 flex items-center justify-between gap-2">
                    <button
                      onClick={() => toggleMenuItemAvailability(item.id, !inStock)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                        inStock
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-rose-500/20 hover:text-rose-300'
                          : 'bg-rose-600 text-white hover:bg-emerald-600'
                      }`}
                    >
                      {inStock ? 'In Stock' : "86'd (Sold Out)"}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openEditModal(item)}
                        className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors"
                        title="Edit Dish"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      {deletingItemId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleConfirmDelete(item.id)}
                            className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold"
                          >
                            Delete
                          </button>
                          <button
                            onClick={() => setDeletingItemId(null)}
                            className="p-1 text-stone-400 hover:text-white"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeletingItemId(item.id)}
                          className="p-1.5 rounded-lg bg-stone-800 hover:bg-rose-950 hover:text-rose-300 text-stone-400 transition-colors"
                          title="Delete Dish"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: ORDERS & GUEST DIRECTORY (CLEAN OWNER LEDGER)                      */}
      {/* ========================================================================= */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs font-semibold">
              <button
                onClick={() => setLedgerSubTab('orders')}
                className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                  ledgerSubTab === 'orders' ? 'bg-teal-600 text-white' : 'text-stone-400 hover:text-white'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Order Ledger ({orders.length})</span>
              </button>
              <button
                onClick={() => setLedgerSubTab('guests')}
                className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                  ledgerSubTab === 'guests' ? 'bg-teal-600 text-white' : 'text-stone-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Remembered Guests ({totalLoyaltyMembers})</span>
              </button>
            </div>
          </div>

          {ledgerSubTab === 'orders' ? (
            <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-950 text-stone-400 font-bold uppercase text-[10px] border-b border-stone-800">
                    <tr>
                      <th className="py-3 px-4">Order</th>
                      <th className="py-3 px-4">Table</th>
                      <th className="py-3 px-4">Guest</th>
                      <th className="py-3 px-4">Items</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800">
                    {orders.map(o => (
                      <tr key={o.id} className="hover:bg-stone-950/60 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-amber-300">#{o.id}</td>
                        <td className="py-3 px-4 font-mono font-bold text-white">T-{o.tableNumber}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-stone-200">{o.customerName || 'Guest'}</div>
                          <div className="font-mono text-[10px] text-stone-500">{o.customerPhone}</div>
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate text-stone-400">
                          {o.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                          ₹{(o.totalPaise / 100).toFixed(0)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              o.orderStatus === 'SERVED'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : o.orderStatus === 'WAITING_FOR_WAITER'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-teal-500/20 text-teal-300'
                            }`}
                          >
                            {o.orderStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              o.paymentStatus === 'PAID'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-stone-800 text-stone-400'
                            }`}
                          >
                            {o.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[10px] text-stone-500">
                          {new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-stone-950 text-stone-400 font-bold uppercase text-[10px] border-b border-stone-800">
                    <tr>
                      <th className="py-3 px-4">Guest Name</th>
                      <th className="py-3 px-4">Phone Number</th>
                      <th className="py-3 px-4">Loyalty Stamps</th>
                      <th className="py-3 px-4">Last Table</th>
                      <th className="py-3 px-4">Devices Linked</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-800">
                    {Object.entries(loyaltyAccounts).map(([phone, acc]) => {
                      const profile = customers.find(c => c.phone === phone);
                      return (
                        <tr key={phone} className="hover:bg-stone-950/60 transition-colors">
                          <td className="py-3 px-4 font-semibold text-white">
                            {profile?.name || acc.name || 'Diner'}
                          </td>
                          <td className="py-3 px-4 font-mono text-stone-300">{phone}</td>
                          <td className="py-3 px-4 font-mono font-bold text-amber-300">
                            {acc.stampsCount} / {acc.threshold}
                          </td>
                          <td className="py-3 px-4 font-mono text-stone-400">
                            {profile?.lastTable ? `T-${profile.lastTable}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-stone-400">
                            {profile?.deviceIds?.length ? `${profile.deviceIds.length} device(s)` : 'Phone only'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: TABLE QR GENERATOR & SYSTEM SETTINGS                               */}
      {/* ========================================================================= */}
      {activeTab === 'qrs' && (
        <div className="space-y-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">Printable Table QR Codes</h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Each QR opens the menu directly for that table number.
                </p>
              </div>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors self-start"
              >
                <Printer className="w-4 h-4" />
                <span>Print All QRs</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="text-xs font-semibold text-stone-400 shrink-0">Menu Base URL:</label>
              <input
                type="url"
                value={qrBaseUrl}
                onChange={e => setQrBaseUrl(e.target.value)}
                className="flex-1 px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs font-mono text-stone-200 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {RESTAURANT_TABLES.map(table => (
                <div
                  key={table.id}
                  className="bg-white text-stone-900 rounded-xl p-3.5 flex flex-col items-center text-center space-y-2"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    {RESTAURANT_INFO.name}
                  </div>
                  <div className="font-mono font-black text-base">TABLE {table.tableNumber}</div>
                  {tableQrs[table.tableNumber] ? (
                    <img
                      src={tableQrs[table.tableNumber]}
                      alt={`QR Code for Table ${table.tableNumber}`}
                      className="w-28 h-28 object-contain"
                    />
                  ) : (
                    <div className="w-28 h-28 bg-stone-100 rounded-lg flex items-center justify-center text-[10px] text-stone-400">
                      Generating...
                    </div>
                  )}
                  <div className="text-[10px] text-stone-500">{table.section}</div>
                  {tableQrs[table.tableNumber] && (
                    <a
                      href={tableQrs[table.tableNumber]}
                      download={`table-${table.tableNumber}-qr.png`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-700 hover:text-stone-950 underline"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download PNG</span>
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* System Health & Reset */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  systemStatus?.connected ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
              <span className="text-stone-300">
                Storage: <strong className="text-white">{systemStatus?.databaseType || 'Connected'}</strong>
              </span>
            </div>

            <button
              onClick={resetDemoData}
              className="px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors self-start"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Demo Orders</span>
            </button>
          </div>
        </div>
      )}

      {/* MODAL: ADD NEW DISH (WITH DRAG-AND-DROP + DROPDOWN PHOTO) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/75 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-lg bg-stone-900 border border-stone-800 rounded-2xl p-5 sm:p-6 text-white shadow-xl max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setIsAddModalOpen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-400 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-600/20 border border-amber-600/30 flex items-center justify-center text-amber-400">
                <Plus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">Add New Dish</h3>
                <p className="text-xs text-stone-400">Publishes immediately to guest table menus</p>
              </div>
            </div>

            {formError && (
              <div className="mb-3 p-3 bg-rose-950/40 border border-rose-700/60 rounded-xl text-xs text-rose-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddDishSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                  Dish Name *
                </label>
                <input
                  type="text"
                  value={addForm.name}
                  onChange={e => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="e.g. Paneer Lababdar"
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                    Category *
                  </label>
                  <select
                    value={addForm.category}
                    onChange={e => setAddForm({ ...addForm, category: e.target.value as CategoryId })}
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-600 capitalize"
                  >
                    <option value="starters">Starters</option>
                    <option value="mains">Mains</option>
                    <option value="breads">Breads</option>
                    <option value="beverages">Beverages</option>
                    <option value="desserts">Desserts</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                    Price (₹ INR) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50000"
                    step="1"
                    value={addForm.priceRupees}
                    onChange={e => setAddForm({ ...addForm, priceRupees: e.target.value })}
                    placeholder="e.g. 280"
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-600"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                    Dietary Type
                  </label>
                  <div className="flex bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setAddForm({ ...addForm, isVeg: true })}
                      className={`flex-1 py-1.5 rounded-lg font-bold transition-colors ${
                        addForm.isVeg ? 'bg-emerald-600 text-white' : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      Veg
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddForm({ ...addForm, isVeg: false })}
                      className={`flex-1 py-1.5 rounded-lg font-bold transition-colors ${
                        !addForm.isVeg ? 'bg-rose-600 text-white' : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      Non-Veg
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                    Spice Level
                  </label>
                  <div className="flex bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
                    {SPICE_LEVELS.map(sp => (
                      <button
                        key={sp.level}
                        type="button"
                        onClick={() => setAddForm({ ...addForm, spicyLevel: sp.level })}
                        className={`flex-1 py-1.5 rounded-lg font-bold transition-colors ${
                          addForm.spicyLevel === sp.level
                            ? 'bg-amber-600 text-white'
                            : 'text-stone-400 hover:text-white'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  value={addForm.description}
                  onChange={e => setAddForm({ ...addForm, description: e.target.value })}
                  placeholder="Ingredients, preparation style, allergen notes..."
                  rows={2}
                  className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-600 resize-none"
                />
              </div>

              <ImageDropzone
                value={addForm.image}
                onChange={nextUrl => setAddForm({ ...addForm, image: nextUrl })}
              />

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-sm transition-colors disabled:opacity-50"
              >
                {isSubmitting ? 'Adding Dish...' : 'Publish to Menu'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT DISH (WITH DRAG-AND-DROP + DROPDOWN PHOTO) */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/75 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-lg bg-stone-900 border border-stone-800 rounded-2xl p-5 sm:p-6 text-white shadow-xl max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setEditingItem(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-400 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-10 h-10 rounded-xl bg-stone-800 border border-stone-700 flex items-center justify-center text-amber-400">
                <Edit2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">Edit Dish: {editingItem.name}</h3>
                <p className="text-xs text-stone-400">Update pricing, category, photo, or description</p>
              </div>
            </div>

            {formError && (
              <div className="mb-3 p-3 bg-rose-950/40 border border-rose-700/60 rounded-xl text-xs text-rose-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                  Dish Name *
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={e => setEditCategory(e.target.value as CategoryId)}
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-600 capitalize"
                  >
                    <option value="starters">Starters</option>
                    <option value="mains">Mains</option>
                    <option value="breads">Breads</option>
                    <option value="beverages">Beverages</option>
                    <option value="desserts">Desserts</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                    Price (₹ INR) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50000"
                    step="1"
                    value={editPriceRupees}
                    onChange={e => setEditPriceRupees(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-600"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                    Dietary Type
                  </label>
                  <div className="flex bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditIsVeg(true)}
                      className={`flex-1 py-1.5 rounded-lg font-bold transition-colors ${
                        editIsVeg ? 'bg-emerald-600 text-white' : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      Veg
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditIsVeg(false)}
                      className={`flex-1 py-1.5 rounded-lg font-bold transition-colors ${
                        !editIsVeg ? 'bg-rose-600 text-white' : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      Non-Veg
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                    Spice Level
                  </label>
                  <div className="flex bg-stone-950 p-1 rounded-xl border border-stone-800 text-xs">
                    {SPICE_LEVELS.map(sp => (
                      <button
                        key={sp.level}
                        type="button"
                        onClick={() => setEditSpicyLevel(sp.level)}
                        className={`flex-1 py-1.5 rounded-lg font-bold transition-colors ${
                          editSpicyLevel === sp.level
                            ? 'bg-amber-600 text-white'
                            : 'text-stone-400 hover:text-white'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  rows={2}
                  className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-600 resize-none"
                />
              </div>

              <ImageDropzone value={editImage} onChange={setEditImage} />

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-sm transition-colors disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MENU SCANNER */}
      <MenuScanModal isOpen={isScanModalOpen} onClose={() => setIsScanModalOpen(false)} />
    </div>
  );
};
