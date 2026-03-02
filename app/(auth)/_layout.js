import { Stack, Redirect } from 'expo-router';
import useAuthStore from '../../src/store/useAuthStore';

export default function AuthLayout() {
    const { isAuthenticated } = useAuthStore();

    if (isAuthenticated) {
        return <Redirect href="/(tabs)/dashboard" />;
    }

    return (
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
        </Stack>
    );
}
