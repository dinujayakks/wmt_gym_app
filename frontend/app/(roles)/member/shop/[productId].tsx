import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { getAuthState } from '@/lib/auth-state';
import { AppColors } from '@/constants/theme';
import { memberApi, ShopProduct } from '@/lib/member-api';
import { useShopCart } from '@/lib/shop-cart';
import { PageHeader } from '@/components/ui/trainer-dashboard';
import { getImageUrl } from '@/lib/image-utils';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const formatCurrency = (value: number) => `$${value.toFixed(2)}`;

export default function ProductDetailPage() {
  const router = useRouter();
  const { productId } = useLocalSearchParams<{ productId?: string }>();
  const token = getAuthState().token;

  const [product, setProduct] = useState<ShopProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const { itemCount, addProduct } = useShopCart();

  const loadProduct = useCallback(async () => {
    if (!token || !productId) { setLoading(false); return; }
    try {
      const products = await memberApi.listShopProducts(token);
      const matched = products.find((p) => p._id === productId) || null;
      setProduct(matched);
      if (!matched) Alert.alert('Not found', 'Product is no longer available.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load product';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  }, [productId, token]);

  useFocusEffect(useCallback(() => { loadProduct(); }, [loadProduct]));

  const increment = () => { if (!product) return; setQuantity((prev) => Math.min(prev + 1, Math.max(1, product.stock))); };
  const decrement = () => setQuantity((prev) => Math.max(1, prev - 1));

  const handleAddToCart = () => {
    if (!product) return;
    if (product.stock < quantity) { Alert.alert('Out of stock', `${product.name} has only ${product.stock} left.`); return; }
    addProduct(product, quantity);
    Alert.alert('Added to cart', `${product.name} ×${quantity} added to your cart.`);
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={AppColors.primary} />
        <Text style={styles.loadingText}>Loading product...</Text>
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.emptyEmoji}>😕</Text>
        <Text style={styles.emptyTitle}>Product unavailable</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(roles)/member/shop'))}>
          <Text style={styles.backBtnText}>Back to Shop</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const outOfStock = product.stock < 1;
  const lowStock = product.stock > 0 && product.stock <= 3;
  const total = formatCurrency(product.price * quantity);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <PageHeader title="Product Details" onBack={() => (router.canGoBack() ? router.back() : router.replace('/(roles)/member/shop'))} />

      {/* Hero image */}
      <View style={styles.heroWrap}>
        {product.imageUrl ? (
          <Image source={{ uri: getImageUrl(product.imageUrl) }} style={styles.heroImage} resizeMode="cover" />
        ) : (
          <View style={styles.heroPlaceholder}>
            <Text style={styles.placeholderEmoji}>🛍️</Text>
          </View>
        )}

        {/* Availability badge */}
        <View style={[styles.availBadge, product.isActive ? styles.availBadgeActive : styles.availBadgeInactive]}>
          <View style={[styles.availDot, product.isActive ? styles.availDotActive : styles.availDotInactive]} />
          <Text style={[styles.availBadgeText, product.isActive ? styles.availBadgeTextActive : styles.availBadgeTextInactive]}>
            {product.isActive ? 'AVAILABLE' : 'HIDDEN'}
          </Text>
        </View>

        {/* Stock overlay */}
        {(outOfStock || lowStock) && (
          <View style={[styles.stockOverlay, outOfStock ? styles.stockOverlayOut : styles.stockOverlayLow]}>
            <MaterialCommunityIcons name={outOfStock ? 'alert-circle-outline' : 'alert-outline'} size={13} color={outOfStock ? '#b91c1c' : '#c2410c'} />
            <Text style={[styles.stockOverlayText, outOfStock ? styles.stockOverlayTextOut : styles.stockOverlayTextLow]}>
              {outOfStock ? 'Out of stock' : `Only ${product.stock} left`}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.detailWrap}>
        {/* Name & price */}
        <View style={styles.nameRow}>
          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.productPrice}>{formatCurrency(product.price)}</Text>
        </View>

        <Text style={styles.productDescription}>{product.description || 'No description provided.'}</Text>

        {/* Info chips */}
        <View style={styles.infoChipsRow}>
          <View style={styles.infoChip}>
            <MaterialCommunityIcons name="package-variant-closed" size={14} color={AppColors.primaryDark} />
            <Text style={styles.infoChipText}>
              {outOfStock ? 'Out of stock' : `${product.stock} available`}
            </Text>
          </View>
          <View style={styles.infoChip}>
            <MaterialCommunityIcons name="tag-outline" size={14} color={AppColors.primaryDark} />
            <Text style={styles.infoChipText}>In stock item</Text>
          </View>
        </View>

        {/* Quantity picker */}
        {!outOfStock && (
          <View style={styles.quantitySection}>
            <Text style={styles.sectionLabel}>Quantity</Text>
            <View style={styles.quantityControl}>
              <TouchableOpacity style={[styles.qtyBtn, quantity <= 1 && styles.qtyBtnDisabled]} onPress={decrement} disabled={quantity <= 1}>
                <MaterialCommunityIcons name="minus" size={18} color={quantity <= 1 ? '#cbd5e1' : '#0f172a'} />
              </TouchableOpacity>
              <View style={styles.qtyDisplay}>
                <Text style={styles.qtyValue}>{quantity}</Text>
              </View>
              <TouchableOpacity style={[styles.qtyBtn, quantity >= product.stock && styles.qtyBtnDisabled]} onPress={increment} disabled={quantity >= product.stock}>
                <MaterialCommunityIcons name="plus" size={18} color={quantity >= product.stock ? '#cbd5e1' : '#0f172a'} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Summary card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Unit price</Text>
            <Text style={styles.summaryValue}>{formatCurrency(product.price)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Qty</Text>
            <Text style={styles.summaryValue}>×{quantity}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryRow}>
            <Text style={styles.summaryTotalLabel}>Total</Text>
            <Text style={styles.summaryTotalValue}>{total}</Text>
          </View>
          <View style={styles.paymentNote}>
            <MaterialCommunityIcons name="store-outline" size={13} color={AppColors.primary} />
            <Text style={styles.paymentNoteText}>Collected at gym counter</Text>
          </View>
        </View>

        {/* Add to cart */}
        <TouchableOpacity
          style={[styles.addToCartBtn, outOfStock && styles.addToCartBtnDisabled]}
          onPress={handleAddToCart}
          disabled={outOfStock}
        >
          <MaterialCommunityIcons name="cart-plus" size={18} color={outOfStock ? '#94a3b8' : '#ffffff'} />
          <Text style={[styles.addToCartText, outOfStock && styles.addToCartTextDisabled]}>
            {outOfStock ? 'OUT OF STOCK' : `ADD TO CART • ${total}`}
          </Text>
        </TouchableOpacity>

        {/* Go to cart */}
        <TouchableOpacity style={styles.viewCartBtn} onPress={() => router.push('/(roles)/member/shop/cart' as any)}>
          <MaterialCommunityIcons name="cart-outline" size={15} color={AppColors.primary} />
          <Text style={styles.viewCartText}>View Cart ({itemCount})</Text>
        </TouchableOpacity>

        {/* Help card */}
        <View style={styles.helpCard}>
          <View style={styles.helpHeader}>
            <MaterialCommunityIcons name="help-circle-outline" size={16} color={AppColors.primaryDark} />
            <Text style={styles.helpTitle}>Need help?</Text>
          </View>
          <Text style={styles.helpText}>
            Orders are prepared by our staff. You will receive an in-app notification when your order is confirmed and ready.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  contentContainer: { paddingBottom: 120 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', gap: 12 },
  loadingText: { fontSize: 14, color: '#94a3b8', fontWeight: '600' },
  emptyEmoji: { fontSize: 40 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#374151' },
  backBtn: { marginTop: 8, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: AppColors.primary },
  backBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },

  /* Hero */
  heroWrap: { marginHorizontal: 14, borderRadius: 20, overflow: 'hidden', height: 248, backgroundColor: '#e2e8f0', position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0fdf4' },
  placeholderEmoji: { fontSize: 48 },

  availBadge: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  availBadgeActive: { backgroundColor: 'rgba(240,253,244,0.95)' },
  availBadgeInactive: { backgroundColor: 'rgba(254,252,232,0.95)' },
  availDot: { width: 6, height: 6, borderRadius: 3 },
  availDotActive: { backgroundColor: AppColors.primary },
  availDotInactive: { backgroundColor: '#ca8a04' },
  availBadgeText: { fontSize: 10, fontWeight: '800' },
  availBadgeTextActive: { color: AppColors.primaryDark },
  availBadgeTextInactive: { color: '#854d0e' },

  stockOverlay: { position: 'absolute', bottom: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  stockOverlayOut: { backgroundColor: 'rgba(254,242,242,0.95)' },
  stockOverlayLow: { backgroundColor: 'rgba(255,247,237,0.95)' },
  stockOverlayText: { fontSize: 11, fontWeight: '700' },
  stockOverlayTextOut: { color: '#b91c1c' },
  stockOverlayTextLow: { color: '#c2410c' },

  /* Detail area */
  detailWrap: { paddingHorizontal: 14, paddingTop: 18, gap: 14 },
  nameRow: { gap: 4 },
  productName: { fontSize: 22, fontWeight: '900', color: '#0f172a', lineHeight: 28 },
  productPrice: { fontSize: 20, fontWeight: '900', color: AppColors.primaryDark },
  productDescription: { fontSize: 14, color: '#475569', lineHeight: 21 },

  infoChipsRow: { flexDirection: 'row', gap: 10 },
  infoChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: AppColors.primaryLight, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  infoChipText: { fontSize: 12, fontWeight: '700', color: AppColors.primaryDark },

  /* Quantity */
  quantitySection: { gap: 8 },
  sectionLabel: { fontSize: 12, fontWeight: '800', color: '#475569', letterSpacing: 0.5 },
  quantityControl: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 0, backgroundColor: '#f1f5f9', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  qtyBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  qtyBtnDisabled: { opacity: 0.4 },
  qtyDisplay: { width: 44, alignItems: 'center', justifyContent: 'center' },
  qtyValue: { fontSize: 16, fontWeight: '900', color: '#0f172a' },

  /* Summary */
  summaryCard: {
    backgroundColor: '#0d1f0f',
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 13, color: '#86efac', fontWeight: '600' },
  summaryValue: { fontSize: 14, color: '#ffffff', fontWeight: '800' },
  summaryDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  summaryTotalLabel: { fontSize: 15, color: '#86efac', fontWeight: '800' },
  summaryTotalValue: { fontSize: 20, color: AppColors.primary, fontWeight: '900' },
  paymentNote: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  paymentNoteText: { fontSize: 12, color: '#86efac' },

  /* Buttons */
  addToCartBtn: {
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  addToCartBtnDisabled: { backgroundColor: '#e2e8f0', shadowOpacity: 0, elevation: 0 },
  addToCartText: { color: '#ffffff', fontWeight: '800', fontSize: 15, letterSpacing: 0.4 },
  addToCartTextDisabled: { color: '#94a3b8' },

  viewCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#d1fae5',
    backgroundColor: AppColors.primaryLight,
  },
  viewCartText: { fontSize: 14, fontWeight: '800', color: AppColors.primaryDark },

  /* Help */
  helpCard: {
    backgroundColor: '#f0fdf4',
    borderRadius: 14,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#d1fae5',
    marginBottom: 8,
  },
  helpHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  helpTitle: { fontSize: 14, fontWeight: '800', color: AppColors.primaryDark },
  helpText: { fontSize: 13, color: '#166534', lineHeight: 18 },
});
