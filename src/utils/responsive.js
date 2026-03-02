import { useWindowDimensions } from 'react-native';

// Breakpoints for responsive design
export const BREAKPOINTS = {
    PHONE: 600,
    TABLET: 900,
    LARGE_TABLET: 1200,
};

export const useResponsive = () => {
    const { width, height } = useWindowDimensions();
    
    const isPhone = width < BREAKPOINTS.PHONE;
    const isTablet = width >= BREAKPOINTS.PHONE && width < BREAKPOINTS.LARGE_TABLET;
    const isLargeTablet = width >= BREAKPOINTS.LARGE_TABLET;
    const isLandscape = width > height;
    
    return {
        width,
        height,
        isPhone,
        isTablet,
        isLargeTablet,
        isLandscape,
        isTabletOrLarger: isTablet || isLargeTablet,
    };
};

// Helper function to get responsive padding based on screen size
export const getResponsivePadding = (width) => {
    if (width > BREAKPOINTS.LARGE_TABLET) return 32;
    if (width > BREAKPOINTS.TABLET) return 28;
    if (width > BREAKPOINTS.PHONE) return 24;
    return 16;
};

// Helper function to get responsive font sizes
export const getResponsiveFontSize = (baseSize, width) => {
    if (width > BREAKPOINTS.LARGE_TABLET) return baseSize * 1.1;
    if (width > BREAKPOINTS.TABLET) return baseSize * 1.05;
    return baseSize;
};

// Helper function to get max content width
export const getMaxContentWidth = (width) => {
    if (width > BREAKPOINTS.LARGE_TABLET) return 1000;
    if (width > BREAKPOINTS.TABLET) return 700;
    return width - 40; // Subtract padding on both sides
};
