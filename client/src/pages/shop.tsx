import { useState } from "react";
import ProductGrid from "@/components/ProductGrid";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";

// todo: remove mock functionality
const mockProducts = [
  { id: 1, name: "Classic Cotton Tee", price: 24.99, colors: ["#000", "#FFF", "#1E40AF"], sizes: ["S", "M", "L", "XL"], category: "T-Shirts", isNew: true },
  { id: 2, name: "Premium Hoodie", price: 49.99, colors: ["#000", "#374151", "#1E40AF"], sizes: ["S", "M", "L", "XL", "2XL"], category: "Hoodies" },
  { id: 3, name: "Performance Polo", price: 34.99, colors: ["#FFF", "#1E40AF", "#166534"], sizes: ["S", "M", "L", "XL"], category: "Polos" },
  { id: 4, name: "Vintage Crewneck", price: 39.99, colors: ["#78716C", "#292524", "#FFF"], sizes: ["S", "M", "L", "XL"], category: "Sweatshirts", isNew: true },
  { id: 5, name: "Fitted Cap", price: 19.99, colors: ["#000", "#1E40AF", "#DC2626"], sizes: ["One Size"], category: "Hats" },
  { id: 6, name: "Sport Tank", price: 22.99, colors: ["#000", "#FFF", "#DC2626"], sizes: ["S", "M", "L", "XL"], category: "T-Shirts" },
  { id: 7, name: "Quarter-Zip Pullover", price: 44.99, colors: ["#374151", "#1E40AF"], sizes: ["S", "M", "L", "XL", "2XL"], category: "Sweatshirts" },
  { id: 8, name: "Embroidered Dad Hat", price: 24.99, colors: ["#000", "#FFF", "#166534"], sizes: ["One Size"], category: "Hats" },
  { id: 9, name: "Relaxed Fit Tee", price: 27.99, colors: ["#F5F5DC", "#000", "#8B4513"], sizes: ["S", "M", "L", "XL", "2XL"], category: "T-Shirts" },
  { id: 10, name: "Zip-Up Hoodie", price: 54.99, colors: ["#000", "#1F2937", "#7C3AED"], sizes: ["S", "M", "L", "XL"], category: "Hoodies", isNew: true },
  { id: 11, name: "Lightweight Jacket", price: 64.99, colors: ["#000", "#1E40AF"], sizes: ["S", "M", "L", "XL"], category: "Outerwear" },
  { id: 12, name: "Trucker Hat", price: 21.99, colors: ["#000", "#FFF"], sizes: ["One Size"], category: "Hats" },
];

interface ShopProps {
  onAddToCart?: () => void;
}

export default function Shop({ onAddToCart }: ShopProps) {
  const { toast } = useToast();

  const handleAddToCart = (id: number) => {
    const product = mockProducts.find(p => p.id === id);
    toast({
      title: "Added to cart",
      description: `${product?.name} has been added to your cart.`,
    });
    onAddToCart?.();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl md:text-4xl font-bold mb-2" data-testid="text-shop-title">Shop Our Collection</h1>
            <p className="text-lg text-muted-foreground">
              Browse our curated selection of pre-designed apparel, ready to ship.
            </p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <ProductGrid products={mockProducts} onAddToCart={handleAddToCart} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
