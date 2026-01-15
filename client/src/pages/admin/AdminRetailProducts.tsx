import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, Pencil, Trash2, Upload, X, Shirt, Image, Loader2 } from "lucide-react";
import type { RetailProduct } from "@shared/schema";

interface RetailProductsResponse {
  success: boolean;
  products: RetailProduct[];
}

const categories = [
  "T-Shirts",
  "Hoodies",
  "Sweatshirts",
  "Tank Tops",
  "Long Sleeves",
  "Hats",
  "Accessories",
];

const defaultSizes = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];

interface ProductFormData {
  name: string;
  description: string;
  category: string;
  price: string;
  imageUrl: string;
  sizes: string[];
  colors: string[];
  inStock: boolean;
}

const emptyForm: ProductFormData = {
  name: "",
  description: "",
  category: "T-Shirts",
  price: "",
  imageUrl: "",
  sizes: ["S", "M", "L", "XL"],
  colors: [],
  inStock: true,
};

export default function AdminRetailProducts() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<RetailProduct | null>(null);
  const [formData, setFormData] = useState<ProductFormData>(emptyForm);
  const [newColor, setNewColor] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery<RetailProductsResponse>({
    queryKey: ["/api/retail/products"],
  });

  const products = data?.products || [];

  const createMutation = useMutation({
    mutationFn: async (data: ProductFormData) => {
      const response = await apiRequest("POST", "/api/admin/retail/products", data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product created", description: "The product has been added to your retail shop." });
      queryClient.invalidateQueries({ queryKey: ["/api/retail/products"] });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ProductFormData> }) => {
      const response = await apiRequest("PATCH", `/api/admin/retail/products/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product updated", description: "Changes have been saved." });
      queryClient.invalidateQueries({ queryKey: ["/api/retail/products"] });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/retail/products/${id}`);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product deleted", description: "The product has been removed from your retail shop." });
      queryClient.invalidateQueries({ queryKey: ["/api/retail/products"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingProduct(null);
    setFormData(emptyForm);
    setNewColor("");
  };

  const openCreateDialog = () => {
    setEditingProduct(null);
    setFormData(emptyForm);
    setIsDialogOpen(true);
  };

  const openEditDialog = (product: RetailProduct) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      description: product.description || "",
      category: product.category,
      price: product.price?.toString() || "",
      imageUrl: product.imageUrl || "",
      sizes: product.sizes || [],
      colors: product.colors || [],
      inStock: product.inStock ?? true,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.price || !formData.category) {
      toast({ title: "Missing fields", description: "Please fill in name, price, and category.", variant: "destructive" });
      return;
    }

    if (editingProduct) {
      updateMutation.mutate({ id: editingProduct.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const toggleSize = (size: string) => {
    setFormData(prev => ({
      ...prev,
      sizes: prev.sizes.includes(size)
        ? prev.sizes.filter(s => s !== size)
        : [...prev.sizes, size],
    }));
  };

  const addColor = () => {
    if (newColor.trim() && !formData.colors.includes(newColor.trim())) {
      setFormData(prev => ({
        ...prev,
        colors: [...prev.colors, newColor.trim()],
      }));
      setNewColor("");
    }
  };

  const removeColor = (color: string) => {
    setFormData(prev => ({
      ...prev,
      colors: prev.colors.filter(c => c !== color),
    }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append("file", file);

      const response = await fetch("/api/object-storage/upload", {
        method: "POST",
        body: formDataUpload,
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const result = await response.json();
      if (result.url) {
        setFormData(prev => ({ ...prev, imageUrl: result.url }));
        toast({ title: "Image uploaded", description: "Your product image has been uploaded." });
      }
    } catch (error) {
      toast({ title: "Upload failed", description: "Could not upload the image. Try again.", variant: "destructive" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-2xl font-semibold truncate">Retail Shop Products</h2>
          <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">Manage the products displayed in your retail shop.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => open ? null : closeDialog()}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog} data-testid="button-add-retail-product" className="w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Add Product
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProduct ? "Edit Product" : "Add New Product"}</DialogTitle>
              <DialogDescription>
                {editingProduct ? "Update the product details below." : "Fill in the details to add a new product to your retail shop."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Product Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Custom Printed T-Shirt"
                    data-testid="input-product-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
                  >
                    <SelectTrigger data-testid="select-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map(cat => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe your product..."
                  rows={3}
                  data-testid="input-description"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price">Price ($)</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                    placeholder="24.99"
                    data-testid="input-price"
                  />
                </div>
                <div className="space-y-2">
                  <Label>In Stock</Label>
                  <div className="flex items-center gap-2 pt-2">
                    <Switch
                      checked={formData.inStock}
                      onCheckedChange={(checked) => setFormData(prev => ({ ...prev, inStock: checked }))}
                      data-testid="switch-in-stock"
                    />
                    <span className="text-sm text-muted-foreground">
                      {formData.inStock ? "Available for purchase" : "Out of stock"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Product Image</Label>
                <div className="flex items-start gap-4">
                  <div className="h-24 w-24 rounded-md border bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                    {formData.imageUrl ? (
                      <img src={formData.imageUrl} alt="Product" className="h-full w-full object-cover" />
                    ) : (
                      <Image className="h-8 w-8 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      data-testid="button-upload-image"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          Upload Image
                        </>
                      )}
                    </Button>
                    <p className="text-xs text-muted-foreground">Or paste an image URL:</p>
                    <Input
                      value={formData.imageUrl}
                      onChange={(e) => setFormData(prev => ({ ...prev, imageUrl: e.target.value }))}
                      placeholder="https://example.com/image.jpg"
                      data-testid="input-image-url"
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
                      variant={formData.sizes.includes(size) ? "default" : "outline"}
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
                  {formData.colors.map(color => (
                    <Badge key={color} variant="secondary" className="gap-1">
                      {color}
                      <button
                        type="button"
                        onClick={() => removeColor(color)}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    placeholder="Add a color (e.g., Black, White)"
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addColor())}
                    data-testid="input-new-color"
                  />
                  <Button type="button" variant="outline" onClick={addColor} data-testid="button-add-color">
                    Add
                  </Button>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={closeDialog} data-testid="button-cancel">
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={isPending} data-testid="button-save-product">
                {isPending ? "Saving..." : editingProduct ? "Save Changes" : "Create Product"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Card key={i}>
              <CardContent className="p-4">
                <Skeleton className="h-32 w-full mb-3" />
                <Skeleton className="h-5 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Shirt className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No products yet</h3>
            <p className="text-muted-foreground text-center max-w-md mb-4">
              Add products to your retail shop. These will be displayed on the Shop page for customers to purchase.
            </p>
            <Button onClick={openCreateDialog} data-testid="button-add-first-product">
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Product
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map(product => (
            <Card key={product.id} data-testid={`card-product-${product.id}`}>
              <div className="aspect-video bg-muted relative overflow-hidden rounded-t-lg">
                {product.imageUrl ? (
                  <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Shirt className="h-12 w-12 text-muted-foreground" />
                  </div>
                )}
                <Badge className="absolute top-2 left-2" variant={product.inStock ? "default" : "secondary"}>
                  {product.inStock ? "In Stock" : "Out of Stock"}
                </Badge>
              </div>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="font-semibold">{product.name}</h3>
                    <p className="text-sm text-muted-foreground">{product.category}</p>
                  </div>
                  <span className="text-lg font-bold">${Number(product.price).toFixed(2)}</span>
                </div>
                {product.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{product.description}</p>
                )}
                <div className="flex flex-wrap gap-1 mb-3">
                  {product.sizes?.slice(0, 4).map(size => (
                    <Badge key={size} variant="outline" className="text-xs">{size}</Badge>
                  ))}
                  {product.sizes && product.sizes.length > 4 && (
                    <Badge variant="outline" className="text-xs">+{product.sizes.length - 4}</Badge>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => openEditDialog(product)}
                    data-testid={`button-edit-${product.id}`}
                  >
                    <Pencil className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteMutation.mutate(product.id)}
                    disabled={deleteMutation.isPending}
                    data-testid={`button-delete-${product.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
