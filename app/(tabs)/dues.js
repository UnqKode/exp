import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, StatusBar, Alert, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { dbQueries } from '../../src/db/queries';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useThemeStore from '../../src/store/useThemeStore';
import TimeFilterBar, { getFilterStartDate } from '../../src/components/TimeFilterBar';
import { Swipeable } from 'react-native-gesture-handler';
import { getResponsivePadding } from '../../src/utils/responsive';

export default function DuesScreen() {
    const { colors } = useThemeStore();
    const { width } = useWindowDimensions();
    const padding = getResponsivePadding(width);
    const [dueInvoices, setDueInvoices] = useState([]);
    const [filter, setFilter] = useState('all');
    const [payingId, setPayingId] = useState(null);
    const [payAmount, setPayAmount] = useState('');
    const [payMode, setPayMode] = useState('Cash');
    // Track open swipeables to close them on new open
    const swipeRefs = useRef({});

    useFocusEffect(useCallback(() => {
        loadDues();
    }, [filter]));

    const loadDues = () => {
        setDueInvoices(dbQueries.getDueInvoices(getFilterStartDate(filter)));
    };

    const handleFilterChange = (f) => {
        setFilter(f);
        setDueInvoices(dbQueries.getDueInvoices(getFilterStartDate(f)));
    };

    const closeAllSwipeables = (exceptId) => {
        Object.entries(swipeRefs.current).forEach(([id, ref]) => {
            if (String(id) !== String(exceptId) && ref) ref.close();
        });
    };

    const handleAddPayment = (invoice) => {
        const amt = parseFloat(payAmount);
        if (!amt || amt <= 0) { alert('Enter a valid amount'); return; }
        if (amt > invoice.due_amount) { alert(`Amount cannot exceed due: ₹${invoice.due_amount.toFixed(2)}`); return; }
        try {
            dbQueries.addPayment(invoice.id, amt, payMode);
            setPayingId(null);
            setPayAmount('');
            loadDues();
        } catch (e) { alert('Payment failed: ' + e.message); }
    };

    const handleClearDue = (invoice, mode) => {
        Alert.alert(
            `Clear Due via ${mode}`,
            `Mark ₹${invoice.due_amount.toFixed(2)} as paid (${mode}) for ${invoice.invoice_number}?`,
            [
                { text: 'Cancel', style: 'cancel', onPress: () => swipeRefs.current[invoice.id]?.close() },
                {
                    text: 'Confirm', onPress: () => {
                        try {
                            dbQueries.clearDue(invoice.id, mode);
                            loadDues();
                        } catch (e) { alert('Failed: ' + e.message); }
                    }
                }
            ]
        );
    };

    const totalDue = dueInvoices.reduce((s, i) => s + i.due_amount, 0);
    const s = makeStyles(colors);

    const RightAction = ({ invoice }) => (
        <View style={{ flexDirection: 'row', marginBottom: 14, marginLeft: 8, gap: 6 }}>
            <TouchableOpacity style={[s.clearAction, { backgroundColor: '#22c55e' }]} onPress={() => handleClearDue(invoice, 'Cash')}>
                <MaterialCommunityIcons name="cash" size={20} color="#fff" />
                <Text style={s.clearActionText}>Cash</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.clearAction, { backgroundColor: '#3b82f6' }]} onPress={() => handleClearDue(invoice, 'Online')}>
                <MaterialCommunityIcons name="cellphone" size={20} color="#fff" />
                <Text style={s.clearActionText}>Online</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={s.safe} edges={['top']}>
            <StatusBar barStyle={colors.statusBar} />
            <View style={s.header}>
                <Text style={s.headerTitle}>Due Payments</Text>
            </View>

            <TimeFilterBar selected={filter} onSelect={handleFilterChange} colors={colors} />

            {/* Total Due Banner */}
            <View style={s.dueBanner}>
                <MaterialCommunityIcons name="clock-alert-outline" size={22} color={colors.danger} />
                <View>
                    <Text style={s.dueBannerLabel}>TOTAL OUTSTANDING</Text>
                    <Text style={s.dueBannerValue}>₹{totalDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</Text>
                </View>
                <Text style={s.dueBannerCount}>{dueInvoices.length} invoice{dueInvoices.length !== 1 ? 's' : ''}</Text>
            </View>

            {dueInvoices.length > 0 && (
                <Text style={s.swipeHint}>
                    <MaterialCommunityIcons name="gesture-swipe-right" size={13} color={colors.textMuted} /> Swipe right to clear full due
                </Text>
            )}

            <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
                {dueInvoices.length === 0 ? (
                    <View style={s.emptyWrap}>
                        <MaterialCommunityIcons name="check-circle-outline" size={64} color={colors.success} />
                        <Text style={s.emptyTitle}>All Clear!</Text>
                        <Text style={s.emptyDesc}>No outstanding dues. You're all caught up.</Text>
                    </View>
                ) : (
                    dueInvoices.map((invoice) => (
                        <Swipeable
                            key={invoice.id}
                            ref={(ref) => { swipeRefs.current[invoice.id] = ref; }}
                            onSwipeableOpen={() => closeAllSwipeables(invoice.id)}
                            renderRightActions={() => <RightAction invoice={invoice} />}
                            rightThreshold={80}
                            overshootRight={false}
                        >
                            <View style={s.card}>
                                <View style={s.cardTop}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={s.invoiceNum}>{invoice.invoice_number}</Text>
                                        {invoice.customer_name
                                            ? <Text style={s.customer}>{invoice.customer_name}</Text>
                                            : <Text style={s.customer}>Walk-in Customer</Text>
                                        }
                                        <Text style={s.date}>{new Date(invoice.created_at).toLocaleDateString('en-IN')}</Text>
                                    </View>
                                    <View style={{ alignItems: 'flex-end' }}>
                                        <Text style={s.totalAmtLabel}>Total</Text>
                                        <Text style={s.totalAmt}>₹{invoice.total_amount.toFixed(2)}</Text>
                                        <Text style={s.paidAmt}>Paid: ₹{invoice.amount_paid.toFixed(2)}</Text>
                                    </View>
                                </View>

                                <View style={s.dueRow}>
                                    <Text style={s.dueLabel}>DUE AMOUNT</Text>
                                    <Text style={s.dueAmt}>₹{invoice.due_amount.toFixed(2)}</Text>
                                </View>

                                {payingId === invoice.id ? (
                                    <View style={s.payForm}>
                                        <TextInput
                                            style={s.payInput}
                                            value={payAmount}
                                            onChangeText={setPayAmount}
                                            keyboardType="decimal-pad"
                                            placeholder={`Max ₹${invoice.due_amount.toFixed(2)}`}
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
                                            <TouchableOpacity style={s.cancelBtn} onPress={() => setPayingId(null)}>
                                                <Text style={s.cancelBtnText}>Cancel</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={s.confirmBtn} onPress={() => handleAddPayment(invoice)}>
                                                <Text style={s.confirmBtnText}>Confirm Payment</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                ) : (
                                    <TouchableOpacity style={s.payNowBtn} onPress={() => { setPayingId(invoice.id); setPayAmount(''); }}>
                                        <MaterialCommunityIcons name="cash-plus" size={16} color="#fff" />
                                        <Text style={s.payNowText}>Add Partial Payment</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </Swipeable>
                    ))
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 },
    headerTitle: { fontSize: 24, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    dueBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginBottom: 6, backgroundColor: c.dangerDim, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.danger + '44' },
    dueBannerLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5, color: c.danger, marginBottom: 2 },
    dueBannerValue: { fontSize: 18, fontWeight: '800', color: c.danger },
    dueBannerCount: { marginLeft: 'auto', fontSize: 12, color: c.danger, fontWeight: '600', flexShrink: 0 },
    swipeHint: { fontSize: 10, color: c.textMuted, textAlign: 'center', marginBottom: 6, paddingHorizontal: 20 },
    scroll: { paddingHorizontal: 20, paddingBottom: 40 },
    card: { backgroundColor: c.bgCardSolid, borderRadius: 14, borderWidth: 1, borderColor: c.border, marginBottom: 12, padding: 14 },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, gap: 10 },
    invoiceNum: { fontSize: 14, fontWeight: '700', color: c.textPrimary, marginBottom: 2, flex: 1, flexWrap: 'wrap' },
    customer: { fontSize: 12, color: c.accent, fontWeight: '600', marginBottom: 2, flex: 1, flexWrap: 'wrap' },
    date: { fontSize: 11, color: c.textMuted },
    totalAmtLabel: { fontSize: 9, color: c.textMuted, fontWeight: '600' },
    totalAmt: { fontSize: 15, fontWeight: '800', color: c.textPrimary },
    paidAmt: { fontSize: 11, color: c.success, fontWeight: '600' },
    dueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: c.dangerDim, borderRadius: 10, padding: 10, marginBottom: 10 },
    dueLabel: { fontSize: 11, fontWeight: '700', color: c.danger },
    dueAmt: { fontSize: 16, fontWeight: '800', color: c.danger },
    payNowBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: c.accent, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 10 },
    payNowText: { color: '#fff', fontWeight: '700', fontSize: 13, flexWrap: 'wrap', textAlign: 'center', flex: 1 },
    payForm: { gap: 8 },
    payInput: { backgroundColor: c.bgCard, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontWeight: '700', color: c.textPrimary },
    modeRow: { flexDirection: 'row', gap: 8 },
    modeBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, borderWidth: 1, borderColor: c.border, alignItems: 'center', backgroundColor: c.bgCard },
    modeBtnActive: { backgroundColor: c.accent, borderColor: c.accent },
    modeBtnText: { fontSize: 12, fontWeight: '600', color: c.textSecondary, flexWrap: 'wrap', textAlign: 'center' },
    modeBtnTextActive: { color: '#fff' },
    payActions: { flexDirection: 'row', gap: 8 },
    cancelBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: c.border, alignItems: 'center' },
    cancelBtnText: { color: c.textSecondary, fontWeight: '600', flexWrap: 'wrap', textAlign: 'center' },
    confirmBtn: { flex: 2, paddingVertical: 11, borderRadius: 10, backgroundColor: c.success, alignItems: 'center' },
    confirmBtnText: { color: '#fff', fontWeight: '700', fontSize: 14, flexWrap: 'wrap', textAlign: 'center' },
    clearAction: { backgroundColor: '#22c55e', justifyContent: 'center', alignItems: 'center', width: 90, borderRadius: 14, marginBottom: 12, marginLeft: 6 },
    clearActionText: { color: '#fff', fontSize: 10, fontWeight: '700', textAlign: 'center', marginTop: 3, flexWrap: 'wrap', paddingHorizontal: 2 },
    emptyWrap: { alignItems: 'center', paddingTop: 80, gap: 10 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary, textAlign: 'center' },
    emptyDesc: { fontSize: 14, color: c.textMuted, textAlign: 'center' },
});
