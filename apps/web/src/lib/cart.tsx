import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Pharmacy, PharmacyProduct } from "@/types/api";

export interface CartItem {
  productId: string;
  name: string;
  brand: string | null;
  strength: string | null;
  dosageForm: string | null;
  price: number;
  prescriptionRequired: boolean;
  quantity: number;
  stock: number;
}

interface CartState {
  pharmacyId: string | null;
  pharmacyName: string;
  deliveryFee: number;
  minOrderValue: number;
  deliveryAvailable: boolean;
  items: CartItem[];
}

const EMPTY: CartState = {
  pharmacyId: null,
  pharmacyName: "",
  deliveryFee: 0,
  minOrderValue: 0,
  deliveryAvailable: true,
  items: [],
};

const STORAGE_KEY = "medloop_cart_v1";

function loadCart(): CartState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<CartState>;
    if (!parsed || !Array.isArray(parsed.items)) return EMPTY;
    return { ...EMPTY, ...parsed, items: parsed.items };
  } catch {
    return EMPTY;
  }
}

interface CartContextValue {
  cart: CartState;
  count: number;
  subtotal: number;
  /** Adds a product; a cart can only hold products from one pharmacy at a time. */
  addItem: (pharmacy: Pick<Pharmacy, "id" | "name" | "deliveryFee" | "minOrderValue" | "deliveryAvailable">, product: PharmacyProduct, quantity?: number) => boolean;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>(() => loadCart());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Storage may be unavailable in private mode; the cart still works for this session.
    }
  }, [cart]);

  const addItem = useCallback<CartContextValue["addItem"]>((pharmacy, product, quantity = 1) => {
    if (product.stock <= 0) {
      toast.error(`${product.name} is out of stock`);
      return false;
    }
    let accepted = true;
    setCart((prev) => {
      const differentPharmacy = prev.pharmacyId !== null && prev.pharmacyId !== pharmacy.id && prev.items.length > 0;
      if (differentPharmacy) {
        toast.info("Cart cleared — an order can only contain products from one pharmacy.");
      }
      const base: CartState = differentPharmacy
        ? { ...EMPTY, pharmacyId: pharmacy.id, pharmacyName: pharmacy.name, deliveryFee: pharmacy.deliveryFee, minOrderValue: pharmacy.minOrderValue, deliveryAvailable: pharmacy.deliveryAvailable }
        : { ...prev, pharmacyId: pharmacy.id, pharmacyName: pharmacy.name, deliveryFee: pharmacy.deliveryFee, minOrderValue: pharmacy.minOrderValue, deliveryAvailable: pharmacy.deliveryAvailable };
      const existing = base.items.find((item) => item.productId === product.id);
      let items: CartItem[];
      if (existing) {
        const nextQty = Math.min(existing.quantity + quantity, product.stock, 20);
        if (existing.quantity + quantity > Math.min(product.stock, 20)) {
          accepted = false;
        }
        items = base.items.map((item) => (item.productId === product.id ? { ...item, quantity: nextQty, price: product.price, stock: product.stock } : item));
      } else {
        items = [
          ...base.items,
          {
            productId: product.id,
            name: product.name,
            brand: product.brand,
            strength: product.strength,
            dosageForm: product.dosageForm,
            price: product.price,
            prescriptionRequired: product.prescriptionRequired,
            quantity: Math.min(quantity, product.stock, 20),
            stock: product.stock,
          },
        ];
      }
      return { ...base, items };
    });
    return accepted;
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.max(1, Math.min(quantity, item.stock, 20)) }
          : item,
      ),
    }));
  }, []);

  const removeItem = useCallback((productId: string) => {
    setCart((prev) => {
      const items = prev.items.filter((item) => item.productId !== productId);
      return items.length === 0 ? EMPTY : { ...prev, items };
    });
  }, []);

  const clear = useCallback(() => setCart(EMPTY), []);

  const value = useMemo<CartContextValue>(() => {
    const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = Math.round(cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
    return { cart, count, subtotal, addItem, setQuantity, removeItem, clear };
  }, [cart, addItem, setQuantity, removeItem, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
