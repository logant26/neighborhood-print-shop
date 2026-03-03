import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Store,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Eye,
  CheckCircle,
  XCircle,
  Package,
  DollarSign,
  Users,
  Loader2,
  ExternalLink,
  Image,
  X,
  ShoppingBag,
  Calendar,
  Mail,
  Phone,
  FileText,
} from "lucide-react";
import type { CustomStore, CustomStoreProduct, CustomStoreOrder } from "@shared/schema";

interface StoreWithStats extends CustomStore {
  orderCount: number;
  totalRevenue: number;
  productCount: number;
}

interface StoresResponse {
  success: boolean;
  stores: StoreWithStats[];
}

interface StoreDetailResponse {
  success: boolean;
  store: CustomStore;
  products: CustomStoreProduct[];
  orders: CustomStoreOrder[];
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  pending: { label: "Pending", variant: "secondary" },
  active: { label: "Active", variant: "default" },
  closed: { label: "Closed", variant: "outline" },
  fulfilled: { label: "Fulfilled", variant: "default" },
};

const orgTypes = ["Sports Team", "School", "Church/Nonprofit", "Fundraising Campaign", "Other"];
const defaultSizes = ["S", "M", "L", "XL", "2XL", "3XL"];

interface ProductFormData {
  productName: string;
  productDescription: string;
  baseCost: string;
  sellingPrice: string;
  sizes: string[];
  colors: string[];
  imageUrl: string;
}

const emptyProductForm: ProductFormData = {
  productName: "",
  productDescription: "",
  baseCost: "",
  sellingPrice: "",
  sizes: ["S", "M", "L", "XL"],
  colors: [],
  imageUrl: "",
};

export default function AdminCustomStores() {
  const { toast } = useToast();
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("details");
  const [isProductDialogOpen, setIsProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<CustomStoreProduct | null>(null);
  const [productForm, setProductForm] = useState<ProductFormData>(emptyProductForm);
  const [newColor, setNewColor] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditStoreOpen, setIsEditStoreOpen] = useState(false);
  const [storeEditForm, setStoreEditForm] = useState<Record<string, any>>({});

  const { data: storesData, isLoading: storesLoading } = useQuery<StoresResponse>({
    queryKey: ["/api/admin/stores"],
  });

  const stores = storesData?.stores || [];

  const { data: storeDetail, isLoading: detailLoading } = useQuery<StoreDetailResponse>({
    queryKey: ["/api/admin/stores", selectedStoreId],
    enabled: !!selectedStoreId,
  });

  const updateStoreMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Record<string, any> }) => {
      const response = await apiRequest("PATCH", `/api/admin/stores/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Store updated" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stores"] });
      setIsEditStoreOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteStoreMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/stores/${id}`);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Store deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stores"] });
      setSelectedStoreId(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const addProductMutation = useMutation({
    mutationFn: async ({ storeId, data }: { storeId: string; data: ProductFormData }) => {
      const response = await apiRequest("POST", `/api/admin/stores/${storeId}/products`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product added" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stores", selectedStoreId] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stores"] });
      closeProductDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateProductMutation = useMutation({
    mutationFn: async ({ storeId, productId, data }: { storeId: string; productId: string; data: Partial<ProductFormData> }) => {
      const response = await apiRequest("PATCH", `/api/admin/stores/${storeId}/products/${productId}`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product updated" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stores", selectedStoreId] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stores"] });
      closeProductDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async ({ storeId, productId }: { storeId: string; productId: string }) => {
      const response = await apiRequest("DELETE", `/api/admin/stores/${storeId}/products/${productId}`);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stores", selectedStoreId] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stores"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const closeProductDialog = () => {
    setIsProductDialogOpen(false);
    setEditingProduct(null);
    setProductForm(emptyProductForm);
    setNewColor("");
  };

  const openAddProduct = () => {
    setEditingProduct(null);
    setProductForm(emptyProductForm);
    setIsProductDialogOpen(true);
  };

  const openEditProduct = (product: CustomStoreProduct) => {
    setEditingProduct(product);
    setProductForm({
      productName: product.productName,
      productDescription: product.productDescription || "",
      baseCost: product.baseCost?.toString() || "",
      sellingPrice: product.sellingPrice?.toString() || "",
      sizes: product.sizes || [],
      colors: product.colors || [],
      imageUrl: product.imageUrl || "",
    });
    setIsProductDialogOpen(true);
  };

  const handleProductSubmit = () => {
    if (!productForm.productName || !productForm.baseCost || !productForm.sellingPrice) {
      toast({ title: "Missing fields", description: "Please fill in name, base cost, and selling price.", variant: "destructive" });
      return;
    }
    if (!selectedStoreId) return;

    if (editingProduct) {
      updateProductMutation.mutate({ storeId: selectedStoreId, productId: editingProduct.id, data: productForm });
    } else {
      addProductMutation.mutate({ storeId: selectedStoreId, data: productForm });
    }
  };

  const toggleSize = (size: string) => {
    setProductForm(prev => ({
      ...prev,
      sizes: prev.sizes.includes(size)
        ? prev.sizes.filter(s => s !== size)
        : [...prev.sizes, size],
    }));
  };

  const addColor = () => {
    if (newColor.trim() && !productForm.colors.includes(newColor.trim())) {
      setProductForm(prev => ({ ...prev, colors: [...prev.colors, newColor.trim()] }));
      setNewColor("");
    }
  };

  const removeColor = (color: string) => {
    setProductForm(prev => ({ ...prev, colors: prev.colors.filter(c => c !== color) }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append("file", file);
      const response = await fetch("/api/object-storage/upload", { method: "POST", body: formDataUpload });
      if (!response.ok) throw new Error("Upload failed");
      const result = await response.json();
      if (result.url) {
        setProductForm(prev => ({ ...prev, imageUrl: result.url }));
        toast({ title: "Image uploaded" });
      }
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const openEditStore = (store: CustomStore) => {
    setStoreEditForm({
      name: store.name,
      slug: store.slug,
      description: store.description || "",
      logoUrl: store.logoUrl || "",
      bannerUrl: store.bannerUrl || "",
      primaryColor: store.primaryColor || "#3b82f6",
      secondaryColor: store.secondaryColor || "#1e40af",
      organizationType: store.organizationType || "",
      fundraisingGoal: store.fundraisingGoal || "",
      template: (store as any).template || "classic",
      contactEmail: store.contactEmail,
      phone: store.phone || "",
      startDate: store.startDate ? new Date(store.startDate).toISOString().slice(0, 10) : "",
      endDate: store.endDate ? new Date(store.endDate).toISOString().slice(0, 10) : "",
    });
    setIsEditStoreOpen(true);
  };

  const handleSaveStoreEdit = () => {
    if (!selectedStoreId) return;
    const updates: Record<string, any> = { ...storeEditForm };
    if (updates.startDate) updates.startDate = new Date(updates.startDate).toISOString();
    if (updates.endDate) updates.endDate = new Date(updates.endDate).toISOString();
    if (updates.fundraisingGoal === "") updates.fundraisingGoal = null;
    updateStoreMutation.mutate({ id: selectedStoreId, updates });
  };

  const selectedStore = stores.find(s => s.id === selectedStoreId);

  if (storesLoading) {
    return (
      <div className="p-3 sm:p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Card key={i}><CardContent className="p-4"><Skeleton className="h-32 w-full" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  if (selectedStoreId && selectedStore) {
    return (
      <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="outline" size="sm" onClick={() => setSelectedStoreId(null)} data-testid="button-back-stores">
              Back
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-2xl font-semibold truncate" data-testid="text-store-name">{selectedStore.name}</h2>
                <Badge variant={statusConfig[selectedStore.status || "pending"]?.variant || "secondary"} data-testid="badge-store-status">
                  {statusConfig[selectedStore.status || "pending"]?.label || selectedStore.status}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground truncate">{selectedStore.contactEmail}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/store/${selectedStore.slug}`, "_blank")}
              data-testid="button-view-store"
            >
              <ExternalLink className="h-4 w-4 mr-1" />
              View Store
            </Button>
            {selectedStore.status === "pending" && (
              <>
                <Button
                  size="sm"
                  onClick={() => updateStoreMutation.mutate({ id: selectedStore.id, updates: { status: "active" } })}
                  disabled={updateStoreMutation.isPending}
                  data-testid="button-approve-store"
                >
                  <CheckCircle className="h-4 w-4 mr-1" />
                  Approve
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => updateStoreMutation.mutate({ id: selectedStore.id, updates: { status: "closed" } })}
                  disabled={updateStoreMutation.isPending}
                  data-testid="button-reject-store"
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  Reject
                </Button>
              </>
            )}
            {selectedStore.status === "active" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => updateStoreMutation.mutate({ id: selectedStore.id, updates: { isActive: !selectedStore.isActive } })}
                disabled={updateStoreMutation.isPending}
                data-testid="button-toggle-live"
              >
                {selectedStore.isActive ? "Take Offline" : "Go Live"}
              </Button>
            )}
            {selectedStore.status === "closed" && (
              <Button
                size="sm"
                onClick={() => updateStoreMutation.mutate({ id: selectedStore.id, updates: { status: "fulfilled" } })}
                disabled={updateStoreMutation.isPending}
                data-testid="button-mark-fulfilled"
              >
                <Package className="h-4 w-4 mr-1" />
                Mark Fulfilled
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <DollarSign className="h-4 w-4" />
                Revenue
              </div>
              <p className="text-xl font-bold" data-testid="text-store-revenue">${selectedStore.totalRevenue.toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <ShoppingBag className="h-4 w-4" />
                Orders
              </div>
              <p className="text-xl font-bold" data-testid="text-store-orders">{selectedStore.orderCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <Package className="h-4 w-4" />
                Products
              </div>
              <p className="text-xl font-bold" data-testid="text-store-products">{selectedStore.productCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <DollarSign className="h-4 w-4" />
                Goal
              </div>
              {selectedStore.fundraisingGoal ? (
                <div>
                  <p className="text-xl font-bold" data-testid="text-store-goal">${Number(selectedStore.fundraisingGoal).toFixed(0)}</p>
                  <Progress value={Math.min(100, (Number(selectedStore.amountRaised || 0) / Number(selectedStore.fundraisingGoal)) * 100)} className="mt-1 h-2" />
                  <p className="text-xs text-muted-foreground mt-1">${Number(selectedStore.amountRaised || 0).toFixed(0)} raised</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Not set</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="details" data-testid="tab-details">Details</TabsTrigger>
            <TabsTrigger value="products" data-testid="tab-products">Products ({storeDetail?.products?.length || 0})</TabsTrigger>
            <TabsTrigger value="orders" data-testid="tab-orders">Orders ({storeDetail?.orders?.length || 0})</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="space-y-4 mt-4">
            {detailLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <Card>
                <CardContent className="p-4 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-lg">Store Information</h3>
                    <Button variant="outline" size="sm" onClick={() => openEditStore(storeDetail?.store || selectedStore)} data-testid="button-edit-store">
                      <Pencil className="h-4 w-4 mr-1" />
                      Edit
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Store Name</p>
                      <p className="font-medium">{selectedStore.name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Slug</p>
                      <p className="font-medium">/store/{selectedStore.slug}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Organization</p>
                      <p className="font-medium">{selectedStore.organizationName || "—"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Type</p>
                      <p className="font-medium">{selectedStore.organizationType || "—"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" /> Email</p>
                      <p className="font-medium">{selectedStore.contactEmail}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" /> Phone</p>
                      <p className="font-medium">{selectedStore.phone || "—"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground flex items-center gap-1"><Calendar className="h-3 w-3" /> Start Date</p>
                      <p className="font-medium">{selectedStore.startDate ? new Date(selectedStore.startDate).toLocaleDateString() : "—"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground flex items-center gap-1"><Calendar className="h-3 w-3" /> End Date</p>
                      <p className="font-medium">{selectedStore.endDate ? new Date(selectedStore.endDate).toLocaleDateString() : "—"}</p>
                    </div>
                    {selectedStore.primaryColor && (
                      <div>
                        <p className="text-sm text-muted-foreground">Brand Colors</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="h-6 w-6 rounded-md border" style={{ backgroundColor: selectedStore.primaryColor }} />
                          {selectedStore.secondaryColor && (
                            <div className="h-6 w-6 rounded-md border" style={{ backgroundColor: selectedStore.secondaryColor }} />
                          )}
                        </div>
                      </div>
                    )}
                    <div>
                      <p className="text-sm text-muted-foreground">Template</p>
                      <Badge variant="outline" data-testid="badge-store-template">
                        {((selectedStore as any).template || "classic").charAt(0).toUpperCase() + ((selectedStore as any).template || "classic").slice(1)}
                      </Badge>
                    </div>
                  </div>
                  {selectedStore.description && (
                    <div>
                      <p className="text-sm text-muted-foreground">Description</p>
                      <p className="text-sm mt-1">{selectedStore.description}</p>
                    </div>
                  )}
                  <div className="pt-4 border-t" data-testid="section-artwork-files">
                    <h4 className="font-semibold text-sm mb-3">Artwork Files</h4>
                    {(() => {
                      const artworkFiles = (selectedStore as any).artworkFiles as Array<{ url: string; fileName: string; label: string; decorationType: string; placement: string; notes?: string }> | null;
                      if (!artworkFiles || artworkFiles.length === 0) {
                        return <p className="text-sm text-muted-foreground" data-testid="text-no-artwork">No artwork uploaded</p>;
                      }
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {artworkFiles.map((file, idx) => {
                            const isVector = /\.(svg|eps|ai|pdf)$/i.test(file.fileName || file.url);
                            return (
                              <div key={idx} className="flex items-start gap-3 p-3 border rounded-md" data-testid={`artwork-file-${idx}`}>
                                <a href={`/api/uploads/${file.url}`} target="_blank" rel="noopener noreferrer" className="flex-shrink-0">
                                  {isVector ? (
                                    <div className="h-14 w-14 rounded-md border bg-muted flex items-center justify-center">
                                      <FileText className="h-6 w-6 text-muted-foreground" />
                                    </div>
                                  ) : (
                                    <img src={`/api/uploads/${file.url}`} alt={file.label || file.fileName} className="h-14 w-14 rounded-md border object-cover" />
                                  )}
                                </a>
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium text-sm truncate" data-testid={`text-artwork-label-${idx}`}>{file.label || file.fileName}</p>
                                  <div className="flex items-center gap-1 flex-wrap mt-1">
                                    {file.decorationType && (
                                      <Badge variant="secondary" className="text-xs" data-testid={`badge-decoration-type-${idx}`}>{file.decorationType}</Badge>
                                    )}
                                    {file.placement && (
                                      <Badge variant="outline" className="text-xs" data-testid={`badge-placement-${idx}`}>{file.placement}</Badge>
                                    )}
                                  </div>
                                  {file.notes && (
                                    <p className="text-xs text-muted-foreground mt-1" data-testid={`text-artwork-notes-${idx}`}>{file.notes}</p>
                                  )}
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 flex-shrink-0"
                                  data-testid={`button-remove-artwork-${idx}`}
                                  onClick={() => {
                                    const updated = artworkFiles.filter((_, i) => i !== idx);
                                    updateStoreMutation.mutate({ id: selectedStore.id, updates: { artworkFiles: updated } });
                                  }}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="pt-4 border-t flex gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        if (confirm("Are you sure you want to delete this store? This action cannot be undone.")) {
                          deleteStoreMutation.mutate(selectedStore.id);
                        }
                      }}
                      disabled={deleteStoreMutation.isPending}
                      data-testid="button-delete-store"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Delete Store
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="products" className="space-y-4 mt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">Products</h3>
              <Button size="sm" onClick={openAddProduct} data-testid="button-add-store-product">
                <Plus className="h-4 w-4 mr-1" />
                Add Product
              </Button>
            </div>
            {detailLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : !storeDetail?.products?.length ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <ShoppingBag className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="text-muted-foreground mb-3">No products yet</p>
                  <Button size="sm" onClick={openAddProduct} data-testid="button-add-first-store-product">
                    <Plus className="h-4 w-4 mr-1" />
                    Add First Product
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {storeDetail.products.map(product => (
                  <Card key={product.id} data-testid={`card-store-product-${product.id}`}>
                    <div className="aspect-video bg-muted relative overflow-hidden rounded-t-lg">
                      {product.imageUrl ? (
                        <img src={product.imageUrl} alt={product.productName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Image className="h-10 w-10 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h4 className="font-semibold">{product.productName}</h4>
                        <span className="text-lg font-bold">${Number(product.sellingPrice).toFixed(2)}</span>
                      </div>
                      {product.productDescription && (
                        <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{product.productDescription}</p>
                      )}
                      <p className="text-xs text-muted-foreground mb-3">Cost: ${Number(product.baseCost).toFixed(2)} | Margin: ${(Number(product.sellingPrice) - Number(product.baseCost)).toFixed(2)}</p>
                      <div className="flex flex-wrap gap-1 mb-3">
                        {product.sizes?.slice(0, 4).map(size => (
                          <Badge key={size} variant="outline" className="text-xs">{size}</Badge>
                        ))}
                        {product.sizes && product.sizes.length > 4 && (
                          <Badge variant="outline" className="text-xs">+{product.sizes.length - 4}</Badge>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => openEditProduct(product)} data-testid={`button-edit-product-${product.id}`}>
                          <Pencil className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteProductMutation.mutate({ storeId: selectedStoreId!, productId: product.id })}
                          disabled={deleteProductMutation.isPending}
                          data-testid={`button-delete-product-${product.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="orders" className="space-y-4 mt-4">
            <h3 className="font-semibold">Orders</h3>
            {detailLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : !storeDetail?.orders?.length ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Package className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="text-muted-foreground">No orders yet</p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left p-3 font-medium">Order #</th>
                          <th className="text-left p-3 font-medium">Customer</th>
                          <th className="text-left p-3 font-medium">Items</th>
                          <th className="text-right p-3 font-medium">Total</th>
                          <th className="text-left p-3 font-medium">Payment</th>
                          <th className="text-left p-3 font-medium">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {storeDetail.orders.map(order => {
                          const items = (order.items as any[]) || [];
                          return (
                            <tr key={order.id} className="border-b last:border-0" data-testid={`row-order-${order.id}`}>
                              <td className="p-3 font-mono text-xs" data-testid={`text-order-number-${order.id}`}>{order.orderNumber}</td>
                              <td className="p-3">
                                <div>
                                  <p className="font-medium" data-testid={`text-customer-name-${order.id}`}>{order.customerName}</p>
                                  <p className="text-xs text-muted-foreground">{order.customerEmail}</p>
                                </div>
                              </td>
                              <td className="p-3">
                                {items.map((item: any, idx: number) => (
                                  <p key={idx} className="text-xs">{item.productName} x{item.quantity} ({item.size})</p>
                                ))}
                              </td>
                              <td className="p-3 text-right font-medium" data-testid={`text-order-total-${order.id}`}>${Number(order.totalPrice).toFixed(2)}</td>
                              <td className="p-3">
                                <Badge
                                  variant={order.paymentStatus === "completed" || order.paymentStatus === "paid" ? "default" : "secondary"}
                                  data-testid={`badge-payment-${order.id}`}
                                >
                                  {order.paymentStatus}
                                </Badge>
                              </td>
                              <td className="p-3 text-xs text-muted-foreground">
                                {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        <Dialog open={isProductDialogOpen} onOpenChange={(open) => !open && closeProductDialog()}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProduct ? "Edit Product" : "Add Product"}</DialogTitle>
              <DialogDescription>
                {editingProduct ? "Update the product details." : "Add a new product to this store."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="product-name">Product Name</Label>
                  <Input
                    id="product-name"
                    value={productForm.productName}
                    onChange={e => setProductForm(prev => ({ ...prev, productName: e.target.value }))}
                    placeholder="Custom T-Shirt"
                    data-testid="input-product-name"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                    <Label htmlFor="base-cost">Base Cost ($)</Label>
                    <Input
                      id="base-cost"
                      type="number"
                      step="0.01"
                      value={productForm.baseCost}
                      onChange={e => setProductForm(prev => ({ ...prev, baseCost: e.target.value }))}
                      placeholder="8.00"
                      data-testid="input-base-cost"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="selling-price">Selling Price ($)</Label>
                    <Input
                      id="selling-price"
                      type="number"
                      step="0.01"
                      value={productForm.sellingPrice}
                      onChange={e => setProductForm(prev => ({ ...prev, sellingPrice: e.target.value }))}
                      placeholder="25.00"
                      data-testid="input-selling-price"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-desc">Description</Label>
                <Textarea
                  id="product-desc"
                  value={productForm.productDescription}
                  onChange={e => setProductForm(prev => ({ ...prev, productDescription: e.target.value }))}
                  placeholder="Describe the product..."
                  rows={2}
                  data-testid="input-product-description"
                />
              </div>
              <div className="space-y-2">
                <Label>Product Image</Label>
                <div className="flex items-start gap-4">
                  <div className="h-20 w-20 rounded-md border bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                    {productForm.imageUrl ? (
                      <img src={productForm.imageUrl} alt="Product" className="h-full w-full object-cover" />
                    ) : (
                      <Image className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                    <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isUploading} data-testid="button-upload-product-image">
                      {isUploading ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Uploading...</> : <><Upload className="h-4 w-4 mr-1" />Upload</>}
                    </Button>
                    <Input
                      value={productForm.imageUrl}
                      onChange={e => setProductForm(prev => ({ ...prev, imageUrl: e.target.value }))}
                      placeholder="Or paste URL..."
                      data-testid="input-product-image-url"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Available Sizes</Label>
                <div className="flex flex-wrap gap-2">
                  {defaultSizes.map(size => (
                    <Badge
                      key={size}
                      variant={productForm.sizes.includes(size) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleSize(size)}
                      data-testid={`badge-size-${size}`}
                    >
                      {size}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Available Colors</Label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {productForm.colors.map(color => (
                    <Badge key={color} variant="secondary" className="gap-1">
                      {color}
                      <button type="button" onClick={() => removeColor(color)} className="ml-1">
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newColor}
                    onChange={e => setNewColor(e.target.value)}
                    placeholder="Add a color"
                    onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addColor())}
                    data-testid="input-new-color"
                  />
                  <Button type="button" variant="outline" onClick={addColor} data-testid="button-add-color">Add</Button>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeProductDialog} data-testid="button-cancel-product">Cancel</Button>
              <Button
                onClick={handleProductSubmit}
                disabled={addProductMutation.isPending || updateProductMutation.isPending}
                data-testid="button-save-product"
              >
                {addProductMutation.isPending || updateProductMutation.isPending ? "Saving..." : editingProduct ? "Save Changes" : "Add Product"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isEditStoreOpen} onOpenChange={(open) => !open && setIsEditStoreOpen(false)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Store</DialogTitle>
              <DialogDescription>Update the store details.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Store Name</Label>
                  <Input
                    value={storeEditForm.name || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, name: e.target.value }))}
                    data-testid="input-edit-store-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Slug</Label>
                  <Input
                    value={storeEditForm.slug || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, slug: e.target.value }))}
                    data-testid="input-edit-slug"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  value={storeEditForm.description || ""}
                  onChange={e => setStoreEditForm(prev => ({ ...prev, description: e.target.value }))}
                  rows={2}
                  data-testid="input-edit-description"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Contact Email</Label>
                  <Input
                    value={storeEditForm.contactEmail || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, contactEmail: e.target.value }))}
                    data-testid="input-edit-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input
                    value={storeEditForm.phone || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, phone: e.target.value }))}
                    data-testid="input-edit-phone"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Organization Type</Label>
                  <Select
                    value={storeEditForm.organizationType || ""}
                    onValueChange={val => setStoreEditForm(prev => ({ ...prev, organizationType: val }))}
                  >
                    <SelectTrigger data-testid="select-edit-org-type"><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {orgTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Fundraising Goal ($)</Label>
                  <Input
                    type="number"
                    step="1"
                    value={storeEditForm.fundraisingGoal || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, fundraisingGoal: e.target.value }))}
                    placeholder="Optional"
                    data-testid="input-edit-goal"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Template</Label>
                <Select
                  value={storeEditForm.template || "classic"}
                  onValueChange={val => setStoreEditForm(prev => ({ ...prev, template: val }))}
                >
                  <SelectTrigger data-testid="select-edit-template"><SelectValue placeholder="Select template" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="classic">Classic</SelectItem>
                    <SelectItem value="modern">Modern</SelectItem>
                    <SelectItem value="bold">Bold</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Primary Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={storeEditForm.primaryColor || "#3b82f6"}
                      onChange={e => setStoreEditForm(prev => ({ ...prev, primaryColor: e.target.value }))}
                      className="h-9 w-12 rounded-md border cursor-pointer"
                      data-testid="input-edit-primary-color"
                    />
                    <Input
                      value={storeEditForm.primaryColor || ""}
                      onChange={e => setStoreEditForm(prev => ({ ...prev, primaryColor: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Secondary Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={storeEditForm.secondaryColor || "#1e40af"}
                      onChange={e => setStoreEditForm(prev => ({ ...prev, secondaryColor: e.target.value }))}
                      className="h-9 w-12 rounded-md border cursor-pointer"
                      data-testid="input-edit-secondary-color"
                    />
                    <Input
                      value={storeEditForm.secondaryColor || ""}
                      onChange={e => setStoreEditForm(prev => ({ ...prev, secondaryColor: e.target.value }))}
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={storeEditForm.startDate || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, startDate: e.target.value }))}
                    data-testid="input-edit-start-date"
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Date</Label>
                  <Input
                    type="date"
                    value={storeEditForm.endDate || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, endDate: e.target.value }))}
                    data-testid="input-edit-end-date"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Logo URL</Label>
                  <Input
                    value={storeEditForm.logoUrl || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, logoUrl: e.target.value }))}
                    placeholder="https://..."
                    data-testid="input-edit-logo-url"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Banner URL</Label>
                  <Input
                    value={storeEditForm.bannerUrl || ""}
                    onChange={e => setStoreEditForm(prev => ({ ...prev, bannerUrl: e.target.value }))}
                    placeholder="https://..."
                    data-testid="input-edit-banner-url"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditStoreOpen(false)} data-testid="button-cancel-edit-store">Cancel</Button>
              <Button onClick={handleSaveStoreEdit} disabled={updateStoreMutation.isPending} data-testid="button-save-store-edit">
                {updateStoreMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-2xl font-semibold truncate">Custom Stores</h2>
          <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">Manage customer custom stores and fundraising campaigns.</p>
        </div>
      </div>

      {stores.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Store className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No custom stores yet</h3>
            <p className="text-muted-foreground text-center max-w-md">
              When customers create custom stores, they will appear here for you to manage.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {stores.map(store => (
            <Card
              key={store.id}
              className="cursor-pointer hover-elevate"
              onClick={() => { setSelectedStoreId(store.id); setActiveTab("details"); }}
              data-testid={`card-store-${store.id}`}
            >
              {store.bannerUrl && (
                <div className="h-24 overflow-hidden rounded-t-lg">
                  <img src={store.bannerUrl} alt="" className="w-full h-full object-cover" />
                </div>
              )}
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {store.logoUrl && (
                      <img src={store.logoUrl} alt="" className="h-8 w-8 rounded-md object-cover flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <h3 className="font-semibold truncate" data-testid={`text-store-name-${store.id}`}>{store.name}</h3>
                      <p className="text-xs text-muted-foreground truncate">{store.organizationName || store.contactEmail}</p>
                    </div>
                  </div>
                  <Badge variant={statusConfig[store.status || "pending"]?.variant || "secondary"} data-testid={`badge-status-${store.id}`}>
                    {statusConfig[store.status || "pending"]?.label || store.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-1 flex-wrap mb-2">
                  {store.organizationType && (
                    <Badge variant="outline" className="text-xs">{store.organizationType}</Badge>
                  )}
                  <Badge variant="secondary" className="text-xs" data-testid={`badge-template-${store.id}`}>
                    {((store as any).template || "classic").charAt(0).toUpperCase() + ((store as any).template || "classic").slice(1)}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                  <div>
                    <p className="text-lg font-bold" data-testid={`text-revenue-${store.id}`}>${store.totalRevenue.toFixed(0)}</p>
                    <p className="text-xs text-muted-foreground">Revenue</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold" data-testid={`text-orders-${store.id}`}>{store.orderCount}</p>
                    <p className="text-xs text-muted-foreground">Orders</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold" data-testid={`text-products-${store.id}`}>{store.productCount}</p>
                    <p className="text-xs text-muted-foreground">Products</p>
                  </div>
                </div>
                {store.fundraisingGoal && Number(store.fundraisingGoal) > 0 && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span>Goal: ${Number(store.fundraisingGoal).toFixed(0)}</span>
                      <span>{Math.min(100, Math.round((Number(store.amountRaised || 0) / Number(store.fundraisingGoal)) * 100))}%</span>
                    </div>
                    <Progress value={Math.min(100, (Number(store.amountRaised || 0) / Number(store.fundraisingGoal)) * 100)} className="h-1.5" />
                  </div>
                )}
                <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
                  <span>{store.startDate ? new Date(store.startDate).toLocaleDateString() : ""} - {store.endDate ? new Date(store.endDate).toLocaleDateString() : ""}</span>
                  {store.isActive ? (
                    <Badge variant="outline" className="text-xs">Live</Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs">Offline</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}