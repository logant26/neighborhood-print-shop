import QuoteCalculator from "../QuoteCalculator";

export default function QuoteCalculatorExample() {
  return (
    <div className="max-w-sm">
      <QuoteCalculator
        garmentName="Gildan Heavy Cotton Tee"
        garmentCost={4.50}
        quantity={50}
        printLocations={2}
        colorCount={3}
        onRequestQuote={() => console.log("Quote requested")}
      />
    </div>
  );
}
