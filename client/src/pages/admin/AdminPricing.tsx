import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { DollarSign, Percent, RefreshCw, Save, Settings, Scissors, TrendingUp, Package, Receipt, Users } from "lucide-react";

interface PricingConfig {
  id: string;
  key: string;
  value: any;
  label: string;
  description: string | null;
  category: string;
  updatedAt: string;
}

const categoryIcons: Record<string, any> = {
  markups: TrendingUp,
  fees: DollarSign,
  art_fees: Scissors,
  dtf: Package,
  quantity_breaks: Percent,
  taxes: Receipt,
  customer_pricing: Users,
};

const categoryLabels: Record<string, string> = {
  markups: "Markups & Margins",
  fees: "Fees & Overhead",
  art_fees: "Art & Design Fees",
  dtf: "DTF Printing",
  quantity_breaks: "Quantity Discounts",
  taxes: "Sales Tax",
  customer_pricing: "Customer Pricing",
};

export default function AdminPricing() {
  const { toast } = useToast();
  const [editedValues, setEditedValues] = useState<Record<string, number>>({});

  const { data, isLoading } = useQuery<{ success: boolean; configs: PricingConfig[] }>({
    queryKey: ["/api/admin/pricing"],
  });

  const saveMutation = useMutation({
    mutationFn: async (config: { key: string; value: number; label: string; description: string | null; category: string }) => {
      const response = await apiRequest("POST", "/api/admin/pricing", config);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing"] });
      toast({ title: "Saved", description: "Pricing configuration updated successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save pricing configuration", variant: "destructive" });
    },
  });

  const seedMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/pricing/seed-defaults");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing"] });
      toast({ title: "Success", description: "Default pricing configurations loaded" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to load defaults", variant: "destructive" });
    },
  });

  const handleValueChange = (key: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    setEditedValues(prev => ({ ...prev, [key]: numValue }));
  };

  const handleSave = (config: PricingConfig) => {
    const newValue = editedValues[config.key] ?? config.value;
    saveMutation.mutate({
      key: config.key,
      value: newValue,
      label: config.label,
      description: config.description,
      category: config.category,
    });
    setEditedValues(prev => {
      const next = { ...prev };
      delete next[config.key];
      return next;
    });
  };

  const configs = data?.configs || [];
  const categories = Array.from(new Set(configs.map(c => c.category)));

  const formatValue = (config: PricingConfig): string => {
    const value = editedValues[config.key] ?? config.value;
    // Tax rate and percentage fields shown as percentage
    if (config.key.includes("tax_rate") || config.category === "quantity_breaks" || config.key.includes("percentage") || config.key.includes("premium")) {
      return (value * 100).toFixed(2);
    }
    // Boolean toggles for tax application
    if (config.key.includes("apply_tax_")) {
      return value.toString();
    }
    if (config.category === "markups" && !config.key.includes("percentage")) {
      return value.toFixed(2);
    }
    return value.toFixed(2);
  };

  const getInputSuffix = (config: PricingConfig): string => {
    if (config.key.includes("tax_rate") || config.category === "quantity_breaks" || config.key.includes("percentage") || config.key.includes("premium")) {
      return "%";
    }
    if (config.key.includes("apply_tax_")) {
      return "(1=yes, 0=no)";
    }
    if (config.category === "markups" && !config.key.includes("percentage")) {
      return "x";
    }
    return "$";
  };

  const parseInput = (config: PricingConfig, inputValue: string): number => {
    const num = parseFloat(inputValue) || 0;
    if (config.key.includes("tax_rate") || config.category === "quantity_breaks" || config.key.includes("percentage") || config.key.includes("premium")) {
      return num / 100;
    }
    return num;
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/3" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-bold truncate" data-testid="text-pricing-title">Pricing Settings</h1>
          <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">Manage markups, fees, and quantity discounts</p>
        </div>
        <div className="flex gap-2">
          {configs.length === 0 && (
            <Button
              variant="outline"
              onClick={() => seedMutation.mutate()}
              disabled={seedMutation.isPending}
              data-testid="button-seed-defaults"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${seedMutation.isPending ? 'animate-spin' : ''}`} />
              Load Defaults
            </Button>
          )}
        </div>
      </div>

      {configs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Settings className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Pricing Configuration</h3>
            <p className="text-muted-foreground text-center mb-4">
              Click "Load Defaults" to initialize your pricing settings with recommended values.
            </p>
            <Button onClick={() => seedMutation.mutate()} disabled={seedMutation.isPending}>
              Load Default Settings
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue={categories[0]} className="space-y-4">
          <TabsList className="flex-wrap h-auto gap-1">
            {categories.map(category => {
              const Icon = categoryIcons[category] || Settings;
              return (
                <TabsTrigger key={category} value={category} className="gap-2" data-testid={`tab-${category}`}>
                  <Icon className="h-4 w-4" />
                  {categoryLabels[category] || category}
                </TabsTrigger>
              );
            })}
          </TabsList>

          {categories.map(category => {
            const categoryConfigs = configs.filter(c => c.category === category);
            const Icon = categoryIcons[category] || Settings;
            
            return (
              <TabsContent key={category} value={category} className="space-y-4">
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Icon className="h-5 w-5 text-primary" />
                      <CardTitle>{categoryLabels[category] || category}</CardTitle>
                    </div>
                    <CardDescription>
                      {category === "markups" && "Control how much markup is applied to costs"}
                      {category === "fees" && "Set handling fees and overhead percentages"}
                      {category === "art_fees" && "Pricing for artwork creation and editing services"}
                      {category === "dtf" && "DTF (digital transfer) printing configuration"}
                      {category === "quantity_breaks" && "Discounts applied based on order quantity"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {categoryConfigs.map((config, index) => {
                        const hasChanges = editedValues[config.key] !== undefined;
                        const suffix = getInputSuffix(config);
                        
                        return (
                          <div key={config.key}>
                            {index > 0 && <Separator className="my-4" />}
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <Label className="text-base font-medium">{config.label}</Label>
                                  {hasChanges && (
                                    <Badge variant="secondary" className="text-xs">Modified</Badge>
                                  )}
                                </div>
                                {config.description && (
                                  <p className="text-sm text-muted-foreground mt-1">{config.description}</p>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="relative">
                                  {suffix === "$" && (
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                                  )}
                                  <Input
                                    type="number"
                                    step={suffix === "%" ? "1" : "0.01"}
                                    value={formatValue(config)}
                                    onChange={(e) => {
                                      const parsed = parseInput(config, e.target.value);
                                      setEditedValues(prev => ({ ...prev, [config.key]: parsed }));
                                    }}
                                    className={`w-28 text-right ${suffix === "$" ? "pl-7" : ""} ${suffix !== "$" ? "pr-8" : ""}`}
                                    data-testid={`input-${config.key}`}
                                  />
                                  {suffix !== "$" && (
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">{suffix}</span>
                                  )}
                                </div>
                                <Button
                                  size="sm"
                                  onClick={() => handleSave(config)}
                                  disabled={!hasChanges || saveMutation.isPending}
                                  data-testid={`button-save-${config.key}`}
                                >
                                  <Save className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            );
          })}
        </Tabs>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Pricing Formula Reference</CardTitle>
          <CardDescription>How customer prices are calculated</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="p-3 bg-muted rounded-lg">
            <p className="font-mono text-xs">
              <strong>Garment Cost:</strong> Wholesale Price × Garment Markup
            </p>
          </div>
          <div className="p-3 bg-muted rounded-lg">
            <p className="font-mono text-xs">
              <strong>Decoration Cost:</strong> Facility Cost × Decoration Markup
            </p>
          </div>
          <div className="p-3 bg-muted rounded-lg">
            <p className="font-mono text-xs">
              <strong>Subtotal:</strong> (Garment + Decoration + Handling) × (1 + Overhead %)
            </p>
          </div>
          <div className="p-3 bg-muted rounded-lg">
            <p className="font-mono text-xs">
              <strong>Final Price:</strong> Subtotal - Quantity Discount + Rush Fee (if applicable)
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
