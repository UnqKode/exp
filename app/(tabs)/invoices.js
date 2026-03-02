import React, { useState, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, FlatList, StatusBar,
    Alert, TextInput, Keyboard, TouchableWithoutFeedback, useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { dbQueries } from '../../src/db/queries';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useThemeStore from '../../src/store/useThemeStore';
import TimeFilterBar, { getFilterStartDate } from '../../src/components/TimeFilterBar';
import { getResponsivePadding } from '../../src/utils/responsive';

const STATUS_FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'paid', label: 'Paid' },
    { key: 'partial', label: 'Partial' },
    { key: 'unpaid', label: 'Unpaid' },
];

export default function InvoicesScreen() {
    const router = useRouter();
    const { colors, isDark, toggle } = useThemeStore();
    const { width } = useWindowDimensions();
    const [invoices, setInvoices] = useState([]);
    const [timeFilter, setTimeFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const padding = getResponsivePadding(width);

    useFocusEffect(useCallback(() => {
        loadInvoices();
    }, [timeFilter, statusFilter, searchQuery]));

    const loadInvoices = () => {
        try {
            if (searchQuery.trim()) {
                setInvoices(dbQueries.searchInvoices(searchQuery.trim(), statusFilter, getFilterStartDate(timeFilter)));
            } else if (statusFilter !== 'all') {
                // filter by status via search with empty query
                setInvoices(dbQueries.searchInvoices('', statusFilter, getFilterStartDate(timeFilter)));
            } else {
                setInvoices(dbQueries.getInvoices(100, getFilterStartDate(timeFilter)));
            }
        } catch (e) { console.error(e); }
    };

    const handleSearch = (text) => { setSearchQuery(text); };

    const handleDelete = (invoice) => {
        Alert.alert('Delete Invoice', `Delete ${invoice.invoice_number}? This will restore all stock quantities.`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: () => {
                    try { dbQueries.deleteInvoice(invoice.id); loadInvoices(); }
                    catch (e) { alert('Failed to delete: ' + e.message); }
                }
            }
        ]);
    };

    const statusColor = (s) => s === 'paid' ? colors.success : s === 'partial' ? colors.warning : colors.danger;
    const statusBg = (s) => s === 'paid' ? colors.successDim : s === 'partial' ? colors.warningDim : colors.dangerDim;
    const s = makeStyles(colors, padding);

    return (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <SafeAreaView style={s.safe} edges={['top']}>
                <StatusBar barStyle={colors.statusBar} />
                <View style={[s.header, { paddingHorizontal: padding }]}>
                    <Text style={s.headerTitle}>Invoices</Text>
                    <View style={s.headerRight}>
                        <TouchableOpacity style={s.themeBtn} onPress={toggle}>
                            <MaterialCommunityIcons name={isDark ? 'weather-sunny' : 'weather-night'} size={18} color={colors.accent} />
                        </TouchableOpacity>
                        <TouchableOpacity style={s.newBtn} onPress={() => router.push('/invoices/create')}>
                            <MaterialCommunityIcons name="plus" size={20} color="#fff" />
                            <Text style={s.newBtnText}>Create</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Search Bar */}
                <View style={[s.searchBar, { marginHorizontal: padding }]}>
                    <MaterialCommunityIcons name="magnify" size={18} color={colors.textMuted} />
                    <TextInput
                        style={s.searchInput}
                        value={searchQuery}
                        onChangeText={handleSearch}
                        placeholder="Search by customer or item..."
                        placeholderTextColor={colors.textMuted}
                        returnKeyType="search"
                        onSubmitEditing={Keyboard.dismiss}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <MaterialCommunityIcons name="close-circle" size={16} color={colors.textMuted} />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Status Filter Chips */}
                <View style={[s.statusBar, { paddingHorizontal: padding }]}>
                    {STATUS_FILTERS.map(f => (
                        <TouchableOpacity
                            key={f.key}
                            style={[s.statusChip, statusFilter === f.key && { backgroundColor: colors.accent, borderColor: colors.accent }]}
                            onPress={() => setStatusFilter(f.key)}
                        >
                            <Text style={[s.statusChipText, statusFilter === f.key && { color: '#fff' }]}>{f.label}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Time Filter */}
                <TimeFilterBar selected={timeFilter} onSelect={(f) => setTimeFilter(f)} colors={colors} />

                <FlatList
                    data={invoices}
                    keyExtractor={(item) => item.id.toString()}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    renderItem={({ item }) => (
                        <TouchableOpacity style={s.card} onPress={() => router.push(`/invoices/${item.id}`)}>
                            <View style={s.cardTop}>
                                <View style={{ flex: 1 }}>
                                    <Text style={s.invNumber}>{item.invoice_number}</Text>
                                    <Text style={s.invDate}>{new Date(item.created_at).toLocaleDateString('en-IN')}</Text>
                                    {item.customer_name ? <Text style={s.invCustomer}>{item.customer_name}</Text> : null}
                                </View>
                                <View style={s.rightCol}>
                                    <Text style={s.invAmt}>₹{(item.total_amount || 0).toFixed(2)}</Text>
                                    <View style={[s.badge, { backgroundColor: statusBg(item.status) }]}>
                                        <Text style={[s.badgeText, { color: statusColor(item.status) }]}>
                                            {(item.status || 'UNPAID').toUpperCase()}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                            {item.due_amount > 0 && (
                                <View style={s.dueRow}>
                                    <MaterialCommunityIcons name="clock-alert-outline" size={13} color={colors.danger} />
                                    <Text style={s.dueText}>Due: ₹{item.due_amount.toFixed(2)}</Text>
                                </View>
                            )}
                            <View style={s.cardActions}>
                                <Text style={s.tapHint}>Tap to view details</Text>
                                <TouchableOpacity onPress={() => handleDelete(item)} style={s.deleteBtn}>
                                    <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.danger} />
                                </TouchableOpacity>
                            </View>
                        </TouchableOpacity>
                    )}
                    contentContainerStyle={[s.list, { paddingHorizontal: padding }]}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={s.emptyWrap}>
                            <MaterialCommunityIcons name="receipt-text-outline" size={56} color={colors.textMuted} />
                            <Text style={s.emptyTitle}>{searchQuery ? 'No results found' : 'No Invoices Yet'}</Text>
                            <Text style={s.emptyDesc}>{searchQuery ? 'Try a different search term' : 'Tap Create to generate your first invoice'}</Text>
                        </View>
                    }
                />
            </SafeAreaView>
        </TouchableWithoutFeedback>
    );
}

const makeStyles = (c, padding = 20) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
    headerTitle: { fontSize: 26, fontWeight: '700', color: c.textPrimary, flexShrink: 1 },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    themeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.bgCardSolid, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    newBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: c.accent, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, shadowColor: c.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6, flexShrink: 1 },
    newBtnText: { color: '#fff', fontWeight: '700', fontSize: 13, flexWrap: 'wrap', textAlign: 'center' },
    searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10, backgroundColor: c.bgCardSolid, borderRadius: 12, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14, paddingVertical: 10 },
    searchInput: { flex: 1, fontSize: 15, color: c.textPrimary },
    statusBar: { flexDirection: 'row', gap: 6, marginBottom: 8 },
    statusChip: { flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 999, borderWidth: 1.5, borderColor: c.border, backgroundColor: c.bgCardSolid, alignItems: 'center', justifyContent: 'center' },
    statusChipText: { fontSize: 10, fontWeight: '700', color: c.textSecondary, flexWrap: 'wrap', textAlign: 'center' },
    list: { paddingBottom: 40 },
    card: { backgroundColor: c.bgCardSolid, borderRadius: 16, marginBottom: 14, borderWidth: 1, borderColor: c.border, overflow: 'hidden', padding: 14 },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
    invNumber: { fontSize: 14, fontWeight: '700', color: c.textPrimary, marginBottom: 2, flex: 1, flexWrap: 'wrap' },
    invDate: { fontSize: 12, color: c.textSecondary },
    invCustomer: { fontSize: 12, color: c.accent, marginTop: 3, fontWeight: '600', flex: 1, flexWrap: 'wrap' },
    rightCol: { alignItems: 'flex-end', gap: 6, flexShrink: 1 },
    invAmt: { fontSize: 16, fontWeight: '800', color: c.textPrimary },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
    badgeText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5, flexWrap: 'wrap', textAlign: 'center' },
    dueRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border },
    dueText: { fontSize: 12, color: c.danger, fontWeight: '700', flex: 1, flexWrap: 'wrap' },
    cardActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
    tapHint: { fontSize: 10, color: c.textMuted },
    deleteBtn: { padding: 6 },
    emptyWrap: { alignItems: 'center', paddingTop: 80, gap: 10 },
    emptyTitle: { fontSize: 16, fontWeight: '600', color: c.textSecondary, marginTop: 10, textAlign: 'center', paddingHorizontal: 20 },
    emptyDesc: { fontSize: 13, color: c.textMuted, textAlign: 'center', paddingHorizontal: 20 },
});
