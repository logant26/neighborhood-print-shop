import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import ProductGrid from "@/components/ProductGrid";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { RetailProduct } from "@shared/schema";
import { Loader2 } from "lucide-react";

interface ShopProps {
  onAddToCart?: () => void;
}

export default function Shop({ onAddToCart }: ShopProps) {
  const { toast } = useToast();

  const seedMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/products/seed"),
  });

  const { data, isLoading, refetch } = useQuery<{ success: boolean; products: RetailProduct[] }>({
    queryKey: ["/api/products"],
  });

  useEffect(() => {
    if (data?.products?.length === 0 && !seedMutation.isPending) {
      seedMutation.mutate(undefined, {
        onSuccess: () => {
          refetch();
        },
      });
    }
  }, [data?.products]);

  const products = (data?.products || []).map((p, index) => ({
    id: index + 1,
    dbId: p.id,
    name: p.name,
    price: Number(p.price),
    colors: p.colors || [],
    sizes: p.sizes || [],
    category: p.category,
    isNew: index < 3,
    description: p.description,
  }));

  const handleAddToCart = (id: number) => {
    const product = products.find(p => p.id === id);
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
          {isLoading || seedMutation.isPending ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <ProductGrid products={products} onAddToCart={handleAddToCart} />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
