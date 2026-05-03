import React, { useMemo, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { getAuthState } from '@/lib/auth-state';
import { AppColors } from '@/constants/theme';
import { memberApi } from '@/lib/member-api';
import { useShopCart } from '@/lib/shop-cart';
import { PageHeader, SurfaceCard } from '@/components/ui/trainer-dashboard';
import { getImageUrl } from '@/lib/image-utils';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const formatCurrency = (value: number) => `$${value.toFixed(2)}`;

export default function MemberShopCartPage() {
  const router = useRouter();
  const token = getAuthState().token;
  const [checkingOut, setCheckingOut] = useState(false);

  const { items, itemCount, totalAmount, setItemQuantity, removeProduct, clearCart } = useShopCart();

  const payloadItems = useMemo(
    () => items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    [items]
  );

  const checkout = async () => {
    if (!token) { Alert.alert('Login required', 'Please log in again to place your order.'); return; }
    if (!payloadItems.length) { Alert.alert('Cart is empty', 'Add products before checkout.'); return; }
    setCheckingOut(true);
    try {
      await memberApi.createOrder(payloadItems, token);
      clearCart();
      Alert.alert('Success', 'Order placed successfully.');
      router.replace('/(roles)/member/shop' as any);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to place order';
      Alert.alert('Error', message);
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentWrap}>
      <PageHeader
        title="My Cart"
        subtitle="Buy multiple products together"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(roles)/member/shop'))}
      />

      <View style={styles.bodyWrap}>
        {items.length === 0 ? (
          /* ── Empty state ── */
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons name="cart-off" size={32} color={AppColors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Text style={styles.emptySubtitle}>Browse products and add them to your cart.</Text>
            <TouchableOpacity style={styles.browseCta} onPress={() => router.push('/(roles)/member/shop' as any)}>
              <MaterialCommunityIcons name="shopping-outline" size={16} color="#ffffff" />
              <Text style={styles.browseCtaText}>Browse Products</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* ── Cart items ── */}
            {items.map((item, index) => (
              <View key={item.productId} style={styles.itemCard}>
                {item.imageUrl ? (
                  <Image source={{ uri: getImageUrl(item.imageUrl) }} style={styles.itemImage} resizeMode="cover" />
                ) : (
                  <View style={styles.itemImagePlaceholder}>
                    <Text style={styles.placeholderEmoji}>🛍️</Text>
                  </View>
                )}

                <View style={styles.itemContent}>
                  <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                  <Text style={styles.itemUnitPrice}>{formatCurrency(item.price)} each</Text>
                  <Text style={styles.itemSubtotal}>{formatCurrency(item.price * item.quantity)}</Text>

                  <View style={styles.itemActionsRow}>
                    {/* Stepper */}
                    <View style={styles.stepper}>
                      <TouchableOpacity style={styles.stepperBtn} onPress={() => setItemQuantity(item.productId, item.quantity - 1)}>
                        <MaterialCommunityIcons name="minus" size={14} color="#0f172a" />
                      </TouchableOpacity>
                      <Text style={styles.stepperQty}>{item.quantity}</Text>
                      <TouchableOpacity style={styles.stepperBtn} onPress={() => setItemQuantity(item.productId, item.quantity + 1)}>
                        <MaterialCommunityIcons name="plus" size={14} color="#0f172a" />
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity style={styles.removeBtn} onPress={() => removeProduct(item.productId)}>
                      <MaterialCommunityIcons name="trash-can-outline" size={15} color="#ef4444" />
                      <Text style={styles.removeBtnText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}

            {/* ── Order summary ── */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <MaterialCommunityIcons name="clipboard-text-outline" size={17} color={AppColors.primary} />
                <Text style={styles.summaryHeaderText}>Order Summary</Text>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Items</Text>
                <Text style={styles.summaryValue}>{itemCount}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>{formatCurrency(totalAmount)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Payment</Text>
                <Text style={styles.summaryValueMuted}>At gym counter</Text>
              </View>

              <View style={styles.summaryTotalRow}>
                <Text style={styles.summaryTotalLabel}>Total</Text>
                <Text style={styles.summaryTotalValue}>{formatCurrency(totalAmount)}</Text>
              </View>

              <View style={styles.paymentNote}>
                <MaterialCommunityIcons name="information-outline" size={14} color={AppColors.primaryDark} />
                <Text style={styles.paymentNoteText}>Payment is collected at the gym counter when your order is ready.</Text>
              </View>

              <TouchableOpacity
                style={[styles.checkoutButton, (!items.length || checkingOut) && styles.checkoutButtonDisabled]}
                onPress={checkout}
                disabled={!items.length || checkingOut}
              >
                {checkingOut ? (
                  <MaterialCommunityIcons name="loading" size={18} color="#ffffff" />
                ) : (
                  <MaterialCommunityIcons name="check-circle-outline" size={18} color="#ffffff" />
                )}
                <Text style={styles.checkoutButtonText}>{checkingOut ? 'PLACING ORDER...' : 'PLACE ORDER'}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.continueShoppingBtn} onPress={() => router.push('/(roles)/member/shop' as any)}>
                <Text style={styles.continueShoppingText}>← Continue Shopping</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  contentWrap: { paddingBottom: 120 },
  bodyWrap: { paddingHorizontal: 14, gap: 12 },

  /* ── Empty state ── */
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#e8f8eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: AppColors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptySubtitle: { fontSize: 13, color: '#94a3b8', textAlign: 'center' },
  browseCta: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AppColors.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  browseCtaText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },

  /* ── Item card ── */
  itemCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: '#e8f8eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  itemImage: { width: 88, height: 88, borderRadius: 12, backgroundColor: '#f0fdf4' },
  itemImagePlaceholder: { width: 88, height: 88, borderRadius: 12, backgroundColor: '#f0fdf4', alignItems: 'center', justifyContent: 'center' },
  placeholderEmoji: { fontSize: 26 },
  itemContent: { flex: 1, gap: 3 },
  itemName: { fontSize: 14, fontWeight: '800', color: '#0f172a', lineHeight: 19 },
  itemUnitPrice: { fontSize: 12, color: '#94a3b8', fontWeight: '600' },
  itemSubtotal: { fontSize: 15, fontWeight: '900', color: AppColors.primaryDark },
  itemActionsRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  stepperBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  stepperQty: { width: 30, textAlign: 'center', fontSize: 14, fontWeight: '800', color: '#0f172a' },

  removeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  removeBtnText: { fontSize: 12, fontWeight: '700', color: '#ef4444' },

  /* ── Summary card ── */
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#d1fae5',
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryHeaderText: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  summaryDivider: { height: 1, backgroundColor: '#f1f5f9' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  summaryValue: { fontSize: 14, color: '#0f172a', fontWeight: '800' },
  summaryValueMuted: { fontSize: 13, color: '#94a3b8', fontWeight: '600' },
  summaryTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: AppColors.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 2,
  },
  summaryTotalLabel: { fontSize: 14, fontWeight: '800', color: AppColors.primaryDark },
  summaryTotalValue: { fontSize: 18, fontWeight: '900', color: AppColors.primaryDark },

  paymentNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderRadius: 10,
    padding: 10,
  },
  paymentNoteText: { flex: 1, fontSize: 12, color: AppColors.primaryDark, lineHeight: 17 },

  checkoutButton: {
    backgroundColor: AppColors.primary,
    borderRadius: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: AppColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 4,
  },
  checkoutButtonDisabled: { opacity: 0.55, shadowOpacity: 0, elevation: 0 },
  checkoutButtonText: { color: '#ffffff', fontWeight: '800', fontSize: 15, letterSpacing: 0.4 },

  continueShoppingBtn: { alignItems: 'center', paddingVertical: 6 },
  continueShoppingText: { fontSize: 13, color: '#64748b', fontWeight: '700' },
});
