import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Layers,
  Map as MapIcon,
  MapPin,
  PackageCheck,
  PackageX,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Tag,
  TrendingDown,
  X,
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
import { NearbyRadarMap } from './NearbyRadarMap';
import { ShopProductArtwork } from './ShopProductArtwork';

export const ProductDetailModal = ({
  group,
  centerLat,
  centerLng,
  radiusKm,
  isAuthenticated,
  onToggleStock,
  onOpenShopCatalog,
  onClose,
}) => {
  const [showMap, setShowMap] = useState(false);
  const [focusedShopId, setFocusedShopId] = useState(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!group) return null;

  const {
    primary,
    offers,
    totalStockQty,
    inStockStoreCount,
    lowestPriceInr,
    highestPriceInr,
    averagePriceInr,
    maxSavingsPercent,
  } = group;

  const maxOfferQty = Math.max(1, ...offers.map((o) => Number(o.stockQty || 0)));

  const priceChartData = offers.map((o) => ({
    store: (o.shopArea || o.shopName || 'Store').slice(0, 16),
    Price: o.priceInr,
    MRP: o.mrpInr || o.priceInr,
  }));

  const focusedOffer = focusedShopId
    ? offers.find((o) => String(o.shop) === String(focusedShopId))
    : null;

  const mapCenterLat = focusedOffer?.shopCoordinates?.[1] ?? offers[0]?.shopCoordinates?.[1] ?? centerLat;
  const mapCenterLng = focusedOffer?.shopCoordinates?.[0] ?? offers[0]?.shopCoordinates?.[0] ?? centerLng;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${primary.name} full details and availability`}
    >
      <div
        className="animate-modal-in relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-[#141414]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Sticky Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/90 px-5 py-3.5 dark:border-neutral-800 dark:bg-neutral-900/80">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#689F38] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
              {primary.category.replace('_', ' ')}
            </span>
            {primary.brand && (
              <span className="rounded-full bg-neutral-200/80 px-2.5 py-0.5 text-xs font-bold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                {primary.brand}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified Local Inventory
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-5 sm:p-6 lg:grid-cols-12">
          {/* Left Column: Image, Full Product Details & Price Analytics */}
          <div className="space-y-4 lg:col-span-5">
            <div className="group relative overflow-hidden rounded-2xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
              {maxSavingsPercent > 0 && (
                <span className="absolute left-4 top-4 z-10 rounded-lg bg-[#689F38] px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
                  {maxSavingsPercent}% OFF
                </span>
              )}
              <ShopProductArtwork
                category={primary.category}
                imageUrl={primary.imageUrl}
                name={primary.name}
                className="h-60 w-full"
              />
            </div>

            {/* Pricing & Stock Summary Box */}
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 dark:border-neutral-800 dark:bg-neutral-900/50">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Best Nearby Price
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-extrabold text-[#141414] dark:text-white">
                      ₹{lowestPriceInr}
                    </span>
                    <span className="text-xs font-semibold text-neutral-500">
                      / {primary.unit.replace('_', ' ')}
                    </span>
                    {primary.mrpInr > lowestPriceInr && (
                      <span className="text-sm text-neutral-400 line-through">₹{primary.mrpInr}</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold text-neutral-500">Total Stock Nearby</p>
                  <p
                    className={`font-display text-lg font-extrabold ${
                      totalStockQty > 0 ? 'text-[#689F38]' : 'text-rose-600'
                    }`}
                  >
                    {totalStockQty} {primary.unit.replace('_', ' ')}(s)
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-neutral-200 pt-3 text-center text-xs dark:border-neutral-800">
                <div>
                  <span className="block text-neutral-500">Lowest</span>
                  <strong className="text-emerald-600 dark:text-emerald-400">₹{lowestPriceInr}</strong>
                </div>
                <div>
                  <span className="block text-neutral-500">Average</span>
                  <strong className="text-[#141414] dark:text-white">₹{averagePriceInr}</strong>
                </div>
                <div>
                  <span className="block text-neutral-500">Highest</span>
                  <strong className="text-[#141414] dark:text-white">₹{highestPriceInr}</strong>
                </div>
              </div>
            </div>

            {/* Full Technical Specs */}
            <div className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#141414] dark:text-white">
                <Layers className="h-4 w-4 text-[#689F38]" />
                Product Specifications &amp; Details
              </h3>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between gap-2 border-b border-neutral-100 pb-1.5 dark:border-neutral-800">
                  <dt className="text-neutral-500">Brand</dt>
                  <dd className="font-bold text-[#141414] dark:text-white">
                    {primary.brand || 'Standard Grade'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-neutral-100 pb-1.5 dark:border-neutral-800">
                  <dt className="text-neutral-500">Pack / Billing Unit</dt>
                  <dd className="font-bold capitalize text-[#141414] dark:text-white">
                    per {primary.unit.replace('_', ' ')}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-neutral-100 pb-1.5 dark:border-neutral-800">
                  <dt className="text-neutral-500">Category</dt>
                  <dd className="font-bold text-[#141414] dark:text-white">
                    {primary.category.replace('_', ' ')}
                  </dd>
                </div>
                <div className="pt-1">
                  <dt className="text-neutral-500">Key Specs &amp; Usage</dt>
                  <dd className="mt-1 font-medium leading-relaxed text-neutral-800 dark:text-neutral-200">
                    {primary.specs ||
                      'Genuine contractor-grade building material sourced from verified local dealers.'}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Mini Store Price Comparison Chart */}
            {priceChartData.length > 0 && (
              <div className="rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
                <h4 className="mb-2 flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                  <TrendingDown className="h-4 w-4 text-[#689F38]" />
                  Price Comparison By Store
                </h4>
                <div className="h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={priceChartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="store" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="Price" fill="#689F38" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="MRP" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Full Store Availability & Live Stock Breakdown */}
          <div className="flex flex-col lg:col-span-7">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#141414] dark:text-white sm:text-2xl">
                {primary.name}
              </h2>
              <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                Live price and exact stock availability across nearby verified stores within{' '}
                <strong>{radiusKm} km</strong>.
              </p>
            </div>

            {/* Summary Strip + Map Toggle */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#84C225]/40 bg-[#F4FBE8] px-4 py-3 dark:border-[#689F38]/40 dark:bg-[#689F38]/10">
              <div className="flex items-center gap-2 text-xs font-bold text-[#3F6212] dark:text-[#A3E635]">
                <span className="animate-badge-pulse h-2.5 w-2.5 rounded-full bg-[#689F38]" />
                <span>
                  In stock at <strong>{inStockStoreCount}</strong> of{' '}
                  <strong>{offers.length}</strong> nearby store(s) • Total{' '}
                  <strong>{totalStockQty}</strong> {primary.unit.replace('_', ' ')}(s) ready
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#141414] shadow-sm transition hover:bg-[#FFCA20] dark:bg-neutral-800 dark:text-white"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#689F38]" />
                {showMap ? 'Hide Store Map' : 'Show Where Available on Map'}
              </button>
            </div>

            {showMap && (
              <div className="animate-fade-up mt-3">
                <NearbyRadarMap
                  centerLat={mapCenterLat}
                  centerLng={mapCenterLng}
                  radiusKm={radiusKm}
                  markers={offers.map((o) => ({
                    id: `${o._id}-map`,
                    lat: o.shopCoordinates?.[1] ?? centerLat,
                    lng: o.shopCoordinates?.[0] ?? centerLng,
                    title: o.shopName,
                    subtitle: `${o.shopAddress?.area || o.shopArea} • ₹${o.priceInr}/${o.unit.replace('_', ' ')}`,
                    meta: o.inStock ? `${o.stockQty} in stock` : 'Out of Stock',
                  }))}
                  height="220px"
                />
              </div>
            )}

            {/* List of Every Nearby Store Carrying This Product */}
            <div className="mt-4 space-y-3">
              {offers.map((offer, idx) => {
                const isBest =
                  offer.inStock && Number(offer.priceInr) === Number(lowestPriceInr);
                const stockPercent = offer.inStock
                  ? Math.min(100, Math.max(8, Math.round((offer.stockQty / maxOfferQty) * 100)))
                  : 0;
                const fullAddress = [
                  offer.shopAddress?.line1,
                  offer.shopAddress?.area || offer.shopArea,
                  offer.shopAddress?.city,
                  offer.shopAddress?.pincode,
                ]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <div
                    key={offer._id}
                    style={{ animationDelay: `${idx * 60}ms` }}
                    className={`animate-fade-up rounded-2xl border p-4 transition-all duration-200 ${
                      isBest
                        ? 'border-[#84C225] bg-[#FAFEF3] shadow-sm dark:border-[#689F38] dark:bg-[#689F38]/10'
                        : 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Store className="h-4 w-4 shrink-0 text-[#689F38]" />
                          <button
                            type="button"
                            onClick={() => {
                              onOpenShopCatalog?.(offer.shop);
                              onClose();
                            }}
                            className="font-display text-base font-extrabold text-[#141414] hover:text-[#689F38] hover:underline dark:text-white"
                          >
                            {offer.shopName}
                          </button>
                          {isBest && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#689F38] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                              <Sparkles className="h-3 w-3" /> Best Price
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              offer.isOpenNow
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                            }`}
                          >
                            {offer.isOpenNow ? 'Open Now' : 'Closed'}
                          </span>
                        </div>

                        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#CA8A04]" />
                          <span>
                            {fullAddress || offer.shopArea || 'Verified Local Store'} •{' '}
                            <strong className="text-[#141414] dark:text-white">
                              {offer.distanceKm} km away
                            </strong>
                          </span>
                        </p>

                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-neutral-500">
                          {offer.shopOpeningHours && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {offer.shopOpeningHours}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                            <Star className="h-3 w-3 fill-current" />
                            {Number(offer.shopRating || 4.5).toFixed(1)} Store Rating
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="font-display text-2xl font-extrabold text-[#141414] dark:text-white">
                          ₹{offer.priceInr}
                        </p>
                        {offer.mrpInr > offer.priceInr && (
                          <p className="text-xs text-emerald-600 dark:text-emerald-400">
                            <span className="mr-1 text-neutral-400 line-through">₹{offer.mrpInr}</span>
                            Save {offer.savingsPercent}%
                          </p>
                        )}
                        <p className="text-[11px] text-neutral-500">
                          per {offer.unit.replace('_', ' ')}
                        </p>
                      </div>
                    </div>

                    {/* Stock Count & Progress Bar */}
                    <div className="mt-3 rounded-xl border border-neutral-200/80 bg-white/90 p-3 dark:border-neutral-800 dark:bg-neutral-950/60">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        {offer.inStock ? (
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-400">
                            <PackageCheck className="h-4 w-4" />
                            {offer.stockQty <= 10
                              ? `Hurry! Only ${offer.stockQty} ${offer.unit.replace('_', ' ')}(s) left in stock`
                              : `${offer.stockQty} ${offer.unit.replace('_', ' ')}(s) available in stock`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-rose-600 dark:text-rose-400">
                            <PackageX className="h-4 w-4" />
                            Currently Out of Stock (0 available)
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500">
                          <Tag className="h-3 w-3" />
                          {offer.specs || offer.brand || 'In-store pickup'}
                        </span>
                      </div>

                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ease-out ${
                            offer.inStock
                              ? offer.stockQty <= 10
                                ? 'bg-amber-500'
                                : 'bg-[#689F38]'
                              : 'bg-rose-400'
                          }`}
                          style={{ width: `${stockPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* Store Actions */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2">
                        {offer.shopPhone && (
                          <a
                            href={`tel:${offer.shopPhone}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-bold text-[#141414] transition hover:border-[#689F38] hover:text-[#689F38] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                          >
                            <Phone className="h-3.5 w-3.5 text-[#689F38]" />
                            Call Shop
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setFocusedShopId(offer.shop);
                            setShowMap(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-bold text-[#141414] transition hover:border-[#FFCA20] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                        >
                          <MapPin className="h-3.5 w-3.5 text-[#CA8A04]" />
                          Locate on Map
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onOpenShopCatalog?.(offer.shop);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-bold text-[#141414] transition hover:border-[#689F38] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                        >
                          <Store className="h-3.5 w-3.5" />
                          View All Store Items
                        </button>
                      </div>

                      {isAuthenticated && (
                        <button
                          type="button"
                          onClick={() => onToggleStock?.(offer.shop, offer)}
                          className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-bold text-neutral-700 transition hover:bg-[#FFCA20] hover:text-[#141414] dark:bg-neutral-800 dark:text-neutral-200"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {offer.inStock ? 'Mark Out of Stock' : 'Restock (+10)'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
