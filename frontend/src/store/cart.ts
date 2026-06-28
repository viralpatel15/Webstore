import { create } from "zustand";
import { persist } from "zustand/middleware";

interface CartItem {
  product_id: number;
  variant_id?: number;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  slug: string;
}

interface CartState {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (product_id: number, variant_id?: number) => void;
  updateQuantity: (product_id: number, quantity: number) => void;
  clearCart: () => void;
  total: () => number;
  itemCount: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => {
        set((state) => {
          const existing = state.items.find(
            (i) => i.product_id === item.product_id && i.variant_id === item.variant_id
          );
          if (existing) {
            return { items: state.items.map((i) => i.product_id === item.product_id ? { ...i, quantity: i.quantity + item.quantity } : i) };
          }
          return { items: [...state.items, item] };
        });
      },
      removeItem: (product_id, variant_id) => {
        set((state) => ({ items: state.items.filter((i) => !(i.product_id === product_id && i.variant_id === variant_id)) }));
      },
      updateQuantity: (product_id, quantity) => {
        set((state) => ({ items: state.items.map((i) => i.product_id === product_id ? { ...i, quantity } : i) }));
      },
      clearCart: () => set({ items: [] }),
      total: () => get().items.reduce((sum, i) => sum + i.price * i.quantity, 0),
      itemCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
    }),
    { name: "jacuzzi-cart" }
  )
);
