import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Search, Plus, Loader2, Trash2, Edit2, X, Package, DollarSign, Link, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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

interface SearchResult {
  styleId: number;
  styleNumber: string;
  styleName: string;
  brandName: string;
  description: string;
  basePrice: string;
  imageUrl: string | null;
  baseCategory: string;
}

interface SearchResponse {
  success: boolean;
  products: SearchResult[];
}

export default function AdminCatalog() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addSearchQuery, setAddSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<SearchResult | null>(null);
  const [selectedAddCategory, setSelectedAddCategory] = useState<string>("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategorySlug, setNewCategorySlug] = useState("");
  const [showNewCategoryDialog, setShowNewCategoryDialog] = useState(false);
  const [showPriceEditDialog, setShowPriceEditDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<SupplierProduct | null>(null);
  const [manualPrice, setManualPrice] = useState("");
  const [showEditCategoryDialog, setShowEditCategoryDialog] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);
  const [editCategoryName, setEditCategoryName] = useState("");
  const [showImportUrlDialog, setShowImportUrlDialog] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importedProduct, setImportedProduct] = useState<any>(null);
  const [importedCategory, setImportedCategory] = useState<string>("");

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(addSearchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [addSearchQuery]);

  const { data: categoriesData } = useQuery<CategoriesResponse>({
    queryKey: ["/api/catalog/categories"],
  });

  const { data: productsData, isLoading: isLoadingProducts } = useQuery<CatalogResponse>({
    queryKey: ["/api/admin/catalog/products", selectedCategory],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCategory && selectedCategory !== "all") {
        params.set("categoryId", selectedCategory);
      }
      const response = await fetch(`/api/admin/catalog/products?${params.toString()}`, {
        credentials: "include",
      });
      return response.json();
    },
  });

  const { data: searchData, isLoading: isSearching } = useQuery<SearchResponse>({
    queryKey: ["/api/admin/catalog/search", debouncedSearch],
    queryFn: async () => {
      if (!debouncedSearch || debouncedSearch.length < 2) {
        return { success: true, products: [] };
      }
      const response = await fetch(`/api/admin/catalog/search?q=${encodeURIComponent(debouncedSearch)}`, {
        credentials: "include",
      });
      return response.json();
    },
    enabled: debouncedSearch.length >= 2,
  });

  const addProductMutation = useMutation({
    mutationFn: async (product: SearchResult & { categoryId: string }) => {
      const response = await apiRequest("POST", "/api/admin/catalog/add-product", product);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: "Product Added", description: `${selectedProduct?.styleName} has been added to your catalog` });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
        setShowAddDialog(false);
        setSelectedProduct(null);
        setSelectedAddCategory("");
        setAddSearchQuery("");
      } else {
        toast({ title: "Error", description: data.error || "Failed to add product", variant: "destructive" });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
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

  const deleteProductMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/catalog/products/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
      toast({ title: "Product removed from catalog" });
    },
    onError: (error: Error) => {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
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

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: { name?: string; slug?: string } }) => {
      const response = await apiRequest("PATCH", `/api/admin/catalog/categories/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/catalog/categories"] });
      toast({ title: "Category updated" });
      setShowEditCategoryDialog(false);
      setEditingCategory(null);
      setEditCategoryName("");
    },
    onError: (error: Error) => {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
    },
  });

  const importUrlMutation = useMutation({
    mutationFn: async (url: string) => {
      const response = await apiRequest("POST", "/api/admin/catalog/import-url", { url });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success && data.data) {
        setImportedProduct(data.data);
        toast({ title: "Product Found", description: `Found: ${data.data.styleName}` });
      } else {
        toast({ title: "Import Failed", description: data.error || "Could not extract product info", variant: "destructive" });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Import Failed", description: error.message, variant: "destructive" });
    },
  });

  const addCustomProductMutation = useMutation({
    mutationFn: async (product: any) => {
      const response = await apiRequest("POST", "/api/admin/catalog/add-custom-product", product);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({ title: "Product Added", description: `${importedProduct?.styleName} has been added to your catalog` });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/catalog/products"] });
        setShowImportUrlDialog(false);
        setImportedProduct(null);
        setImportUrl("");
        setImportedCategory("");
      } else {
        toast({ title: "Error", description: data.error || "Failed to add product", variant: "destructive" });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const categories = categoriesData?.categories || [];
  const products = productsData?.products || [];
  const searchResults = searchData?.products || [];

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

  const handleAddProduct = () => {
    if (!selectedProduct || !selectedAddCategory) return;
    addProductMutation.mutate({
      ...selectedProduct,
      categoryId: selectedAddCategory,
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Product Catalog</h2>
          <p className="text-muted-foreground">
            Manage your curated product selection
          </p>
        </div>
        <Button onClick={() => setShowAddDialog(true)} data-testid="button-add-product">
          <Plus className="h-4 w-4 mr-2" />
          Add Product
        </Button>
      </div>

      <Tabs defaultValue="products">
        <TabsList>
          <TabsTrigger value="products" data-testid="tab-products">Products ({products.length})</TabsTrigger>
          <TabsTrigger value="categories" data-testid="tab-categories">Categories ({categories.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Your Products
              </CardTitle>
              <CardDescription>
                Products available for wholesale ordering
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-4 mb-6">
                <div className="flex-1 min-w-64">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search your products..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                      data-testid="input-search-products"
                    />
                  </div>
                </div>
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="w-48" data-testid="select-category-filter">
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
              </div>

              {isLoadingProducts ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-4">
                    {products.length === 0
                      ? "No products in your catalog yet"
                      : "No products match your search"}
                  </p>
                  {products.length === 0 && (
                    <Button onClick={() => setShowAddDialog(true)} data-testid="button-add-first-product">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Your First Product
                    </Button>
                  )}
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
                          <Select
                            value={(product as any).manualCategoryId || product.categoryId || ""}
                            onValueChange={(value) => {
                              updateProductMutation.mutate({
                                id: product.id,
                                updates: { manualCategoryId: value }
                              });
                            }}
                          >
                            <SelectTrigger className="h-7 w-auto min-w-28 text-xs" data-testid={`select-category-${product.id}`}>
                              <SelectValue placeholder="Category" />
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
                        <p className="text-sm text-muted-foreground">{product.brandName}</p>
                        {((product as any).manualBasePrice || product.basePrice) && (
                          <p className="text-sm font-medium">
                            ${(product as any).manualBasePrice || product.basePrice}
                            {(product as any).manualBasePrice && (
                              <Badge variant="outline" className="ml-2 text-xs">Manual</Badge>
                            )}
                          </p>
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
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setEditingProduct(product);
                            setManualPrice((product as any).manualBasePrice || "");
                            setShowPriceEditDialog(true);
                          }}
                          title="Set manual price override"
                          data-testid={`button-edit-price-${product.id}`}
                        >
                          <DollarSign className="h-4 w-4" />
                        </Button>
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
                <Button onClick={() => setShowNewCategoryDialog(true)} data-testid="button-add-category">
                  <Plus className="h-4 w-4 mr-1" />
                  Add Category
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {categories.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No categories yet. Add a category to organize your products.
                  </p>
                ) : (
                  categories.map((category) => (
                    <div
                      key={category.id}
                      className="flex items-center gap-4 p-3 border rounded-md"
                      data-testid={`category-row-${category.id}`}
                    >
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
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditingCategory(category);
                          setEditCategoryName(category.name);
                          setShowEditCategoryDialog(true);
                        }}
                        title="Edit category name"
                        data-testid={`button-edit-category-${category.id}`}
                      >
                        <Edit2 className="h-4 w-4" />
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

      {/* Add Product Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Product</DialogTitle>
            <DialogDescription>
              Search for a product by style number or brand name
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by style number (e.g., G500) or brand (e.g., Gildan)..."
                  value={addSearchQuery}
                  onChange={(e) => {
                    setAddSearchQuery(e.target.value);
                    setSelectedProduct(null);
                  }}
                  className="pl-10"
                  autoFocus
                  data-testid="input-search-ss"
                />
              </div>
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowAddDialog(false);
                  setShowImportUrlDialog(true);
                }}
                data-testid="button-import-url-header"
              >
                <Globe className="h-4 w-4 mr-2" />
                Import URL
              </Button>
            </div>

            {isSearching && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}

            {!isSearching && searchResults.length > 0 && !selectedProduct && (
              <div className="max-h-64 overflow-y-auto border rounded-md">
                {searchResults.map((product) => (
                  <div
                    key={product.styleId}
                    className="flex items-center gap-3 p-3 border-b last:border-b-0 cursor-pointer hover-elevate"
                    onClick={() => setSelectedProduct(product)}
                    data-testid={`search-result-${product.styleNumber}`}
                  >
                    <div className="w-12 h-12 bg-muted rounded overflow-hidden flex-shrink-0">
                      {product.imageUrl ? (
                        <img src={product.imageUrl} alt={product.styleName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                          No img
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{product.styleName}</div>
                      <div className="text-sm text-muted-foreground">
                        {product.brandName} &middot; Item #{product.styleNumber}
                      </div>
                    </div>
                    {product.basePrice && (
                      <div className="text-sm font-medium">${product.basePrice}</div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {!isSearching && addSearchQuery.length >= 2 && searchResults.length === 0 && (
              <div className="text-center py-8 space-y-4">
                <p className="text-muted-foreground">
                  No products found matching "{addSearchQuery}"
                </p>
                <div className="border-t pt-4">
                  <p className="text-sm text-muted-foreground mb-3">
                    Can't find it in S&S? Import from another supplier:
                  </p>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setShowAddDialog(false);
                      setShowImportUrlDialog(true);
                    }}
                    data-testid="button-import-url"
                  >
                    <Globe className="h-4 w-4 mr-2" />
                    Import from URL
                  </Button>
                </div>
              </div>
            )}

            {selectedProduct && (
              <div className="border rounded-md p-4 bg-muted/30">
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 bg-muted rounded overflow-hidden flex-shrink-0">
                    {selectedProduct.imageUrl ? (
                      <img src={selectedProduct.imageUrl} alt={selectedProduct.styleName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                        No image
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">{selectedProduct.styleName}</h4>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setSelectedProduct(null)}
                        data-testid="button-clear-selection"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {selectedProduct.brandName} &middot; Item #{selectedProduct.styleNumber}
                    </p>
                    {selectedProduct.basePrice && (
                      <p className="text-sm font-medium mt-1">${selectedProduct.basePrice}</p>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <Label>Choose a category for this product</Label>
                  <Select value={selectedAddCategory} onValueChange={setSelectedAddCategory}>
                    <SelectTrigger data-testid="select-add-category">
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
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddProduct}
              disabled={!selectedProduct || !selectedAddCategory || addProductMutation.isPending}
              data-testid="button-confirm-add"
            >
              {addProductMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Add to Catalog
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Category Dialog */}
      <Dialog open={showNewCategoryDialog} onOpenChange={setShowNewCategoryDialog}>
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

      {/* Price Override Dialog */}
      <Dialog open={showPriceEditDialog} onOpenChange={setShowPriceEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manual Price Override</DialogTitle>
            <DialogDescription>
              Set a manual base price that overrides S&S API pricing.
              Leave empty to use automatic pricing.
            </DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="space-y-4">
              <div className="p-3 bg-muted rounded-md">
                <p className="font-medium">{editingProduct.brandName} {editingProduct.styleName}</p>
                <p className="text-sm text-muted-foreground">Item #{editingProduct.styleNumber}</p>
                {editingProduct.basePrice && (
                  <p className="text-sm mt-1">Current API price: ${editingProduct.basePrice}</p>
                )}
                {(editingProduct as any).manualBasePrice && (
                  <p className="text-sm text-primary font-medium">Manual override: ${(editingProduct as any).manualBasePrice}</p>
                )}
              </div>
              <div>
                <Label>Manual Base Price (leave empty to use API price)</Label>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-muted-foreground">$</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={manualPrice}
                    onChange={(e) => setManualPrice(e.target.value)}
                    placeholder="26.78"
                    data-testid="input-manual-price"
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  This price will be used for wholesale quote calculations instead of the S&S API price.
                </p>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setManualPrice("");
                if (editingProduct) {
                  updateProductMutation.mutate({
                    id: editingProduct.id,
                    updates: { manualBasePrice: null } as any
                  });
                }
                setShowPriceEditDialog(false);
              }}
              data-testid="button-clear-manual-price"
            >
              Clear Override
            </Button>
            <Button
              onClick={() => {
                if (editingProduct && manualPrice) {
                  updateProductMutation.mutate({
                    id: editingProduct.id,
                    updates: { manualBasePrice: manualPrice } as any
                  });
                }
                setShowPriceEditDialog(false);
              }}
              disabled={updateProductMutation.isPending}
              data-testid="button-save-manual-price"
            >
              {updateProductMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Category Dialog */}
      <Dialog open={showEditCategoryDialog} onOpenChange={setShowEditCategoryDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Category</DialogTitle>
            <DialogDescription>Rename this category</DialogDescription>
          </DialogHeader>
          {editingCategory && (
            <div className="space-y-4">
              <div>
                <Label>Category Name</Label>
                <Input
                  value={editCategoryName}
                  onChange={(e) => setEditCategoryName(e.target.value)}
                  placeholder="Category name"
                  data-testid="input-edit-category-name"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowEditCategoryDialog(false);
                setEditingCategory(null);
                setEditCategoryName("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (editingCategory && editCategoryName) {
                  updateCategoryMutation.mutate({
                    id: editingCategory.id,
                    updates: { 
                      name: editCategoryName,
                      slug: editCategoryName.toLowerCase().replace(/\s+/g, "-")
                    }
                  });
                }
              }}
              disabled={updateCategoryMutation.isPending || !editCategoryName}
              data-testid="button-save-category"
            >
              {updateCategoryMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import from URL Dialog */}
      <Dialog open={showImportUrlDialog} onOpenChange={setShowImportUrlDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Import Product from URL</DialogTitle>
            <DialogDescription>
              Paste a product page URL from SanMar, AS Colour, AlphaBroder, or other supplier websites
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="https://www.sanmar.com/p/DT1045..."
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
                className="flex-1"
                data-testid="input-import-url"
              />
              <Button
                onClick={() => importUrlMutation.mutate(importUrl)}
                disabled={!importUrl || importUrlMutation.isPending}
                data-testid="button-fetch-url"
              >
                {importUrlMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Globe className="h-4 w-4 mr-2" />
                    Fetch
                  </>
                )}
              </Button>
            </div>

            {importedProduct && (
              <div className="border rounded-md p-4 bg-muted/30 space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-24 h-24 bg-muted rounded overflow-hidden flex-shrink-0">
                    {importedProduct.imageUrl ? (
                      <img 
                        src={importedProduct.imageUrl} 
                        alt={importedProduct.styleName} 
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                        No image
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{importedProduct.sourceSite}</Badge>
                      {importedProduct.styleNumber && (
                        <Badge variant="secondary">{importedProduct.styleNumber}</Badge>
                      )}
                    </div>
                    <h4 className="font-medium text-lg">{importedProduct.styleName}</h4>
                    <p className="text-sm text-muted-foreground">
                      {importedProduct.brandName}
                    </p>
                    {importedProduct.basePrice && (
                      <p className="text-sm font-medium">${importedProduct.basePrice}</p>
                    )}
                  </div>
                </div>

                {importedProduct.description && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Description</Label>
                    <p className="text-sm line-clamp-3">{importedProduct.description}</p>
                  </div>
                )}

                {importedProduct.colors && importedProduct.colors.length > 0 && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Colors Found ({importedProduct.colors.length})</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {importedProduct.colors.slice(0, 10).map((color: any, i: number) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {color.name}
                        </Badge>
                      ))}
                      {importedProduct.colors.length > 10 && (
                        <Badge variant="secondary" className="text-xs">
                          +{importedProduct.colors.length - 10} more
                        </Badge>
                      )}
                    </div>
                  </div>
                )}

                {importedProduct.sizes && importedProduct.sizes.length > 0 && (
                  <div>
                    <Label className="text-xs text-muted-foreground">Sizes Found</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {importedProduct.sizes.map((size: string, i: number) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {size}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Login wall detected - show editable fields */}
                {importedProduct.requiresManualEntry && (
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-md p-4 space-y-3">
                    <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                      This supplier requires login to view product details
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Please enter the product information manually:
                    </p>
                    <div className="grid gap-3">
                      <div>
                        <Label className="text-xs">Product Name *</Label>
                        <Input 
                          value={importedProduct.styleName || ''}
                          onChange={(e) => setImportedProduct({...importedProduct, styleName: e.target.value})}
                          placeholder="e.g., Men's Premium Cotton T-Shirt"
                          data-testid="input-manual-style-name"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Brand Name *</Label>
                        <Input 
                          value={importedProduct.brandName || ''}
                          onChange={(e) => setImportedProduct({...importedProduct, brandName: e.target.value})}
                          placeholder="e.g., District Made"
                          data-testid="input-manual-brand-name"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Style Number</Label>
                        <Input 
                          value={importedProduct.styleNumber || ''}
                          onChange={(e) => setImportedProduct({...importedProduct, styleNumber: e.target.value})}
                          placeholder="e.g., DM130"
                          data-testid="input-manual-style-number"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Colors (comma-separated)</Label>
                        <Input 
                          value={importedProduct.colors?.map((c: any) => c.name).join(', ') || ''}
                          onChange={(e) => {
                            const colorNames = e.target.value.split(',').map(c => c.trim()).filter(c => c);
                            setImportedProduct({
                              ...importedProduct, 
                              colors: colorNames.map(name => ({ name }))
                            });
                          }}
                          placeholder="e.g., Navy, Black, White, Heather Grey"
                          data-testid="input-manual-colors"
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          Enter all available colors for this product
                        </p>
                      </div>
                      <div>
                        <Label className="text-xs">Sizes (comma-separated)</Label>
                        <Input 
                          value={importedProduct.sizes?.join(', ') || ''}
                          onChange={(e) => {
                            const sizes = e.target.value.split(',').map(s => s.trim()).filter(s => s);
                            setImportedProduct({...importedProduct, sizes});
                          }}
                          placeholder="e.g., XS, S, M, L, XL, 2XL, 3XL"
                          data-testid="input-manual-sizes"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Validation warnings - only show if not manual entry mode */}
                {!importedProduct.requiresManualEntry && (!importedProduct.styleName || !importedProduct.styleNumber || !importedProduct.brandName) && (
                  <div className="bg-destructive/10 border border-destructive/30 rounded-md p-3">
                    <p className="text-sm text-destructive font-medium">Missing required fields:</p>
                    <ul className="text-sm text-destructive/80 list-disc list-inside mt-1">
                      {!importedProduct.styleName && <li>Product name not found</li>}
                      {!importedProduct.styleNumber && <li>Style number not found</li>}
                      {!importedProduct.brandName && <li>Brand name not found</li>}
                    </ul>
                    <p className="text-xs text-muted-foreground mt-2">
                      Could not extract all required information. Try a different product URL.
                    </p>
                  </div>
                )}

                <div className="border-t pt-4">
                  <Label>Choose a category for this product</Label>
                  <Select value={importedCategory} onValueChange={setImportedCategory}>
                    <SelectTrigger className="mt-2" data-testid="select-import-category">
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
            )}
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowImportUrlDialog(false);
                setImportedProduct(null);
                setImportUrl("");
                setImportedCategory("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (importedProduct && importedCategory) {
                  if (!importedProduct.styleName || !importedProduct.styleNumber || !importedProduct.brandName) {
                    toast({ 
                      title: "Missing Required Fields", 
                      description: "Product must have a name, style number, and brand.", 
                      variant: "destructive" 
                    });
                    return;
                  }
                  addCustomProductMutation.mutate({
                    ...importedProduct,
                    categoryId: importedCategory,
                  });
                }
              }}
              disabled={!importedProduct || !importedCategory || addCustomProductMutation.isPending || 
                !importedProduct?.styleName || !importedProduct?.styleNumber || !importedProduct?.brandName}
              data-testid="button-save-imported"
            >
              {addCustomProductMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Add to Catalog
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
