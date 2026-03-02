import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, FlatList,
    Modal, TextInput, ScrollView, StatusBar, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dbQueries } from '../../src/db/queries';
import useInvoiceStore from '../../src/store/useInvoiceStore';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useThemeStore from '../../src/store/useThemeStore';

export default function CreateInvoiceScreen() {
    const router = useRouter();
    const { colors } = useThemeStore();
    const { customer, cart, setCustomer, addItem, updateItemSellingPrice, updateItemQuantity, removeItem, getTotals, clearCart } = useInvoiceStore();

    const [products, setProducts] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [isProductModal, setProductModal] = useState(false);
    const [isCustomerModal, setCustomerModal] = useState(false);
    const [customName, setCustomName] = useState('');
    const [paymentCash, setPaymentCash] = useState('');
    const [paymentOnline, setPaymentOnline] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setProducts(dbQueries.getProducts());
        setCustomers(dbQueries.getCustomers());
    }, []);

    const totals = getTotals();
    const amountPaid = (parseFloat(paymentCash) || 0) + (parseFloat(paymentOnline) || 0);
    const dueAmount = Math.max(0, totals.totalAmount - amountPaid);
    const invoiceStatus = dueAmount <= 0 && totals.totalAmount > 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid';

    const handleSaveInvoice = () => {
        if (cart.length === 0) { alert('Cart is empty — add at least one product'); return; }
        for (const item of cart) {
            if (!item.sellingPrice || item.sellingPrice <= 0) {
                alert(`Set a selling price for "${item.product.name}"`);
                return;
            }
            if (item.quantity <= 0) {
                alert(`Invalid quantity for "${item.product.name}"`);
                return;
            }
        }

        setSaving(true);
        try {
            const finalName = customName.trim() || customer?.name || null;
            dbQueries.createInvoice(
                customer?.id ?? null,
                finalName,
                cart,
                parseFloat(paymentCash) || 0,
                parseFloat(paymentOnline) || 0
            );
            clearCart();
            router.back();
        } catch (e) {
            console.error(e);
            alert(e.message || 'Failed to save invoice');
        } finally {
            setSaving(false);
        }
    };

    const statusColor = invoiceStatus === 'paid' ? colors.success : invoiceStatus === 'partial' ? colors.warning : colors.danger;
    const statusBg = invoiceStatus === 'paid' ? colors.successDim : invoiceStatus === 'partial' ? colors.warningDim : colors.dangerDim;

    const s = makeStyles(colors);

    return (
        <SafeAreaView style={s.safe} edges={['top']}>
            <StatusBar barStyle={colors.statusBar} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => { clearCart(); router.back(); }} style={s.headerBtn}>
                    <MaterialCommunityIcons name="arrow-left" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
                <Text style={s.headerTitle}>New Invoice</Text>
                <TouchableOpacity style={s.addItemBtn} onPress={() => setProductModal(true)}>
                    <MaterialCommunityIcons name="plus" size={18} color={colors.accent} />
                    <Text style={s.addItemText}>Item</Text>
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

                {/* Customer Section */}
                <View style={s.customerSection}>
                    <TouchableOpacity style={s.customerRow} onPress={() => setCustomerModal(true)}>
                        <MaterialCommunityIcons name="account-outline" size={20} color={colors.accent} />
                        <Text style={[s.customerName, !customer && { color: colors.textMuted }]}>
                            {customer ? customer.name : 'Select from contacts (optional)'}
                        </Text>
                        <MaterialCommunityIcons name={customer ? 'close-circle' : 'chevron-right'} size={18} color={colors.textMuted}
                            onPress={customer ? () => { setCustomer(null); setCustomName(''); } : undefined}
                        />
                    </TouchableOpacity>
                    <TextInput
                        style={s.customerNameInput}
                        value={customName}
                        onChangeText={setCustomName}
                        placeholder="Or type customer name here..."
                        placeholderTextColor={colors.textMuted}
                    />
                </View>

                {/* Cart Items */}
                {cart.length === 0 ? (
                    <TouchableOpacity style={s.emptyCart} onPress={() => setProductModal(true)}>
                        <MaterialCommunityIcons name="cart-plus" size={48} color={colors.textMuted} />
                        <Text style={s.emptyCartText}>Tap to add products</Text>
                    </TouchableOpacity>
                ) : (
                    <View style={s.cartSection}>
                        {cart.map((item) => (
                            <View key={item.product.id} style={s.cartCard}>
                                <View style={s.cartCardTop}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={s.cartItemName}>{item.product.name}</Text>
                                        <Text style={s.cartCostHint}>Cost: ₹{item.product.cost_price?.toFixed(2)}</Text>
                                    </View>
                                    <TouchableOpacity onPress={() => removeItem(item.product.id)} style={s.removeBtn}>
                                        <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.danger} />
                                    </TouchableOpacity>
                                </View>
                                <View style={s.cartInputRow}>
                                    <View style={s.cartInputGroup}>
                                        <Text style={s.cartInputLabel}>QTY</Text>
                                        <TextInput
                                            style={s.cartInput}
                                            value={item.quantity.toString()}
                                            onChangeText={(v) => updateItemQuantity(item.product.id, parseInt(v) || 1)}
                                            keyboardType="numeric"
                                            selectTextOnFocus
                                            placeholderTextColor={colors.textMuted}
                                        />
                                    </View>
                                    <View style={[s.cartInputGroup, { flex: 2 }]}>
                                        <Text style={s.cartInputLabel}>SELLING PRICE (₹)</Text>
                                        <TextInput
                                            style={s.cartInput}
                                            value={item.sellingPrice?.toString() || ''}
                                            onChangeText={(v) => updateItemSellingPrice(item.product.id, parseFloat(v) || 0)}
                                            keyboardType="decimal-pad"
                                            selectTextOnFocus
                                            placeholder="Enter selling price"
                                            placeholderTextColor={colors.textMuted}
                                        />
                                    </View>
                                    <View style={s.cartInputGroup}>
                                        <Text style={s.cartInputLabel}>TOTAL</Text>
                                        <Text style={s.cartTotalText}>₹{((item.sellingPrice || 0) * item.quantity).toFixed(2)}</Text>
                                    </View>
                                </View>
                                {item.sellingPrice > 0 && (
                                    <View style={s.profitRow}>
                                        <MaterialCommunityIcons name="trending-up" size={13} color={colors.success} />
                                        <Text style={s.profitText}>
                                            Profit: ₹{((item.sellingPrice - item.product.cost_price) * item.quantity).toFixed(2)}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        ))}
                    </View>
                )}

                {/* Totals */}
                {cart.length > 0 && (
                    <View style={s.totalsCard}>
                        <View style={s.totalRow}>
                            <Text style={s.totalLabel}>Total Amount</Text>
                            <Text style={s.totalValue}>₹{totals.totalAmount.toFixed(2)}</Text>
                        </View>
                        <View style={s.totalRow}>
                            <Text style={s.totalLabel}>Expected Profit</Text>
                            <Text style={[s.totalValue, { color: colors.success }]}>₹{totals.totalProfit.toFixed(2)}</Text>
                        </View>
                    </View>
                )}

                {/* Payment Section */}
                {cart.length > 0 && (
                    <View style={s.paymentCard}>
                        <Text style={s.paymentTitle}>Payment</Text>
                        <View style={s.paymentRow}>
                            <View style={s.paymentField}>
                                <Text style={s.paymentLabel}>💵 Cash Received</Text>
                                <TextInput
                                    style={s.paymentInput}
                                    value={paymentCash}
                                    onChangeText={setPaymentCash}
                                    keyboardType="decimal-pad"
                                    placeholder="0.00"
                                    placeholderTextColor={colors.textMuted}
                                />
                            </View>
                            <View style={s.paymentField}>
                                <Text style={s.paymentLabel}>📱 Online Received</Text>
                                <TextInput
                                    style={s.paymentInput}
                                    value={paymentOnline}
                                    onChangeText={setPaymentOnline}
                                    keyboardType="decimal-pad"
                                    placeholder="0.00"
                                    placeholderTextColor={colors.textMuted}
                                />
                            </View>
                        </View>
                        <View style={s.dueBar}>
                            <View>
                                <Text style={s.dueLabel}>Due Amount</Text>
                                <Text style={[s.dueValue, { color: dueAmount > 0 ? colors.danger : colors.success }]}>
                                    ₹{dueAmount.toFixed(2)}
                                </Text>
                            </View>
                            <View style={[s.statusBadge, { backgroundColor: statusBg }]}>
                                <Text style={[s.statusText, { color: statusColor }]}>{invoiceStatus.toUpperCase()}</Text>
                            </View>
                        </View>
                    </View>
                )}

                {/* Save Button */}
                {cart.length > 0 && (
                    <TouchableOpacity style={s.saveBtn} onPress={handleSaveInvoice} disabled={saving}>
                        <MaterialCommunityIcons name="receipt-text-check-outline" size={22} color="#fff" />
                        <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Create Invoice'}</Text>
                    </TouchableOpacity>
                )}
            </ScrollView>

            {/* Product Picker Modal */}
            <Modal visible={isProductModal} animationType="slide" presentationStyle="pageSheet">
                <View style={s.modalBg}>
                    <View style={s.modalHeader}>
                        <Text style={s.modalTitle}>Select Product</Text>
                        <TouchableOpacity onPress={() => setProductModal(false)} style={s.closeBtn}>
                            <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
                        </TouchableOpacity>
                    </View>
                    <FlatList
                        data={products}
                        keyExtractor={(item) => item.id.toString()}
                        contentContainerStyle={{ padding: 16 }}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={[s.productRow, item.stock_quantity === 0 && { opacity: 0.4 }]}
                                onPress={() => {
                                    if (item.stock_quantity === 0) { alert('Out of stock'); return; }
                                    addItem(item, 1, item.cost_price);
                                    setProductModal(false);
                                }}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={s.productRowName}>{item.name}</Text>
                                    <Text style={s.productRowSub}>Cost: ₹{item.cost_price?.toFixed(2)} · Stock: {item.stock_quantity}</Text>
                                </View>
                                {item.stock_quantity === 0
                                    ? <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>OUT</Text>
                                    : <MaterialCommunityIcons name="plus-circle-outline" size={24} color={colors.accent} />
                                }
                            </TouchableOpacity>
                        )}
                        ListEmptyComponent={
                            <View style={{ alignItems: 'center', paddingTop: 60, gap: 10 }}>
                                <MaterialCommunityIcons name="cube-off-outline" size={48} color={colors.textMuted} />
                                <Text style={{ color: colors.textMuted, fontSize: 14 }}>No products in inventory</Text>
                            </View>
                        }
                    />
                </View>
            </Modal>

            {/* Customer Picker Modal */}
            <Modal visible={isCustomerModal} animationType="slide" presentationStyle="pageSheet">
                <View style={s.modalBg}>
                    <View style={s.modalHeader}>
                        <Text style={s.modalTitle}>Select Customer</Text>
                        <TouchableOpacity onPress={() => setCustomerModal(false)} style={s.closeBtn}>
                            <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
                        </TouchableOpacity>
                    </View>
                    <FlatList
                        data={[{ id: null, name: 'Walk-in Customer' }, ...customers]}
                        keyExtractor={(item, i) => (item.id ?? 'walk-in').toString()}
                        contentContainerStyle={{ padding: 16 }}
                        renderItem={({ item }) => (
                            <TouchableOpacity style={s.productRow} onPress={() => { setCustomer(item.id ? item : null); setCustomerModal(false); }}>
                                <MaterialCommunityIcons name={item.id ? 'account-outline' : 'account-question-outline'} size={20} color={colors.accent} style={{ marginRight: 12 }} />
                                <View style={{ flex: 1 }}>
                                    <Text style={s.productRowName}>{item.name}</Text>
                                    {item.phone ? <Text style={s.productRowSub}>{item.phone}</Text> : null}
                                </View>
                                {customer?.id === item.id && <MaterialCommunityIcons name="check-circle" size={20} color={colors.success} />}
                            </TouchableOpacity>
                        )}
                    />
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
    headerBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: c.bgCard, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    addItemBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1.5, borderColor: c.accent, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
    addItemText: { color: c.accent, fontWeight: '700', fontSize: 13 },
    scroll: { padding: 16, paddingBottom: 50 },
    customerSection: { backgroundColor: c.bgCardSolid, borderRadius: 14, borderWidth: 1, borderColor: c.border, marginBottom: 14, overflow: 'hidden' },
    customerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: c.border },
    customerName: { flex: 1, fontSize: 15, fontWeight: '600', color: c.textPrimary },
    customerNameInput: { paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: c.textPrimary, backgroundColor: c.bgCard },
    emptyCart: { alignItems: 'center', paddingVertical: 60, gap: 12, backgroundColor: c.bgCardSolid, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.border },
    emptyCartText: { color: c.textMuted, fontSize: 14 },
    cartSection: { gap: 12 },
    cartCard: { backgroundColor: c.bgCardSolid, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: c.border },
    cartCardTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
    cartItemName: { fontSize: 15, fontWeight: '600', color: c.textPrimary, marginBottom: 2 },
    cartCostHint: { fontSize: 12, color: c.textMuted },
    removeBtn: { padding: 4 },
    cartInputRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
    cartInputGroup: { flex: 1 },
    cartInputLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: c.textMuted, marginBottom: 4 },
    cartInput: { backgroundColor: c.bgCard, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 10, paddingVertical: 10, fontSize: 15, color: c.textPrimary, fontWeight: '600' },
    cartTotalText: { fontSize: 15, fontWeight: '800', color: c.textPrimary, paddingVertical: 10 },
    profitRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
    profitText: { fontSize: 12, color: c.success, fontWeight: '600' },
    totalsCard: { backgroundColor: c.bgCardSolid, borderRadius: 16, padding: 16, marginTop: 14, borderWidth: 1, borderColor: c.border, gap: 10 },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    totalLabel: { fontSize: 14, color: c.textSecondary },
    totalValue: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    paymentCard: { backgroundColor: c.bgCardSolid, borderRadius: 16, padding: 16, marginTop: 12, borderWidth: 1, borderColor: c.border },
    paymentTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary, marginBottom: 14 },
    paymentRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
    paymentField: { flex: 1 },
    paymentLabel: { fontSize: 11, fontWeight: '700', color: c.textSecondary, marginBottom: 6 },
    paymentInput: { backgroundColor: c.bgCard, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: c.textPrimary, fontWeight: '600' },
    dueBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border },
    dueLabel: { fontSize: 12, color: c.textSecondary, marginBottom: 4 },
    dueValue: { fontSize: 22, fontWeight: '800' },
    statusBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
    statusText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
    saveBtn: { backgroundColor: c.accent, borderRadius: 16, paddingVertical: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 16, shadowColor: c.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
    saveBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
    modalBg: { flex: 1, backgroundColor: c.bgModal },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: c.border },
    modalTitle: { fontSize: 20, fontWeight: '700', color: c.textPrimary },
    closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.bgCard, alignItems: 'center', justifyContent: 'center' },
    productRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.bgCardSolid, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: c.border, marginBottom: 10 },
    productRowName: { fontSize: 15, fontWeight: '600', color: c.textPrimary, marginBottom: 2 },
    productRowSub: { fontSize: 12, color: c.textSecondary },
});
