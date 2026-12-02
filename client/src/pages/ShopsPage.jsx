import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  LayoutGrid,
  MapPin,
  PackageCheck,
  PackageX,
  Phone,
  Plus,
  Search,
  Sparkles,
  Star,
  Store,
  Tag,
  TrendingDown,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LocationMapPicker } from '../components/LocationMapPicker';
import { NearbyRadarMap } from '../components/NearbyRadarMap';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { ShopProductArtwork } from '../components/ShopProductArtwork';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { shopsApi } from '../services/api';

const SHOP_CATEGORIES = [
  { label: 'All Materials', value: '', short: 'All', accent: 'bg-[#689F38]/10 border-[#689F38]/30' },
  { label: 'Cement & Steel', value: 'CEMENT_STEEL', short: 'Cement & Steel', accent: 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800/50' },
  { label: 'Paint & Putty', value: 'PAINT', short: 'Paints', accent: 'bg-sky-50 border-sky-200 dark:bg-sky-950/30 dark:border-sky-800/50' },
  { label: 'Electricals', value: 'ELECTRICAL', short: 'Electricals', accent: 'bg-orange-50 border-orange-200 dark:bg-orange-950/30 dark:border-orange-800/50' },
  { label: 'Plumbing', value: 'PLUMBING', short: 'Plumbing', accent: 'bg-cyan-50 border-cyan-200 dark:bg-cyan-950/30 dark:border-cyan-800/50' },
  { label: 'Tools Rental', value: 'TOOLS_RENTAL', short: 'Tools Rental', accent: 'bg-yellow-50 border-yellow-200 dark:bg-yellow-950/30 dark:border-yellow-800/50' },
  { label: 'Hardware', value: 'HARDWARE', short: 'Hardware', accent: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800/50' },
];

export const ShopsPage = () => {
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [lat, setLat] = useState(28.6139);
  const [lng, setLng] = useState(77.209);
  const [radiusKm, setRadiusKm] = useState(20);
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [shops, setShops] = useState([]);
  const [compareItems, setCompareItems] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [selectedShop, setSelectedShop] = useState(null);
  const [selectedShopProducts, setSelectedShopProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('grid'); // 'grid' | 'compare' | 'shops' | 'add'
  const [selectedGroupKey, setSelectedGroupKey] = useState(null);

  const [newShop, setNewShop] = useState({
    name: '',
    category: 'HARDWARE',
    line1: '',
    area: '',
    city: 'New Delhi',
    phone: '',
    openingHours: '8:30 AM - 8:30 PM',
    lat: 28.6139,
    lng: 77.209,
  });

  const [newProduct, setNewProduct] = useState({
    shopId: '',
    name: '',
    brand: '',
    category: 'HARDWARE',
    unit: 'piece',
    priceInr: '',
    mrpInr: '',
    stockQty: 10,
    inStock: true,
    specs: '',
  });

  const loadShopsAndComparison = useCallback(async () => {
    setLoading(true);
    try {
      const [shopsRes, compareRes] = await Promise.all([
        shopsApi.getNearby({
          lat,
          lng,
          radiusKm,
          ...(category ? { category } : {}),
        }),
        shopsApi.compareProducts({
          lat,
          lng,
          radiusKm,
          ...(category ? { category } : {}),
          ...(query.trim() ? { query: query.trim() } : {}),
          ...(inStockOnly ? { inStockOnly: true } : {}),
        }),
      ]);
      const loadedShops = shopsRes.data.shops || [];
      setShops(loadedShops);
      setCompareItems(compareRes.data.items || []);
      setAnalysis(compareRes.data.analysis || null);
      if (loadedShops.length > 0) {
        setNewProduct((prev) => (prev.shopId ? prev : { ...prev, shopId: loadedShops[0]._id }));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not load nearby shops.');
    } finally {
      setLoading(false);
    }
  }, [lat, lng, radiusKm, category, query, inStockOnly, toast]);

  useEffect(() => {
    loadShopsAndComparison();
  }, [loadShopsAndComparison]);

  // Group comparison items by normalized product name so each product card shows
  // best deal lead price + aggregated stock + full store-by-store availability in the modal
  const productGroups = useMemo(() => {
    const groupsMap = new Map();
    for (const item of compareItems) {
      const key = item.name.trim().toLowerCase();
      if (!groupsMap.has(key)) {
        groupsMap.set(key, []);
      }
      groupsMap.get(key).push(item);
    }

    return Array.from(groupsMap.entries()).map(([key, rawOffers]) => {
      const offers = [...rawOffers].sort((a, b) => {
        if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
        if (a.priceInr !== b.priceInr) return a.priceInr - b.priceInr;
        return (a.distanceKm || 0) - (b.distanceKm || 0);
      });
      const primary = offers[0];
      const totalStockQty = offers.reduce(
        (sum, o) => sum + (o.inStock ? Number(o.stockQty || 0) : 0),
        0
      );
      const inStockOffers = offers.filter((o) => o.inStock);
      const pricePool = inStockOffers.length > 0 ? inStockOffers : offers;
      const prices = pricePool.map((o) => Number(o.priceInr));
      const lowestPriceInr = Math.min(...prices);
      const highestPriceInr = Math.max(...prices);
      const averagePriceInr = Math.round(
        prices.reduce((sum, p) => sum + p, 0) / Math.max(1, prices.length)
      );
      const maxSavingsPercent = Math.max(0, ...offers.map((o) => Number(o.savingsPercent || 0)));

      return {
        key,
        primary,
        offers,
        totalStockQty,
        inStockStoreCount: inStockOffers.length,
        lowestPriceInr,
        highestPriceInr,
        averagePriceInr,
        maxSavingsPercent,
      };
    });
  }, [compareItems]);

  const activeGroup = useMemo(
    () => productGroups.find((g) => g.key === selectedGroupKey) || null,
    [productGroups, selectedGroupKey]
  );

  const openProductByName = useCallback((productName) => {
    if (!productName) return;
    setSelectedGroupKey(productName.trim().toLowerCase());
  }, []);

  const handleOpenShopCatalog = async (shopId) => {
    try {
      const res = await shopsApi.getById(shopId);
      setSelectedShop(res.data.shop);
      setSelectedShopProducts(res.data.products || []);
      setActiveTab('shops');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load shop inventory.');
    }
  };

  const handleToggleStock = async (shopId, product) => {
    try {
      const nextStock = !product.inStock;
      await shopsApi.updateProduct(shopId, product._id, {
        inStock: nextStock,
        stockQty: nextStock ? Math.max(10, product.stockQty || 10) : 0,
      });
      toast.success(`Marked "${product.name}" as ${nextStock ? 'In Stock' : 'Out of Stock'}.`);
      await loadShopsAndComparison();
      if (selectedShop && String(selectedShop._id) === String(shopId)) {
        const res = await shopsApi.getById(shopId);
        setSelectedShopProducts(res.data.products || []);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login required to update shop stock.');
    }
  };

  const handleCreateShop = async (e) => {
    e.preventDefault();
    try {
      const res = await shopsApi.createShop({
        name: newShop.name,
        category: newShop.category,
        address: { line1: newShop.line1, area: newShop.area, city: newShop.city },
        phone: newShop.phone,
        openingHours: newShop.openingHours,
        location: { coordinates: [Number(newShop.lng), Number(newShop.lat)] },
      });
      toast.success('Shop listed in nearby directory!');
      setNewProduct((prev) => ({ ...prev, shopId: res.data.shop._id }));
      setNewShop({
        name: '',
        category: 'HARDWARE',
        line1: '',
        area: '',
        city: 'New Delhi',
        phone: '',
        openingHours: '8:30 AM - 8:30 PM',
        lat,
        lng,
      });
      setActiveTab('shops');
      loadShopsAndComparison();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Please log in to register a shop.');
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!newProduct.shopId) {
      toast.error('Please select a shop first.');
      return;
    }
    try {
      await shopsApi.addProduct(newProduct.shopId, {
        name: newProduct.name,
        brand: newProduct.brand,
        category: newProduct.category,
        unit: newProduct.unit,
        priceInr: Number(newProduct.priceInr),
        mrpInr: Number(newProduct.mrpInr || newProduct.priceInr),
        stockQty: Number(newProduct.stockQty),
        inStock: newProduct.inStock,
        specs: newProduct.specs,
      });
      toast.success('Product added to shop catalog!');
      setNewProduct((prev) => ({
        ...prev,
        name: '',
        brand: '',
        priceInr: '',
        mrpInr: '',
        specs: '',
      }));
      loadShopsAndComparison();
      setActiveTab('grid');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Please log in to add products.');
    }
  };

  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        toast.success('Centered search on your current GPS location.');
      },
      () => toast.error('Location permission denied. Using city center instead.')
    );
  };

  const chartData = useMemo(
    () =>
      compareItems.slice(0, 8).map((item) => ({
        label: `${item.name.slice(0, 14)} (${item.shopArea || item.shopName.slice(0, 9)})`,
        Price: item.priceInr,
        MRP: item.mrpInr || item.priceInr,
      })),
    [compareItems]
  );

  const mapMarkers = useMemo(
    () =>
      shops.map((s) => ({
        id: s._id,
        lat: s.location?.coordinates?.[1] ?? 28.6139,
        lng: s.location?.coordinates?.[0] ?? 77.209,
        title: s.name,
        subtitle: `${s.address?.area || s.address?.city} • ${s.distanceKm} km away`,
        meta: `${s.inStockProducts}/${s.totalProducts} items in stock • ★ ${s.rating || '4.5'}`,
      })),
    [shops]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* BigBasket-Style Top Store Header & Instant Search Strip */}
      <div className="animate-fade-up rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-[#16181F] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#689F38] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                <Sparkles className="h-3.5 w-3.5" /> BigBasket-Style Site Mart
              </span>
              <span className="rounded-full bg-[#FFCA20]/25 px-3 py-1 text-[11px] font-extrabold text-[#141414] dark:text-[#FFCA20]">
                {shops.length} Verified Local Stores • Live Stock
              </span>
            </div>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-[#141414] dark:text-white sm:text-3xl">
              Nearby Hardware &amp; Building Material Shop
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              aria-label="Search radius"
              className="rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs font-bold text-[#141414] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              {[5, 10, 20].map((r) => (
                <option key={r} value={r}>
                  Within {r} km
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleUseMyGps}
              className="cc-btn-secondary px-4 py-2 text-xs"
            >
              <MapPin className="h-3.5 w-3.5 text-[#689F38]" />
              Use My GPS
            </button>
          </div>
        </div>

        {/* Prominent Search Bar */}
        <div className="mt-4 grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-9">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-[#689F38]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for Products (UltraTech Cement, Asian Paints, Polycab Wire, CPVC Pipe, Bosch Drill...)"
              className="w-full rounded-2xl border-2 border-neutral-200 bg-neutral-50/60 py-2.5 pl-11 pr-4 text-sm font-medium text-[#141414] placeholder-neutral-400 transition focus:border-[#689F38] focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-[#84C225]"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-neutral-200 bg-neutral-50/70 px-4 py-2.5 text-xs font-extrabold text-[#141414] transition hover:border-[#689F38] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white md:col-span-3">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-4 w-4 accent-[#689F38]"
            />
            Show In Stock Only
          </label>
        </div>
      </div>

      {/* Shimmering BigBasket Smart Deal Banner + Live KPI Strip */}
      {analysis && (
        <div className="bb-shimmer-line animate-fade-up mt-4 overflow-hidden rounded-3xl bg-gradient-to-r from-[#141414] via-[#1F2937] to-[#365314] p-5 text-white shadow-lg">
          <div className="grid items-center gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFCA20] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#141414]">
                <Tag className="h-3 w-3" /> Smart Basket Price Alert
              </span>
              <h2 className="mt-2 font-display text-xl font-extrabold sm:text-2xl">
                Click any product card to check full specs &amp; exact store stock!
              </h2>
              <p className="mt-1 text-xs text-neutral-300">
                Real-time inventory comparison across {shops.length} nearby shops within {radiusKm} km.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:col-span-7">
              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-lime-200">
                  Lowest Price
                </p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-[#A3E635]">
                  {analysis.lowestPriceInr ? `₹${analysis.lowestPriceInr}` : '—'}
                </p>
                <p className="truncate text-[10px] text-neutral-300">
                  {analysis.bestDeal ? analysis.bestDeal.shopName : 'Best offer'}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-300">
                  Average Rate
                </p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-white">
                  {analysis.averagePriceInr ? `₹${analysis.averagePriceInr}` : '—'}
                </p>
                <p className="text-[10px] text-neutral-300">
                  High: {analysis.highestPriceInr ? `₹${analysis.highestPriceInr}` : '—'}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                  Stock Ready
                </p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-emerald-300">
                  {analysis.inStockCount} Items
                </p>
                <p className="text-[10px] text-rose-300">
                  {analysis.outOfStockCount} out of stock
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  Nearby Stores
                </p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-[#FFCA20]">
                  {shops.length} Shops
                </p>
                <p className="text-[10px] text-neutral-300">Instant lookup</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BigBasket "Shop by Category" Tile Bar */}
      <div className="mt-5">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
            Shop by Category
          </h2>
          {category && (
            <button
              type="button"
              onClick={() => setCategory('')}
              className="text-xs font-bold text-[#689F38] hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>
        <div className="flex gap-2.5 overflow-x-auto pb-2">
          {SHOP_CATEGORIES.map((cat) => {
            const active = category === cat.value;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={`group flex min-w-[118px] shrink-0 flex-col items-center rounded-2xl border p-3 text-center transition-all duration-200 hover:-translate-y-1 ${
                  active
                    ? 'border-[#689F38] bg-[#F4FBE8] ring-2 ring-[#689F38]/30 dark:bg-[#689F38]/15'
                    : `${cat.accent} hover:shadow-md`
                }`}
              >
                <ShopProductArtwork
                  category={cat.value || 'HARDWARE'}
                  className="h-12 w-12 rounded-xl"
                />
                <span className="mt-2 text-xs font-bold text-[#141414] dark:text-white">
                  {cat.short}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* View Mode Navigation Pills */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'grid', label: `Shop Catalog (${productGroups.length})`, icon: LayoutGrid },
            { id: 'compare', label: 'Price Analysis & Table', icon: BarChart3 },
            { id: 'shops', label: `Nearby Stores & Map (${shops.length})`, icon: Store },
            { id: 'add', label: 'Add Shop / Product', icon: Plus },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-all duration-200 ${
                  active
                    ? 'bg-[#689F38] text-white shadow-sm'
                    : 'border border-neutral-200 bg-white text-neutral-700 hover:border-[#689F38] dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: BIGBASKET-STYLE PRODUCT CATALOG GRID */}
      {activeTab === 'grid' && (
        <div className="mt-5">
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-80 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900"
                />
              ))}
            </div>
          ) : productGroups.length === 0 ? (
            <div className="cc-card py-16 text-center">
              <Store className="mx-auto h-10 w-10 text-neutral-400" />
              <h3 className="mt-3 font-display text-lg font-bold text-[#141414] dark:text-white">
                No products match your search
              </h3>
              <p className="mt-1 text-sm text-neutral-500">
                Try clearing filters or switching back to All Materials.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {productGroups.map((group, idx) => {
                const {
                  key,
                  primary,
                  offers,
                  totalStockQty,
                  inStockStoreCount,
                  lowestPriceInr,
                  maxSavingsPercent,
                } = group;

                return (
                  <article
                    key={key}
                    style={{ animationDelay: `${Math.min(idx, 7) * 50}ms` }}
                    onClick={() => setSelectedGroupKey(key)}
                    className="bb-product-card group animate-fade-up cursor-pointer"
                  >
                    {/* Top Ribbons: Discount % + Live Stock Badge */}
                    <div className="mb-2 flex items-center justify-between gap-2">
                      {maxSavingsPercent > 0 ? (
                        <span className="rounded-md bg-[#689F38] px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
                          {maxSavingsPercent}% OFF
                        </span>
                      ) : (
                        <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                          {primary.category.replace('_', ' ')}
                        </span>
                      )}

                      {totalStockQty > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          {totalStockQty} in stock
                        </span>
                      ) : (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                          Out of Stock
                        </span>
                      )}
                    </div>

                    {/* Studio Product Artwork + Quick-View Overlay */}
                    <div className="relative">
                      <ShopProductArtwork
                        category={primary.category}
                        imageUrl={primary.imageUrl}
                        name={primary.name}
                        className="h-44 w-full"
                      />
                      <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 backdrop-blur-sm transition-all duration-200 group-hover:opacity-100">
                        <Eye className="h-3 w-3" /> Quick Details
                      </span>
                    </div>

                    {/* Brand & Title */}
                    <div className="mt-3 flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                        {primary.brand || primary.shopName}
                      </p>
                      <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-extrabold leading-snug text-[#141414] transition-colors group-hover:text-[#689F38] dark:text-white">
                        {primary.name}
                      </h3>
                      <p className="mt-1 line-clamp-1 text-xs text-neutral-500">
                        {primary.specs || `Standard pack`}
                      </p>

                      {/* BigBasket Pack Size & Store Count Pill */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-neutral-200/80 bg-neutral-50/80 px-2.5 py-1.5 text-[11px] dark:border-neutral-800 dark:bg-neutral-900">
                        <span className="font-bold capitalize text-neutral-700 dark:text-neutral-200">
                          1 {primary.unit.replace('_', ' ')}
                        </span>
                        <span className="font-semibold text-[#689F38]">
                          {inStockStoreCount > 0
                            ? `At ${inStockStoreCount} shop(s)`
                            : `At ${offers.length} shop(s)`}
                        </span>
                      </div>
                    </div>

                    {/* Price & Full Details CTA */}
                    <div className="mt-3 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-xl font-extrabold text-[#141414] dark:text-white">
                            ₹{lowestPriceInr}
                          </span>
                          {primary.mrpInr > lowestPriceInr && (
                            <span className="text-xs text-neutral-400 line-through">
                              ₹{primary.mrpInr}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-neutral-500">
                          {primary.distanceKm} km away
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedGroupKey(key);
                        }}
                        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#689F38] bg-white py-2 text-xs font-extrabold text-[#689F38] transition-all duration-200 group-hover:bg-[#689F38] group-hover:text-white dark:bg-neutral-900 dark:text-[#A3E635] dark:group-hover:bg-[#689F38] dark:group-hover:text-white"
                      >
                        Check Stores &amp; Stock
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PRICE COMPARISON CHART & ANALYTICS TABLE */}
      {activeTab === 'compare' && (
        <div className="mt-5 space-y-5 animate-fade-up">
          {chartData.length > 0 && (
            <div className="cc-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#141414] dark:text-white">
                  <TrendingDown className="h-5 w-5 text-[#689F38]" />
                  Price vs MRP Comparison Across Nearby Stores (INR)
                </h2>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 5, right: 16, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} angle={-10} textAnchor="end" />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="Price" fill="#689F38" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="MRP" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="cc-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-bold uppercase text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
                  <tr>
                    <th className="px-4 py-3">Product &amp; Specs</th>
                    <th className="px-4 py-3">Shop &amp; Distance</th>
                    <th className="px-4 py-3">Price / MRP</th>
                    <th className="px-4 py-3">Stock Available</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                        Comparing nearby prices...
                      </td>
                    </tr>
                  ) : compareItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                        No products match your filters.
                      </td>
                    </tr>
                  ) : (
                    compareItems.map((item) => {
                      const isBest =
                        analysis?.bestDeal &&
                        analysis.bestDeal.productName === item.name &&
                        analysis.bestDeal.shopName === item.shopName;
                      return (
                        <tr
                          key={item._id}
                          onClick={() => openProductByName(item.name)}
                          className="cursor-pointer transition hover:bg-[#F4FBE8]/60 dark:hover:bg-neutral-900/50"
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#141414] dark:text-white">
                                {item.name}
                              </span>
                              {isBest && (
                                <span className="rounded-full bg-[#FFCA20] px-2 py-0.5 text-[10px] font-extrabold text-[#141414]">
                                  BEST DEAL
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-neutral-500">
                              {item.brand ? `${item.brand} • ` : ''}
                              {item.specs || 'Standard specification'} • per {item.unit.replace('_', ' ')}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-semibold text-[#141414] dark:text-white">
                              {item.shopName}
                            </span>
                            <p className="text-xs text-neutral-500">
                              {item.shopArea} • {item.distanceKm} km away • {item.isOpenNow ? 'Open' : 'Closed'}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-display text-base font-extrabold text-[#141414] dark:text-white">
                              ₹{item.priceInr}
                            </div>
                            {item.mrpInr > item.priceInr && (
                              <div className="text-xs text-emerald-600 dark:text-emerald-400">
                                <span className="mr-1 text-neutral-400 line-through">₹{item.mrpInr}</span>
                                Save {item.savingsPercent}%
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {item.inStock ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                <PackageCheck className="h-3.5 w-3.5" />
                                {item.stockQty} in stock
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                <PackageX className="h-3.5 w-3.5" />
                                Out of Stock
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openProductByName(item.name);
                              }}
                              className="rounded-full border border-[#689F38] px-3 py-1 text-xs font-bold text-[#689F38] hover:bg-[#689F38] hover:text-white"
                            >
                              Full Details
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: NEARBY STORES & RADAR MAP */}
      {activeTab === 'shops' && (
        <div className="mt-5 grid gap-5 animate-fade-up lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <NearbyRadarMap
              centerLat={lat}
              centerLng={lng}
              radiusKm={radiusKm}
              markers={mapMarkers}
              height="340px"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {shops.map((shop) => (
                <button
                  key={shop._id}
                  type="button"
                  onClick={() => handleOpenShopCatalog(shop._id)}
                  className={`cc-card p-4 text-left transition hover:-translate-y-0.5 hover:border-[#689F38] ${
                    selectedShop?._id === shop._id ? 'ring-2 ring-[#689F38]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#141414] dark:text-white">
                      {shop.name}
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFCA20]/20 px-2 py-0.5 text-xs font-bold text-[#141414] dark:text-[#FFCA20]">
                      <Star className="h-3 w-3 fill-current" />
                      {shop.rating?.toFixed(1) || '4.5'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    {shop.address?.line1}, {shop.address?.area} • {shop.distanceKm} km
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#689F38]">
                      {shop.inStockProducts}/{shop.totalProducts} in stock
                    </span>
                    <span className="text-neutral-500">{shop.openingHours}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="cc-card p-5 lg:col-span-5">
            {!selectedShop ? (
              <div className="py-16 text-center">
                <Store className="mx-auto h-10 w-10 text-[#689F38]" />
                <h3 className="mt-3 font-display text-lg font-bold text-[#141414] dark:text-white">
                  Select a Nearby Shop
                </h3>
                <p className="mt-1 text-sm text-neutral-500">
                  Click any store card to inspect full product stock, prices, and store contact details.
                </p>
              </div>
            ) : (
              <div>
                <div className="border-b border-neutral-200 pb-4 dark:border-neutral-800">
                  <span className="cc-pill">{selectedShop.category}</span>
                  <h3 className="mt-2 font-display text-xl font-extrabold text-[#141414] dark:text-white">
                    {selectedShop.name}
                  </h3>
                  <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                    {selectedShop.address?.line1}, {selectedShop.address?.area}, {selectedShop.address?.city}
                  </p>
                  {selectedShop.phone && (
                    <a
                      href={`tel:${selectedShop.phone}`}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#689F38] hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {selectedShop.phone}
                    </a>
                  )}
                </div>

                <div className="mt-4 space-y-2.5">
                  {selectedShopProducts.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => openProductByName(p.name)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3 text-left transition hover:border-[#689F38] hover:bg-[#F4FBE8]/50 dark:border-neutral-800 dark:hover:bg-neutral-900"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#141414] dark:text-white">{p.name}</p>
                        <p className="text-xs text-neutral-500">
                          {p.brand} • {p.specs || p.unit}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-sm font-extrabold text-[#141414] dark:text-white">
                          ₹{p.priceInr}/{p.unit.replace('_', ' ')}
                        </p>
                        <span
                          className={`text-[11px] font-bold ${
                            p.inStock ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {p.inStock ? `${p.stockQty} in stock` : 'Out of Stock'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: REGISTER SHOP / ADD PRODUCT */}
      {activeTab === 'add' && (
        <div className="mt-5 grid gap-6 animate-fade-up lg:grid-cols-2">
          <form onSubmit={handleCreateShop} className="cc-card space-y-4 p-5">
            <h2 className="font-display text-lg font-bold text-[#141414] dark:text-white">
              Register a Nearby Material Shop
            </h2>
            {!isAuthenticated && (
              <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                Sign in with your account to add a store or update product inventory.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={newShop.name}
                onChange={(e) => setNewShop((s) => ({ ...s, name: e.target.value }))}
                placeholder="Shop Name"
                className="cc-input text-sm"
              />
              <select
                value={newShop.category}
                onChange={(e) => setNewShop((s) => ({ ...s, category: e.target.value }))}
                className="cc-input text-sm"
              >
                {SHOP_CATEGORIES.filter((c) => c.value).map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                required
                value={newShop.line1}
                onChange={(e) => setNewShop((s) => ({ ...s, line1: e.target.value }))}
                placeholder="Street Address"
                className="cc-input text-sm"
              />
              <input
                required
                value={newShop.area}
                onChange={(e) => setNewShop((s) => ({ ...s, area: e.target.value }))}
                placeholder="Locality / Chowk"
                className="cc-input text-sm"
              />
              <input
                value={newShop.city}
                onChange={(e) => setNewShop((s) => ({ ...s, city: e.target.value }))}
                placeholder="City"
                className="cc-input text-sm"
              />
              <input
                value={newShop.phone}
                onChange={(e) => setNewShop((s) => ({ ...s, phone: e.target.value }))}
                placeholder="Phone (+91...)"
                className="cc-input text-sm"
              />
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                Pin Shop Location on Map
              </p>
              <LocationMapPicker
                lat={newShop.lat}
                lng={newShop.lng}
                onChange={({ lat: nLat, lng: nLng }) =>
                  setNewShop((s) => ({ ...s, lat: nLat, lng: nLng }))
                }
                height="200px"
              />
            </div>

            <button
              type="submit"
              disabled={!isAuthenticated}
              className="cc-btn-primary w-full py-2.5 text-sm disabled:opacity-50"
            >
              Register Shop
            </button>
          </form>

          <form onSubmit={handleAddProduct} className="cc-card space-y-4 p-5">
            <h2 className="font-display text-lg font-bold text-[#141414] dark:text-white">
              Add Material / Product Price &amp; Stock
            </h2>
            <select
              required
              value={newProduct.shopId}
              onChange={(e) => setNewProduct((p) => ({ ...p, shopId: e.target.value }))}
              className="cc-input text-sm"
            >
              <option value="">Select Shop</option>
              {shops.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.address?.area})
                </option>
              ))}
            </select>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={newProduct.name}
                onChange={(e) => setNewProduct((p) => ({ ...p, name: e.target.value }))}
                placeholder="Product Name (e.g., OPC 43 Cement)"
                className="cc-input text-sm"
              />
              <input
                value={newProduct.brand}
                onChange={(e) => setNewProduct((p) => ({ ...p, brand: e.target.value }))}
                placeholder="Brand (e.g., UltraTech)"
                className="cc-input text-sm"
              />
              <input
                required
                type="number"
                min="1"
                value={newProduct.priceInr}
                onChange={(e) => setNewProduct((p) => ({ ...p, priceInr: e.target.value }))}
                placeholder="Selling Price (INR)"
                className="cc-input text-sm"
              />
              <input
                type="number"
                min="1"
                value={newProduct.mrpInr}
                onChange={(e) => setNewProduct((p) => ({ ...p, mrpInr: e.target.value }))}
                placeholder="MRP (INR)"
                className="cc-input text-sm"
              />
              <select
                value={newProduct.unit}
                onChange={(e) => setNewProduct((p) => ({ ...p, unit: e.target.value }))}
                className="cc-input text-sm"
              >
                {['piece', 'bag', 'kg', 'litre', 'box', 'sq_ft', 'day_rent'].map((u) => (
                  <option key={u} value={u}>
                    per {u.replace('_', ' ')}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                value={newProduct.stockQty}
                onChange={(e) => setNewProduct((p) => ({ ...p, stockQty: e.target.value }))}
                placeholder="Stock Quantity"
                className="cc-input text-sm"
              />
            </div>

            <input
              value={newProduct.specs}
              onChange={(e) => setNewProduct((p) => ({ ...p, specs: e.target.value }))}
              placeholder="Technical details / specs (e.g., 50 kg weatherproof bag)"
              className="cc-input text-sm"
            />

            <label className="flex items-center gap-2 text-sm font-semibold text-[#141414] dark:text-white">
              <input
                type="checkbox"
                checked={newProduct.inStock}
                onChange={(e) => setNewProduct((p) => ({ ...p, inStock: e.target.checked }))}
                className="h-4 w-4 accent-[#689F38]"
              />
              <CheckCircle2 className="h-4 w-4 text-[#689F38]" />
              Currently Available In Stock
            </label>

            <button
              type="submit"
              disabled={!isAuthenticated}
              className="cc-btn-primary w-full py-2.5 text-sm disabled:opacity-50"
            >
              Add Product to Catalog
            </button>
          </form>
        </div>
      )}

      {/* Interactive Full Product Detail & Store Stock Availability Modal */}
      {activeGroup && (
        <ProductDetailModal
          group={activeGroup}
          centerLat={lat}
          centerLng={lng}
          radiusKm={radiusKm}
          isAuthenticated={isAuthenticated}
          onToggleStock={handleToggleStock}
          onOpenShopCatalog={handleOpenShopCatalog}
          onClose={() => setSelectedGroupKey(null)}
        />
      )}
    </div>
  );
};
