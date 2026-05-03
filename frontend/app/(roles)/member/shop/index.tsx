import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { getAuthState } from '@/lib/auth-state';
import { memberApi, ShopOrder, ShopProduct } from '@/lib/member-api';
import { useShopCart } from '@/lib/shop-cart';
import { AppColors } from '@/constants/theme';
import { PageHeader, SectionHeader, SurfaceCard } from '@/components/ui/trainer-dashboard';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getImageUrl } from '@/lib/image-utils';

const formatCurrency = (value: number) => `$${value.toFixed(2)}`;

type SortMode = 'featured' | 'price-low' | 'price-high' | 'name';
type ShopTab = 'products' | 'orders';

const inferCategory = (product: ShopProduct) => {
  const haystack = `${product.name} ${product.description}`.toLowerCase();
  if (/protein|supplement|creatine|whey|bcaa|vitamin|mass/.test(haystack)) return 'Supplements';
  if (/glove|band|belt|bag|shaker|bottle|towel/.test(haystack)) return 'Accessories';
  if (/mat|dumbbell|rope|bar|equipment|kettlebell/.test(haystack)) return 'Equipment';
  if (/bar|snack|meal|oats|nutrition/.test(haystack)) return 'Nutrition';
  return 'Other';
};

const CATEGORY_ICONS: Record<string, string> = {
  all: 'view-grid',
  Supplements: 'flask-outline',
  Accessories: 'bag-personal-outline',
  Equipment: 'dumbbell',
  Nutrition: 'food-apple-outline',
  Other: 'tag-outline',
};

const ORDER_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending:   { bg: '#fff7ed', text: '#c2410c' },
  confirmed: { bg: '#f0fdf4', text: '#15803d' },
  ready:     { bg: '#eff6ff', text: '#1d4ed8' },
  delivered: { bg: '#f0fdf4', text: '#166534' },
  cancelled: { bg: '#fef2f2', text: '#b91c1c' },
};

const G = AppColors.primary;
const GD = AppColors.primaryDark;
const GL = AppColors.primaryLight;

export default function MemberShopPage() {
  const router = useRouter();
  const authState = getAuthState();
  const token = authState.token;

  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<ShopTab>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const { itemCount, addProduct, refreshStock } = useShopCart();

  const loadData = useCallback(async () => {
    if (!token) {
      Alert.alert('Login required', 'Please log in again to access shop products.');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [productData, orderData] = await Promise.all([
        memberApi.listShopProducts(token),
        memberApi.listMyOrders(token),
      ]);
      setProducts(productData || []);
      setOrders(orderData || []);
      refreshStock(productData || []);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load shop';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = () => { setRefreshing(true); loadData(); };

  const handleAddToCart = (product: ShopProduct) => {
    if (product.stock < 1) {
      Alert.alert('Out of stock', `${product.name} is currently unavailable.`);
      return;
    }
    addProduct(product, 1);
    Alert.alert('Added to cart', `${product.name} is in your cart.`);
  };

  const activeProducts = useMemo(() => (products || []).filter((p) => p.isActive), [products]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    activeProducts.forEach((p) => unique.add(inferCategory(p)));
    return ['all', ...Array.from(unique)];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = activeProducts.filter((p) => {
      const matchesQuery = !q || p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q);
      const matchesCategory = activeCategory === 'all' || inferCategory(p) === activeCategory;
      return matchesQuery && matchesCategory;
    });
    if (sortMode === 'price-low') list = [...list].sort((a, b) => a.price - b.price);
    else if (sortMode === 'price-high') list = [...list].sort((a, b) => b.price - a.price);
    else if (sortMode === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [activeProducts, searchQuery, activeCategory, sortMode]);

  const sortedOrders = useMemo(
    () => [...orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [orders]
  );

  const renderProductCard = ({ item }: { item: ShopProduct }) => {
    const outOfStock = item.stock < 1;
    const lowStock = item.stock > 0 && item.stock <= 3;
    return (
      <View style={styles.productCard}>
        <TouchableOpacity activeOpacity={0.92} onPress={() => router.push({ pathname: '/(roles)/member/shop/[productId]', params: { productId: item._id } })}>
          <View style={styles.productImageWrap}>
            {item.imageUrl ? (
              <Image source={{ uri: getImageUrl(item.imageUrl) }} style={styles.productImage} resizeMode="cover" />
            ) : (
              <View style={styles.productImagePlaceholder}><Text style={styles.placeholderEmoji}>🛍️</Text></View>
            )}
            <View style={styles.categoryTag}><Text style={styles.categoryTagText}>{inferCategory(item)}</Text></View>
            <View style={[styles.stockPill, outOfStock ? styles.stockPillOut : lowStock ? styles.stockPillLow : styles.stockPillHealthy]}>
              <View style={[styles.stockDot, outOfStock ? styles.dotOut : lowStock ? styles.dotLow : styles.dotHealthy]} />
              <Text style={[styles.stockPillText, outOfStock ? styles.stockTextOut : lowStock ? styles.stockTextLow : styles.stockTextHealthy]}>
                {outOfStock ? 'Out of stock' : lowStock ? `Only ${item.stock} left` : `${item.stock} left`}
              </Text>
            </View>
          </View>
          <View style={styles.productInfo}>
            <Text style={styles.productName} numberOfLines={2}>{item.name}</Text>
            <Text style={styles.productDescription} numberOfLines={2}>{item.description || 'No description provided.'}</Text>
            <Text style={styles.productPrice}>{formatCurrency(item.price)}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.buyButton, outOfStock && styles.buyButtonDisabled]} onPress={() => handleAddToCart(item)} disabled={outOfStock}>
          <MaterialCommunityIcons name="cart-plus" size={15} color={outOfStock ? '#94a3b8' : '#ffffff'} />
          <Text style={[styles.buyButtonText, outOfStock && styles.buyButtonTextDisabled]}>{outOfStock ? 'UNAVAILABLE' : 'ADD TO CART'}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderOrderCard = ({ item }: { item: ShopOrder }) => {
    const statusStyle = ORDER_STATUS_COLORS[item.status] ?? { bg: '#f1f5f9', text: '#475569' };
    return (
      <View style={styles.orderCard}>
        <View style={styles.orderTopRow}>
          <View style={styles.orderIconWrap}><MaterialCommunityIcons name="receipt-text-outline" size={18} color={G} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.orderIdText}>Order #{item._id.slice(-6).toUpperCase()}</Text>
            <Text style={styles.orderDate}>{new Date(item.createdAt).toLocaleString()}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[styles.statusText, { color: statusStyle.text }]}>{item.status.toUpperCase()}</Text>
          </View>
        </View>
        <View style={styles.orderDivider} />
        <View style={styles.orderBottomRow}>
          <Text style={styles.orderItemsList} numberOfLines={2}>
            {(item.items || []).map((oi) => `${oi.name} ×${oi.quantity}`).join('  •  ')}
          </Text>
          <Text style={styles.orderTotal}>{formatCurrency(item.totalAmount || 0)}</Text>
        </View>
      </View>
    );
  };

  const renderHeader = (showProductTools: boolean) => (
    <View style={styles.headerWrap}>
      <PageHeader title="Member Shop" subtitle="Curated gear, nutrition, and essentials." onBack={() => (router.canGoBack() ? router.back() : router.replace('/(roles)/member'))} />

      {/* Hero */}
      <View style={styles.heroCard}>
        <View style={styles.heroAccentStripe} />
        <View style={styles.heroLeft}>
          <View style={styles.heroEyebrowWrap}>
            <View style={styles.heroEyebrowDot} />
            <Text style={styles.heroEyebrow}>TRAINER PICKS</Text>
          </View>
          <Text style={styles.heroTitle}>Level up your{'\n'}training stack</Text>
          <Text style={styles.heroSubtitle}>Premium gear & nutrition for serious athletes.</Text>
        </View>
        <View style={styles.heroRight}>
          <Text style={styles.heroEmoji}>💪</Text>
          <View style={styles.heroBadge}><Text style={styles.heroBadgeText}>🔥 New</Text></View>
        </View>
      </View>

      {/* Cart banner */}
      <TouchableOpacity style={styles.cartBanner} onPress={() => router.push('/(roles)/member/shop/cart' as any)} activeOpacity={0.85}>
        <View style={styles.cartBannerLeft}>
          <View style={styles.cartIconCircle}><MaterialCommunityIcons name="cart-outline" size={20} color="#ffffff" /></View>
          <View>
            <Text style={styles.cartBannerLabel}>Shopping Cart</Text>
            <Text style={styles.cartBannerCount}>{itemCount} item{itemCount === 1 ? '' : 's'} ready</Text>
          </View>
        </View>
        <View style={styles.cartBannerAction}>
          <Text style={styles.cartBannerActionText}>View</Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color={G} />
        </View>
      </TouchableOpacity>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        {(['products', 'orders'] as ShopTab[]).map((tab) => {
          const active = activeTab === tab;
          return (
            <TouchableOpacity key={tab} style={[styles.tabButton, active && styles.tabButtonActive]} onPress={() => setActiveTab(tab)}>
              <MaterialCommunityIcons name={(tab === 'products' ? 'shopping-outline' : 'clipboard-list-outline') as any} size={16} color={active ? G : '#94a3b8'} />
              <Text style={[styles.tabButtonText, active && styles.tabButtonTextActive]}>{tab === 'products' ? 'Products' : 'My Orders'}</Text>
              {active && <View style={styles.tabActiveBar} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {showProductTools ? (
        <>
          <View style={styles.searchWrap}>
            <MaterialCommunityIcons name="magnify" size={19} color="#94a3b8" />
            <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search products..." style={styles.searchInput} placeholderTextColor="#94a3b8" />
            {searchQuery ? <TouchableOpacity onPress={() => setSearchQuery('')}><MaterialCommunityIcons name="close-circle" size={17} color="#94a3b8" /></TouchableOpacity> : null}
          </View>

          <View style={styles.filterBlock}>
            <Text style={styles.filterSectionLabel}>CATEGORY</Text>
            <View style={styles.filterRow}>
              {categories.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <TouchableOpacity key={cat} onPress={() => setActiveCategory(cat)} style={[styles.filterChip, active && styles.filterChipActive]}>
                    <MaterialCommunityIcons name={(CATEGORY_ICONS[cat] ?? 'tag-outline') as any} size={13} color={active ? '#ffffff' : '#64748b'} />
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{cat === 'all' ? 'All' : cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={[styles.filterSectionLabel, { marginTop: 8 }]}>SORT BY</Text>
            <View style={styles.filterRow}>
              {([{ key: 'featured', label: 'Featured', icon: 'star-outline' }, { key: 'price-low', label: 'Price ↑', icon: 'sort-ascending' }, { key: 'price-high', label: 'Price ↓', icon: 'sort-descending' }, { key: 'name', label: 'A–Z', icon: 'order-alphabetical-ascending' }] as const).map((opt) => {
                const active = sortMode === opt.key;
                return (
                  <TouchableOpacity key={opt.key} onPress={() => setSortMode(opt.key)} style={[styles.filterChip, active && styles.filterChipActive]}>
                    <MaterialCommunityIcons name={opt.icon as any} size={13} color={active ? '#ffffff' : '#64748b'} />
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.resultsMeta}>
            <Text style={styles.resultsCount}>{filteredProducts.length} products</Text>
            {(searchQuery || activeCategory !== 'all') ? (
              <TouchableOpacity onPress={() => { setSearchQuery(''); setActiveCategory('all'); setSortMode('featured'); }}>
                <Text style={styles.clearFilters}>Clear filters</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </>
      ) : (
        <View style={styles.resultsMeta}><Text style={styles.resultsCount}>{sortedOrders.length} orders</Text></View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={G} />
        <Text style={styles.loadingText}>Loading shop...</Text>
      </View>
    );
  }

  if (activeTab === 'orders') {
    return (
      <FlatList
        key="orders-list"
        data={sortedOrders}
        keyExtractor={(item) => item._id}
        renderItem={renderOrderCard}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={renderHeader(false)}
        ListEmptyComponent={<View style={styles.emptyWrap}><Text style={styles.emptyEmoji}>📦</Text><Text style={styles.emptyTitle}>No orders yet</Text><Text style={styles.emptySubtitle}>Your order history will appear here.</Text></View>}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />
    );
  }

  return (
    <FlatList
      key="products-grid"
      data={filteredProducts}
      numColumns={2}
      columnWrapperStyle={styles.productRow}
      keyExtractor={(item) => item._id}
      renderItem={renderProductCard}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={renderHeader(true)}
      ListEmptyComponent={<View style={styles.emptyWrap}><Text style={styles.emptyEmoji}>🔍</Text><Text style={styles.emptyTitle}>No products found</Text><Text style={styles.emptySubtitle}>Try adjusting your search or filters.</Text></View>}
      refreshing={refreshing}
      onRefresh={onRefresh}
    />
  );
}

const styles = StyleSheet.create({
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', gap: 12 },
  loadingText: { fontSize: 14, color: '#94a3b8', fontWeight: '600' },
  listContent: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 130, gap: 12 },
  headerWrap: { gap: 10, marginBottom: 4 },
  heroCard: { backgroundColor: '#0d1f0f', borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', minHeight: 118 },
  heroAccentStripe: { position: 'absolute', top: 0, left: 0, width: 4, bottom: 0, backgroundColor: AppColors.primary, borderTopLeftRadius: 20, borderBottomLeftRadius: 20 },
  heroLeft: { flex: 1, gap: 5 },
  heroEyebrowWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroEyebrowDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: AppColors.primary },
  heroEyebrow: { color: AppColors.primary, fontWeight: '800', fontSize: 10, letterSpacing: 1.2 },
  heroTitle: { color: '#ffffff', fontSize: 20, fontWeight: '900', lineHeight: 26 },
  heroSubtitle: { color: '#86efac', fontSize: 11.5, lineHeight: 16 },
  heroRight: { alignItems: 'center', gap: 8 },
  heroEmoji: { fontSize: 36 },
  heroBadge: { backgroundColor: AppColors.primary, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  heroBadgeText: { color: '#ffffff', fontWeight: '800', fontSize: 11 },
  cartBanner: { backgroundColor: '#ffffff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderColor: '#d1fae5', shadowColor: AppColors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 3 },
  cartBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cartIconCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: AppColors.primary, alignItems: 'center', justifyContent: 'center', shadowColor: AppColors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.35, shadowRadius: 4, elevation: 3 },
  cartBannerLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  cartBannerCount: { fontSize: 15, color: '#0f172a', fontWeight: '800', marginTop: 1 },
  cartBannerAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cartBannerActionText: { fontSize: 13, color: AppColors.primary, fontWeight: '800' },
  tabsRow: { flexDirection: 'row', backgroundColor: '#f1f5f9', borderRadius: 14, padding: 4, gap: 4 },
  tabButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, position: 'relative' },
  tabButtonActive: { backgroundColor: '#ffffff', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  tabActiveBar: { position: 'absolute', bottom: 6, width: 20, height: 3, borderRadius: 2, backgroundColor: AppColors.primary },
  tabButtonText: { fontSize: 14, fontWeight: '700', color: '#94a3b8' },
  tabButtonTextActive: { color: '#0f172a', fontWeight: '800' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 13, paddingHorizontal: 12, backgroundColor: '#ffffff', minHeight: 46 },
  searchInput: { flex: 1, fontSize: 14, color: '#0f172a', paddingVertical: 9 },
  filterBlock: { borderWidth: 1, borderColor: '#d1fae5', borderRadius: 16, padding: 14, backgroundColor: '#fafffe', gap: 8 },
  filterSectionLabel: { fontSize: 10, fontWeight: '800', color: '#94a3b8', letterSpacing: 1 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1.5, borderColor: '#d1fae5', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: '#f0fdf4' },
  filterChipActive: { borderColor: AppColors.primary, backgroundColor: AppColors.primary },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  filterChipTextActive: { color: '#ffffff' },
  resultsMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  resultsCount: { fontSize: 12, fontWeight: '700', color: '#64748b' },
  clearFilters: { fontSize: 12, fontWeight: '700', color: AppColors.primary },
  productRow: { gap: 12 },
  productCard: { flex: 1, backgroundColor: '#ffffff', borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#e8f8eb', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3 },
  productImageWrap: { height: 145, backgroundColor: '#f1f5f9', position: 'relative' },
  productImage: { width: '100%', height: '100%' },
  productImagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0fdf4' },
  placeholderEmoji: { fontSize: 30 },
  categoryTag: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(13,31,15,0.72)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  categoryTagText: { fontSize: 10, fontWeight: '800', color: '#86efac', letterSpacing: 0.4 },
  stockPill: { position: 'absolute', bottom: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  stockPillHealthy: { backgroundColor: 'rgba(240,253,244,0.95)' },
  stockPillLow:     { backgroundColor: 'rgba(255,247,237,0.95)' },
  stockPillOut:     { backgroundColor: 'rgba(254,242,242,0.95)' },
  stockDot: { width: 6, height: 6, borderRadius: 3 },
  dotHealthy: { backgroundColor: AppColors.primary },
  dotLow:     { backgroundColor: '#f97316' },
  dotOut:     { backgroundColor: '#ef4444' },
  stockPillText: { fontSize: 10, fontWeight: '700' },
  stockTextHealthy: { color: AppColors.primaryDark },
  stockTextLow:     { color: '#c2410c' },
  stockTextOut:     { color: '#b91c1c' },
  productInfo: { padding: 11, gap: 4 },
  productName: { fontSize: 13, fontWeight: '800', color: '#111827', lineHeight: 18 },
  productDescription: { fontSize: 11.5, color: '#6b7280', lineHeight: 16 },
  productPrice: { fontSize: 15, fontWeight: '900', color: AppColors.primaryDark, marginTop: 2 },
  buyButton: { margin: 10, marginTop: 4, backgroundColor: AppColors.primary, paddingVertical: 11, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, shadowColor: AppColors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 3 },
  buyButtonDisabled: { backgroundColor: '#e2e8f0', shadowOpacity: 0, elevation: 0 },
  buyButtonText: { color: '#ffffff', fontWeight: '800', fontSize: 12, letterSpacing: 0.6 },
  buyButtonTextDisabled: { color: '#94a3b8' },
  orderCard: { backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', padding: 14, marginBottom: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  orderTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  orderIconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: AppColors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  orderIdText: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  orderDate: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '800' },
  orderDivider: { height: 1, backgroundColor: '#f1f5f9', marginVertical: 10 },
  orderBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  orderItemsList: { flex: 1, fontSize: 12, color: '#64748b', lineHeight: 17, marginRight: 8 },
  orderTotal: { fontSize: 14, fontWeight: '900', color: AppColors.primaryDark },
  emptyWrap: { alignItems: 'center', paddingTop: 32, paddingBottom: 20, gap: 8 },
  emptyEmoji: { fontSize: 40 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#374151' },
  emptySubtitle: { fontSize: 13, color: '#94a3b8', textAlign: 'center' },
});
