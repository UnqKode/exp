import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';

const useAuthStore = create((set) => ({
    isAuthenticated: false,
    user: { username: 'Admin' }, // Dummy display name
    loading: true,

    init: async () => {
        set({ loading: true });
        try {
            const hasAuth = await SecureStore.getItemAsync('isAuthenticated');
            if (hasAuth === 'true') {
                // Require biometric unlock every time app opens
                const hasHardware = await LocalAuthentication.hasHardwareAsync();
                const isEnrolled = await LocalAuthentication.isEnrolledAsync();

                if (!hasHardware || !isEnrolled) {
                    set({ isAuthenticated: true });
                } else {
                    const result = await LocalAuthentication.authenticateAsync({
                        promptMessage: 'Unlock BillPro',
                        fallbackLabel: 'Use Passcode',
                    });
                    if (result.success) {
                        set({ isAuthenticated: true });
                    } else {
                        set({ isAuthenticated: false });
                    }
                }
            } else {
                set({ isAuthenticated: false });
            }
        } catch (e) {
            console.error('Failed to init auth', e);
            set({ isAuthenticated: false });
        } finally {
            set({ loading: false });
        }
    },

    login: async () => {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();

        if (!hasHardware || !isEnrolled) {
            // Fallback for emulator or devices without biometric setup
            await SecureStore.setItemAsync('isAuthenticated', 'true');
            set({ isAuthenticated: true });
            return { success: true };
        }

        const result = await LocalAuthentication.authenticateAsync({
            promptMessage: 'Authenticate to access BillPro',
            fallbackLabel: 'Use Device Passcode',
        });

        if (result.success) {
            await SecureStore.setItemAsync('isAuthenticated', 'true');
            set({ isAuthenticated: true });
            return { success: true };
        }

        return { success: false, error: 'Authentication failed or canceled' };
    },

    logout: async () => {
        await SecureStore.deleteItemAsync('isAuthenticated');
        set({ isAuthenticated: false });
    },
}));

export default useAuthStore;
