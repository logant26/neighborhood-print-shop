import ProductGrid from "../ProductGrid";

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
];

export default function ProductGridExample() {
  return (
    <ProductGrid
      products={mockProducts}
      onAddToCart={(id) => console.log("Added product", id, "to cart")}
    />
  );
}
