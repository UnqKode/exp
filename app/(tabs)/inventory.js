import React, { useState, useCallback, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, FlatList,
    Modal, TextInput, Platform, KeyboardAvoidingView,
    ScrollView, Image, Alert, StatusBar, Animated, useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dbQueries } from '../../src/db/queries';
import * as ImagePicker from 'expo-image-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import useThemeStore from '../../src/store/useThemeStore';
import { Swipeable } from 'react-native-gesture-handler';
import { getResponsivePadding } from '../../src/utils/responsive';

const UNITS = ['sqft', 'kg'];
const BLANK = { name: '', sku: '', barcode: '', unit: 'sqft', cost_price: '', stock_quantity: '0', image_uri: null };

// Defined OUTSIDE the component so React doesn't recreate it on every render
// (which would cause keyboards to dismiss after each keystroke)
const Field = ({ label, colors, style, ...props }) => (
    <View style={{ marginBottom: 14 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.5, color: colors.textSecondary, marginBottom: 6 }}>{label}</Text>
        <TextInput
            style={[{ backgroundColor: colors.bgCard, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.textPrimary }, style]}
            placeholderTextColor={colors.textMuted}
            {...props}
        />
    </View>
);

export default function InventoryScreen() {
    const { colors, isDark, toggle } = useThemeStore();
    const { width } = useWindowDimensions();
    const padding = getResponsivePadding(width);
    const [products, setProducts] = useState([]);
    const [stockSummary, setStockSummary] = useState({ total_stock_value: 0, total_units: 0 });
    const [isAddModal, setAddModal] = useState(false);
    const [isEditModal, setEditModal] = useState(false);
    const [form, setForm] = useState(BLANK);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    // For add-qty prompt on Android
    const [qtyModal, setQtyModal] = useState({ visible: false, item: null, value: '' });
    const swipeRefs = useRef({});

    const closeAllSwipeables = (exceptId) => {
        Object.entries(swipeRefs.current).forEach(([id, ref]) => {
            if (String(id) !== String(exceptId) && ref) ref.close();
        });
    };

    useFocusEffect(useCallback(() => { loadProducts(); }, []));

    const loadProducts = () => {
        try {
            setProducts(dbQueries.getProducts());
            setStockSummary(dbQueries.getStockSummary());
        } catch (e) { console.error(e); }
    };

    const handleDeleteProduct = (item) => {
        Alert.alert('Delete Product', `Delete "${item.name}"? This cannot be undone.`, [
            { text: 'Cancel', style: 'cancel', onPress: () => swipeRefs.current[item.id]?.close() },
            {
                text: 'Delete', style: 'destructive', onPress: () => {
                    try { dbQueries.deleteProduct(item.id); loadProducts(); }
                    catch (e) { alert('Failed to delete: ' + e.message); }
                }
            }
        ]);
    };

    const handleAddQty = (item) => {
        if (Platform.OS === 'ios') {
            Alert.prompt(
                'Add Stock',
                `Add quantity to "${item.name}" (current: ${item.stock_quantity})`,
                (val) => {
                    const n = parseInt(val, 10);
                    if (!isNaN(n) && n > 0) {
                        try { dbQueries.adjustStock(item.id, n); loadProducts(); }
                        catch (e) { alert(e.message); }
                    }
                    swipeRefs.current[item.id]?.close();
                },
                'plain-text', '', 'numeric'
            );
        } else {
            setQtyModal({ visible: true, item, value: '' });
        }
    };

    const confirmAddQty = () => {
        const n = parseInt(qtyModal.value, 10);
        if (!isNaN(n) && n > 0) {
            try { dbQueries.adjustStock(qtyModal.item.id, n); loadProducts(); }
            catch (e) { alert(e.message); }
        }
        swipeRefs.current[qtyModal.item?.id]?.close();
        setQtyModal({ visible: false, item: null, value: '' });
    };

    const openEdit = (item) => {
        setForm({
            name: item.name, sku: item.sku || '', barcode: item.barcode || '',
            unit: item.unit || 'pcs', cost_price: item.cost_price?.toString() || '',
            stock_quantity: item.stock_quantity?.toString() || '0', image_uri: item.image_uri || null
        });
        setEditingId(item.id);
        setEditModal(true);
    };

    const handleSave = (isEdit) => {
        if (!form.name || !form.cost_price) { alert('Name and Cost Price are required'); return; }
        setSaving(true);
        try {
            if (isEdit) {
                dbQueries.updateProduct(editingId, form.name, form.sku, form.barcode, form.unit,
                    parseFloat(form.cost_price), parseInt(form.stock_quantity, 10) || 0, form.image_uri);
                setEditModal(false);
            } else {
                dbQueries.addProduct(form.name, form.sku, form.barcode, form.unit,
                    parseFloat(form.cost_price), parseInt(form.stock_quantity, 10) || 0, form.image_uri);
                setAddModal(false);
            }
            setForm(BLANK);
            setEditingId(null);
            loadProducts();
        } catch (e) { console.error(e); alert('Failed to save product'); }
        finally { setSaving(false); }
    };

    const pickImageGallery = async () => {
        let r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5 });
        if (!r.canceled) setForm(p => ({ ...p, image_uri: r.assets[0].uri }));
    };

    const takePhoto = async () => {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) { alert('Camera permission required'); return; }
        let r = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.5 });
        if (!r.canceled) setForm(p => ({ ...p, image_uri: r.assets[0].uri }));
    };

    const handleImageOptions = () => Alert.alert('Product Photo', 'Choose a source', [
        { text: '📷 Camera', onPress: takePhoto },
        { text: '🖼 Gallery', onPress: pickImageGallery },
        { text: 'Cancel', style: 'cancel' }
    ]);

    const s = makeStyles(colors);

    const ProductForm = ({ isEdit }) => (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.bgModal }}>
            <View style={s.modalHeader}>
                <Text style={s.modalTitle}>{isEdit ? 'Edit Product' : 'New Product'}</Text>
                <TouchableOpacity onPress={() => { isEdit ? setEditModal(false) : setAddModal(false); setForm(BLANK); }} style={s.closeBtn}>
                    <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
                <TouchableOpacity style={s.imgPickerArea} onPress={handleImageOptions}>
                    {form.image_uri
                        ? <Image source={{ uri: form.image_uri }} style={s.imgPickerPreview} />
                        : <View style={s.imgPickerPlaceholder}>
                            <MaterialCommunityIcons name="camera-plus-outline" size={34} color={colors.accent} />
                            <Text style={s.imgPickerText}>Add Product Photo</Text>
                        </View>
                    }
                </TouchableOpacity>

                <Field label="Product Name *" colors={colors} value={form.name} onChangeText={(v) => setForm(p => ({ ...p, name: v }))} placeholder="e.g. Wireless Headphones" />
                <Field label="SKU (Optional)" colors={colors} value={form.sku} onChangeText={(v) => setForm(p => ({ ...p, sku: v }))} placeholder="e.g. SKU-001" />
                <Field label="Barcode (Optional)" colors={colors} value={form.barcode} onChangeText={(v) => setForm(p => ({ ...p, barcode: v }))} placeholder="Scan or type barcode" keyboardType="numeric" />

                {/* Unit Picker */}
                <Text style={s.unitLabel}>Unit</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                    <View style={{ flexDirection: 'row', gap: 8, paddingRight: 16 }}>
                        {UNITS.map(u => (
                            <TouchableOpacity
                                key={u}
                                style={[s.unitChip, form.unit === u && { backgroundColor: colors.accent, borderColor: colors.accent }]}
                                onPress={() => setForm(p => ({ ...p, unit: u }))}
                            >
                                <Text style={[s.unitChipText, form.unit === u && { color: '#fff' }]}>{u}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </ScrollView>

                <View style={s.rowFields}>
                    <View style={{ flex: 1 }}>
                        <Field label="Cost Price (₹) *" colors={colors} value={form.cost_price} onChangeText={(v) => setForm(p => ({ ...p, cost_price: v }))} placeholder="0.00" keyboardType="decimal-pad" />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Field label="Stock Quantity" colors={colors} value={form.stock_quantity} onChangeText={(v) => setForm(p => ({ ...p, stock_quantity: v }))} placeholder="0" keyboardType="numeric" />
                    </View>
                </View>

                <View style={s.noteBox}>
                    <MaterialCommunityIcons name="information-outline" size={16} color={colors.accent} />
                    <Text style={s.noteText}>Selling price is set per invoice — not stored here.</Text>
                </View>
                <TouchableOpacity style={s.saveBtn} onPress={() => handleSave(isEdit)} disabled={saving}>
                    <Text style={s.saveBtnText}>{saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Product'}</Text>
                </TouchableOpacity>
            </ScrollView>
        </KeyboardAvoidingView>
    );

    return (
        <SafeAreaView style={s.safe} edges={['top']}>
            <StatusBar barStyle={colors.statusBar} />
            <View style={s.header}>
                <Text style={s.headerTitle}>Stock</Text>
                <View style={s.headerRight}>
                    <TouchableOpacity style={s.themeBtn} onPress={toggle}>
                        <MaterialCommunityIcons name={isDark ? 'weather-sunny' : 'weather-night'} size={18} color={colors.accent} />
                    </TouchableOpacity>
                    <TouchableOpacity style={s.addBtn} onPress={() => { setForm(BLANK); setAddModal(true); }}>
                        <MaterialCommunityIcons name="plus" size={20} color="#fff" />
                        <Text style={s.addBtnText}>Add</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Stock Value Banner */}
            <View style={s.stockBanner}>
                <View style={s.stockBannerItem}>
                    <Text style={s.stockBannerLabel}>STOCK VALUE</Text>
                    <Text style={s.stockBannerValue}>₹{(stockSummary.total_stock_value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</Text>
                </View>
                <View style={s.stockBannerDivider} />
                <View style={s.stockBannerItem}>
                    <Text style={s.stockBannerLabel}>TOTAL UNITS</Text>
                    <Text style={s.stockBannerValue}>{stockSummary.total_units || 0}</Text>
                </View>
                <View style={s.stockBannerDivider} />
                <View style={s.stockBannerItem}>
                    <Text style={s.stockBannerLabel}>PRODUCTS</Text>
                    <Text style={s.stockBannerValue}>{products.length}</Text>
                </View>
            </View>

            <FlatList
                data={products}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                    <Swipeable
                        ref={(ref) => { swipeRefs.current[item.id] = ref; }}
                        onSwipeableOpen={() => closeAllSwipeables(item.id)}
                        overshootLeft={false}
                        overshootRight={false}
                        renderLeftActions={(progress, dragX) => {
                            const scale = dragX.interpolate({ inputRange: [0, 80], outputRange: [0.8, 1], extrapolate: 'clamp' });
                            return (
                                <TouchableOpacity style={s.addQtyAction} onPress={() => handleAddQty(item)}>
                                    <Animated.View style={{ alignItems: 'center', transform: [{ scale }] }}>
                                        <MaterialCommunityIcons name="plus-box-outline" size={26} color="#fff" />
                                        <Text style={s.swipeActionText}>{'Add\nQty'}</Text>
                                    </Animated.View>
                                </TouchableOpacity>
                            );
                        }}
                        renderRightActions={(progress, dragX) => {
                            const scale = dragX.interpolate({ inputRange: [-80, 0], outputRange: [1, 0.8], extrapolate: 'clamp' });
                            return (
                                <TouchableOpacity style={s.deleteAction} onPress={() => handleDeleteProduct(item)}>
                                    <Animated.View style={{ alignItems: 'center', transform: [{ scale }] }}>
                                        <MaterialCommunityIcons name="trash-can-outline" size={26} color="#fff" />
                                        <Text style={s.swipeActionText}>Delete</Text>
                                    </Animated.View>
                                </TouchableOpacity>
                            );
                        }}
                    >
                        <View style={s.card}>
                            {item.image_uri
                                ? <Image source={{ uri: item.image_uri }} style={s.productImg} />
                                : <View style={s.productImgPlaceholder}><MaterialCommunityIcons name="cube-outline" size={28} color={colors.textMuted} /></View>
                            }
                            <View style={s.cardBody}>
                                <View style={s.cardTopRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={s.productName}>{item.name}</Text>
                                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
                                            {item.sku ? <Text style={s.sku}>SKU: {item.sku}</Text> : null}
                                            {item.unit ? <Text style={s.unitTag}>{item.unit}</Text> : null}
                                        </View>
                                    </View>
                                    <View style={{ flexDirection: 'row', gap: 6 }}>
                                        <TouchableOpacity onPress={() => openEdit(item)} style={[s.cardActionBtn, { backgroundColor: colors.accentGlow }]}>
                                            <MaterialCommunityIcons name="pencil-outline" size={15} color={colors.accent} />
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={() => handleDeleteProduct(item)} style={[s.cardActionBtn, { backgroundColor: colors.dangerDim }]}>
                                            <MaterialCommunityIcons name="trash-can-outline" size={15} color={colors.danger} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                                <View style={s.cardRow}>
                                    <View>
                                        <Text style={s.costLabel}>COST PRICE</Text>
                                        <Text style={s.productCost}>₹{(item.cost_price || 0).toFixed(2)}</Text>
                                    </View>
                                    <View>
                                        <Text style={s.costLabel}>STOCK VALUE</Text>
                                        <Text style={s.stockValue}>₹{((item.cost_price || 0) * item.stock_quantity).toFixed(2)}</Text>
                                    </View>
                                </View>
                                <View style={[s.stockPill, { backgroundColor: item.stock_quantity > 0 ? colors.successDim : colors.dangerDim }]}>
                                    <MaterialCommunityIcons name="package-variant" size={12} color={item.stock_quantity > 0 ? colors.success : colors.danger} />
                                    <Text style={[s.stockText, { color: item.stock_quantity > 0 ? colors.success : colors.danger }]}>
                                        {item.stock_quantity} {item.unit || 'pcs'} in stock
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </Swipeable>
                )}
                contentContainerStyle={s.list}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                    <View style={s.emptyWrap}>
                        <MaterialCommunityIcons name="cube-off-outline" size={56} color={colors.textMuted} />
                        <Text style={s.emptyTitle}>No Products</Text>
                        <Text style={s.emptyDesc}>Add your first product to get started</Text>
                    </View>
                }
            />

            {/* Add Modal */}
            <Modal visible={isAddModal} animationType="slide" presentationStyle="pageSheet">
                <ProductForm isEdit={false} />
            </Modal>

            {/* Edit Modal */}
            <Modal visible={isEditModal} animationType="slide" presentationStyle="pageSheet">
                <ProductForm isEdit={true} />
            </Modal>

            {/* Android Add Qty Modal */}
            <Modal visible={qtyModal.visible} transparent animationType="fade">
                <View style={s.qtyOverlay}>
                    <KeyboardAvoidingView behavior="padding">
                        <View style={s.qtyBox}>
                            <Text style={s.qtyBoxTitle}>Add Stock</Text>
                            {qtyModal.item && <Text style={s.qtyBoxSub}>Current: {qtyModal.item.stock_quantity} {qtyModal.item.unit || 'pcs'}</Text>}
                            <TextInput
                                style={s.qtyInput}
                                value={qtyModal.value}
                                onChangeText={(v) => setQtyModal(q => ({ ...q, value: v }))}
                                keyboardType="numeric"
                                placeholder="Enter quantity to add"
                                placeholderTextColor="#888"
                                autoFocus
                            />
                            <View style={s.qtyBtns}>
                                <TouchableOpacity style={s.qtyCancelBtn} onPress={() => { swipeRefs.current[qtyModal.item?.id]?.close(); setQtyModal({ visible: false, item: null, value: '' }); }}>
                                    <Text style={s.qtyCancelText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={s.qtyConfirmBtn} onPress={confirmAddQty}>
                                    <Text style={s.qtyConfirmText}>Add</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 8 },
    headerTitle: { fontSize: 24, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
    themeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.bgCardSolid, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
    addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.accent, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, shadowColor: c.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
    addBtnText: { color: '#fff', fontWeight: '700', fontSize: 12, flexWrap: 'wrap', textAlign: 'center' },
    stockBanner: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 10, backgroundColor: c.bgCardSolid, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 14, alignItems: 'center', gap: 8 },
    stockBannerItem: { flex: 1, alignItems: 'center' },
    stockBannerLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5, color: c.textMuted, marginBottom: 3 },
    stockBannerValue: { fontSize: 15, fontWeight: '800', color: c.textPrimary },
    stockBannerDivider: { width: 1, height: 30, backgroundColor: c.border },
    list: { paddingHorizontal: 20, paddingBottom: 40 },
    card: { backgroundColor: c.bgCardSolid, borderRadius: 14, marginBottom: 12, borderWidth: 1, borderColor: c.border, flexDirection: 'row', overflow: 'hidden' },
    productImg: { width: 80, height: '100%', minHeight: 80 },
    productImgPlaceholder: { width: 80, minHeight: 80, backgroundColor: c.bgCard, alignItems: 'center', justifyContent: 'center' },
    cardBody: { flex: 1, padding: 12, gap: 3 },
    cardTopRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 5, gap: 6 },
    cardActionBtn: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    productName: { fontSize: 14, fontWeight: '600', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    sku: { fontSize: 10, color: c.textMuted },
    unitTag: { fontSize: 10, fontWeight: '700', color: c.accent, backgroundColor: c.accentGlow, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3 },
    cardRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 },
    costLabel: { fontSize: 9, fontWeight: '600', color: c.textMuted, letterSpacing: 0.2, marginBottom: 1 },
    productCost: { fontSize: 14, fontWeight: '700', color: c.textPrimary },
    stockValue: { fontSize: 14, fontWeight: '700', color: c.accent },
    stockPill: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, marginTop: 3 },
    stockText: { fontSize: 10, fontWeight: '600' },
    emptyWrap: { alignItems: 'center', paddingTop: 80, gap: 10 },
    emptyTitle: { fontSize: 16, fontWeight: '600', color: c.textSecondary, marginTop: 10, textAlign: 'center' },
    emptyDesc: { fontSize: 12, color: c.textMuted, textAlign: 'center' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: c.border, gap: 10 },
    modalTitle: { fontSize: 18, fontWeight: '700', color: c.textPrimary, flex: 1, flexWrap: 'wrap' },
    closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.bgCard, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    modalBody: { paddingBottom: 60 },
    imgPickerArea: { borderRadius: 14, overflow: 'hidden', marginBottom: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.accent },
    imgPickerPreview: { width: '100%', height: 160 },
    imgPickerPlaceholder: { height: 110, alignItems: 'center', justifyContent: 'center', gap: 6 },
    imgPickerText: { fontSize: 13, color: c.accent },
    unitLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: c.textSecondary, marginBottom: 7 },
    unitChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1.5, borderColor: c.border, backgroundColor: c.bgCard },
    unitChipText: { fontSize: 12, fontWeight: '600', color: c.textSecondary, flexWrap: 'wrap', textAlign: 'center' },
    rowFields: { flexDirection: 'row', gap: 10 },
    noteBox: { flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: c.accentGlow, borderRadius: 9, padding: 10, marginBottom: 18 },
    noteText: { fontSize: 12, color: c.accentLight, flex: 1, flexWrap: 'wrap' },
    saveBtn: { backgroundColor: c.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', shadowColor: c.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
    saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700', flexWrap: 'wrap', textAlign: 'center' },
    swipeHint: { fontSize: 10, color: c.textMuted, textAlign: 'center', marginBottom: 3, paddingHorizontal: 20 },
    addQtyAction: { backgroundColor: '#3b82f6', justifyContent: 'center', alignItems: 'center', width: 80, borderRadius: 14, marginBottom: 12, marginRight: 6 },
    deleteAction: { backgroundColor: '#ef4444', justifyContent: 'center', alignItems: 'center', width: 80, borderRadius: 14, marginBottom: 12, marginLeft: 6 },
    swipeActionText: { color: '#fff', fontSize: 10, fontWeight: '700', textAlign: 'center', marginTop: 3, flexWrap: 'wrap' },
    qtyOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 25 },
    qtyBox: { backgroundColor: c.bgCardSolid, borderRadius: 18, padding: 20, gap: 12 },
    qtyBoxTitle: { fontSize: 17, fontWeight: '700', color: c.textPrimary },
    qtyBoxSub: { fontSize: 12, color: c.textSecondary },
    qtyInput: { backgroundColor: c.bgCard, borderRadius: 10, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14, paddingVertical: 12, fontSize: 18, fontWeight: '700', color: c.textPrimary },
    qtyBtns: { flexDirection: 'row', gap: 10 },
    qtyCancelBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: c.border, alignItems: 'center' },
    qtyCancelText: { color: c.textSecondary, fontWeight: '600', flexWrap: 'wrap', textAlign: 'center' },
    qtyConfirmBtn: { flex: 2, paddingVertical: 11, borderRadius: 10, backgroundColor: '#3b82f6', alignItems: 'center' },
    qtyConfirmText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
