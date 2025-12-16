import ProductCard from "../ProductCard";

export default function ProductCardExample() {
  return (
    <div className="max-w-xs">
      <ProductCard
        id={1}
        name="Classic Cotton Tee"
        price={24.99}
        colors={["#000000", "#FFFFFF", "#1E40AF", "#DC2626", "#16A34A"]}
        sizes={["S", "M", "L", "XL", "2XL"]}
        category="T-Shirts"
        isNew={true}
        onAddToCart={(id) => console.log("Added product", id, "to cart")}
      />
    </div>
  );
}
