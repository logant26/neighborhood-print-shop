import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, Heart } from "lucide-react";

interface ProductCardProps {
  id: number;
  name: string;
  price: number;
  image?: string;
  colors: string[];
  sizes: string[];
  category: string;
  isNew?: boolean;
  onAddToCart?: (id: number) => void;
}

export default function ProductCard({
  id,
  name,
  price,
  colors,
  sizes,
  category,
  isNew,
  onAddToCart,
}: ProductCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);

  return (
    <Card 
      className="group overflow-hidden hover-elevate"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      data-testid={`card-product-${id}`}
    >
      <div className="relative aspect-square bg-muted/50">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-24 w-24 rounded-full bg-muted flex items-center justify-center">
            <span className="text-muted-foreground text-xs">Image</span>
          </div>
        </div>
        
        {isNew && (
          <Badge className="absolute top-3 left-3" variant="default">
            New
          </Badge>
        )}

        <Button
          size="icon"
          variant="ghost"
          className={`absolute top-3 right-3 bg-background/80 backdrop-blur-sm ${isFavorited ? 'text-red-500' : ''}`}
          style={{ visibility: isHovered || isFavorited ? 'visible' : 'hidden' }}
          onClick={() => setIsFavorited(!isFavorited)}
          data-testid={`button-favorite-${id}`}
        >
          <Heart className={`h-4 w-4 ${isFavorited ? 'fill-current' : ''}`} />
        </Button>

        <div 
          className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-background/90 to-transparent"
          style={{ visibility: isHovered ? 'visible' : 'hidden' }}
        >
          <Button 
            className="w-full gap-2" 
            onClick={() => onAddToCart?.(id)}
            data-testid={`button-add-cart-${id}`}
          >
            <ShoppingCart className="h-4 w-4" />
            Add to Cart
          </Button>
        </div>
      </div>

      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground mb-1">{category}</div>
        <h3 className="font-semibold text-lg mb-1 line-clamp-1" data-testid={`text-product-name-${id}`}>{name}</h3>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xl font-bold" data-testid={`text-product-price-${id}`}>${price.toFixed(2)}</span>
          <div className="flex items-center gap-1">
            {colors.slice(0, 4).map((color, i) => (
              <div
                key={i}
                className="h-4 w-4 rounded-full border border-border"
                style={{ backgroundColor: color }}
                title={color}
              />
            ))}
            {colors.length > 4 && (
              <span className="text-xs text-muted-foreground">+{colors.length - 4}</span>
            )}
          </div>
        </div>
        <div className="text-xs text-muted-foreground mt-2">
          Sizes: {sizes.join(", ")}
        </div>
      </CardContent>
    </Card>
  );
}
