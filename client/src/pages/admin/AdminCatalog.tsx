import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { RefreshCw, Check, X, Search, Filter, Loader2, Trash2, Edit2, Plus, GripVertical, ToggleLeft, ToggleRight, FolderInput } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

interface RecategorizeResult {
  success: boolean;
  updated: number;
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
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategorySlug, setNewCategorySlug] = useState("");
  const [showNewCategoryDialog, setShowNewCategoryDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<SupplierProduct | null>(null);
  const [editProductPrice, setEditProductPrice] = useState("");
  const [editProductCategory, setEditProductCategory] = useState<string>("");
  const [bulkMoveCategory, setBulkMoveCategory] = useState<string>("");
  const [showBulkMoveDialog, setShowBulkMoveDialog] = useState(false);

  const { data: categoriesData, refetch: refetchCategories } = useQuery<CategoriesResponse>({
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

  const recategorizeMutation = useMutation({
    mutationFn: async (): Promise<RecategorizeResult> => {
      const response = await apiRequest("POST", "/api/admin/catalog/recategorize", {});
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Recategorization Complete",
          description: `Updated ${data.updated} products`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
        queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      } else {
        toast({
          title: "Recategorization Issues",
          description: `Completed with ${data.errors?.length || 0} errors`,
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Recategorization Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const setupProductionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/catalog/setup-production", {});
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Production Setup Complete",
          description: `Set up categories and curated products successfully`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
        queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      } else {
        toast({
          title: "Setup Issues",
          description: data.error || "Setup completed with issues",
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Production Setup Failed",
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
      setEditingProduct(null);
    },
    onError: (error: Error) => {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/catalog/products/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
      toast({ title: "Product deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    },
  });

  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[]; updates: Partial<SupplierProduct> }) => {
      const response = await apiRequest("POST", "/api/admin/catalog/products/bulk-update", { ids, updates });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
      toast({ title: `Updated ${data.updatedCount} products` });
      setSelectedProducts(new Set());
    },
    onError: (error: Error) => {
      toast({ title: "Bulk update failed", description: error.message, variant: "destructive" });
    },
  });

  const setCategoryOverrideMutation = useMutation({
    mutationFn: async ({ productId, categoryId }: { productId: string; categoryId: string }) => {
      const response = await apiRequest("PATCH", `/api/admin/catalog/products/${productId}/category`, { categoryId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      toast({ title: "Category updated" });
      setEditingProduct(null);
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update category", description: error.message, variant: "destructive" });
    },
  });

  const bulkSetCategoryMutation = useMutation({
    mutationFn: async ({ productIds, categoryId }: { productIds: string[]; categoryId: string }) => {
      const response = await apiRequest("POST", "/api/admin/catalog/products/bulk-set-category", { productIds, categoryId });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      toast({ title: `Moved ${data.updatedCount} products to new category` });
      setSelectedProducts(new Set());
      setShowBulkMoveDialog(false);
      setBulkMoveCategory("");
    },
    onError: (error: Error) => {
      toast({ title: "Failed to move products", description: error.message, variant: "destructive" });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (category: { name: string; slug: string; isActive: boolean; displayOrder: number }) => {
      const response = await apiRequest("POST", "/api/admin/catalog/categories", category);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      toast({ title: "Category created" });
      setShowNewCategoryDialog(false);
      setNewCategoryName("");
      setNewCategorySlug("");
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create category", description: error.message, variant: "destructive" });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<ProductCategory> }) => {
      const response = await apiRequest("PATCH", `/api/admin/catalog/categories/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      toast({ title: "Category updated" });
      setEditingCategory(null);
    },
    onError: (error: Error) => {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/catalog/categories/${id}`);
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || "Failed to delete category");
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      toast({ title: "Category deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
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

  const toggleProductSelection = (id: string) => {
    setSelectedProducts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const toggleAllProducts = () => {
    if (selectedProducts.size === filteredProducts.length) {
      setSelectedProducts(new Set());
    } else {
      setSelectedProducts(new Set(filteredProducts.map(p => p.id)));
    }
  };

  const handleBulkApprove = (type: "wholesale" | "retail", approve: boolean) => {
    const ids = Array.from(selectedProducts);
    const updates = type === "wholesale"
      ? { isApprovedForWholesale: approve }
      : { isApprovedForRetail: approve };
    bulkUpdateMutation.mutate({ ids, updates });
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
          <Button
            variant="outline"
            onClick={() => recategorizeMutation.mutate()}
            disabled={recategorizeMutation.isPending}
            data-testid="button-recategorize"
          >
            {recategorizeMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Fix Categories
          </Button>
          <Button
            variant="default"
            onClick={() => setupProductionMutation.mutate()}
            disabled={setupProductionMutation.isPending}
            data-testid="button-setup-production"
          >
            {setupProductionMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Setup Curated Products
          </Button>
        </div>
      </div>

      <Tabs defaultValue="products">
        <TabsList>
          <TabsTrigger value="products" data-testid="tab-products">Products</TabsTrigger>
          <TabsTrigger value="categories" data-testid="tab-categories">Categories</TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="space-y-4">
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

          {selectedProducts.size > 0 && (
            <Card>
              <CardContent className="py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium">{selectedProducts.size} selected</span>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => handleBulkApprove("wholesale", true)} data-testid="button-bulk-approve-wholesale">
                      <ToggleRight className="h-4 w-4 mr-1" />
                      Approve Wholesale
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleBulkApprove("wholesale", false)} data-testid="button-bulk-reject-wholesale">
                      <ToggleLeft className="h-4 w-4 mr-1" />
                      Reject Wholesale
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleBulkApprove("retail", true)} data-testid="button-bulk-approve-retail">
                      <ToggleRight className="h-4 w-4 mr-1" />
                      Approve Retail
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleBulkApprove("retail", false)} data-testid="button-bulk-reject-retail">
                      <ToggleLeft className="h-4 w-4 mr-1" />
                      Reject Retail
                    </Button>
                    <Dialog open={showBulkMoveDialog} onOpenChange={setShowBulkMoveDialog}>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="outline" data-testid="button-bulk-move-category">
                          <FolderInput className="h-4 w-4 mr-1" />
                          Move to Category
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Move Products to Category</DialogTitle>
                          <DialogDescription>
                            Move {selectedProducts.size} selected products to a different category. This sets a manual override that takes priority over automatic categorization.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label>Target Category</Label>
                            <Select value={bulkMoveCategory} onValueChange={setBulkMoveCategory}>
                              <SelectTrigger data-testid="select-bulk-move-category">
                                <SelectValue placeholder="Select a category" />
                              </SelectTrigger>
                              <SelectContent>
                                {categories.map((cat) => (
                                  <SelectItem key={cat.id} value={cat.id}>
                                    {cat.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <DialogFooter>
                          <Button
                            variant="outline"
                            onClick={() => {
                              setShowBulkMoveDialog(false);
                              setBulkMoveCategory("");
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            onClick={() => {
                              if (bulkMoveCategory) {
                                bulkSetCategoryMutation.mutate({
                                  productIds: Array.from(selectedProducts),
                                  categoryId: bulkMoveCategory,
                                });
                              }
                            }}
                            disabled={!bulkMoveCategory || bulkSetCategoryMutation.isPending}
                            data-testid="button-confirm-bulk-move"
                          >
                            {bulkSetCategoryMutation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin mr-1" />
                            ) : null}
                            Move Products
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <Button size="sm" variant="ghost" onClick={() => setSelectedProducts(new Set())} data-testid="button-clear-selection">
                      <X className="h-4 w-4" />
                      Clear
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <CardTitle>Products ({filteredProducts.length})</CardTitle>
                  <CardDescription>
                    Toggle approvals to make products available in wholesale ordering or retail shop
                  </CardDescription>
                </div>
                {filteredProducts.length > 0 && (
                  <Button variant="outline" size="sm" onClick={toggleAllProducts} data-testid="button-select-all">
                    {selectedProducts.size === filteredProducts.length ? "Deselect All" : "Select All"}
                  </Button>
                )}
              </div>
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
                      className={`flex flex-wrap items-center gap-4 p-4 border rounded-md ${selectedProducts.has(product.id) ? 'bg-muted/50 border-primary/50' : ''}`}
                      data-testid={`product-row-${product.id}`}
                    >
                      <Checkbox
                        checked={selectedProducts.has(product.id)}
                        onCheckedChange={() => toggleProductSelection(product.id)}
                        data-testid={`checkbox-select-${product.id}`}
                      />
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
                          {(() => {
                            const cat = categories.find(c => c.id === product.categoryId);
                            return cat ? (
                              <Badge 
                                variant={product.manualCategoryId ? "default" : "secondary"} 
                                className="text-xs"
                                title={product.manualCategoryId ? "Manual override" : "Auto-categorized"}
                              >
                                {cat.name}
                              </Badge>
                            ) : null;
                          })()}
                        </div>
                        <p className="text-sm text-muted-foreground">{product.brandName}</p>
                        {product.basePrice && (
                          <p className="text-sm font-medium">${product.basePrice}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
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
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                setEditingProduct(product);
                                setEditProductPrice(product.basePrice || "");
                                setEditProductCategory(product.categoryId || "");
                              }}
                              data-testid={`button-edit-${product.id}`}
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Edit Product</DialogTitle>
                              <DialogDescription>Update product details for {product.styleName}</DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div className="space-y-2">
                                <Label>Category</Label>
                                <Select value={editProductCategory} onValueChange={setEditProductCategory}>
                                  <SelectTrigger data-testid="select-edit-category">
                                    <SelectValue placeholder="Select a category" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {categories.map((cat) => (
                                      <SelectItem key={cat.id} value={cat.id}>
                                        {cat.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                {product.manualCategoryId && (
                                  <p className="text-xs text-muted-foreground">
                                    Manual override is active. This overrides automatic categorization.
                                  </p>
                                )}
                              </div>
                              <div className="space-y-2">
                                <Label>Base Price</Label>
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={editProductPrice}
                                  onChange={(e) => setEditProductPrice(e.target.value)}
                                  data-testid="input-edit-price"
                                />
                              </div>
                            </div>
                            <DialogFooter className="gap-2">
                              <Button
                                variant="outline"
                                onClick={() => {
                                  if (editingProduct && editProductCategory) {
                                    setCategoryOverrideMutation.mutate({
                                      productId: editingProduct.id,
                                      categoryId: editProductCategory,
                                    });
                                  }
                                }}
                                disabled={!editProductCategory || editProductCategory === product.categoryId || setCategoryOverrideMutation.isPending}
                                data-testid="button-save-category"
                              >
                                {setCategoryOverrideMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                                Move to Category
                              </Button>
                              <Button
                                onClick={() => {
                                  if (editingProduct) {
                                    updateProductMutation.mutate({
                                      id: editingProduct.id,
                                      updates: { basePrice: editProductPrice },
                                    });
                                  }
                                }}
                                disabled={updateProductMutation.isPending}
                                data-testid="button-save-product"
                              >
                                {updateProductMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Price"}
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteProductMutation.mutate(product.id)}
                          disabled={deleteProductMutation.isPending}
                          data-testid={`button-delete-${product.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <CardTitle>Categories</CardTitle>
                  <CardDescription>Organize products into clothing types</CardDescription>
                </div>
                <Dialog open={showNewCategoryDialog} onOpenChange={setShowNewCategoryDialog}>
                  <DialogTrigger asChild>
                    <Button data-testid="button-add-category">
                      <Plus className="h-4 w-4 mr-1" />
                      Add Category
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>New Category</DialogTitle>
                      <DialogDescription>Create a new product category</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>Name</Label>
                        <Input
                          value={newCategoryName}
                          onChange={(e) => {
                            setNewCategoryName(e.target.value);
                            setNewCategorySlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
                          }}
                          placeholder="T-Shirts"
                          data-testid="input-category-name"
                        />
                      </div>
                      <div>
                        <Label>Slug</Label>
                        <Input
                          value={newCategorySlug}
                          onChange={(e) => setNewCategorySlug(e.target.value)}
                          placeholder="t-shirts"
                          data-testid="input-category-slug"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        onClick={() => {
                          createCategoryMutation.mutate({
                            name: newCategoryName,
                            slug: newCategorySlug,
                            isActive: true,
                            displayOrder: categories.length,
                          });
                        }}
                        disabled={createCategoryMutation.isPending || !newCategoryName || !newCategorySlug}
                        data-testid="button-create-category"
                      >
                        {createCategoryMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {categories.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No categories yet. Sync from S&S to create categories automatically, or add them manually.
                  </p>
                ) : (
                  categories.map((category) => (
                    <div
                      key={category.id}
                      className="flex items-center gap-4 p-3 border rounded-md"
                      data-testid={`category-row-${category.id}`}
                    >
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{category.name}</span>
                          <Badge variant="outline" className="text-xs">{category.slug}</Badge>
                          {!category.isActive && (
                            <Badge variant="secondary" className="text-xs">Inactive</Badge>
                          )}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateCategoryMutation.mutate({
                          id: category.id,
                          updates: { isActive: !category.isActive }
                        })}
                        data-testid={`button-toggle-category-${category.id}`}
                      >
                        {category.isActive ? "Deactivate" : "Activate"}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteCategoryMutation.mutate(category.id)}
                        disabled={deleteCategoryMutation.isPending}
                        data-testid={`button-delete-category-${category.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
