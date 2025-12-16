import OrderBuilder from "../OrderBuilder";

export default function OrderBuilderExample() {
  return (
    <div className="max-w-2xl">
      <OrderBuilder
        onQuoteUpdate={(data) => console.log("Quote updated:", data)}
      />
    </div>
  );
}
