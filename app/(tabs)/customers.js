import React, { useState, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    FlatList, Modal, TextInput, Platform,
    KeyboardAvoidingView, ScrollView, StatusBar, useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dbQueries } from '../../src/db/queries';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import useThemeStore from '../../src/store/useThemeStore';
import { getResponsivePadding } from '../../src/utils/responsive';

const BLANK = { name: '', phone: '', email: '', address: '', gstin: '' };

export default function CustomersScreen() {
    const { colors, isDark, toggle } = useThemeStore();
    const { width } = useWindowDimensions();
    const [customers, setCustomers] = useState([]);
    const [isModalVisible, setModalVisible] = useState(false);
    const [newCustomer, setNewCustomer] = useState(BLANK);
    const [saving, setSaving] = useState(false);
    const padding = getResponsivePadding(width);

    useFocusEffect(useCallback(() => { loadCustomers(); }, []));

    const loadCustomers = async () => {
        try { setCustomers(dbQueries.getCustomers()); } catch (e) { console.error(e); }
    };

    const handleAddCustomer = async () => {
        if (!newCustomer.name) { alert('Name is required'); return; }
        setSaving(true);
        try {
            dbQueries.addCustomer(newCustomer.name, newCustomer.phone, newCustomer.email, newCustomer.address, newCustomer.gstin);
            setModalVisible(false);
            setNewCustomer(BLANK);
            loadCustomers();
        } catch (e) { console.error(e); alert('Failed to add customer'); }
        finally { setSaving(false); }
    };

    const initials = (name) => name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const avatarHue = (name) => {
        const hues = [258, 0, 160, 40, 200, 280];
        return `hsl(${hues[name.charCodeAt(0) % hues.length]}, 70%, 60%)`;
    };

    const s = makeStyles(colors, padding);

    const Field = ({ label, ...props }) => (
        <View style={s.fieldWrap}>
            <Text style={s.fieldLabel}>{label}</Text>
            <TextInput style={s.fieldInput} placeholderTextColor={colors.textMuted} {...props} />
        </View>
    );

    return (
        <SafeAreaView style={s.safe} edges={['top']}>
            <StatusBar barStyle={colors.statusBar} />
            <View style={[s.header, { paddingHorizontal: padding }]}>
                <Text style={s.headerTitle}>Clients</Text>
                <View style={s.headerRight}>
                    <TouchableOpacity style={s.themeBtn} onPress={toggle}>
                        <MaterialCommunityIcons name={isDark ? 'weather-sunny' : 'weather-night'} size={18} color={colors.accent} />
                    </TouchableOpacity>
                    <TouchableOpacity style={s.addBtn} onPress={() => setModalVisible(true)}>
                        <MaterialCommunityIcons name="account-plus-outline" size={20} color="#fff" />
                        <Text style={s.addBtnText}>Add</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <FlatList
                data={customers}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                    <View style={s.card}>
                        <View style={[s.avatar, { backgroundColor: avatarHue(item.name) + '33' }]}>
                            <Text style={[s.avatarText, { color: avatarHue(item.name) }]}>{initials(item.name)}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={s.custName}>{item.name}</Text>
                            {item.phone ? <Text style={s.custSub}>{item.phone}</Text> : null}
                            {item.gstin ? <View style={s.gstinChip}><Text style={s.gstinText}>GST: {item.gstin}</Text></View> : null}
                        </View>
                        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
                    </View>
                )}
                contentContainerStyle={[s.list, { paddingHorizontal: padding }]}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                    <View style={s.emptyWrap}>
                        <MaterialCommunityIcons name="account-multiple-outline" size={56} color={colors.textMuted} />
                        <Text style={s.emptyTitle}>No Clients Yet</Text>
                        <Text style={s.emptyDesc}>Add your first client to create invoices</Text>
                    </View>
                }
            />

            <Modal visible={isModalVisible} animationType="slide" presentationStyle="pageSheet">
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.bgModal }}>
                    <View style={s.modalHeader}>
                        <Text style={s.modalTitle}>New Client</Text>
                        <TouchableOpacity onPress={() => setModalVisible(false)} style={s.closeBtn}>
                            <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
                        </TouchableOpacity>
                    </View>
                    <ScrollView contentContainerStyle={[s.modalBody, { paddingHorizontal: padding }]} keyboardShouldPersistTaps="handled">
                        <Field label="Full Name *" value={newCustomer.name} onChangeText={(v) => setNewCustomer(p => ({ ...p, name: v }))} placeholder="e.g. Ratan Tata" />
                        <Field label="Phone" value={newCustomer.phone} onChangeText={(v) => setNewCustomer(p => ({ ...p, phone: v }))} placeholder="+91 98765 43210" keyboardType="phone-pad" />
                        <Field label="Email" value={newCustomer.email} onChangeText={(v) => setNewCustomer(p => ({ ...p, email: v }))} placeholder="email@example.com" keyboardType="email-address" autoCapitalize="none" />
                        <Field label="Address" value={newCustomer.address} onChangeText={(v) => setNewCustomer(p => ({ ...p, address: v }))} placeholder="Full address" multiline numberOfLines={3} />
                        <Field label="GSTIN (Optional)" value={newCustomer.gstin} onChangeText={(v) => setNewCustomer(p => ({ ...p, gstin: v }))} placeholder="22AAAAA0000A1Z5" autoCapitalize="characters" />
                        <TouchableOpacity style={s.saveBtn} onPress={handleAddCustomer} disabled={saving}>
                            <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Save Client'}</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView>
    );
}

const makeStyles = (c, padding = 20) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, paddingBottom: 10, gap: 10 },
    headerTitle: { fontSize: 24, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
    themeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.bgCardSolid, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
    addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.accent, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, shadowColor: c.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
    addBtnText: { color: '#fff', fontWeight: '700', fontSize: 12, flexWrap: 'wrap', textAlign: 'center' },
    list: { paddingBottom: 40 },
    card: { backgroundColor: c.bgCardSolid, borderRadius: 14, marginBottom: 10, borderWidth: 1, borderColor: c.border, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
    avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    avatarText: { fontSize: 16, fontWeight: '800' },
    custName: { fontSize: 14, fontWeight: '600', color: c.textPrimary, marginBottom: 2, flex: 1, flexWrap: 'wrap' },
    custSub: { fontSize: 11, color: c.textSecondary },
    gstinChip: { backgroundColor: c.successDim, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, alignSelf: 'flex-start', marginTop: 3 },
    gstinText: { fontSize: 9, fontWeight: '700', color: c.success },
    emptyWrap: { alignItems: 'center', paddingTop: 80, gap: 10 },
    emptyTitle: { fontSize: 16, fontWeight: '600', color: c.textSecondary, marginTop: 10, textAlign: 'center' },
    emptyDesc: { fontSize: 12, color: c.textMuted, textAlign: 'center' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: c.border },
    modalTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    closeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.bgCard, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    modalBody: { paddingBottom: 60 },
    fieldWrap: { marginBottom: 12 },
    fieldLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: c.textSecondary, marginBottom: 5 },
    fieldInput: { backgroundColor: c.bgCard, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: c.textPrimary },
    saveBtn: { backgroundColor: c.accent, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 10, shadowColor: c.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
    saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700', flexWrap: 'wrap', textAlign: 'center' },
});
