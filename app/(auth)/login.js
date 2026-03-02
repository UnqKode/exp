import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import useAuthStore from '../../src/store/useAuthStore';
import useThemeStore from '../../src/store/useThemeStore';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function LoginScreen() {
    const router = useRouter();
    const { login } = useAuthStore();
    const { colors } = useThemeStore();
    const [loading, setLoading] = useState(false);

    const handleUnlock = async () => {
        setLoading(true);
        try {
            const res = await login();
            if (res && res.success) {
                router.replace('/(tabs)/dashboard');
            } else {
                alert(res?.error || 'Authentication failed');
            }
        } catch (e) {
            console.error(e);
            alert('Something went wrong');
        } finally {
            setLoading(false);
        }
    };

    const s = makeStyles(colors);

    return (
        <SafeAreaView style={s.safe}>
            <View style={s.container}>
                {/* Logo */}
                <View style={s.logoBlock}>
                    <View style={s.logoIcon}>
                        <MaterialCommunityIcons name="lightning-bolt" size={32} color="#fff" />
                    </View>
                    <Text style={s.appName}>BillPro</Text>
                    <Text style={s.appTagline}>Secure Billing</Text>
                </View>

                {/* Unlock Button */}
                <TouchableOpacity style={s.unlockBtn} onPress={handleUnlock} disabled={loading}>
                    {loading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <>
                            <MaterialCommunityIcons name="face-recognition" size={24} color="#fff" />
                            <Text style={s.unlockBtnText}>Unlock to Continue</Text>
                        </>
                    )}
                </TouchableOpacity>

                <Text style={s.helperText}>
                    Use Face ID, Touch ID, or your device passcode to access your billing data securely.
                </Text>
            </View>
        </SafeAreaView>
    );
}

const makeStyles = (c) => StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
    logoBlock: { alignItems: 'center', marginBottom: 60 },
    logoIcon: {
        width: 70, height: 70, borderRadius: 20, backgroundColor: c.accent,
        alignItems: 'center', justifyContent: 'center', marginBottom: 16,
        shadowColor: c.accent, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 10,
    },
    appName: { fontSize: 32, fontWeight: '800', color: c.textPrimary, letterSpacing: -1, marginBottom: 4 },
    appTagline: { fontSize: 15, color: c.textSecondary },
    unlockBtn: {
        backgroundColor: c.accent, borderRadius: 16, width: '100%', height: 60,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
        shadowColor: c.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
    },
    unlockBtnText: { color: '#fff', fontSize: 18, fontWeight: '700' },
    helperText: { textAlign: 'center', marginTop: 30, color: c.textMuted, fontSize: 13, lineHeight: 20 },
});
