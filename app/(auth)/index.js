import { Redirect } from 'expo-router';
import useAuthStore from '../../src/store/useAuthStore';

// (auth)/index.js - redirect to login if not authed, or to dashboard if already authed
export default function AuthIndex() {
    const { isAuthenticated } = useAuthStore();
    if (isAuthenticated) return <Redirect href="/(tabs)/dashboard" />;
    return <Redirect href="/(auth)/login" />;
}
