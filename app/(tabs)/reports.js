import React, { useCallback, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView,
    StatusBar, TextInput, Keyboard, TouchableWithoutFeedback, useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { dbQueries } from '../../src/db/queries';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useThemeStore from '../../src/store/useThemeStore';
import TimeFilterBar, { getFilterStartDate } from '../../src/components/TimeFilterBar';
import { getResponsivePadding } from '../../src/utils/responsive';

const TABS = ['Overview', 'By Customer', 'By Product', 'Money'];

export default function ReportsScreen() {
    const { colors, isDark, toggle } = useThemeStore();
    const { width } = useWindowDimensions();
    const padding = getResponsivePadding(width);
    const [stats, setStats] = useState(null);
    const [filter, setFilter] = useState('all');
    const [activeTab, setActiveTab] = useState('Overview');
    const [customerData, setCustomerData] = useState([]);
    const [productData, setProductData] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [paymentFilter, setPaymentFilter] = useState('all');
    const [moneyData, setMoneyData] = useState([]);
    const [balances, setBalances] = useState({ Cash: { starting_balance: 0, current_balance: 0 }, Online: { starting_balance: 0, current_balance: 0 } });
    const [editingMode, setEditingMode] = useState(null);
    const [editAmount, setEditAmount] = useState('0');
    const [showEditModal, setShowEditModal] = useState(false);
    const [deleteConfirmId, setDeleteConfirmId] = useState(null);
    const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);

    const loadStats = (f) => {
        try { setStats(dbQueries.getAnalyticsSummary(getFilterStartDate(f))); } catch (e) { console.error(e); }
    };

    const loadCustomers = () => {
        try { setCustomerData(dbQueries.getCustomerAnalytics()); } catch (e) { console.error(e); }
    };

    const loadProducts = () => {
        try { setProductData(dbQueries.getProductAnalytics()); } catch (e) { console.error(e); }
    };

    const loadMoneyData = () => {
        try { setMoneyData(dbQueries.getAllPayments()); } catch (e) { console.error(e); }
    };

    const loadBalances = () => {
        try {
            const balanceData = dbQueries.getBalances();
            const balanceMap = {};
            balanceData.forEach(b => {
                balanceMap[b.mode] = b;
            });
            setBalances(balanceMap);
        } catch (e) { console.error(e); }
    };

    useFocusEffect(useCallback(() => {
        loadStats(filter);
        loadCustomers();
        loadProducts();
        loadMoneyData();
        loadBalances();
    }, [filter]));

    const handleFilterChange = (f) => { setFilter(f); loadStats(f); };

    const fmt = (n) => `₹${(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

    const filteredCustomers = customerData.filter(c =>
        c.customer_name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const filteredProducts = productData.filter(p =>
        p.product_name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const s = makeStyles(colors);
    if (!stats) return <SafeAreaView style={s.safe} edges={['top']} />;

    const StatCard = ({ label, value, icon, color, sub }) => (
        <View style={[s.statCard, { borderColor: (color || colors.accent) + '33' }]}>
            <View style={[s.statIcon, { backgroundColor: (color || colors.accent) + '22' }]}>
                <MaterialCommunityIcons name={icon} size={22} color={color || colors.accent} />
            </View>
            <Text style={[s.statValue, { color: color || colors.textPrimary }]}>{value}</Text>
            <Text style={s.statLabel}>{label}</Text>
            {sub ? <Text style={s.statSub}>{sub}</Text> : null}
        </View>
    );

    return (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <SafeAreaView style={s.safe} edges={['top']}>
                <StatusBar barStyle={colors.statusBar} />
                <View style={s.header}>
                    <Text style={s.headerTitle}>Analytics</Text>
                    <TouchableOpacity style={s.themeBtn} onPress={toggle}>
                        <MaterialCommunityIcons name={isDark ? 'weather-sunny' : 'weather-night'} size={18} color={colors.accent} />
                    </TouchableOpacity>
                </View>

                {/* Tab Bar */}
                <View style={s.tabBar}>
                    {TABS.map(tab => (
                        <TouchableOpacity
                            key={tab}
                            style={[s.tab, activeTab === tab && { borderBottomColor: colors.accent, borderBottomWidth: 2.5 }]}
                            onPress={() => { setActiveTab(tab); setSearchQuery(''); }}
                        >
                            <Text style={[s.tabText, activeTab === tab && { color: colors.accent, fontWeight: '700' }]}>{tab}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Overview Tab */}
                {activeTab === 'Overview' && (
                    <>
                        <TimeFilterBar selected={filter} onSelect={handleFilterChange} colors={colors} />
                        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                            <View style={s.heroCard}>
                                <Text style={s.heroLabel}>TOTAL REVENUE</Text>
                                <Text style={s.heroAmount}>{fmt(stats.totalRevenue)}</Text>
                                <View style={s.heroRow}>
                                    <View style={s.heroPill}>
                                        <MaterialCommunityIcons name="receipt-outline" size={13} color={colors.accent} />
                                        <Text style={[s.heroPillText, { color: colors.accentLight }]}>{stats.invoiceCount} Invoices</Text>
                                    </View>
                                    <View style={[s.heroPill, { backgroundColor: colors.successDim }]}>
                                        <MaterialCommunityIcons name="trending-up" size={13} color={colors.success} />
                                        <Text style={[s.heroPillText, { color: colors.success }]}>Profit {fmt(stats.totalProfit)}</Text>
                                    </View>
                                </View>
                            </View>
                            <View style={s.grid}>
                                <StatCard label="Cash Collected" value={fmt(stats.cashCollected)} icon="cash" color={colors.success} />
                                <StatCard label="Online Collected" value={fmt(stats.onlineCollected)} icon="cellphone" color={colors.accent} />
                                <StatCard label="Total Due" value={fmt(stats.totalDue)} icon="clock-alert-outline" color={colors.danger} />
                                <StatCard label="Stock Value" value={fmt(stats.totalStockValue)} icon="package-variant-closed" color={colors.warning} sub="at cost price" />
                            </View>
                            <Text style={s.sectionTitle}>Collection Breakdown</Text>
                            <View style={s.tableCard}>
                                {[
                                    { label: 'Total Billed', value: fmt(stats.totalRevenue), color: colors.textPrimary },
                                    { label: 'Total Collected', value: fmt(stats.totalCollected), color: colors.success },
                                    { label: 'Cash', value: fmt(stats.cashCollected), color: colors.success },
                                    { label: 'Online', value: fmt(stats.onlineCollected), color: colors.accent },
                                    { label: 'Outstanding Due', value: fmt(stats.totalDue), color: colors.danger },
                                ].map((row, i, arr) => (
                                    <View key={row.label} style={[s.tableRow, i === arr.length - 1 && { borderBottomWidth: 0 }]}>
                                        <Text style={s.tableLabel}>{row.label}</Text>
                                        <Text style={[s.tableValue, { color: row.color }]}>{row.value}</Text>
                                    </View>
                                ))}
                            </View>
                        </ScrollView>
                    </>
                )}

                {/* By Customer Tab */}
                {activeTab === 'By Customer' && (
                    <>
                        <View style={s.searchBar}>
                            <MaterialCommunityIcons name="magnify" size={18} color={colors.textMuted} />
                            <TextInput
                                style={s.searchInput}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Search customer..."
                                placeholderTextColor={colors.textMuted}
                                returnKeyType="search"
                            />
                            {searchQuery.length > 0 && (
                                <TouchableOpacity onPress={() => setSearchQuery('')}>
                                    <MaterialCommunityIcons name="close-circle" size={16} color={colors.textMuted} />
                                </TouchableOpacity>
                            )}
                        </View>
                        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                            {filteredCustomers.length === 0 ? (
                                <View style={s.emptyWrap}>
                                    <MaterialCommunityIcons name="account-off-outline" size={48} color={colors.textMuted} />
                                    <Text style={s.emptyText}>No customer data yet</Text>
                                </View>
                            ) : filteredCustomers.map((c) => (
                                <View key={c.customer_name} style={s.analyticsCard}>
                                    <View style={s.analyticsCardHeader}>
                                        <View style={s.analyticsAvatar}>
                                            <Text style={s.analyticsAvatarText}>{c.customer_name[0].toUpperCase()}</Text>
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={s.analyticsCardTitle}>{c.customer_name}</Text>
                                            <Text style={s.analyticsCardSub}>{c.invoice_count} invoice{c.invoice_count !== 1 ? 's' : ''}</Text>
                                        </View>
                                        <Text style={[s.analyticsCardAmt, { color: colors.success }]}>
                                            +{fmt(c.total_profit)}
                                        </Text>
                                    </View>
                                    <View style={s.analyticsCardStats}>
                                        <View style={s.acStat}>
                                            <Text style={s.acStatLabel}>BILLED</Text>
                                            <Text style={s.acStatValue}>{fmt(c.total_billed)}</Text>
                                        </View>
                                        <View style={s.acStat}>
                                            <Text style={s.acStatLabel}>PAID</Text>
                                            <Text style={[s.acStatValue, { color: colors.success }]}>{fmt(c.total_paid)}</Text>
                                        </View>
                                        <View style={s.acStat}>
                                            <Text style={s.acStatLabel}>DUE</Text>
                                            <Text style={[s.acStatValue, { color: c.total_due > 0 ? colors.danger : colors.textMuted }]}>
                                                {fmt(c.total_due)}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            ))}
                        </ScrollView>
                    </>
                )}

                {/* By Product Tab */}
                {activeTab === 'By Product' && (
                    <>
                        <View style={s.searchBar}>
                            <MaterialCommunityIcons name="magnify" size={18} color={colors.textMuted} />
                            <TextInput
                                style={s.searchInput}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Search product..."
                                placeholderTextColor={colors.textMuted}
                                returnKeyType="search"
                            />
                            {searchQuery.length > 0 && (
                                <TouchableOpacity onPress={() => setSearchQuery('')}>
                                    <MaterialCommunityIcons name="close-circle" size={16} color={colors.textMuted} />
                                </TouchableOpacity>
                            )}
                        </View>
                        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                            {filteredProducts.length === 0 ? (
                                <View style={s.emptyWrap}>
                                    <MaterialCommunityIcons name="cube-off-outline" size={48} color={colors.textMuted} />
                                    <Text style={s.emptyText}>No sales data yet</Text>
                                </View>
                            ) : filteredProducts.map((p) => (
                                <View key={p.product_name} style={s.analyticsCard}>
                                    <View style={s.analyticsCardHeader}>
                                        <View style={[s.analyticsAvatar, { backgroundColor: colors.accentGlow }]}>
                                            <MaterialCommunityIcons name="cube-outline" size={18} color={colors.accent} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={s.analyticsCardTitle}>{p.product_name}</Text>
                                            <Text style={s.analyticsCardSub}>
                                                {p.total_sold} units · avg ₹{(p.avg_selling_price || 0).toFixed(2)}
                                            </Text>
                                        </View>
                                        <Text style={[s.analyticsCardAmt, { color: colors.success }]}>
                                            +{fmt(p.total_profit)}
                                        </Text>
                                    </View>
                                    <View style={s.analyticsCardStats}>
                                        <View style={s.acStat}>
                                            <Text style={s.acStatLabel}>SOLD</Text>
                                            <Text style={s.acStatValue}>{p.total_sold}</Text>
                                        </View>
                                        <View style={s.acStat}>
                                            <Text style={s.acStatLabel}>REVENUE</Text>
                                            <Text style={[s.acStatValue, { color: colors.accent }]}>{fmt(p.total_revenue)}</Text>
                                        </View>
                                        <View style={s.acStat}>
                                            <Text style={s.acStatLabel}>PROFIT</Text>
                                            <Text style={[s.acStatValue, { color: colors.success }]}>{fmt(p.total_profit)}</Text>
                                        </View>
                                    </View>
                                </View>
                            ))}
                        </ScrollView>
                    </>
                )}

                {/* Money Tab */}
                {activeTab === 'Money' && (() => {
                    const cashBalance = balances.Cash || { starting_balance: 0, current_balance: 0 };
                    const onlineBalance = balances.Online || { starting_balance: 0, current_balance: 0 };
                    const filteredPayments = moneyData.filter(p => {
                        if (paymentFilter === 'all') return true;
                        if (paymentFilter === 'cash') return p.mode === 'Cash';
                        if (paymentFilter === 'online') return p.mode === 'Online';
                    });

                    return (
                        <>
                            <View style={s.moneyFilterBar}>
                                <View style={s.moneyPaymentFilters}>
                                    {['all', 'cash', 'online'].map((mode) => (
                                        <TouchableOpacity
                                            key={mode}
                                            style={[
                                                s.moneyFilterBtn,
                                                paymentFilter === mode && { backgroundColor: colors.accent, borderColor: colors.accent }
                                            ]}
                                            onPress={() => setPaymentFilter(mode)}
                                        >
                                            <Text style={[
                                                s.moneyFilterBtnText,
                                                paymentFilter === mode && { color: '#fff', fontWeight: '700' }
                                            ]}>
                                                {mode === 'all' ? 'All' : mode === 'cash' ? 'Cash' : 'Online'}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                {moneyData.length > 0 && (
                                    <TouchableOpacity
                                        style={[s.clearAllBtn, { backgroundColor: colors.danger + '22', borderColor: colors.danger }]}
                                        onPress={() => setShowClearAllConfirm(true)}
                                    >
                                        <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.danger} />
                                        <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '600', marginLeft: 4 }}>Clear All</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                            <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                            {(() => {
                                const filteredPayments = moneyData.filter(p => {
                                    if (paymentFilter === 'all') return true;
                                    if (paymentFilter === 'cash') return p.mode === 'Cash';
                                    if (paymentFilter === 'online') return p.mode === 'Online';
                                });

                                const cashBalance = balances.Cash || { starting_balance: 0, current_balance: 0 };
                                const onlineBalance = balances.Online || { starting_balance: 0, current_balance: 0 };

                                return (
                                    <>
                                        {/* Cash Balance Card */}
                                        {(paymentFilter === 'all' || paymentFilter === 'cash') && (
                                            <View style={[s.moneyBalanceCard, { borderColor: colors.success + '44', backgroundColor: colors.successDim }]}>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={[s.moneyCardLabel, { color: colors.success }]}>CASH BALANCE</Text>
                                                    <Text style={[s.moneyCardAmount, { color: colors.success }]}>{fmt(cashBalance.current_balance)}</Text>
                                                    <Text style={s.moneySubText}>Starting: {fmt(cashBalance.starting_balance)}</Text>
                                                </View>
                                                <TouchableOpacity
                                                    style={[s.moneyEditBtn, { backgroundColor: colors.success + '22' }]}
                                                    onPress={() => { setEditingMode('Cash'); setEditAmount(String(cashBalance.starting_balance)); setShowEditModal(true); }}
                                                >
                                                    <MaterialCommunityIcons name="pencil" size={16} color={colors.success} />
                                                </TouchableOpacity>
                                            </View>
                                        )}

                                        {/* Online Balance Card */}
                                        {(paymentFilter === 'all' || paymentFilter === 'online') && (
                                            <View style={[s.moneyBalanceCard, { borderColor: colors.accent + '44', backgroundColor: colors.accentGlow }]}>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={[s.moneyCardLabel, { color: colors.accent }]}>ONLINE BALANCE</Text>
                                                    <Text style={[s.moneyCardAmount, { color: colors.accent }]}>{fmt(onlineBalance.current_balance)}</Text>
                                                    <Text style={s.moneySubText}>Starting: {fmt(onlineBalance.starting_balance)}</Text>
                                                </View>
                                                <TouchableOpacity
                                                    style={[s.moneyEditBtn, { backgroundColor: colors.accent + '22' }]}
                                                    onPress={() => { setEditingMode('Online'); setEditAmount(String(onlineBalance.starting_balance)); setShowEditModal(true); }}
                                                >
                                                    <MaterialCommunityIcons name="pencil" size={16} color={colors.accent} />
                                                </TouchableOpacity>
                                            </View>
                                        )}

                                        {moneyData.length === 0 ? (
                                            <View style={s.emptyWrap}>
                                                <MaterialCommunityIcons name="cash-off" size={48} color={colors.textMuted} />
                                                <Text style={s.emptyText}>No payments recorded</Text>
                                            </View>
                                        ) : (
                                            <>
                                                <Text style={s.moneyTransactionTitle}>Transactions</Text>
                                                {filteredPayments.map((payment, idx) => (
                                                    <View key={`${payment.id}-${idx}`} style={[s.moneyStatementRow, { borderLeftColor: payment.mode === 'Cash' ? colors.success : colors.accent }]}>
                                                        <View style={{ flex: 1 }}>
                                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                                                <View style={[s.moneyIcon, { backgroundColor: (payment.mode === 'Cash' ? colors.success : colors.accent) + '22' }]}>
                                                                    <MaterialCommunityIcons
                                                                        name={payment.mode === 'Cash' ? 'cash-multiple' : 'wifi'}
                                                                        size={16}
                                                                        color={payment.mode === 'Cash' ? colors.success : colors.accent}
                                                                    />
                                                                </View>
                                                                <Text style={s.moneyMode}>{payment.mode} Payment</Text>
                                                            </View>
                                                            <Text style={s.moneyInvoiceNo}>Invoice: #{payment.invoice_number}</Text>
                                                            <Text style={s.moneyDate}>{new Date(payment.paid_at).toLocaleDateString()}</Text>
                                                            <View style={{ marginTop: 6, gap: 2 }}>
                                                                <Text style={[s.moneyBalanceInfo, { color: colors.textMuted }]}>Prev Balance: {fmt(payment.prev_balance)}</Text>
                                                                <Text style={[s.moneyBalanceInfo, { color: colors.textMuted }]}>Updated Balance: {fmt(payment.updated_balance)}</Text>
                                                            </View>
                                                        </View>
                                                        <View style={{ alignItems: 'flex-end', gap: 6 }}>
                                                            <Text style={[s.moneyAmount, { color: colors.success }]}>+{fmt(payment.amount)}</Text>
                                                            <TouchableOpacity
                                                                style={[s.moneyDeleteBtn, { backgroundColor: colors.danger + '22' }]}
                                                                onPress={() => setDeleteConfirmId(payment.id)}
                                                            >
                                                                <MaterialCommunityIcons name="trash-can" size={14} color={colors.danger} />
                                                            </TouchableOpacity>
                                                        </View>
                                                    </View>
                                                ))}
                                            </>
                                        )}
                                    </>
                                );
                            })()}
                            </ScrollView>

                            {/* Edit Balance Modal */}
                            {showEditModal && (
                                <View style={[s.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
                                    <View style={[s.modalContent, { backgroundColor: colors.bg }]}>
                                    <View style={s.modalHeader}>
                                        <Text style={s.modalTitle}>Edit {editingMode} Starting Balance</Text>
                                        <TouchableOpacity onPress={() => setShowEditModal(false)}>
                                            <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
                                        </TouchableOpacity>
                                    </View>
                                    <TextInput
                                        style={[s.modalInput, { color: colors.textPrimary, borderColor: colors.border }]}
                                        value={editAmount}
                                        onChangeText={setEditAmount}
                                        placeholder="0"
                                        placeholderTextColor={colors.textMuted}
                                        keyboardType="decimal-pad"
                                    />
                                    <View style={s.modalButtonGroup}>
                                        <TouchableOpacity
                                            style={[s.modalBtn, { backgroundColor: colors.bgCardSolid, borderColor: colors.border, borderWidth: 1 }]}
                                            onPress={() => setShowEditModal(false)}
                                        >
                                            <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Cancel</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[s.modalBtn, { backgroundColor: colors.accent }]}
                                            onPress={() => {
                                                const newAmount = parseFloat(editAmount) || 0;
                                                dbQueries.setStartingBalance(editingMode, newAmount);
                                                loadBalances();
                                                setShowEditModal(false);
                                            }}
                                        >
                                            <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                            )}

                            {/* Delete Payment Confirmation Modal */}
                            {deleteConfirmId !== null && (
                                <View style={[s.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
                                    <View style={[s.modalContent, { backgroundColor: colors.bg }]}>
                                        <View style={s.modalHeader}>
                                            <Text style={s.modalTitle}>Delete Transaction?</Text>
                                            <TouchableOpacity onPress={() => setDeleteConfirmId(null)}>
                                                <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
                                            </TouchableOpacity>
                                        </View>
                                        <Text style={[s.confirmText, { color: colors.textSecondary }]}>
                                            This will remove the payment and adjust the balance. This action cannot be undone.
                                        </Text>
                                        <View style={s.modalButtonGroup}>
                                            <TouchableOpacity
                                                style={[s.modalBtn, { backgroundColor: colors.bgCardSolid, borderColor: colors.border, borderWidth: 1 }]}
                                                onPress={() => setDeleteConfirmId(null)}
                                            >
                                                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Cancel</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                style={[s.modalBtn, { backgroundColor: colors.danger }]}
                                                onPress={() => {
                                                    try {
                                                        dbQueries.deletePayment(deleteConfirmId);
                                                        loadMoneyData();
                                                        loadBalances();
                                                        setDeleteConfirmId(null);
                                                    } catch (e) {
                                                        console.error('Error deleting payment:', e);
                                                    }
                                                }}
                                            >
                                                <Text style={{ color: '#fff', fontWeight: '700' }}>Delete</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            )}

                            {/* Clear All Confirmation Modal */}
                            {showClearAllConfirm && (
                                <View style={[s.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
                                    <View style={[s.modalContent, { backgroundColor: colors.bg }]}>
                                        <View style={s.modalHeader}>
                                            <Text style={s.modalTitle}>Clear All Transactions?</Text>
                                            <TouchableOpacity onPress={() => setShowClearAllConfirm(false)}>
                                                <MaterialCommunityIcons name="close" size={24} color={colors.textPrimary} />
                                            </TouchableOpacity>
                                        </View>
                                        <Text style={[s.confirmText, { color: colors.textSecondary }]}>
                                            This will delete all payments and reset balances to starting amounts. This action cannot be undone.
                                        </Text>
                                        <View style={s.modalButtonGroup}>
                                            <TouchableOpacity
                                                style={[s.modalBtn, { backgroundColor: colors.bgCardSolid, borderColor: colors.border, borderWidth: 1 }]}
                                                onPress={() => setShowClearAllConfirm(false)}
                                            >
                                                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Cancel</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                style={[s.modalBtn, { backgroundColor: colors.danger }]}
                                                onPress={() => {
                                                    try {
                                                        dbQueries.clearAllPayments();
                                                        loadMoneyData();
                                                        loadBalances();
                                                        setShowClearAllConfirm(false);
                                                    } catch (e) {
                                                        console.error('Error clearing all:', e);
                                                    }
                                                }}
                                            >
                                                <Text style={{ color: '#fff', fontWeight: '700' }}>Clear All</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            )}
                        </>
                    );
                })()}
            </SafeAreaView>
        </TouchableWithoutFeedback>
    );
}

const makeStyles = (c) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4, gap: 10 },
    headerTitle: { fontSize: 24, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    themeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.bgCardSolid, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    tabBar: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.border, marginBottom: 8 },
    tab: { paddingVertical: 9, marginRight: 16, borderBottomWidth: 2.5, borderBottomColor: 'transparent', paddingHorizontal: 2 },
    tabText: { fontSize: 13, fontWeight: '500', color: c.textSecondary, flexWrap: 'wrap' },
    searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 8, backgroundColor: c.bgCardSolid, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12, paddingVertical: 9 },
    searchInput: { flex: 1, fontSize: 14, color: c.textPrimary },
    scroll: { paddingHorizontal: 20, paddingBottom: 40 },
    heroCard: { backgroundColor: c.bgCardSolid, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: c.accent + '44', marginBottom: 14, shadowColor: c.accent, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 16, elevation: 8 },
    heroLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: c.accentLight, marginBottom: 6 },
    heroAmount: { fontSize: 32, fontWeight: '800', color: c.textPrimary, letterSpacing: -1, marginBottom: 12 },
    heroRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    heroPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.accentGlow, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
    heroPillText: { fontSize: 11, fontWeight: '600', flexWrap: 'wrap' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
    statCard: { width: '47.5%', backgroundColor: c.bgCardSolid, borderRadius: 14, padding: 14, borderWidth: 1, gap: 5 },
    statIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 3 },
    statValue: { fontSize: 15, fontWeight: '800' },
    statLabel: { fontSize: 11, color: c.textSecondary, fontWeight: '600', flexWrap: 'wrap' },
    statSub: { fontSize: 9, color: c.textMuted },
    sectionTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary, marginBottom: 10, flexWrap: 'wrap' },
    tableCard: { backgroundColor: c.bgCardSolid, borderRadius: 14, borderWidth: 1, borderColor: c.border, overflow: 'hidden', marginBottom: 18 },
    tableRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border, gap: 8 },
    tableLabel: { fontSize: 12, color: c.textSecondary },
    tableValue: { fontSize: 14, fontWeight: '600', color: c.textPrimary, flex: 1, textAlign: 'right' },
    analyticsCard: { backgroundColor: c.bgCardSolid, borderRadius: 14, borderWidth: 1, borderColor: c.border, marginBottom: 10, overflow: 'hidden' },
    analyticsCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
    analyticsAvatar: { width: 38, height: 38, borderRadius: 10, backgroundColor: c.accent + '22', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    analyticsAvatarText: { fontSize: 16, fontWeight: '800', color: c.accent },
    analyticsCardTitle: { fontSize: 14, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    analyticsCardSub: { fontSize: 11, color: c.textSecondary, marginTop: 1 },
    analyticsCardAmt: { fontSize: 14, fontWeight: '800', flexShrink: 0 },
    analyticsCardStats: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: c.border },
    acStat: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRightWidth: 1, borderRightColor: c.border },
    acStatLabel: { fontSize: 8, fontWeight: '700', letterSpacing: 0.4, color: c.textMuted, marginBottom: 3 },
    acStatValue: { fontSize: 12, fontWeight: '700', color: c.textPrimary },
    emptyWrap: { alignItems: 'center', paddingTop: 60, gap: 10 },
    emptyText: { fontSize: 13, color: c.textMuted, textAlign: 'center' },
    moneyFilterBar: { paddingHorizontal: 20, paddingVertical: 10, gap: 10 },
    moneyPaymentFilters: { flexDirection: 'row', gap: 6 },
    moneyFilterBtn: { flex: 1, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 7, backgroundColor: c.bgCardSolid, borderWidth: 1, borderColor: c.border, alignItems: 'center' },
    moneyFilterBtnText: { fontSize: 11, fontWeight: '600', color: c.textSecondary, flexWrap: 'wrap', textAlign: 'center' },
    clearAllBtn: { flexDirection: 'row', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    moneyBalanceCard: { backgroundColor: c.bgCardSolid, borderRadius: 14, padding: 14, borderWidth: 1, marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    moneyCardLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: c.textMuted, marginBottom: 3 },
    moneyCardAmount: { fontSize: 24, fontWeight: '800', color: c.textPrimary, marginBottom: 3 },
    moneySubText: { fontSize: 10, color: c.textSecondary, fontWeight: '500' },
    moneyEditBtn: { width: 38, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    moneyTransactionTitle: { fontSize: 13, fontWeight: '700', color: c.textPrimary, marginBottom: 10, marginTop: 6 },
    moneyStatementRow: { backgroundColor: c.bgCardSolid, borderRadius: 11, borderWidth: 1, borderColor: c.border, borderLeftWidth: 4, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'space-between' },
    moneyIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    moneyMode: { fontSize: 13, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    moneyInvoiceNo: { fontSize: 11, color: c.textSecondary, marginTop: 1 },
    moneyDate: { fontSize: 10, color: c.textMuted, marginTop: 1 },
    moneyBalanceInfo: { fontSize: 10, fontWeight: '500' },
    moneyAmount: { fontSize: 13, fontWeight: '800', flexShrink: 0 },
    moneyDeleteBtn: { width: 30, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
    modalContent: { borderRadius: 14, padding: 18, width: '85%', borderWidth: 1, borderColor: c.border },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10 },
    modalTitle: { fontSize: 15, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    confirmText: { fontSize: 13, lineHeight: 19, marginBottom: 18, fontWeight: '500', flexWrap: 'wrap' },
    modalInput: { borderRadius: 9, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginBottom: 14, fontWeight: '600' },
    modalButtonGroup: { flexDirection: 'row', gap: 9 },
    modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
});
