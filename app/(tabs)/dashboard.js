import React, { useState, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    FlatList, ScrollView, StatusBar, useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { dbQueries } from '../../src/db/queries';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useAuthStore from '../../src/store/useAuthStore';
import useThemeStore from '../../src/store/useThemeStore';
import { getResponsivePadding, getMaxContentWidth } from '../../src/utils/responsive';

export default function DashboardScreen() {
    const router = useRouter();
    const { user, logout } = useAuthStore();
    const { colors, isDark, toggle } = useThemeStore();
    const { width } = useWindowDimensions();
    const [recentInvoices, setRecentInvoices] = useState([]);
    const [summary, setSummary] = useState({ totalSales: 0, count: 0, totalTax: 0 });

    useFocusEffect(useCallback(() => { loadDashboardData(); }, []));

    const loadDashboardData = async () => {
        try {
            // dbQueries are synchronous, but wrapped in Promise/setTimeout in a real app or just executed directly
            const invoices = dbQueries.getRecentInvoices(10);
            setRecentInvoices(invoices.slice(0, 5));
            const total = invoices.reduce((s, i) => s + (i.total_amount || 0), 0);
            setSummary({ totalSales: total, count: invoices.length, totalTax: 0 });
        } catch (e) { console.error(e); }
    };

    const padding = getResponsivePadding(width);
    const maxWidth = getMaxContentWidth(width);
    const s = makeStyles(colors, padding);

    return (
        <SafeAreaView style={s.safe} edges={['top']}>
            <StatusBar barStyle={colors.statusBar} />
            <ScrollView contentContainerStyle={[s.scroll, { paddingHorizontal: padding }]} showsVerticalScrollIndicator={false}>

                {/* Header */}
                <View style={s.header}>
                    <View>
                        <Text style={s.greeting}>Good day,</Text>
                        <Text style={s.userName}>{(user?.username || 'Vinod Yadav').slice(0, 8)}</Text>
                    </View>
                    <View style={s.headerRight}>
                        <TouchableOpacity style={s.themeBtn} onPress={toggle}>
                            <MaterialCommunityIcons name={isDark ? 'weather-sunny' : 'weather-night'} size={20} color={colors.accent} />
                        </TouchableOpacity>
                        <TouchableOpacity style={s.logoutBtn} onPress={logout}>
                            <MaterialCommunityIcons name="logout" size={18} color={colors.danger} />
                        </TouchableOpacity>
                        <View style={[s.avatarCircle, { backgroundColor: colors.accent }]}>
                            <Text style={s.avatarText}>{(user?.username || 'A')[0].toUpperCase()}</Text>
                        </View>
                    </View>
                </View>

                {/* Hero Card */}
                <View style={s.heroCard}>
                    <Text style={s.heroLabel}>TOTAL REVENUE</Text>
                    <Text style={s.heroAmount}>₹{summary.totalSales.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</Text>
                    <View style={s.heroMeta}>
                        <View style={s.heroPill}>
                            <MaterialCommunityIcons name="receipt-outline" size={13} color={colors.accent} />
                            <Text style={[s.heroPillText, { color: colors.accentLight }]}>{summary.count} Invoices</Text>
                        </View>
                        <View style={[s.heroPill, { backgroundColor: colors.successDim }]}>
                            <MaterialCommunityIcons name="bank-outline" size={13} color={colors.success} />
                            <Text style={[s.heroPillText, { color: colors.success }]}>Tax ₹{summary.totalTax.toFixed(0)}</Text>
                        </View>
                    </View>
                </View>

                {/* Quick Actions */}
                <View style={s.quickActions}>
                    <TouchableOpacity style={s.qaPrimary} onPress={() => router.push('/invoices/create')}>
                        <MaterialCommunityIcons name="plus-circle" size={22} color="#fff" />
                        <Text style={s.qaPrimaryText}>New Invoice</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.qaSecondary} onPress={() => router.push('/(tabs)/customers')}>
                        <MaterialCommunityIcons name="account-plus-outline" size={22} color={colors.accent} />
                        <Text style={s.qaSecondaryText}>Add Client</Text>
                    </TouchableOpacity>
                </View>

                {/* Recent */}
                <View style={s.sectionHeader}>
                    <Text style={s.sectionTitle}>Recent</Text>
                    <TouchableOpacity onPress={() => router.push('/(tabs)/invoices')}>
                        <Text style={s.seeAll}>See All</Text>
                    </TouchableOpacity>
                </View>

                <View style={s.listCard}>
                    <FlatList
                        data={recentInvoices}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <View style={s.invoiceRow}>
                                <View style={s.invoiceIconWrap}>
                                    <MaterialCommunityIcons name="receipt-outline" size={18} color={colors.accent} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={s.invoiceNum}>{item.invoice_number}</Text>
                                    <Text style={s.invoiceDate}>{new Date(item.created_at).toLocaleDateString('en-IN')}</Text>
                                </View>
                                <Text style={s.invoiceAmt}>₹{(item.total_amount || 0).toFixed(0)}</Text>
                            </View>
                        )}
                        scrollEnabled={false}
                        ItemSeparatorComponent={() => <View style={s.separator} />}
                        ListEmptyComponent={
                            <View style={s.emptyWrap}>
                                <MaterialCommunityIcons name="inbox-outline" size={40} color={colors.textMuted} />
                                <Text style={s.emptyText}>No invoices yet</Text>
                            </View>
                        }
                    />
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const makeStyles = (c, padding = 20) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingBottom: 40 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    greeting: { fontSize: 13, color: c.textSecondary },
    userName: { fontSize: 18, fontWeight: '700', color: c.textPrimary, marginTop: 2, flex: 1, flexWrap: 'wrap' },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
    themeBtn: {
        width: 36, height: 36, borderRadius: 18,
        backgroundColor: c.bgCardSolid, borderWidth: 1, borderColor: c.border,
        alignItems: 'center', justifyContent: 'center',
    },
    logoutBtn: {
        width: 36, height: 36, borderRadius: 18,
        backgroundColor: c.dangerDim, borderWidth: 1, borderColor: c.border,
        alignItems: 'center', justifyContent: 'center',
    },
    avatarCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    avatarText: { color: '#fff', fontSize: 15, fontWeight: '700' },
    heroCard: {
        borderRadius: 16, backgroundColor: c.bgCardSolid,
        borderWidth: 1, borderColor: c.accent + '44',
        padding: padding, marginBottom: 16,
        shadowColor: c.accent, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 20, elevation: 8,
    },
    heroLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: c.accentLight, marginBottom: 8 },
    heroAmount: { fontSize: 32, fontWeight: '800', color: c.textPrimary, letterSpacing: -1, marginBottom: 12 },
    heroMeta: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    heroPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.accentGlow, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
    heroPillText: { fontSize: 11, fontWeight: '600', flexWrap: 'wrap' },
    quickActions: { flexDirection: 'row', gap: 10, marginBottom: 24 },
    qaPrimary: { flex: 1, backgroundColor: c.accent, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, gap: 8, shadowColor: c.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 8 },
    qaPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '700', flexWrap: 'wrap', textAlign: 'center', flex: 1 },
    qaSecondary: { flex: 1, backgroundColor: c.bgCardSolid, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, gap: 8, borderWidth: 1, borderColor: c.border },
    qaSecondaryText: { color: c.accent, fontSize: 13, fontWeight: '700', flexWrap: 'wrap', textAlign: 'center', flex: 1 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    seeAll: { color: c.accent, fontSize: 13, fontWeight: '600', flexShrink: 0 },
    listCard: { backgroundColor: c.bgCardSolid, borderRadius: 14, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
    invoiceRow: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
    invoiceIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: c.accentGlow, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    invoiceNum: { fontSize: 13, fontWeight: '600', color: c.textPrimary, marginBottom: 2, flex: 1, flexWrap: 'wrap' },
    invoiceDate: { fontSize: 11, color: c.textSecondary },
    invoiceAmt: { fontSize: 15, fontWeight: '700', color: c.textPrimary, minWidth: 80, textAlign: 'right' },
    separator: { height: 1, backgroundColor: c.border, marginLeft: 60 },
    emptyWrap: { alignItems: 'center', paddingVertical: 40, gap: 12 },
    emptyText: { fontSize: 13, color: c.textMuted, textAlign: 'center' },
});
