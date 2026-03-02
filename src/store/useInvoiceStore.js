import { create } from 'zustand';

const useInvoiceStore = create((set, get) => ({
    customer: null,   // { id, name }
    cart: [],         // [{ product, quantity, sellingPrice }]

    setCustomer: (customer) => set({ customer }),

    addItem: (product, quantity = 1, sellingPrice = null) => set((state) => {
        const existing = state.cart.find(i => i.product.id === product.id);
        // Default selling price to cost_price if not provided
        const sp = sellingPrice !== null ? sellingPrice : product.cost_price;

        if (existing) {
            return {
                cart: state.cart.map(i =>
                    i.product.id === product.id
                        ? { ...i, quantity: i.quantity + quantity }
                        : i
                )
            };
        }
        return { cart: [...state.cart, { product, quantity, sellingPrice: sp }] };
    }),

    updateItemSellingPrice: (productId, sellingPrice) => set((state) => ({
        cart: state.cart.map(i =>
            i.product.id === productId ? { ...i, sellingPrice } : i
        )
    })),

    updateItemQuantity: (productId, quantity) => set((state) => ({
        cart: state.cart.map(i =>
            i.product.id === productId ? { ...i, quantity } : i
        )
    })),

    removeItem: (productId) => set((state) => ({
        cart: state.cart.filter(i => i.product.id !== productId)
    })),

    clearCart: () => set({ cart: [], customer: null }),

    getTotals: () => {
        const { cart } = get();
        let totalAmount = 0;
        let totalProfit = 0;

        for (const item of cart) {
            const lineTotal = item.sellingPrice * item.quantity;
            const lineProfit = (item.sellingPrice - item.product.cost_price) * item.quantity;
            totalAmount += lineTotal;
            totalProfit += lineProfit;
        }

        return { totalAmount, totalProfit };
    },
}));

export default useInvoiceStore;
