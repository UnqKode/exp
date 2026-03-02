import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, StatusBar, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { dbQueries } from '../../src/db/queries';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useThemeStore from '../../src/store/useThemeStore';

export default function InvoiceDetailScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const { colors } = useThemeStore();
    const [data, setData] = useState(null);
    const [payAmount, setPayAmount] = useState('');
    const [payMode, setPayMode] = useState('Cash');
    const [showPayForm, setShowPayForm] = useState(false);

    useFocusEffect(useCallback(() => {
        loadDetail();
    }, [id]));

    const loadDetail = () => {
        try {
            const detail = dbQueries.getInvoiceDetail(parseInt(id));
            setData(detail);
        } catch (e) { console.error(e); }
    };

    const handleAddPayment = () => {
        const amt = parseFloat(payAmount);
        if (!amt || amt <= 0) { alert('Enter a valid amount'); return; }
        if (amt > data.invoice.due_amount) {
            alert(`Amount exceeds due: ₹${data.invoice.due_amount.toFixed(2)}`);
            return;
        }
        try {
            dbQueries.addPayment(data.invoice.id, amt, payMode);
            setShowPayForm(false);
            setPayAmount('');
            loadDetail();
        } catch (e) {
            alert('Payment failed: ' + e.message);
        }
    };

    const handleDelete = () => {
        Alert.alert('Delete Invoice', 'This will restore all product stock. Continue?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: () => {
                    try {
                        dbQueries.deleteInvoice(data.invoice.id);
                        router.back();
                    } catch (e) {
                        alert('Delete failed: ' + e.message);
                    }
                }
            }
        ]);
    };

    if (!data) return null;
    const { invoice, items, payments } = data;
    const statusColor = invoice.status === 'paid' ? colors.success : invoice.status === 'partial' ? colors.warning : colors.danger;
    const statusBg = invoice.status === 'paid' ? colors.successDim : invoice.status === 'partial' ? colors.warningDim : colors.dangerDim;
    const totalProfit = items.reduce((s, i) => s + (i.profit || 0), 0);
    const s = makeStyles(colors);

    return (
        <SafeAreaView style={s.safe} edges={['top']}>
            <StatusBar barStyle={colors.statusBar} />
            <View style={s.header}>
                <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
                    <MaterialCommunityIcons name="arrow-left" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
                <Text style={s.headerTitle}>{invoice.invoice_number}</Text>
                <TouchableOpacity onPress={handleDelete} style={s.deleteBtn}>
                    <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.danger} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

                {/* Invoice Header */}
                <View style={s.summaryCard}>
                    <View style={s.summaryRow}>
                        <Text style={s.summaryLabel}>Date</Text>
                        <Text style={s.summaryValue}>{new Date(invoice.created_at).toLocaleString('en-IN')}</Text>
                    </View>
                    {invoice.customer_name && (
                        <View style={s.summaryRow}>
                            <Text style={s.summaryLabel}>Customer</Text>
                            <Text style={[s.summaryValue, { color: colors.accent }]}>{invoice.customer_name}</Text>
                        </View>
                    )}
                    <View style={s.summaryRow}>
                        <Text style={s.summaryLabel}>Status</Text>
                        <View style={[s.badge, { backgroundColor: statusBg }]}>
                            <Text style={[s.badgeText, { color: statusColor }]}>{invoice.status.toUpperCase()}</Text>
                        </View>
                    </View>
                    <View style={[s.summaryRow, { borderBottomWidth: 0 }]}>
                        <Text style={s.summaryLabel}>Profit</Text>
                        <Text style={[s.summaryValue, { color: colors.success, fontWeight: '800' }]}>
                            ₹{totalProfit.toFixed(2)}
                        </Text>
                    </View>
                </View>

                {/* Items */}
                <Text style={s.sectionTitle}>Items</Text>
                <View style={s.tableCard}>
                    <View style={s.tableHeader}>
                        <Text style={[s.tableHead, { flex: 2 }]}>Product</Text>
                        <Text style={s.tableHead}>Qty</Text>
                        <Text style={s.tableHead}>Sell ₹</Text>
                        <Text style={s.tableHead}>Total</Text>
                    </View>
                    {items.map((item) => (
                        <View key={item.id} style={s.tableRow}>
                            <View style={{ flex: 2 }}>
                                <Text style={s.itemName}>{item.product_name}</Text>
                                <Text style={s.itemCost}>Cost: ₹{item.cost_price?.toFixed(2)}</Text>
                                <Text style={s.itemProfit}>+₹{item.profit?.toFixed(2)} profit</Text>
                            </View>
                            <Text style={s.tableCell}>{item.quantity}</Text>
                            <Text style={s.tableCell}>₹{item.selling_price?.toFixed(2)}</Text>
                            <Text style={[s.tableCell, { fontWeight: '700' }]}>₹{item.total_amount?.toFixed(2)}</Text>
                        </View>
                    ))}
                </View>

                {/* Totals */}
                <View style={s.totalsCard}>
                    <View style={s.totalsRow}>
                        <Text style={s.totalsLabel}>Invoice Total</Text>
                        <Text style={s.totalsValue}>₹{invoice.total_amount.toFixed(2)}</Text>
                    </View>
                    <View style={s.totalsRow}>
                        <Text style={s.totalsLabel}>Amount Paid</Text>
                        <Text style={[s.totalsValue, { color: colors.success }]}>₹{invoice.amount_paid.toFixed(2)}</Text>
                    </View>
                    {invoice.due_amount > 0 && (
                        <View style={[s.totalsRow, { marginTop: 4 }]}>
                            <Text style={[s.totalsLabel, { color: colors.danger, fontWeight: '700' }]}>Due Amount</Text>
                            <Text style={[s.totalsValue, { color: colors.danger, fontSize: 20 }]}>₹{invoice.due_amount.toFixed(2)}</Text>
                        </View>
                    )}
                </View>

                {/* Payment History */}
                {payments.length > 0 && (
                    <>
                        <Text style={s.sectionTitle}>Payment History</Text>
                        <View style={s.tableCard}>
                            {payments.map((p) => (
                                <View key={p.id} style={s.payHistRow}>
                                    <View style={s.payModeTag}>
                                        <MaterialCommunityIcons name={p.mode === 'Cash' ? 'cash' : 'cellphone'} size={14} color={colors.accent} />
                                        <Text style={s.payModeText}>{p.mode}</Text>
                                    </View>
                                    <Text style={s.payHistDate}>{new Date(p.paid_at).toLocaleDateString('en-IN')}</Text>
                                    <Text style={s.payHistAmt}>₹{p.amount.toFixed(2)}</Text>
                                </View>
                            ))}
                        </View>
                    </>
                )}

                {/* Add Payment */}
                {invoice.due_amount > 0 && (
                    <View style={s.paySection}>
                        <Text style={s.sectionTitle}>Add Payment</Text>
                        {showPayForm ? (
                            <View style={s.payForm}>
                                <TextInput
                                    style={s.payInput}
                                    value={payAmount}
                                    onChangeText={setPayAmount}
                                    keyboardType="decimal-pad"
                                    placeholder={`Enter amount (max ₹${invoice.due_amount.toFixed(2)})`}
                                    placeholderTextColor={colors.textMuted}
                                    autoFocus
                                />
                                <View style={s.modeRow}>
                                    {['Cash', 'Online'].map(m => (
                                        <TouchableOpacity key={m} style={[s.modeBtn, payMode === m && s.modeBtnActive]} onPress={() => setPayMode(m)}>
                                            <Text style={[s.modeBtnText, payMode === m && s.modeBtnTextActive]}>{m}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <View style={s.payActions}>
                                    <TouchableOpacity style={s.cancelBtn} onPress={() => setShowPayForm(false)}>
                                        <Text style={s.cancelBtnText}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={s.confirmBtn} onPress={handleAddPayment}>
                                        <Text style={s.confirmBtnText}>Confirm</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ) : (
                            <TouchableOpacity style={s.addPayBtn} onPress={() => setShowPayForm(true)}>
                                <MaterialCommunityIcons name="cash-plus" size={18} color="#fff" />
                                <Text style={s.addPayBtnText}>Add Payment</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
    backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: c.bgCard, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    headerTitle: { flex: 1, fontSize: 17, fontWeight: '700', color: c.textPrimary },
    deleteBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: c.dangerDim, alignItems: 'center', justifyContent: 'center' },
    scroll: { padding: 16, paddingBottom: 50 },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary, marginBottom: 10, marginTop: 18 },
    summaryCard: { backgroundColor: c.bgCardSolid, borderRadius: 16, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: c.border },
    summaryLabel: { fontSize: 14, color: c.textSecondary },
    summaryValue: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
    badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
    tableCard: { backgroundColor: c.bgCardSolid, borderRadius: 16, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
    tableHeader: { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border, backgroundColor: c.bgCard },
    tableHead: { flex: 1, fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: c.textMuted },
    tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
    itemName: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
    itemCost: { fontSize: 11, color: c.textMuted },
    itemProfit: { fontSize: 11, color: c.success, fontWeight: '600' },
    tableCell: { flex: 1, fontSize: 13, color: c.textPrimary, textAlign: 'right' },
    totalsCard: { backgroundColor: c.bgCardSolid, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 16, gap: 10 },
    totalsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    totalsLabel: { fontSize: 14, color: c.textSecondary },
    totalsValue: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    payHistRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
    payModeTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.accentGlow, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, marginRight: 10 },
    payModeText: { fontSize: 12, fontWeight: '700', color: c.accent },
    payHistDate: { flex: 1, fontSize: 13, color: c.textSecondary },
    payHistAmt: { fontSize: 15, fontWeight: '700', color: c.success },
    paySection: { gap: 10 },
    payForm: { gap: 12 },
    payInput: { backgroundColor: c.bgCard, borderRadius: 12, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14, paddingVertical: 14, fontSize: 18, fontWeight: '700', color: c.textPrimary },
    modeRow: { flexDirection: 'row', gap: 10 },
    modeBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border, alignItems: 'center', backgroundColor: c.bgCard },
    modeBtnActive: { backgroundColor: c.accent, borderColor: c.accent },
    modeBtnText: { fontSize: 14, fontWeight: '600', color: c.textSecondary },
    modeBtnTextActive: { color: '#fff' },
    payActions: { flexDirection: 'row', gap: 10 },
    cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: c.border, alignItems: 'center' },
    cancelBtnText: { color: c.textSecondary, fontWeight: '600' },
    confirmBtn: { flex: 2, paddingVertical: 12, borderRadius: 12, backgroundColor: c.success, alignItems: 'center' },
    confirmBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    addPayBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: c.accent, borderRadius: 14, paddingVertical: 15, shadowColor: c.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
    addPayBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
