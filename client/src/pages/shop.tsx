import { useQuery } from "@tanstack/react-query";
import Footer from "@/components/Footer";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShoppingCart, Shirt } from "lucide-react";
import type { RetailProduct } from "@shared/schema";

interface RetailProductsResponse {
  success: boolean;
  products: RetailProduct[];
}

interface ShopProps {
  onAddToCart?: () => void;
}

export default function Shop({ onAddToCart }: ShopProps) {
  const { toast } = useToast();

  const { data, isLoading } = useQuery<RetailProductsResponse>({
    queryKey: ["/api/retail/products"],
  });

  const products = data?.products?.filter(p => p.inStock) || [];

  const handleAddToCart = (product: RetailProduct) => {
    toast({
      title: "Added to cart",
      description: `${product.name} has been added to your cart.`,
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
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-20">
              <Shirt className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">Coming Soon</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Our retail collection is being curated. Check back soon for unique pre-designed apparel!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {products.map((product) => (
                <Card key={product.id} className="overflow-hidden" data-testid={`product-card-${product.id}`}>
                  <div className="aspect-square bg-muted relative overflow-hidden">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Shirt className="h-16 w-16 text-muted-foreground" />
                      </div>
                    )}
                    {product.category && (
                      <Badge className="absolute top-3 left-3" variant="secondary">
                        {product.category}
                      </Badge>
                    )}
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold mb-1 line-clamp-1">{product.name}</h3>
                    {product.description && (
                      <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                        {product.description}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1 mb-3">
                      {product.sizes?.slice(0, 5).map((size) => (
                        <Badge key={size} variant="outline" className="text-xs">
                          {size}
                        </Badge>
                      ))}
                      {product.sizes && product.sizes.length > 5 && (
                        <Badge variant="outline" className="text-xs">
                          +{product.sizes.length - 5}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg font-bold">
                        ${Number(product.price).toFixed(2)}
                      </span>
                      <Button
                        size="sm"
                        onClick={() => handleAddToCart(product)}
                        data-testid={`button-add-to-cart-${product.id}`}
                      >
                        <ShoppingCart className="h-4 w-4 mr-1" />
                        Add
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
