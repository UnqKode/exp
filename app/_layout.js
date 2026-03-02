import { useEffect } from 'react';
import { Stack } from 'expo-router';
import useAuthStore from '../src/store/useAuthStore';
import { ActivityIndicator, View, LogBox } from 'react-native';
import useThemeStore from '../src/store/useThemeStore';
import { initDB } from '../src/db/schema';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

LogBox.ignoreLogs([
    'Unable to activate keep awake',
    'SafeAreaView has been deprecated',
]);

export default function RootLayout() {
    const { init, loading } = useAuthStore();
    const { colors } = useThemeStore();

    useEffect(() => {
        initDB(); // Initialize SQLite schema
        init();   // Check SecureStore for logged in user
    }, []);

    if (loading) {
        return (
            <GestureHandlerRootView style={{ flex: 1 }}>
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg }}>
                    <ActivityIndicator size="large" color={colors.accent} />
                </View>
            </GestureHandlerRootView>
        );
    }

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                    name="invoices/create"
                    options={{
                        headerShown: false,
                        presentation: 'modal',
                        animation: 'slide_from_bottom',
                    }}
                />
                <Stack.Screen
                    name="invoices/[id]"
                    options={{ headerShown: false }}
                />
            </Stack>
        </GestureHandlerRootView>
    );
}
