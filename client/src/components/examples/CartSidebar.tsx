import { useState } from "react";
import CartSidebar from "../CartSidebar";
import { Button } from "@/components/ui/button";

// todo: remove mock functionality
const mockItems = [
  { id: 1, name: "Classic Cotton Tee", price: 24.99, quantity: 2, size: "L", color: "Black" },
  { id: 2, name: "Premium Hoodie", price: 49.99, quantity: 1, size: "M", color: "Navy" },
];

export default function CartSidebarExample() {
  const [isOpen, setIsOpen] = useState(true);
  const [items, setItems] = useState(mockItems);

  const handleUpdateQuantity = (id: number, quantity: number) => {
    setItems(items.map(item => item.id === id ? { ...item, quantity } : item));
  };

  const handleRemoveItem = (id: number) => {
    setItems(items.filter(item => item.id !== id));
  };

  return (
    <div>
      <Button onClick={() => setIsOpen(true)}>Open Cart</Button>
      <CartSidebar
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        items={items}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
      />
    </div>
  );
}
