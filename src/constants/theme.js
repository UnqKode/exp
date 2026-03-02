// ——————————————————————————————————————
// BillPro Design System — Dark Theme
// ——————————————————————————————————————

export const colors = {
    // Backgrounds
    bg: '#0D0D14',
    bgCard: 'rgba(255,255,255,0.06)',
    bgCardSolid: '#16161F',
    bgModal: '#1A1A26',

    // Borders
    border: 'rgba(255,255,255,0.1)',

    // Accent - Electric Indigo
    accent: '#6C63FF',
    accentLight: '#9D97FF',
    accentGlow: 'rgba(108,99,255,0.3)',

    // Success
    success: '#34D399',
    successDim: 'rgba(52,211,153,0.15)',

    // Danger
    danger: '#F87171',
    dangerDim: 'rgba(248,113,113,0.15)',

    // Warning
    warning: '#FBBF24',
    warningDim: 'rgba(251,191,36,0.15)',

    // Text
    textPrimary: '#FFFFFF',
    textSecondary: 'rgba(255,255,255,0.55)',
    textMuted: 'rgba(255,255,255,0.3)',

    // Tab Bar
    tabBarBg: '#111118',
    tabBarBorder: 'rgba(255,255,255,0.08)',
    tabInactive: 'rgba(255,255,255,0.35)',
};

export const typography = {
    display: { fontSize: 32, fontWeight: '800', letterSpacing: -1 },
    h1: { fontSize: 26, fontWeight: '700', letterSpacing: -0.5 },
    h2: { fontSize: 20, fontWeight: '700' },
    h3: { fontSize: 17, fontWeight: '600' },
    body: { fontSize: 15, fontWeight: '400' },
    caption: { fontSize: 13, fontWeight: '400' },
    label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.5 },
};

export const radius = {
    sm: 8,
    md: 14,
    lg: 20,
    xl: 28,
    full: 999,
};

export const shadows = {
    accent: {
        shadowColor: '#6C63FF',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 16,
        elevation: 10,
    },
    card: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 6,
    },
};
