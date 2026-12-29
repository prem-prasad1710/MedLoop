import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() } }));

import { CartProvider, useCart } from "./cart";
import type { PharmacyProduct } from "@/types/api";

function wrapper({ children }: { children: ReactNode }) {
  return <CartProvider>{children}</CartProvider>;
}

const pharmacyA = { id: "ph-a", name: "Demo Pharmacy A", deliveryFee: 35, minOrderValue: 99, deliveryAvailable: true };
const pharmacyB = { id: "ph-b", name: "Demo Pharmacy B", deliveryFee: 25, minOrderValue: 0, deliveryAvailable: false };

function product(overrides: Partial<PharmacyProduct> = {}): PharmacyProduct {
  return {
    id: "prod-1",
    pharmacyId: "ph-a",
    name: "Dolo 650",
    brand: "Dolo",
    manufacturer: "Micro Labs",
    strength: "650 mg",
    dosageForm: "TABLET",
    category: "ANALGESIC",
    prescriptionRequired: false,
    price: 31.5,
    mrp: 32,
    stock: 10,
    inStock: true,
    active: true,
    demo: true,
    ...overrides,
  };
}

describe("CartProvider", () => {
  beforeEach(() => localStorage.clear());

  it("adds items, accumulates quantity and computes subtotal and count", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(pharmacyA, product(), 1);
    });
    act(() => {
      result.current.addItem(pharmacyA, product(), 2);
    });
    expect(result.current.count).toBe(3);
    expect(result.current.subtotal).toBe(94.5);
    expect(result.current.cart.items[0].quantity).toBe(3);
    expect(result.current.cart.minOrderValue).toBe(99);
  });

  it("never exceeds stock or 20 units when increasing quantity", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(pharmacyA, product({ stock: 4 }), 1);
    });
    act(() => {
      result.current.addItem(pharmacyA, product({ stock: 4 }), 10);
    });
    expect(result.current.cart.items[0].quantity).toBe(4);
    act(() => {
      result.current.setQuantity("prod-1", 99);
    });
    expect(result.current.cart.items[0].quantity).toBe(4);
  });

  it("refuses out-of-stock products", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    let accepted = true;
    act(() => {
      accepted = result.current.addItem(pharmacyA, product({ stock: 0 }), 1);
    });
    expect(accepted).toBe(false);
    expect(result.current.count).toBe(0);
  });

  it("replaces the cart when adding from another pharmacy (one pharmacy per order)", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(pharmacyA, product(), 1);
    });
    act(() => {
      result.current.addItem(pharmacyB, product({ id: "prod-2", pharmacyId: "ph-b", name: "Crocin", price: 24 }), 2);
    });
    expect(result.current.cart.pharmacyId).toBe("ph-b");
    expect(result.current.cart.items).toHaveLength(1);
    expect(result.current.cart.items[0].name).toBe("Crocin");
    expect(result.current.subtotal).toBe(48);
  });

  it("removing the last item resets the cart; clear empties everything", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(pharmacyA, product(), 1);
    });
    act(() => {
      result.current.removeItem("prod-1");
    });
    expect(result.current.cart.items).toHaveLength(0);
    expect(result.current.cart.pharmacyId).toBeNull();
    act(() => {
      result.current.addItem(pharmacyA, product(), 1);
    });
    act(() => {
      result.current.clear();
    });
    expect(result.current.count).toBe(0);
    expect(result.current.subtotal).toBe(0);
  });
});
