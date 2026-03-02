import { Tabs, Redirect } from 'expo-router';
import useAuthStore from '../../src/store/useAuthStore';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import useThemeStore from '../../src/store/useThemeStore';
import { Platform, useWindowDimensions } from 'react-native';

export default function TabLayout() {
    const { isAuthenticated } = useAuthStore();
    const { colors } = useThemeStore();
    const { width } = useWindowDimensions();
    const isTablet = width > 768;

    if (!isAuthenticated) return <Redirect href="/(auth)/login" />;

    return (
        <Tabs screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.tabInactive,
            tabBarStyle: {
                backgroundColor: colors.tabBarBg,
                borderTopWidth: 1,
                borderTopColor: colors.tabBarBorder,
                height: isTablet 
                    ? (Platform.OS === 'ios' ? 60 : 56)
                    : (Platform.OS === 'ios' ? 84 : 64),
                paddingBottom: isTablet 
                    ? (Platform.OS === 'ios' ? 4 : 4)
                    : (Platform.OS === 'ios' ? 24 : 8),
                paddingTop: 4,
            },
            tabBarLabelStyle: { 
                fontSize: isTablet ? 9 : 10, 
                fontWeight: '600', 
                letterSpacing: 0.2 
            },
        }}>
            <Tabs.Screen name="dashboard" options={{ title: 'Home', tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="view-dashboard-outline" size={size} color={color} /> }} />
            <Tabs.Screen name="invoices" options={{ title: 'Invoices', tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="receipt-outline" size={size} color={color} /> }} />
            <Tabs.Screen name="inventory" options={{ title: 'Stock', tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="cube-outline" size={size} color={color} /> }} />
            <Tabs.Screen name="customers" options={{ title: 'Clients', tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="account-multiple-outline" size={size} color={color} /> }} />
            <Tabs.Screen name="dues" options={{ title: 'Dues', tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="clock-alert-outline" size={size} color={color} /> }} />
            <Tabs.Screen name="reports" options={{ title: 'Reports', tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="chart-line" size={size} color={color} /> }} />
        </Tabs>
    );
}
