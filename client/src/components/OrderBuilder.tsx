import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Upload, ArrowLeft, ArrowRight, Check, Shirt, Palette, MapPin, Hash, X, Image, Ruler, TrendingDown, Zap } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

const sizeCharts: Record<string, { sizes: string[]; measurements: { label: string; values: string[] }[] }> = {
  "gildan-5000": {
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    measurements: [
      { label: "Chest Width", values: ["18\"", "20\"", "22\"", "24\"", "26\"", "28\""] },
      { label: "Body Length", values: ["28\"", "29\"", "30\"", "31\"", "32\"", "33\""] },
      { label: "Sleeve Length", values: ["8\"", "8.5\"", "9\"", "9.5\"", "10\"", "10.5\""] },
    ],
  },
  "next-level-3600": {
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    measurements: [
      { label: "Chest Width", values: ["18\"", "20\"", "22\"", "24\"", "26\"", "28\""] },
      { label: "Body Length", values: ["27\"", "28\"", "29\"", "30\"", "31\"", "32\""] },
      { label: "Sleeve Length", values: ["7.5\"", "8\"", "8.5\"", "9\"", "9.5\"", "10\""] },
    ],
  },
  "bella-3001": {
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    measurements: [
      { label: "Chest Width", values: ["17\"", "19\"", "21\"", "23\"", "25\"", "27\""] },
      { label: "Body Length", values: ["27\"", "28\"", "29\"", "30\"", "31\"", "32\""] },
      { label: "Sleeve Length", values: ["8\"", "8.5\"", "9\"", "9.5\"", "10\"", "10.5\""] },
    ],
  },
  "gildan-18500": {
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    measurements: [
      { label: "Chest Width", values: ["20\"", "22\"", "24\"", "26\"", "28\"", "30\""] },
      { label: "Body Length", values: ["27\"", "28\"", "29\"", "30\"", "31\"", "32\""] },
      { label: "Sleeve Length", values: ["21\"", "22\"", "23\"", "24\"", "25\"", "26\""] },
    ],
  },
  "champion-s700": {
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    measurements: [
      { label: "Chest Width", values: ["21\"", "23\"", "25\"", "27\"", "29\"", "31\""] },
      { label: "Body Length", values: ["27\"", "28\"", "29\"", "30\"", "31\"", "32\""] },
      { label: "Sleeve Length", values: ["22\"", "23\"", "24\"", "25\"", "26\"", "27\""] },
    ],
  },
  "port-k500": {
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    measurements: [
      { label: "Chest Width", values: ["20\"", "22\"", "24\"", "26\"", "28\"", "30\""] },
      { label: "Body Length", values: ["28\"", "29\"", "30\"", "31\"", "32\"", "33\""] },
      { label: "Sleeve Length", values: ["10\"", "10.5\"", "11\"", "11.5\"", "12\"", "12.5\""] },
    ],
  },
};

const quantityBreaks = [
  { min: 12, max: 24, discount: 0, label: "12-24 units" },
  { min: 25, max: 49, discount: 5, label: "25-49 units" },
  { min: 50, max: 99, discount: 10, label: "50-99 units" },
  { min: 100, max: 249, discount: 15, label: "100-249 units" },
  { min: 250, max: Infinity, discount: 20, label: "250+ units" },
];

interface DesignUpload {
  id: string;
  fileName: string;
  previewUrl: string | null;
  notes: string;
}

interface OrderBuilderProps {
  onQuoteUpdate?: (data: {
    garment: string;
    garmentCost: number;
    quantity: number;
    locations: { location: string; colors: number }[];
    colors: number;
    rushOrder?: boolean;
  }) => void;
  onSubmit?: () => void;
}

const garments = [
  { id: "gildan-5000", name: "Gildan Heavy Cotton Tee", cost: 4.50, category: "T-Shirts" },
  { id: "next-level-3600", name: "Next Level Cotton Crew", cost: 5.75, category: "T-Shirts" },
  { id: "bella-3001", name: "Bella+Canvas Unisex Jersey", cost: 6.25, category: "T-Shirts" },
  { id: "gildan-18500", name: "Gildan Heavy Blend Hoodie", cost: 14.50, category: "Hoodies" },
  { id: "champion-s700", name: "Champion Powerblend Hoodie", cost: 22.00, category: "Hoodies" },
  { id: "port-k500", name: "Port Authority Silk Touch Polo", cost: 12.00, category: "Polos" },
];

const printLocations = [
  { id: "front-center", label: "Front Center" },
  { id: "back-center", label: "Back Center" },
  { id: "left-chest", label: "Left Chest" },
  { id: "right-chest", label: "Right Chest" },
  { id: "left-sleeve", label: "Left Sleeve" },
  { id: "right-sleeve", label: "Right Sleeve" },
];

export default function OrderBuilder({ onQuoteUpdate, onSubmit }: OrderBuilderProps) {
  const [step, setStep] = useState(1);
  const [selectedGarment, setSelectedGarment] = useState<string>("");
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [colorCount, setColorCount] = useState(1);
  const [quantities, setQuantities] = useState<Record<string, number>>({
    S: 0, M: 0, L: 0, XL: 0, "2XL": 0, "3XL": 0,
  });
  const [designs, setDesigns] = useState<DesignUpload[]>([]);
  const [rushOrder, setRushOrder] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const newDesigns: DesignUpload[] = [];
      Array.from(files).forEach(file => {
        const isImage = file.type.startsWith('image/');
        const previewUrl = isImage ? URL.createObjectURL(file) : null;
        newDesigns.push({
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          fileName: file.name,
          previewUrl,
          notes: '',
        });
      });
      setDesigns(prev => [...prev, ...newDesigns]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeDesign = (id: string) => {
    setDesigns(prev => {
      const design = prev.find(d => d.id === id);
      if (design?.previewUrl) {
        URL.revokeObjectURL(design.previewUrl);
      }
      return prev.filter(d => d.id !== id);
    });
  };

  const updateDesignNotes = (id: string, notes: string) => {
    setDesigns(prev => prev.map(d => d.id === id ? { ...d, notes } : d));
  };

  const totalQuantity = Object.values(quantities).reduce((a, b) => a + b, 0);
  const selectedGarmentData = garments.find(g => g.id === selectedGarment);

  const updateQuote = () => {
    if (selectedGarmentData && onQuoteUpdate) {
      onQuoteUpdate({
        garment: selectedGarmentData.name,
        garmentCost: selectedGarmentData.cost,
        quantity: totalQuantity,
        locations: selectedLocations.map(loc => ({ 
          location: printLocations.find(p => p.id === loc)?.label || loc, 
          colors: colorCount 
        })),
        colors: colorCount,
        rushOrder,
      });
    }
  };

  const toggleLocation = (id: string) => {
    setSelectedLocations(prev => 
      prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id]
    );
    setTimeout(updateQuote, 0);
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Select Garment Type</Label>
              <p className="text-sm text-muted-foreground mb-4">Choose from our catalog of premium blanks</p>
              <div className="grid gap-3">
                {garments.map((garment) => (
                  <div
                    key={garment.id}
                    className={`flex items-center justify-between p-4 rounded-lg border cursor-pointer transition-colors ${
                      selectedGarment === garment.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                    }`}
                    onClick={() => {
                      setSelectedGarment(garment.id);
                      setTimeout(updateQuote, 0);
                    }}
                    data-testid={`garment-${garment.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-muted rounded flex items-center justify-center">
                        <Shirt className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <div className="font-medium">{garment.name}</div>
                        <div className="text-sm text-muted-foreground">{garment.category}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">${garment.cost.toFixed(2)}</div>
                      <div className="text-xs text-muted-foreground">per unit</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {selectedGarment && sizeCharts[selectedGarment] && (
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" className="w-full" data-testid="button-size-chart">
                    <Ruler className="w-4 h-4 mr-2" />
                    View Size Chart
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Size Chart - {selectedGarmentData?.name}</DialogTitle>
                    <DialogDescription>Measurements in inches</DialogDescription>
                  </DialogHeader>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="py-2 px-2 text-left">Measurement</th>
                          {sizeCharts[selectedGarment].sizes.map((size) => (
                            <th key={size} className="py-2 px-2 text-center">{size}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sizeCharts[selectedGarment].measurements.map((row) => (
                          <tr key={row.label} className="border-b">
                            <td className="py-2 px-2 font-medium">{row.label}</td>
                            {row.values.map((val, i) => (
                              <td key={i} className="py-2 px-2 text-center text-muted-foreground">{val}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Upload Your Designs</Label>
              <p className="text-sm text-muted-foreground mb-4">Upload your logo or artwork files (PNG, JPG, AI, EPS, PDF)</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.ai,.eps,.pdf,image/png,image/jpeg,application/pdf"
                onChange={handleFileChange}
                multiple
                className="hidden"
                data-testid="input-file-upload"
              />
              <div
                className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/30"
                onClick={() => fileInputRef.current?.click()}
                data-testid="dropzone-design"
              >
                <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
                <p className="font-medium">Click to upload designs</p>
                <p className="text-sm text-muted-foreground">PNG, JPG, AI, EPS, or PDF up to 10MB each</p>
              </div>
            </div>

            {designs.length > 0 && (
              <div className="space-y-4">
                <Label className="text-base font-medium">Uploaded Designs ({designs.length})</Label>
                {designs.map((design, index) => (
                  <div key={design.id} className="border rounded-lg p-4 space-y-3" data-testid={`design-item-${index}`}>
                    <div className="flex items-start gap-4">
                      <div className="h-20 w-20 bg-muted rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {design.previewUrl ? (
                          <img 
                            src={design.previewUrl} 
                            alt={design.fileName}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <Image className="h-8 w-8 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium text-sm truncate">{design.fileName}</p>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            onClick={() => removeDesign(design.id)}
                            data-testid={`button-remove-design-${index}`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <Textarea
                          placeholder="Add notes about placement, colors, or special instructions..."
                          value={design.notes}
                          onChange={(e) => updateDesignNotes(design.id, e.target.value)}
                          className="mt-2 text-sm"
                          rows={2}
                          data-testid={`input-design-notes-${index}`}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-muted/50 rounded-lg p-4">
              <p className="text-sm font-medium mb-2">Need help with your design?</p>
              <p className="text-sm text-muted-foreground">Our design team can help you create or refine your artwork at no extra cost.</p>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Print Locations</Label>
              <p className="text-sm text-muted-foreground mb-4">Select where you want your design printed</p>
              <div className="grid grid-cols-2 gap-3">
                {printLocations.map((location) => (
                  <div
                    key={location.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedLocations.includes(location.id) ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                    }`}
                    onClick={() => toggleLocation(location.id)}
                    data-testid={`location-${location.id}`}
                  >
                    <Checkbox checked={selectedLocations.includes(location.id)} />
                    <span className="text-sm">{location.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-base font-medium">Colors in Design</Label>
              <p className="text-sm text-muted-foreground mb-4">How many ink colors are in your design?</p>
              <Select value={colorCount.toString()} onValueChange={(v) => { setColorCount(parseInt(v)); setTimeout(updateQuote, 0); }}>
                <SelectTrigger className="w-full" data-testid="select-colors">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <SelectItem key={n} value={n.toString()}>{n} color{n > 1 ? 's' : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-base font-medium">Quantity by Size</Label>
              <p className="text-sm text-muted-foreground mb-4">Enter the quantity for each size</p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {Object.entries(quantities).map(([size, qty]) => (
                  <div key={size} className="space-y-1">
                    <Label className="text-xs text-center block">{size}</Label>
                    <Input
                      type="number"
                      min={0}
                      value={qty}
                      onChange={(e) => {
                        setQuantities(prev => ({ ...prev, [size]: parseInt(e.target.value) || 0 }));
                        setTimeout(updateQuote, 0);
                      }}
                      className="text-center"
                      data-testid={`input-qty-${size}`}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-4 p-3 bg-muted/50 rounded-lg flex items-center justify-between">
                <span className="text-sm">Total Units:</span>
                <Badge variant="secondary" data-testid="badge-total-qty">{totalQuantity}</Badge>
              </div>
            </div>

            {totalQuantity > 0 && totalQuantity < 12 && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 text-sm text-amber-700 dark:text-amber-400">
                Minimum order quantity is 12 units. Please add more items to proceed.
              </div>
            )}

            <div className="bg-muted/50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <TrendingDown className="w-4 h-4 text-primary" />
                <span className="font-medium text-sm">Volume Discounts</span>
              </div>
              <div className="space-y-2">
                {quantityBreaks.map((tier) => {
                  const isActive = totalQuantity >= tier.min && totalQuantity <= tier.max;
                  return (
                    <div
                      key={tier.label}
                      className={`flex items-center justify-between text-sm py-1 px-2 rounded ${
                        isActive ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground'
                      }`}
                      data-testid={`tier-${tier.min}`}
                    >
                      <span>{tier.label}</span>
                      <span>{tier.discount > 0 ? `${tier.discount}% off` : 'Base price'}</span>
                    </div>
                  );
                })}
              </div>
              {totalQuantity >= 25 && (
                <p className="text-xs text-primary mt-3">
                  You're saving {quantityBreaks.find(t => totalQuantity >= t.min && totalQuantity <= t.max)?.discount || 0}% with your quantity!
                </p>
              )}
            </div>

            <div 
              className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                rushOrder ? 'border-amber-500 bg-amber-500/5' : 'hover:bg-muted/50'
              }`}
              onClick={() => {
                const newRushOrder = !rushOrder;
                setRushOrder(newRushOrder);
                if (selectedGarmentData && onQuoteUpdate) {
                  onQuoteUpdate({
                    garment: selectedGarmentData.name,
                    garmentCost: selectedGarmentData.cost,
                    quantity: totalQuantity,
                    locations: selectedLocations.map(loc => ({ 
                      location: printLocations.find(p => p.id === loc)?.label || loc, 
                      colors: colorCount 
                    })),
                    colors: colorCount,
                    rushOrder: newRushOrder,
                  });
                }
              }}
              data-testid="toggle-rush-order"
            >
              <Checkbox checked={rushOrder} />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span className="font-medium">Rush Order</span>
                  <Badge variant="secondary" className="text-xs">+25%</Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  Need it fast? Rush orders are prioritized and completed within 5-7 business days instead of the standard 10-14 days.
                </p>
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div className="text-center py-8">
              <div className="h-20 w-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="h-10 w-10 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Order Summary</h3>
              <p className="text-muted-foreground">Review your order details below</p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Shirt className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Garment</span>
                </div>
                <span className="font-medium">{selectedGarmentData?.name}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Quantity</span>
                </div>
                <span className="font-medium">{totalQuantity} units</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Print Locations</span>
                </div>
                <span className="font-medium">{selectedLocations.length}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Design Colors</span>
                </div>
                <span className="font-medium">{colorCount}</span>
              </div>
              {rushOrder && (
                <div className="flex items-center justify-between p-3 bg-amber-500/10 rounded-lg border border-amber-500/20">
                  <div className="flex items-center gap-2">
                    <Zap className="h-4 w-4 text-amber-500" />
                    <span className="text-sm">Rush Order</span>
                  </div>
                  <Badge variant="secondary" className="bg-amber-500/20 text-amber-700 dark:text-amber-400">5-7 Days</Badge>
                </div>
              )}
            </div>
          </div>
        );
    }
  };

  const stepTitles = [
    { icon: Shirt, label: "Garment" },
    { icon: Upload, label: "Design" },
    { icon: MapPin, label: "Details" },
    { icon: Hash, label: "Quantity" },
    { icon: Check, label: "Review" },
  ];

  const canProceed = () => {
    switch (step) {
      case 1: return !!selectedGarment;
      case 2: return true;
      case 3: return selectedLocations.length > 0;
      case 4: return totalQuantity >= 12;
      case 5: return true;
      default: return false;
    }
  };

  return (
    <Card data-testid="card-order-builder">
      <CardHeader>
        <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
          {stepTitles.map((s, i) => (
            <div key={i} className={`flex items-center gap-2 ${i + 1 === step ? 'text-primary' : i + 1 < step ? 'text-muted-foreground' : 'text-muted-foreground/50'}`}>
              <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                i + 1 === step ? 'bg-primary text-primary-foreground' : i + 1 < step ? 'bg-primary/20 text-primary' : 'bg-muted'
              }`}>
                {i + 1 < step ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              <span className="hidden sm:inline text-sm">{s.label}</span>
            </div>
          ))}
        </div>
        <Progress value={(step / 5) * 100} className="h-2" />
        <CardTitle className="mt-4">Step {step}: {stepTitles[step - 1].label}</CardTitle>
        <CardDescription>Complete each step to build your custom order</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {renderStep()}

        <div className="flex items-center justify-between gap-4 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => setStep(s => Math.max(1, s - 1))}
            disabled={step === 1}
            data-testid="button-prev-step"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          {step < 5 ? (
            <Button
              onClick={() => { setStep(s => Math.min(5, s + 1)); updateQuote(); }}
              disabled={!canProceed()}
              data-testid="button-next-step"
            >
              Next
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          ) : (
            <Button
              onClick={() => onSubmit?.()}
              data-testid="button-submit-order"
            >
              Submit Order Request
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
