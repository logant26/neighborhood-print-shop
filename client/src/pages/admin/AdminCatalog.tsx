import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { RefreshCw, Check, X, Search, Filter, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SupplierProduct, ProductCategory } from "@shared/schema";

interface CatalogResponse {
  success: boolean;
  products: SupplierProduct[];
}

interface CategoriesResponse {
  success: boolean;
  categories: ProductCategory[];
}

interface SyncResult {
  success: boolean;
  productsAdded: number;
  variantsAdded: number;
  errors: string[];
}

interface ConnectionTestResult {
  success: boolean;
  message: string;
}

export default function AdminCatalog() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [approvalFilter, setApprovalFilter] = useState<string>("all");

  const { data: categoriesData } = useQuery<CategoriesResponse>({
    queryKey: ["/api/catalog/categories"],
  });

  const { data: productsData, isLoading: isLoadingProducts } = useQuery<CatalogResponse>({
    queryKey: ["/api/admin/catalog/products", selectedCategory, approvalFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCategory && selectedCategory !== "all") {
        params.set("categoryId", selectedCategory);
      }
      if (approvalFilter !== "all") {
        params.set("approved", approvalFilter);
      }
      const response = await fetch(`/api/admin/catalog/products?${params.toString()}`, {
        credentials: "include",
      });
      return response.json();
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async (): Promise<ConnectionTestResult> => {
      const response = await fetch("/api/admin/catalog/test-connection", {
        credentials: "include",
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: data.success ? "Connection Successful" : "Connection Failed",
        description: data.message,
        variant: data.success ? "default" : "destructive",
      });
    },
  });

  const syncCatalogMutation = useMutation({
    mutationFn: async (): Promise<SyncResult> => {
      const response = await apiRequest("POST", "/api/admin/catalog/sync", {
        limit: 50,
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Sync Complete",
          description: `Added ${data.productsAdded} products and ${data.variantsAdded} variants`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
        queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      } else {
        toast({
          title: "Sync Issues",
          description: `Completed with ${data.errors?.length || 0} errors`,
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Sync Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateProductMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<SupplierProduct> }) => {
      const response = await apiRequest("PATCH", `/api/admin/catalog/products/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
      toast({ title: "Product updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
    },
  });

  const categories = categoriesData?.categories || [];
  const products = productsData?.products || [];

  const filteredProducts = products.filter((product) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      product.styleName?.toLowerCase().includes(query) ||
      product.styleNumber?.toLowerCase().includes(query) ||
      product.brandName?.toLowerCase().includes(query)
    );
  });

  const handleApprovalToggle = (product: SupplierProduct, type: "wholesale" | "retail") => {
    const updates = type === "wholesale"
      ? { isApprovedForWholesale: !product.isApprovedForWholesale }
      : { isApprovedForRetail: !product.isApprovedForRetail };
    updateProductMutation.mutate({ id: product.id, updates });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Product Catalog</h2>
          <p className="text-muted-foreground">
            Manage supplier products and approve items for your storefront
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => testConnectionMutation.mutate()}
            disabled={testConnectionMutation.isPending}
            data-testid="button-test-connection"
          >
            {testConnectionMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Test Connection
          </Button>
          <Button
            onClick={() => syncCatalogMutation.mutate()}
            disabled={syncCatalogMutation.isPending}
            data-testid="button-sync-catalog"
          >
            {syncCatalogMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Sync from S&S
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-64">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by name, style number, or brand..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-products"
                />
              </div>
            </div>
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-48" data-testid="select-category">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={approvalFilter} onValueChange={setApprovalFilter}>
              <SelectTrigger className="w-48" data-testid="select-approval">
                <SelectValue placeholder="All Products" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Products</SelectItem>
                <SelectItem value="true">Approved Only</SelectItem>
                <SelectItem value="false">Not Approved</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Products ({filteredProducts.length})</CardTitle>
          <CardDescription>
            Toggle approvals to make products available in wholesale ordering or retail shop
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingProducts ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">
                {products.length === 0
                  ? "No products in catalog. Click 'Sync from S&S' to import products."
                  : "No products match your filters."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-wrap items-center gap-4 p-4 border rounded-md"
                  data-testid={`product-row-${product.id}`}
                >
                  <div className="w-16 h-16 bg-muted rounded-md overflow-hidden flex-shrink-0">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.styleName || "Product"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">
                        No Image
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-medium text-foreground truncate">
                        {product.styleName}
                      </h4>
                      <Badge variant="outline" className="text-xs">
                        {product.styleNumber}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{product.brandName}</p>
                    {product.basePrice && (
                      <p className="text-sm font-medium">${product.basePrice}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={product.isApprovedForWholesale || false}
                        onCheckedChange={() => handleApprovalToggle(product, "wholesale")}
                        data-testid={`checkbox-wholesale-${product.id}`}
                      />
                      <span className="text-sm">Wholesale</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={product.isApprovedForRetail || false}
                        onCheckedChange={() => handleApprovalToggle(product, "retail")}
                        data-testid={`checkbox-retail-${product.id}`}
                      />
                      <span className="text-sm">Retail</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
