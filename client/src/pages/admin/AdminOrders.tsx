import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Clock, CheckCircle2, Package, Truck, FileCheck, Send, Circle, Mail, ClipboardCheck, XCircle, CreditCard, CircleDollarSign, Trash2, RefreshCcw, Plus, FileText, ImageIcon, AlertCircle, ExternalLink, HelpCircle, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { WholesaleOrder } from "@shared/schema";
import { ORDER_STATUS_CONFIG, orderStatusEnum, type OrderStatus } from "@shared/schema";
import { AdminMockupEditor } from "@/components/AdminMockupEditor";

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

const orderStatuses = orderStatusEnum.filter(s => s !== "cancelled");

const statusSteps = [
  { status: "quote", label: "Quote", icon: Circle },
  { status: "pending_payment", label: "Payment", icon: CreditCard },
  { status: "paid", label: "Paid", icon: CircleDollarSign },
  { status: "pending_proof", label: "Proof", icon: Clock },
  { status: "proof_sent", label: "Sent", icon: Send },
  { status: "proof_approved", label: "Approved", icon: CheckCircle2 },
  { status: "in_production", label: "Production", icon: Package },
  { status: "quality_check", label: "QC", icon: ClipboardCheck },
  { status: "shipped", label: "Shipped", icon: Truck },
  { status: "delivered", label: "Delivered", icon: CheckCircle2 },
];

const statusColors: Record<string, string> = {
  quote: "bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-200",
  pending_payment: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  paid: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  pending_proof: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  proof_sent: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  proof_approved: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  in_production: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
  quality_check: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  shipped: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  delivered: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

function formatCurrency(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(num);
}

function formatDate(date: string | Date | null): string {
  if (!date) return "N/A";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatStatus(status: string): string {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

interface Proof {
  id: string;
  orderId: string;
  proofToken: string;
  title: string | null;
  instructions: string | null;
  status: string;
  sentAt: Date | null;
  items: ProofItem[];
}

interface ProofItem {
  id: string;
  proofId: string;
  name: string;
  imageUrl: string;
  notes: string | null;
}

interface QuoteItem {
  id: string;
  productName: string;
  color: string;
  sizeQuantities: Record<string, number>;
  unitPrice: number;
  imprints: Array<{
    id: string;
    location: string;
    colors: number;
  }>;
}

function EditQuoteDialog({ order }: { order: WholesaleOrder }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [contactName, setContactName] = useState(order.contactName);
  const [contactEmail, setContactEmail] = useState(order.contactEmail);
  const [contactPhone, setContactPhone] = useState(order.contactPhone || "");
  const [organization, setOrganization] = useState(order.organizationName || "");
  const [garmentStyle, setGarmentStyle] = useState(order.garmentStyle);
  const [garmentColor, setGarmentColor] = useState(order.garmentColor);
  const [quantity, setQuantity] = useState(order.quantity);
  const [totalPrice, setTotalPrice] = useState(order.totalPrice);
  const [customerNotes, setCustomerNotes] = useState("");
  const [productionNotes, setProductionNotes] = useState("");

  useEffect(() => {
    if (open) {
      setContactName(order.contactName);
      setContactEmail(order.contactEmail);
      setContactPhone(order.contactPhone || "");
      setOrganization(order.organizationName || "");
      setGarmentStyle(order.garmentStyle);
      setGarmentColor(order.garmentColor);
      setQuantity(order.quantity);
      setTotalPrice(order.totalPrice);
      
      try {
        const quoteData = order.notes ? JSON.parse(order.notes) : {};
        setCustomerNotes(quoteData.customerNotes || "");
        setProductionNotes(quoteData.productionNotes || "");
      } catch {
        setCustomerNotes("");
        setProductionNotes("");
      }
    }
  }, [open, order]);

  const updateQuote = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PATCH", `/api/admin/quotes/${order.id}`, {
        contactName,
        contactEmail,
        contactPhone: contactPhone || null,
        organization: organization || null,
        totalQuantity: quantity,
        totalPrice: parseFloat(totalPrice),
        customerNotes,
        productionNotes,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({ title: "Quote Updated", description: "The quote has been updated successfully." });
      setOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update quote.", variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2" data-testid="button-edit-quote">
          <Pencil className="h-4 w-4" />
          Edit Quote
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Quote: {order.orderNumber}</DialogTitle>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="contactName">Contact Name</Label>
              <Input
                id="contactName"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                data-testid="input-contact-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactEmail">Email</Label>
              <Input
                id="contactEmail"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                data-testid="input-contact-email"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="contactPhone">Phone</Label>
              <Input
                id="contactPhone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                data-testid="input-contact-phone"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="organization">Organization</Label>
              <Input
                id="organization"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                data-testid="input-organization"
              />
            </div>
          </div>
          
          <Separator />
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="garmentStyle">Product/Garment</Label>
              <Input
                id="garmentStyle"
                value={garmentStyle}
                onChange={(e) => setGarmentStyle(e.target.value)}
                data-testid="input-garment-style"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="garmentColor">Color</Label>
              <Input
                id="garmentColor"
                value={garmentColor}
                onChange={(e) => setGarmentColor(e.target.value)}
                data-testid="input-garment-color"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                data-testid="input-quantity"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="totalPrice">Total Price ($)</Label>
              <Input
                id="totalPrice"
                type="number"
                step="0.01"
                value={totalPrice}
                onChange={(e) => setTotalPrice(e.target.value)}
                data-testid="input-total-price"
              />
            </div>
          </div>
          
          <Separator />
          
          <div className="space-y-2">
            <Label htmlFor="customerNotes">Customer Notes</Label>
            <Textarea
              id="customerNotes"
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="Notes visible to customer..."
              rows={2}
              data-testid="textarea-customer-notes"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="productionNotes">Production Notes</Label>
            <Textarea
              id="productionNotes"
              value={productionNotes}
              onChange={(e) => setProductionNotes(e.target.value)}
              placeholder="Internal production notes..."
              rows={2}
              data-testid="textarea-production-notes"
            />
          </div>
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} data-testid="button-cancel-edit">
            Cancel
          </Button>
          <Button 
            onClick={() => updateQuote.mutate()} 
            disabled={updateQuote.isPending}
            data-testid="button-save-quote"
          >
            {updateQuote.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProofManagementSection({ order }: { order: WholesaleOrder }) {
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [showMockupEditor, setShowMockupEditor] = useState(false);
  const [proofTitle, setProofTitle] = useState("");
  const [proofInstructions, setProofInstructions] = useState("");
  const [uploadingFiles, setUploadingFiles] = useState<File[]>([]);
  const [uploadedItems, setUploadedItems] = useState<{ name: string; imageUrl: string; objectPath?: string; notes: string }[]>([]);
  
  // Parse quote data to get product images
  const quoteData = (() => {
    try {
      return order.notes ? JSON.parse(order.notes) : null;
    } catch {
      return null;
    }
  })();
  
  // Extract product images from quote items
  const productImages = (quoteData?.items || []).filter((item: any) => item.imageUrl || item.productImage).map((item: any) => ({
    name: item.productName || item.name || "Product",
    color: item.color || "",
    imageUrl: item.imageUrl || item.productImage || "",
    supplierStyleId: item.supplierStyleId || item.styleNumber || "",
    styleNumber: item.styleNumber || item.supplierStyleId || "",
  }));
  
  const { data: proofsData, isLoading: proofsLoading } = useQuery<{ success: boolean; proofs: Proof[] }>({
    queryKey: ["/api/proofs/order", order.id],
    queryFn: async () => {
      const res = await fetch(`/api/proofs/order/${order.id}`, { credentials: "include" });
      return res.json();
    },
  });
  
  const proofs = proofsData?.proofs || [];
  
  const createProof = useMutation({
    mutationFn: async (data: { orderId: string; title: string; instructions: string; items: { name: string; imageUrl: string; objectPath?: string; notes: string }[] }) => {
      console.log("Creating proof with data:", data);
      const res = await apiRequest("POST", "/api/proofs", data);
      const result = await res.json();
      console.log("Proof creation response:", result);
      if (!result.success) {
        throw new Error(result.error || "Failed to create proof");
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proofs/order", order.id] });
      setIsCreating(false);
      setProofTitle("");
      setProofInstructions("");
      setUploadedItems([]);
      toast({ title: "Proof Created", description: "Your proof has been created and is ready to send." });
    },
    onError: (error: Error) => {
      console.error("Create proof error:", error);
      toast({ title: "Error", description: error.message || "Failed to create proof.", variant: "destructive" });
    },
  });
  
  const sendProof = useMutation({
    mutationFn: async (proofId: string) => {
      const res = await apiRequest("POST", `/api/proofs/${proofId}/send`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proofs/order", order.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/wholesale/orders", order.id, "history"] });
      toast({ title: "Proof Sent", description: "The proof approval email has been sent to the customer." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send proof email.", variant: "destructive" });
    },
  });
  
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    const fileArray = Array.from(files);
    setUploadingFiles(fileArray);
    
    for (const file of fileArray) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("orderId", order.id);
      formData.append("type", "proof");
      
      try {
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
          credentials: "include",
        });
        const data = await res.json();
        
        if (data.success && data.url) {
          setUploadedItems(prev => [...prev, {
            name: file.name.replace(/\.[^/.]+$/, ''),
            imageUrl: data.url,
            objectPath: data.objectPath || data.path,
            notes: "",
          }]);
        } else {
          toast({ title: "Upload Failed", description: `Failed to upload ${file.name}`, variant: "destructive" });
        }
      } catch (error) {
        toast({ title: "Upload Error", description: `Error uploading ${file.name}`, variant: "destructive" });
      }
    }
    
    setUploadingFiles([]);
    e.target.value = "";
  };
  
  const handleCreateProof = () => {
    if (uploadedItems.length === 0) {
      toast({ title: "No Images", description: "Please upload at least one mockup image.", variant: "destructive" });
      return;
    }
    
    createProof.mutate({
      orderId: order.id,
      title: proofTitle || `Proof for Order ${order.orderNumber}`,
      instructions: proofInstructions,
      items: uploadedItems,
    });
  };
  
  const removeUploadedItem = (index: number) => {
    setUploadedItems(prev => prev.filter((_, i) => i !== index));
  };
  
  return (
    <div className="space-y-4">
      <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
        <FileCheck className="h-4 w-4" />
        Proof & Mockups
      </h4>
      
      {proofsLoading ? (
        <div className="flex gap-2">
          <Skeleton className="h-20 w-full" />
        </div>
      ) : proofs.length > 0 ? (
        <div className="space-y-4">
          {proofs.map((proof) => (
            <Card key={proof.id} className="p-4">
              <div className="flex items-start justify-between gap-4 flex-wrap mb-3">
                <div>
                  <h5 className="font-medium">{proof.title || "Proof"}</h5>
                  <p className="text-xs text-muted-foreground">
                    Status: <Badge variant={proof.status === 'approved' ? 'default' : 'secondary'} className="ml-1">{proof.status}</Badge>
                    {proof.sentAt && <span className="ml-2">Sent: {formatDate(proof.sentAt)}</span>}
                  </p>
                </div>
                {proof.status === 'pending' && !proof.sentAt && (
                  <Button 
                    size="sm" 
                    onClick={() => sendProof.mutate(proof.id)}
                    disabled={sendProof.isPending}
                    data-testid={`button-send-proof-${proof.id}`}
                  >
                    <Send className="h-4 w-4 mr-2" />
                    {sendProof.isPending ? "Sending..." : "Send for Approval"}
                  </Button>
                )}
              </div>
              
              {proof.instructions && (
                <p className="text-sm text-muted-foreground mb-3">{proof.instructions}</p>
              )}
              
              <div className="flex flex-wrap gap-3">
                {proof.items?.map((item) => (
                  <div key={item.id} className="relative group border rounded-md p-2 bg-muted/30">
                    <a href={item.imageUrl} target="_blank" rel="noopener noreferrer" className="block">
                      <img 
                        src={item.imageUrl} 
                        alt={item.name}
                        className="h-24 w-24 object-contain rounded"
                      />
                    </a>
                    <p className="text-xs text-center mt-1 truncate max-w-[96px]">{item.name}</p>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      ) : null}
      
      {!isCreating ? (
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => setIsCreating(true)}
          data-testid="button-create-proof"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create New Proof
        </Button>
      ) : (
        <Card className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h5 className="font-medium">Create Proof</h5>
            <Button variant="ghost" size="sm" onClick={() => {
              setIsCreating(false);
              setUploadedItems([]);
              setProofTitle("");
              setProofInstructions("");
            }}>
              Cancel
            </Button>
          </div>
          
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">Title (optional)</label>
              <input 
                type="text"
                className="w-full mt-1 p-2 border rounded-md text-sm"
                placeholder="Proof for Review"
                value={proofTitle}
                onChange={(e) => setProofTitle(e.target.value)}
                data-testid="input-proof-title"
              />
            </div>
            
            <div>
              <label className="text-sm font-medium">Instructions for Customer (optional)</label>
              <Textarea 
                placeholder="Please review the mockups below and approve if everything looks correct..."
                value={proofInstructions}
                onChange={(e) => setProofInstructions(e.target.value)}
                className="mt-1"
                rows={2}
                data-testid="input-proof-instructions"
              />
            </div>
            
            {productImages.length > 0 && (
              <div>
                <label className="text-sm font-medium mb-2 block">Create Mockups</label>
                <p className="text-xs text-muted-foreground mb-3">
                  Use the mockup builder to place artwork on products - same tool your customers use.
                </p>
                <Button 
                  variant="outline" 
                  onClick={() => setShowMockupEditor(true)}
                  className="w-full"
                  data-testid="button-open-mockup-editor"
                >
                  <ImageIcon className="h-4 w-4 mr-2" />
                  Open Mockup Builder
                </Button>
                
                <AdminMockupEditor
                  isOpen={showMockupEditor}
                  onClose={() => setShowMockupEditor(false)}
                  productsFromOrder={productImages}
                  orderId={order.id}
                  onMockupCreated={(mockup) => {
                    setUploadedItems(prev => [...prev, { ...mockup, notes: '' }]);
                  }}
                />
              </div>
            )}
            
            <div>
              <label className="text-sm font-medium mb-2 block">Mockup Images</label>
              
              {uploadedItems.length > 0 && (
                <div className="flex flex-wrap gap-3 mb-3">
                  {uploadedItems.map((item, index) => (
                    <div key={index} className="relative group border rounded-md p-2 bg-muted/30">
                      <img 
                        src={item.imageUrl} 
                        alt={item.name}
                        className="h-20 w-20 object-contain rounded"
                      />
                      <button
                        onClick={() => removeUploadedItem(index)}
                        className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        type="button"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                      <input
                        type="text"
                        className="text-xs mt-1 w-20 p-1 border rounded text-center"
                        placeholder="Name"
                        value={item.name}
                        onChange={(e) => {
                          const updated = [...uploadedItems];
                          updated[index].name = e.target.value;
                          setUploadedItems(updated);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
              
              <div className="flex items-center gap-2">
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                    data-testid="input-proof-files"
                  />
                  <Button variant="outline" size="sm" asChild disabled={uploadingFiles.length > 0}>
                    <span>
                      <Plus className="h-4 w-4 mr-2" />
                      {uploadingFiles.length > 0 ? "Uploading..." : "Add Images"}
                    </span>
                  </Button>
                </label>
              </div>
            </div>
          </div>
          
          <div className="flex justify-end gap-2 pt-2">
            <Button 
              onClick={handleCreateProof}
              disabled={createProof.isPending || uploadedItems.length === 0}
              data-testid="button-save-proof"
            >
              {createProof.isPending ? "Creating..." : "Create Proof"}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function StatusTimeline({ currentStatus }: { currentStatus: string }) {
  const currentIndex = statusSteps.findIndex(s => s.status === currentStatus);
  
  return (
    <div className="mb-6">
      <h4 className="text-sm font-semibold text-muted-foreground mb-4">Order Progress</h4>
      <div className="overflow-x-auto -mx-4 px-4 pb-2">
        <div className="flex items-center min-w-[600px]">
          {statusSteps.map((step, index) => {
            const isCompleted = index < currentIndex;
            const isCurrent = index === currentIndex;
            const Icon = step.icon;
            
            return (
              <div key={step.status} className="flex flex-col items-center flex-1">
                <div className="flex items-center w-full">
                  {index > 0 && (
                    <div className={`flex-1 h-0.5 ${isCompleted ? 'bg-primary' : 'bg-muted'}`} />
                  )}
                  <div
                    className={`flex items-center justify-center w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 transition-colors shrink-0 ${
                      isCompleted
                        ? 'bg-primary border-primary text-primary-foreground'
                        : isCurrent
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-muted bg-background text-muted-foreground'
                    }`}
                  >
                    <Icon className="h-3 w-3 sm:h-4 sm:w-4" />
                  </div>
                  {index < statusSteps.length - 1 && (
                    <div className={`flex-1 h-0.5 ${isCompleted ? 'bg-primary' : 'bg-muted'}`} />
                  )}
                </div>
                <span className={`text-[10px] sm:text-xs mt-1 text-center whitespace-nowrap ${isCurrent ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface DesignFile {
  id: string;
  orderId: string;
  fileName: string;
  objectPath: string;
  url: string | null;
  notes?: string;
  createdAt: string;
}

function OrderDetails({ order }: { order: WholesaleOrder }) {
  const printLocations = order.printLocations as Array<{ location: string; colors: number }> | null;
  const { toast } = useToast();
  const [customMessage, setCustomMessage] = useState("");
  const [pendingNotification, setPendingNotification] = useState<{ template: string; message?: string } | null>(null);
  const [serverPreview, setServerPreview] = useState<{ subject: string; body: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(false);

  const { data: filesData, isLoading: filesLoading } = useQuery<{ success: boolean; files: DesignFile[] }>({
    queryKey: ["/api/admin/orders", order.id, "files"],
  });
  
  const { data: historyData } = useQuery<{ success: boolean; history: any[] }>({
    queryKey: ["/api/wholesale/orders", order.id, "history"],
  });
  
  const artworkFiles = filesData?.files || [];
  const activityHistory = historyData?.history || [];
  
  // Fetch email preview from server when notification is pending
  const fetchPreview = async (template: string, message?: string) => {
    setPreviewLoading(true);
    setPreviewError(false);
    setServerPreview(null);
    try {
      const res = await apiRequest("POST", `/api/wholesale/orders/${order.id}/notify/preview`, {
        template,
        customMessage: message,
      });
      const data = await res.json();
      if (data.success && data.preview) {
        setServerPreview(data.preview);
      } else {
        setPreviewError(true);
      }
    } catch {
      setPreviewError(true);
    } finally {
      setPreviewLoading(false);
    }
  };
  
  // Handle opening the preview dialog
  const handleOpenPreview = async (template: string, message?: string) => {
    setPendingNotification({ template, message });
    await fetchPreview(template, message);
  };

  const sendNotification = useMutation({
    mutationFn: async ({ template, message }: { template: string; message?: string }) => {
      const res = await apiRequest("POST", `/api/wholesale/orders/${order.id}/notify`, {
        template,
        customMessage: message,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Notification Sent", description: `Email sent to ${order.contactEmail}` });
      setCustomMessage("");
      setPendingNotification(null);
      queryClient.invalidateQueries({ queryKey: ["/api/wholesale/orders", order.id, "history"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send notification", variant: "destructive" });
      setPendingNotification(null);
    },
  });

  const quickNotifications = [
    { template: "status_update", label: "Status Update", icon: Send, description: "Let customer know their order status changed" },
    { template: "proof_ready", label: "Proof Ready", icon: FileCheck, description: "Notify that their proof is ready to review" },
    { template: "payment_received", label: "Payment Received", icon: CircleDollarSign, description: "Confirm their payment was received" },
    { template: "shipped", label: "Order Shipped", icon: Truck, description: "Let them know their order is on the way" },
  ];

  return (
    <div className="p-4 space-y-6">
      <StatusTimeline currentStatus={order.status} />
      
      <Separator />
      
      {order.status === 'quote' && (
        <div className="flex justify-end">
          <EditQuoteDialog order={order} />
        </div>
      )}
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-muted-foreground">Contact Information</h4>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">Name:</span> {order.contactName}</p>
            <p><span className="text-muted-foreground">Email:</span> {order.contactEmail}</p>
            {order.contactPhone && (
              <p><span className="text-muted-foreground">Phone:</span> {order.contactPhone}</p>
            )}
            {order.organizationName && (
              <p><span className="text-muted-foreground">Organization:</span> {order.organizationName}</p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-muted-foreground">Order Details</h4>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">Garment:</span> {order.garmentStyle}</p>
            <p><span className="text-muted-foreground">Color:</span> {order.garmentColor}</p>
            <p><span className="text-muted-foreground">Quantity:</span> {order.quantity}</p>
            <p><span className="text-muted-foreground">Print Colors:</span> {order.totalPrintColors}</p>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-muted-foreground">Pricing</h4>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">Garment Cost:</span> {formatCurrency(order.garmentCost)}</p>
            <p><span className="text-muted-foreground">Labor Cost:</span> {formatCurrency(order.laborCost)}</p>
            <p><span className="text-muted-foreground">Subtotal:</span> {formatCurrency(order.subtotal)}</p>
            <p><span className="text-muted-foreground">Per Item:</span> {formatCurrency(order.pricePerItem)}</p>
            <p className="font-semibold"><span className="text-muted-foreground">Total:</span> {formatCurrency(order.totalPrice)}</p>
          </div>
        </div>

        {printLocations && printLocations.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground">Print Locations</h4>
            <div className="space-y-1 text-sm">
              {printLocations.map((loc, idx) => (
                <p key={idx}>
                  <span className="text-muted-foreground">{loc.location}:</span> {loc.colors} color{loc.colors > 1 ? "s" : ""}
                </p>
              ))}
            </div>
          </div>
        )}

        {order.notes && (() => {
          // Notes field may contain JSON quote data - extract readable notes if present
          let displayNotes: string | null = order.notes;
          try {
            const parsed = JSON.parse(order.notes);
            // If it's JSON quote data, show customerNotes or productionNotes
            if (parsed && typeof parsed === 'object') {
              const notes: string[] = [];
              if (parsed.customerNotes) notes.push(`Customer: ${parsed.customerNotes}`);
              if (parsed.productionNotes) notes.push(`Production: ${parsed.productionNotes}`);
              displayNotes = notes.length > 0 ? notes.join('\n') : null;
            }
          } catch {
            // Not JSON, show as-is
          }
          return displayNotes ? (
            <div className="space-y-2 md:col-span-2">
              <h4 className="text-sm font-semibold text-muted-foreground">Notes</h4>
              <p className="text-sm whitespace-pre-wrap">{displayNotes}</p>
            </div>
          ) : null;
        })()}
      </div>

      <Separator />

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
          <ImageIcon className="h-4 w-4" />
          Customer Artwork
        </h4>
        
        {filesLoading ? (
          <div className="flex gap-2">
            <Skeleton className="h-20 w-20" />
            <Skeleton className="h-20 w-20" />
          </div>
        ) : artworkFiles.length > 0 ? (
          <div className="flex flex-wrap gap-3">
            {artworkFiles.map((file) => {
              const isImage = /\.(jpg|jpeg|png|gif|svg|webp)$/i.test(file.fileName);
              const fileUrl = file.url || file.objectPath;
              return (
                <div 
                  key={file.id} 
                  className="relative group border rounded-md p-2 bg-muted/30 hover-elevate"
                >
                  {isImage && fileUrl ? (
                    <a 
                      href={fileUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="block"
                    >
                      <img 
                        src={fileUrl} 
                        alt={file.fileName}
                        className="h-20 w-20 object-contain rounded"
                      />
                    </a>
                  ) : (
                    <a 
                      href={fileUrl || '#'} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex flex-col items-center justify-center h-20 w-20 text-muted-foreground"
                    >
                      <FileText className="h-8 w-8 mb-1" />
                      <span className="text-xs truncate max-w-[80px]">{file.fileName}</span>
                    </a>
                  )}
                  {fileUrl && (
                    <a 
                      href={fileUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity bg-background/80 p-1 rounded"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-3 p-3 rounded-md border border-dashed bg-muted/30">
            <AlertCircle className="h-5 w-5 text-amber-500" />
            <div className="flex-1">
              <p className="text-sm font-medium">No artwork uploaded</p>
              <p className="text-xs text-muted-foreground">
                Ask the customer to send their logo or design files
              </p>
            </div>
            <Button 
              size="sm" 
              variant="outline"
              onClick={() => {
                setCustomMessage("Hi! We're excited to work on your order. Could you please send us your artwork or logo file? We accept PNG, JPG, PDF, AI, or EPS formats. Thanks!");
              }}
              data-testid="button-request-artwork"
            >
              Request Artwork
            </Button>
          </div>
        )}
      </div>

      <Separator />

      <ProofManagementSection order={order} />

      <Separator />

      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
          <Mail className="h-4 w-4" />
          Customer Notifications
        </h4>
        
        <div className="flex flex-wrap gap-2">
          {quickNotifications.map((notif) => (
            <Tooltip key={notif.template}>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={sendNotification.isPending || previewLoading}
                  onClick={() => handleOpenPreview(notif.template)}
                  data-testid={`button-notify-${notif.template}`}
                >
                  <notif.icon className="h-4 w-4 mr-2" />
                  {notif.label}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs">
                <p className="text-xs">{notif.description}</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-1">
            <span className="text-xs text-muted-foreground mr-1">Quick templates:</span>
            <Badge 
              variant="outline" 
              className="cursor-pointer text-xs"
              onClick={() => setCustomMessage(`Hi ${order.contactName || 'there'}! We're excited to work on your order. Could you please send us your artwork or logo file? We accept PNG, JPG, PDF, AI, or EPS formats. Thanks!`)}
            >
              Request Artwork
            </Badge>
            <Badge 
              variant="outline" 
              className="cursor-pointer text-xs"
              onClick={() => setCustomMessage(`Hi ${order.contactName || 'there'}! Just wanted to confirm we received your order request. We're reviewing the details and will have a quote ready for you soon. Thanks for choosing Neighborhood Print Shop!`)}
            >
              Quote Received
            </Badge>
            <Badge 
              variant="outline" 
              className="cursor-pointer text-xs"
              onClick={() => setCustomMessage(`Hi ${order.contactName || 'there'}! Just following up on your order. Do you have any questions or is there anything else you need from us to move forward? We're here to help!`)}
            >
              Follow Up
            </Badge>
            <Badge 
              variant="outline" 
              className="cursor-pointer text-xs"
              onClick={() => setCustomMessage(`Hi ${order.contactName || 'there'}! Great news - your proof has been approved and we're starting production on your order. We'll keep you posted on the progress!`)}
            >
              Production Started
            </Badge>
          </div>
          <Textarea
            placeholder="Type a custom message or click a template above..."
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            rows={3}
            data-testid="input-custom-message"
          />
          <Button
            size="sm"
            disabled={!customMessage.trim() || sendNotification.isPending || previewLoading}
            onClick={() => handleOpenPreview("custom", customMessage)}
            data-testid="button-send-custom"
          >
            <Send className="h-4 w-4 mr-2" />
            Preview & Send
          </Button>
        </div>
      </div>

      <AlertDialog open={!!pendingNotification} onOpenChange={(open) => {
        if (!open) {
          setPendingNotification(null);
          setServerPreview(null);
          setPreviewError(false);
        }
      }}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Preview Email to Customer
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p className="text-sm">
                  This email will be sent to <span className="font-medium">{order.contactEmail}</span>
                </p>
                
                {previewLoading ? (
                  <div className="rounded-md border bg-muted/50 p-4 space-y-3">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ) : previewError ? (
                  <div className="rounded-md border border-destructive bg-destructive/10 p-4 text-center">
                    <AlertCircle className="h-8 w-8 mx-auto text-destructive mb-2" />
                    <p className="text-sm font-medium text-destructive">Failed to load email preview</p>
                    <p className="text-xs text-muted-foreground mt-1">Please try again or contact support</p>
                  </div>
                ) : serverPreview ? (
                  <div className="rounded-md border bg-muted/50 p-4 space-y-3">
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">Subject:</span>
                      <p className="text-sm font-medium text-foreground">{serverPreview.subject}</p>
                    </div>
                    <Separator />
                    <div>
                      <span className="text-xs font-medium text-muted-foreground">Message:</span>
                      <pre className="text-sm whitespace-pre-wrap font-sans text-foreground mt-1 max-h-64 overflow-y-auto">{serverPreview.body}</pre>
                    </div>
                  </div>
                ) : null}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-email">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => pendingNotification && sendNotification.mutate(pendingNotification)}
              disabled={sendNotification.isPending || previewLoading || previewError || !serverPreview}
              data-testid="button-confirm-send-email"
            >
              {sendNotification.isPending ? "Sending..." : "Send Email"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Separator />

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Activity History
        </h4>
        
        {activityHistory.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity recorded yet</p>
        ) : (
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {activityHistory.map((activity: any, index: number) => {
              const activityType = activity.activityType || 'status_change';
              const isEmail = activityType === 'email_sent' || activityType === 'email_received';
              const isPayment = activityType === 'payment_received' || activityType === 'payment_requested';
              const isProof = activityType === 'proof_sent' || activityType === 'proof_approved' || activityType === 'proof_rejected';
              
              let iconColor = "text-blue-500";
              let IconComponent = Clock;
              
              if (isEmail) {
                iconColor = "text-green-500";
                IconComponent = Mail;
              } else if (isPayment) {
                iconColor = activityType === 'payment_received' ? "text-green-600" : "text-amber-500";
                IconComponent = CreditCard;
              } else if (isProof) {
                iconColor = activityType === 'proof_approved' ? "text-green-600" : activityType === 'proof_rejected' ? "text-red-500" : "text-indigo-500";
                IconComponent = FileCheck;
              } else if (activityType === 'artwork_uploaded' || activityType === 'artwork_requested') {
                iconColor = "text-purple-500";
                IconComponent = ImageIcon;
              }
              
              return (
                <div key={activity.id || index} className="flex gap-3 text-sm" data-testid={`activity-${activity.id}`}>
                  <div className={`mt-0.5 ${iconColor}`}>
                    <IconComponent className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {activity.note || `Status: ${activity.status?.replace(/_/g, ' ')}`}
                        </p>
                        {activity.actorName && (
                          <p className="text-xs text-muted-foreground">
                            by {activity.actorName}
                          </p>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {activity.createdAt 
                          ? formatDate(activity.createdAt)
                          : 'N/A'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function OrderRow({
  order,
  isExpanded,
  onToggle,
}: {
  order: WholesaleOrder;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const { toast } = useToast();

  const updateStatus = useMutation({
    mutationFn: async (newStatus: string) => {
      const res = await apiRequest("PATCH", `/api/admin/orders/${order.id}`, {
        status: newStatus,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/analytics/stats"] });
      toast({
        title: "Status Updated",
        description: "Order status has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update order status.",
        variant: "destructive",
      });
    },
  });

  const deleteOrder = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", `/api/admin/orders/${order.id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/analytics/stats"] });
      toast({
        title: "Deleted",
        description: `${order.status === 'quote' ? 'Quote' : 'Order'} has been deleted.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete. Please try again.",
        variant: "destructive",
      });
    },
  });

  const refundOrder = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/admin/orders/${order.id}/refund`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({
        title: "Refund Initiated",
        description: data.message || "Refund has been processed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to process refund. Please try again.",
        variant: "destructive",
      });
    },
  });

  const isPaid = order.status !== 'quote' && order.status !== 'pending_payment' && order.status !== 'cancelled';

  return (
    <>
      <TableRow
        className="cursor-pointer hover-elevate"
        onClick={onToggle}
        data-testid={`row-order-${order.id}`}
      >
        <TableCell>
          <Button variant="ghost" size="icon" data-testid={`button-expand-${order.id}`}>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </TableCell>
        <TableCell className="font-medium" data-testid={`text-order-number-${order.id}`}>
          {order.orderNumber}
        </TableCell>
        <TableCell className="max-w-[100px] sm:max-w-none truncate" data-testid={`text-customer-${order.id}`}>
          {order.contactName}
        </TableCell>
        <TableCell>
          <Badge
            variant="secondary"
            className={statusColors[order.status] || ""}
            data-testid={`badge-status-${order.id}`}
          >
            {formatStatus(order.status)}
          </Badge>
        </TableCell>
        <TableCell className="text-right" data-testid={`text-total-${order.id}`}>
          {formatCurrency(order.totalPrice)}
        </TableCell>
        <TableCell data-testid={`text-date-${order.id}`}>
          {formatDate(order.createdAt)}
        </TableCell>
        <TableCell onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2">
            <Select
              value={order.status}
              onValueChange={(value) => updateStatus.mutate(value)}
              disabled={updateStatus.isPending}
            >
              <SelectTrigger className="w-24 sm:w-32 text-xs sm:text-sm" data-testid={`select-status-${order.id}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {orderStatuses.map((status) => (
                  <SelectItem key={status} value={status} data-testid={`option-status-${status}`}>
                    {formatStatus(status)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {isPaid && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    size="icon" 
                    variant="ghost" 
                    className="text-amber-600 hover:text-amber-700"
                    data-testid={`button-refund-${order.id}`}
                  >
                    <RefreshCcw className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Process Refund?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will refund {formatCurrency(order.totalPrice)} to the customer. This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => refundOrder.mutate()}
                      disabled={refundOrder.isPending}
                    >
                      Process Refund
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button 
                  size="icon" 
                  variant="ghost" 
                  className="text-destructive hover:text-destructive"
                  data-testid={`button-delete-${order.id}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {order.status === 'quote' ? 'Quote' : 'Order'}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete {order.orderNumber}. This action cannot be undone.
                    {isPaid && " Warning: This order has been paid. Consider processing a refund first."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => deleteOrder.mutate()}
                    disabled={deleteOrder.isPending}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </TableCell>
      </TableRow>
      {isExpanded && (
        <TableRow>
          <TableCell colSpan={7} className="bg-muted/50">
            <OrderDetails order={order} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

function OrdersTable({ orders, expandedOrderId, onToggle, emptyMessage }: {
  orders: WholesaleOrder[];
  expandedOrderId: string | null;
  onToggle: (id: string) => void;
  emptyMessage: string;
}) {
  if (orders.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto -mx-3 sm:mx-0">
      <Table className="min-w-[700px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-10 sm:w-12"></TableHead>
            <TableHead className="whitespace-nowrap">Order #</TableHead>
            <TableHead className="whitespace-nowrap">Customer</TableHead>
            <TableHead className="whitespace-nowrap">Status</TableHead>
            <TableHead className="text-right whitespace-nowrap">Total</TableHead>
            <TableHead className="whitespace-nowrap">Date</TableHead>
            <TableHead className="whitespace-nowrap">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <OrderRow
              key={order.id}
              order={order}
              isExpanded={expandedOrderId === order.id}
              onToggle={() => onToggle(order.id)}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function AdminOrders() {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("quotes");

  const { data, isLoading } = useQuery<OrdersResponse>({
    queryKey: ["/api/admin/orders"],
  });

  const allOrders = data?.orders || [];
  
  // Separate quotes from actual orders
  const quotes = allOrders.filter(o => o.status === 'quote' || o.status === 'pending_payment');
  const activeOrders = allOrders.filter(o => 
    o.status !== 'quote' && 
    o.status !== 'pending_payment' && 
    o.status !== 'delivered' && 
    o.status !== 'cancelled'
  );
  const completedOrders = allOrders.filter(o => o.status === 'delivered');
  const cancelledOrders = allOrders.filter(o => o.status === 'cancelled');

  const handleToggle = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <h1 className="text-xl sm:text-2xl font-bold">Orders & Quotes</h1>
        <Button asChild data-testid="button-create-quote" className="w-full sm:w-auto">
          <a href="/admin/create-quote">
            <Plus className="h-4 w-4 mr-2" />
            Create Quote
          </a>
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto gap-1">
          <TabsTrigger value="quotes" data-testid="tab-quotes" className="text-xs sm:text-sm py-2">
            <FileText className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 shrink-0" />
            <span className="truncate">Quotes ({quotes.length})</span>
          </TabsTrigger>
          <TabsTrigger value="active" data-testid="tab-active" className="text-xs sm:text-sm py-2">
            <Package className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 shrink-0" />
            <span className="truncate">Active ({activeOrders.length})</span>
          </TabsTrigger>
          <TabsTrigger value="completed" data-testid="tab-completed" className="text-xs sm:text-sm py-2">
            <CheckCircle2 className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 shrink-0" />
            <span className="truncate">Done ({completedOrders.length})</span>
          </TabsTrigger>
          <TabsTrigger value="cancelled" data-testid="tab-cancelled" className="text-xs sm:text-sm py-2">
            <XCircle className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 shrink-0" />
            <span className="truncate">Cancel ({cancelledOrders.length})</span>
          </TabsTrigger>
        </TabsList>

        {isLoading ? (
          <Card className="mt-4">
            <CardContent className="pt-6">
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <TabsContent value="quotes" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Quote Requests
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Pending quotes awaiting follow-up or payment
                  </p>
                </CardHeader>
                <CardContent>
                  <OrdersTable 
                    orders={quotes} 
                    expandedOrderId={expandedOrderId}
                    onToggle={handleToggle}
                    emptyMessage="No pending quotes"
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="active" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-5 w-5" />
                    Active Orders
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Paid orders in progress
                  </p>
                </CardHeader>
                <CardContent>
                  <OrdersTable 
                    orders={activeOrders} 
                    expandedOrderId={expandedOrderId}
                    onToggle={handleToggle}
                    emptyMessage="No active orders"
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="completed" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5" />
                    Completed Orders
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Successfully delivered orders
                  </p>
                </CardHeader>
                <CardContent>
                  <OrdersTable 
                    orders={completedOrders} 
                    expandedOrderId={expandedOrderId}
                    onToggle={handleToggle}
                    emptyMessage="No completed orders"
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="cancelled" className="mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <XCircle className="h-5 w-5" />
                    Cancelled Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <OrdersTable 
                    orders={cancelledOrders} 
                    expandedOrderId={expandedOrderId}
                    onToggle={handleToggle}
                    emptyMessage="No cancelled orders"
                  />
                </CardContent>
              </Card>
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}
