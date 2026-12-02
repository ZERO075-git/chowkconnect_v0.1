import { env } from '../config/env.js';
import { ROLES } from '../constants/enums.js';
import { Shop } from '../models/Shop.js';
import { ShopProduct } from '../models/ShopProduct.js';
import { ApiError } from '../utils/ApiError.js';

let seededOnce = false;
let seedInFlight = null;

export const seedDemoShopsIfEmpty = async () => {
  if (env.isTest || seededOnce) return;
  if (seedInFlight) return seedInFlight;

  seedInFlight = (async () => {
    // Deduplicate any accidental duplicate demo shops from concurrent boot requests
    const allShops = await Shop.find({}).select('_id name').lean();
    if (allShops.length > 0) {
      const seenNames = new Set();
      const duplicateIds = [];
      for (const s of allShops) {
        if (seenNames.has(s.name)) duplicateIds.push(s._id);
        else seenNames.add(s.name);
      }
      if (duplicateIds.length > 0) {
        await Promise.all([
          ShopProduct.deleteMany({ shop: { $in: duplicateIds } }),
          Shop.deleteMany({ _id: { $in: duplicateIds } }),
        ]);
      }
      seededOnce = true;
      return;
    }

  const demoShops = await Shop.insertMany([
    {
      name: 'Bharat Cement & Steel Depot',
      category: 'CEMENT_STEEL',
      description: 'Wholesale & retail cement, TMT bars, and structural aggregates.',
      phone: '+919810011223',
      location: { type: 'Point', coordinates: [77.212, 28.618] },
      address: { line1: 'Plot 14, Main Chowk Road', area: 'Karol Bagh', city: 'New Delhi', pincode: '110005' },
      openingHours: '07:30 AM – 08:30 PM',
      isOpenNow: true,
      rating: 4.7,
    },
    {
      name: 'Shree Ganesh Hardware & Paints',
      category: 'PAINT',
      description: 'Authorized dealer for interior/exterior paints, putty, brushes & waterproofing.',
      phone: '+919810044556',
      location: { type: 'Point', coordinates: [77.224, 28.625] },
      address: { line1: 'Shop 8, Market Lane', area: 'Connaught Place', city: 'New Delhi', pincode: '110001' },
      openingHours: '09:00 AM – 09:00 PM',
      isOpenNow: true,
      rating: 4.6,
    },
    {
      name: 'Metro Electrical & Plumbing Hub',
      category: 'ELECTRICAL',
      description: 'FR copper wires, MCBs, CPVC pipes, brass valves, and sanitary fittings.',
      phone: '+919810077889',
      location: { type: 'Point', coordinates: [77.198, 28.611] },
      address: { line1: '42 Industrial Estate', area: 'Patel Nagar', city: 'New Delhi', pincode: '110008' },
      openingHours: '08:30 AM – 08:00 PM',
      isOpenNow: true,
      rating: 4.8,
    },
    {
      name: 'Kisan Plumbing & Sanitary Mart',
      category: 'PLUMBING',
      description: 'CPVC/UPVC pipes, overhead tanks, faucets, and instant water heaters.',
      phone: '+919810099001',
      location: { type: 'Point', coordinates: [77.235, 28.604] },
      address: { line1: '19 Ring Road Market', area: 'Lajpat Nagar', city: 'New Delhi', pincode: '110024' },
      openingHours: '09:00 AM – 08:30 PM',
      isOpenNow: true,
      rating: 4.4,
    },
    {
      name: 'Kaarigar Power Tools & Rentals',
      category: 'TOOLS_RENTAL',
      description: 'Hammer drills, tile cutters, marble grinders, and scaffolding rentals & sales.',
      phone: '+919810055443',
      location: { type: 'Point', coordinates: [77.205, 28.632] },
      address: { line1: '102 Tool Chowk', area: 'Paharganj', city: 'New Delhi', pincode: '110055' },
      openingHours: '08:00 AM – 07:30 PM',
      isOpenNow: false,
      rating: 4.5,
    },
  ]);

  const [cementShop, paintShop, elecShop, plumbShop, toolShop] = demoShops;

  await ShopProduct.insertMany([
    { shop: cementShop._id, name: 'UltraTech OPC 53 Grade Cement (50kg)', brand: 'UltraTech', category: 'CEMENT_STEEL', unit: 'bag', priceInr: 395, mrpInr: 440, inStock: true, stockQty: 140, specs: '50 kg bag • High early strength' },
    { shop: cementShop._id, name: 'ACC Suraksha Power Cement (50kg)', brand: 'ACC', category: 'CEMENT_STEEL', unit: 'bag', priceInr: 382, mrpInr: 425, inStock: true, stockQty: 95, specs: '50 kg bag • Moisture resistant' },
    { shop: cementShop._id, name: 'Tata Tiscon 550D TMT Bar (12mm)', brand: 'Tata Steel', category: 'CEMENT_STEEL', unit: 'piece', priceInr: 685, mrpInr: 740, inStock: true, stockQty: 210, specs: '12m standard length • Fe 550D' },
    { shop: paintShop._id, name: 'UltraTech OPC 53 Grade Cement (50kg)', brand: 'UltraTech', category: 'CEMENT_STEEL', unit: 'bag', priceInr: 410, mrpInr: 440, inStock: true, stockQty: 30, specs: '50 kg bag • Retail counter stock' },
    { shop: paintShop._id, name: 'Asian Paints Tractor Emulsion (20L)', brand: 'Asian Paints', category: 'PAINT', unit: 'litre', priceInr: 2850, mrpInr: 3350, inStock: true, stockQty: 18, specs: '20L bucket • Smooth matte white' },
    { shop: paintShop._id, name: 'Birla White WallCare Putty (40kg)', brand: 'Birla White', category: 'PAINT', unit: 'bag', priceInr: 760, mrpInr: 890, inStock: true, stockQty: 45, specs: '40 kg bag • Water-resistant base' },
    { shop: paintShop._id, name: 'Dr. Fixit Pidiproof LW+ (5L)', brand: 'Dr. Fixit', category: 'PAINT', unit: 'litre', priceInr: 745, mrpInr: 860, inStock: false, stockQty: 0, specs: '5L pack • Integral waterproofing' },
    { shop: elecShop._id, name: 'Polycab FR Copper Wire 2.5 sq mm (90m)', brand: 'Polycab', category: 'ELECTRICAL', unit: 'box', priceInr: 2190, mrpInr: 2650, inStock: true, stockQty: 34, specs: '90m coil • Flame retardant copper' },
    { shop: elecShop._id, name: 'Havells 32A Double Pole MCB', brand: 'Havells', category: 'ELECTRICAL', unit: 'piece', priceInr: 340, mrpInr: 420, inStock: true, stockQty: 50, specs: '240V AC • C-Curve protection' },
    { shop: elecShop._id, name: 'Astral CPVC Pipe 1-inch (3m)', brand: 'Astral', category: 'PLUMBING', unit: 'piece', priceInr: 365, mrpInr: 410, inStock: true, stockQty: 80, specs: 'SDR 11 hot & cold water' },
    { shop: plumbShop._id, name: 'Astral CPVC Pipe 1-inch (3m)', brand: 'Astral', category: 'PLUMBING', unit: 'piece', priceInr: 348, mrpInr: 410, inStock: true, stockQty: 120, specs: 'SDR 11 • Contractor pack rate' },
    { shop: plumbShop._id, name: 'Jaquar Brass Angle Cock Valve', brand: 'Jaquar', category: 'PLUMBING', unit: 'piece', priceInr: 520, mrpInr: 625, inStock: true, stockQty: 26, specs: 'Chrome plated heavy brass' },
    { shop: plumbShop._id, name: 'Polycab FR Copper Wire 2.5 sq mm (90m)', brand: 'Polycab', category: 'ELECTRICAL', unit: 'box', priceInr: 2295, mrpInr: 2650, inStock: false, stockQty: 0, specs: 'Currently out of stock' },
    { shop: toolShop._id, name: 'Bosch Rotary Hammer Drill Rental', brand: 'Bosch', category: 'TOOLS_RENTAL', unit: 'day_rent', priceInr: 350, mrpInr: 500, inStock: true, stockQty: 6, specs: '800W SDS-Plus • Includes 3 bits' },
    { shop: toolShop._id, name: 'Makita Tile & Marble Cutter 4-inch', brand: 'Makita', category: 'TOOLS_RENTAL', unit: 'day_rent', priceInr: 280, mrpInr: 400, inStock: true, stockQty: 8, specs: '1200W • Wet/dry blade support' },
  ]);

  seededOnce = true;
  })().finally(() => {
    seedInFlight = null;
  });

  return seedInFlight;
};

export const listNearbyShops = async ({
  lat = 28.6139,
  lng = 77.209,
  radiusKm = 10,
  category,
  search,
  page = 1,
  limit = 20,
}) => {
  await seedDemoShopsIfEmpty();

  const matchQuery = {};
  if (category) matchQuery.category = category;
  if (search) {
    matchQuery.$or = [
      { name: { $regex: search, $options: 'i' } },
      { 'address.area': { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [agg] = await Shop.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        distanceField: 'distanceMeters',
        maxDistance: Number(radiusKm) * 1000,
        spherical: true,
        query: matchQuery,
      },
    },
    { $sort: { distanceMeters: 1, rating: -1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: Number(limit) }],
        totalCount: [{ $count: 'count' }],
      },
    },
  ]);

  const items = agg?.items || [];
  const total = agg?.totalCount?.[0]?.count || 0;

  const shopIds = items.map((s) => s._id);
  const productCounts = await ShopProduct.aggregate([
    { $match: { shop: { $in: shopIds } } },
    {
      $group: {
        _id: '$shop',
        totalProducts: { $sum: 1 },
        inStockProducts: { $sum: { $cond: ['$inStock', 1, 0] } },
      },
    },
  ]);

  const countMap = new Map(productCounts.map((c) => [c._id.toString(), c]));

  return {
    shops: items.map((s) => {
      const counts = countMap.get(s._id.toString()) || { totalProducts: 0, inStockProducts: 0 };
      return {
        ...s,
        distanceKm: Math.round((s.distanceMeters / 1000) * 10) / 10,
        totalProducts: counts.totalProducts,
        inStockProducts: counts.inStockProducts,
      };
    }),
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getShopWithCatalog = async (shopId) => {
  const shop = await Shop.findById(shopId).lean();
  if (!shop) throw ApiError.notFound('Shop not found', 'SHOP_NOT_FOUND');

  const products = await ShopProduct.find({ shop: shop._id })
    .sort({ inStock: -1, priceInr: 1 })
    .lean();

  return { shop, products };
};

export const compareNearbyShopProducts = async ({
  query = '',
  category,
  lat = 28.6139,
  lng = 77.209,
  radiusKm = 20,
  inStockOnly,
}) => {
  await seedDemoShopsIfEmpty();

  const nearbyShops = await Shop.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        distanceField: 'distanceMeters',
        maxDistance: Number(radiusKm) * 1000,
        spherical: true,
      },
    },
    { $limit: 100 },
  ]);

  const shopMap = new Map(
    nearbyShops.map((s) => [
      s._id.toString(),
      {
        ...s,
        distanceKm: Math.round((s.distanceMeters / 1000) * 10) / 10,
      },
    ])
  );

  const productFilter = {
    shop: { $in: nearbyShops.map((s) => s._id) },
  };
  if (category) productFilter.category = category;
  if (inStockOnly === 'true') productFilter.inStock = true;
  if (query) {
    productFilter.$or = [
      { name: { $regex: query, $options: 'i' } },
      { brand: { $regex: query, $options: 'i' } },
      { specs: { $regex: query, $options: 'i' } },
    ];
  }

  const rawProducts = await ShopProduct.find(productFilter).sort({ inStock: -1, priceInr: 1 }).lean();

  const items = rawProducts.map((p) => {
    const shop = shopMap.get(p.shop.toString());
    const savingsPercent =
      p.mrpInr && p.mrpInr > p.priceInr
        ? Math.round(((p.mrpInr - p.priceInr) / p.mrpInr) * 100)
        : 0;
    return {
      ...p,
      savingsPercent,
      shopName: shop?.name || 'Shop',
      shopArea: shop?.address?.area || '',
      shopAddress: shop?.address || {},
      shopPhone: shop?.phone || '',
      shopOpeningHours: shop?.openingHours || '',
      shopRating: shop?.rating ?? 4.5,
      shopCoordinates: shop?.location?.coordinates || [77.209, 28.6139],
      isOpenNow: shop?.isOpenNow ?? true,
      distanceKm: shop?.distanceKm ?? 0,
    };
  });

  const inStockItems = items.filter((i) => i.inStock);
  const pricePool = inStockItems.length > 0 ? inStockItems : items;
  const prices = pricePool.map((i) => i.priceInr);
  const lowestPriceInr = prices.length ? Math.min(...prices) : 0;
  const highestPriceInr = prices.length ? Math.max(...prices) : 0;
  const averagePriceInr = prices.length
    ? Math.round(prices.reduce((sum, v) => sum + v, 0) / prices.length)
    : 0;
  const bestDeal = pricePool.find((i) => i.priceInr === lowestPriceInr) || null;

  return {
    items,
    analysis: {
      totalMatches: items.length,
      inStockCount: inStockItems.length,
      outOfStockCount: items.length - inStockItems.length,
      lowestPriceInr,
      highestPriceInr,
      averagePriceInr,
      bestDeal: bestDeal
        ? {
            productName: bestDeal.name,
            shopName: bestDeal.shopName,
            priceInr: bestDeal.priceInr,
            distanceKm: bestDeal.distanceKm,
            inStock: bestDeal.inStock,
          }
        : null,
    },
  };
};

export const createShop = async ({ user, payload }) => {
  return Shop.create({
    ...payload,
    owner: user._id,
    isVerified: user.role === ROLES.ADMIN,
  });
};

export const addProductToShop = async ({ shopId, user, payload }) => {
  const shop = await Shop.findById(shopId);
  if (!shop) throw ApiError.notFound('Shop not found', 'SHOP_NOT_FOUND');

  if (
    shop.owner &&
    shop.owner.toString() !== user._id.toString() &&
    user.role !== ROLES.ADMIN
  ) {
    throw ApiError.forbidden('Only the shop owner or admin can add products', 'FORBIDDEN');
  }

  return ShopProduct.create({
    shop: shop._id,
    ...payload,
  });
};

export const updateShopProduct = async ({ shopId, productId, user, payload }) => {
  const shop = await Shop.findById(shopId);
  if (!shop) throw ApiError.notFound('Shop not found', 'SHOP_NOT_FOUND');

  if (
    shop.owner &&
    shop.owner.toString() !== user._id.toString() &&
    user.role !== ROLES.ADMIN
  ) {
    throw ApiError.forbidden('Only the shop owner or admin can update products', 'FORBIDDEN');
  }

  const product = await ShopProduct.findOneAndUpdate(
    { _id: productId, shop: shopId },
    { $set: payload },
    { new: true }
  );
  if (!product) throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  return product;
};
