import { create } from 'zustand';

const darkColors = {
    bg: '#0D0D14',
    bgCard: 'rgba(255,255,255,0.06)',
    bgCardSolid: '#16161F',
    bgModal: '#1A1A26',
    border: 'rgba(255,255,255,0.1)',
    accent: '#6C63FF',
    accentLight: '#9D97FF',
    accentGlow: 'rgba(108,99,255,0.3)',
    success: '#34D399',
    successDim: 'rgba(52,211,153,0.15)',
    danger: '#F87171',
    dangerDim: 'rgba(248,113,113,0.15)',
    warning: '#FBBF24',
    warningDim: 'rgba(251,191,36,0.15)',
    textPrimary: '#FFFFFF',
    textSecondary: 'rgba(255,255,255,0.55)',
    textMuted: 'rgba(255,255,255,0.3)',
    tabBarBg: '#111118',
    tabBarBorder: 'rgba(255,255,255,0.08)',
    tabInactive: 'rgba(255,255,255,0.35)',
    statusBar: 'light-content',
};

const lightColors = {
    bg: '#F0F2FF',
    bgCard: 'rgba(0,0,0,0.04)',
    bgCardSolid: '#FFFFFF',
    bgModal: '#F5F5FF',
    border: 'rgba(0,0,0,0.08)',
    accent: '#6C63FF',
    accentLight: '#5550CC',
    accentGlow: 'rgba(108,99,255,0.12)',
    success: '#059669',
    successDim: 'rgba(5,150,105,0.12)',
    danger: '#DC2626',
    dangerDim: 'rgba(220,38,38,0.1)',
    warning: '#D97706',
    warningDim: 'rgba(217,119,6,0.1)',
    textPrimary: '#0D0D20',
    textSecondary: 'rgba(13,13,32,0.55)',
    textMuted: 'rgba(13,13,32,0.35)',
    tabBarBg: '#FFFFFF',
    tabBarBorder: 'rgba(0,0,0,0.08)',
    tabInactive: 'rgba(0,0,0,0.35)',
    statusBar: 'dark-content',
};

const useThemeStore = create((set, get) => ({
    isDark: true,
    colors: darkColors,
    toggle: () => {
        const isDark = !get().isDark;
        set({ isDark, colors: isDark ? darkColors : lightColors });
    },
}));

export default useThemeStore;
export { darkColors, lightColors };
