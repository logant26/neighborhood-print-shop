import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { ChevronDown, ChevronUp, Clock, CheckCircle2, Package, Truck, FileCheck, Send, Circle, Mail, ClipboardCheck, XCircle, CreditCard, CircleDollarSign, Trash2, RefreshCcw, Plus, FileText, ImageIcon, AlertCircle, ExternalLink, HelpCircle, Pencil, Link2, Check, KanbanSquare, List, GripVertical, X, ArrowUpRight, MoveRight } from "lucide-react";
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
  { status: "quote", label: "New Lead", icon: Circle },
  { status: "quote_sent", label: "Quote Sent", icon: Send },
  { status: "pending_proof", label: "Pending Art", icon: Clock },
  { status: "proof_sent", label: "Proof Sent", icon: FileCheck },
  { status: "proof_approved", label: "Approved", icon: CheckCircle2 },
  { status: "invoice_sent", label: "Invoice Sent", icon: CreditCard },
  { status: "paid", label: "Paid", icon: CircleDollarSign },
  { status: "in_production", label: "Production", icon: Package },
  { status: "quality_check", label: "QC", icon: ClipboardCheck },
  { status: "shipped", label: "Shipped", icon: Truck },
  { status: "delivered", label: "Delivered", icon: CheckCircle2 },
];

const statusColors: Record<string, string> = {
  quote: "bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-200",
  quote_sent: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  pending_payment: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  invoice_sent: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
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

function EditQuoteButton({ order }: { order: WholesaleOrder }) {
  const [, setLocation] = useLocation();
  
  return (
    <Button 
      variant="outline" 
      size="sm" 
      className="gap-2" 
      onClick={() => setLocation(`/admin/quote/${order.id}`)}
      data-testid="button-edit-quote"
    >
      <Pencil className="h-4 w-4" />
      Edit Quote
    </Button>
  );
}

function SendQuoteButton({ order }: { order: WholesaleOrder }) {
  const { toast } = useToast();
  const sendQuoteMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/wholesale/orders/${order.id}/send-quote`);
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to send quote");
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({ title: "Quote Sent!", description: `Approval link sent to ${order.contactEmail}` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
  const alreadySent = order.status === "quote_sent";
  return (
    <Button
      size="sm"
      className="gap-2"
      variant={alreadySent ? "outline" : "default"}
      onClick={() => sendQuoteMutation.mutate()}
      disabled={sendQuoteMutation.isPending}
      data-testid="button-send-quote"
    >
      <Send className="h-4 w-4" />
      {sendQuoteMutation.isPending ? "Sending…" : alreadySent ? "Resend Quote" : "Send Quote"}
    </Button>
  );
}

// ── Kanban Pipeline View ─────────────────────────────────────────────────────

const KANBAN_COLUMNS: { status: string; label: string; dotColor: string }[] = [
  { status: "quote", label: "New Lead", dotColor: "bg-slate-400" },
  { status: "quote_sent", label: "Quote Sent", dotColor: "bg-yellow-400" },
  { status: "pending_proof", label: "Pending Art", dotColor: "bg-blue-400" },
  { status: "proof_sent", label: "Proof Sent", dotColor: "bg-purple-400" },
  { status: "proof_approved", label: "Proof Approved", dotColor: "bg-indigo-400" },
  { status: "invoice_sent", label: "Invoice Sent", dotColor: "bg-amber-400" },
  { status: "paid", label: "Payment Received", dotColor: "bg-green-500" },
  { status: "in_production", label: "In Production", dotColor: "bg-cyan-500" },
  { status: "quality_check", label: "Quality Check", dotColor: "bg-teal-500" },
  { status: "shipped", label: "Shipped/Pickup", dotColor: "bg-emerald-500" },
  { status: "delivered", label: "Delivered", dotColor: "bg-green-600" },
];

function KanbanView({ orders, onCardClick }: { orders: WholesaleOrder[]; onCardClick: (orderId: string) => void }) {
  const { toast } = useToast();
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  const updateStatusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: string }) => {
      const res = await apiRequest("PATCH", `/api/admin/orders/${orderId}`, { status });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to update status");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  function formatDate(date: string | Date | null) {
    if (!date) return null;
    return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  const handleDrop = (targetStatus: string) => {
    if (!draggedOrderId || draggedOrderId === targetStatus) return;
    const order = orders.find(o => o.id === draggedOrderId);
    if (!order || order.status === targetStatus) return;
    updateStatusMutation.mutate({ orderId: draggedOrderId, status: targetStatus });
    setDraggedOrderId(null);
    setDragOverColumn(null);
  };

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-3 min-w-max">
        {KANBAN_COLUMNS.map((col) => {
          const colOrders = orders.filter(o =>
            col.status === "paid"
              ? (o.status === "paid" || o.status === "pending_payment")
              : o.status === col.status
          );
          const isOver = dragOverColumn === col.status;
          return (
            <div
              key={col.status}
              className={`flex flex-col w-56 min-h-[400px] rounded-lg border bg-muted/30 transition-colors ${isOver ? "border-primary bg-primary/5" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragOverColumn(col.status); }}
              onDragLeave={() => setDragOverColumn(null)}
              onDrop={() => handleDrop(col.status)}
              data-testid={`kanban-column-${col.status}`}
            >
              {/* Column header */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b bg-muted/50 rounded-t-lg">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className={`h-2 w-2 rounded-full shrink-0 ${col.dotColor}`} />
                  <span className="text-xs font-semibold truncate">{col.label}</span>
                </div>
                <Badge variant="secondary" className="font-mono text-xs shrink-0 h-5 px-1.5">{colOrders.length}</Badge>
              </div>

              {/* Cards */}
              <div className="flex flex-col gap-2 p-2 flex-1">
                {colOrders.map((order) => {
                  const dueDate = order.estimatedDelivery ? formatDate(order.estimatedDelivery) : null;
                  const daysLeft = order.estimatedDelivery ? Math.ceil((new Date(order.estimatedDelivery).getTime() - Date.now()) / 86400000) : null;
                  const isOverdue = daysLeft !== null && daysLeft < 0;
                  const isDueSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;
                  return (
                    <div
                      key={order.id}
                      draggable
                      onDragStart={() => setDraggedOrderId(order.id)}
                      onDragEnd={() => { setDraggedOrderId(null); setDragOverColumn(null); }}
                      onClick={() => onCardClick(order.id)}
                      className={`bg-background border rounded-md p-3 cursor-grab active:cursor-grabbing hover:shadow-sm hover:border-primary/50 transition-all ${draggedOrderId === order.id ? "opacity-50" : ""}`}
                      data-testid={`kanban-card-${order.id}`}
                    >
                      <div className="flex items-start gap-1.5">
                        <GripVertical className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold truncate">{order.nickname || order.orderNumber}</p>
                          <p className="text-xs text-muted-foreground truncate mt-0.5">{order.contactName}</p>
                          <div className="flex items-center justify-between gap-1 mt-1.5">
                            <span className="text-xs font-medium">${Number(order.totalPrice).toFixed(0)}</span>
                            {dueDate && (
                              <span className={`text-xs px-1 py-0.5 rounded ${isOverdue ? "bg-red-100 text-red-700" : isDueSoon ? "bg-amber-100 text-amber-700" : "bg-muted text-muted-foreground"}`}>
                                {dueDate}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {colOrders.length === 0 && (
                  <div className="flex-1 flex items-center justify-center">
                    <p className="text-xs text-muted-foreground">Drop here</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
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
  const [mockupLightboxIndex, setMockupLightboxIndex] = useState<number | null>(null);
  
  // Parse quote data to get product images
  const quoteData = (() => {
    try {
      return order.notes ? JSON.parse(order.notes) : null;
    } catch {
      return null;
    }
  })();
  
  // Extract product images from quote items - handle both new format (items array) and legacy format (flat structure)
  const productImages = (() => {
    // First try to get items from the parsed notes (admin-created quotes)
    if (quoteData?.items && quoteData.items.length > 0) {
      return quoteData.items.map((item: any) => ({
        name: item.productName || item.name || "Product",
        color: item.color || "",
        imageUrl: item.imageUrl || item.productImage || "",
        supplierStyleId: item.supplierStyleId || item.styleNumber || "",
        styleNumber: item.styleNumber || item.supplierStyleId || "",
        quantity: item.quantity || Object.values(item.sizeQuantities || {}).reduce((a: number, b: any) => a + (Number(b) || 0), 0),
      }));
    }
    // Fallback to legacy format (customer-submitted quotes) - product info at order level
    if (order.garmentStyle) {
      // Try to extract style number from garment style string (e.g., "Next Level 6210" -> "6210")
      const styleMatch = order.garmentStyle.match(/(\d{3,}[A-Z]?)/i);
      const styleNumber = styleMatch ? styleMatch[1] : "";
      return [{
        name: order.garmentStyle || "Product",
        color: order.garmentColor || "",
        imageUrl: "",
        supplierStyleId: styleNumber,
        styleNumber: styleNumber,
        quantity: order.quantity || 0,
      }];
    }
    return [];
  })();
  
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
            
            <div>
              <label className="text-sm font-medium mb-2 block">Mockup Images</label>
              
              {uploadedItems.length > 0 && (
                <div className="flex flex-wrap gap-3 mb-3">
                  {uploadedItems.map((item, index) => (
                    <div key={index} className="relative group">
                      <button
                        onClick={() => setMockupLightboxIndex(index)}
                        className="cursor-pointer"
                        type="button"
                        data-testid={`button-view-mockup-${index}`}
                      >
                        <img 
                          src={item.imageUrl} 
                          alt={item.name}
                          className="h-20 w-20 object-contain rounded"
                        />
                      </button>
                      <button
                        onClick={() => removeUploadedItem(index)}
                        className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        type="button"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {mockupLightboxIndex !== null && uploadedItems[mockupLightboxIndex] && (
                <div
                  className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80"
                  onClick={() => setMockupLightboxIndex(null)}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Mockup image viewer"
                  data-testid="mockup-lightbox"
                >
                  <div className="relative max-w-3xl max-h-[90vh] w-full mx-4" onClick={(e) => e.stopPropagation()}>
                    <img
                      src={uploadedItems[mockupLightboxIndex].imageUrl}
                      alt={uploadedItems[mockupLightboxIndex].name}
                      className="w-full h-auto max-h-[85vh] object-contain rounded-lg"
                      data-testid="lightbox-image"
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="absolute -top-3 -right-3 bg-background text-foreground rounded-full shadow-lg"
                      onClick={() => setMockupLightboxIndex(null)}
                      autoFocus
                      data-testid="button-close-lightbox"
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                    {uploadedItems.length > 1 && (
                      <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 flex justify-between px-2 pointer-events-none">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="bg-background/80 rounded-full shadow pointer-events-auto"
                          onClick={() => setMockupLightboxIndex((mockupLightboxIndex - 1 + uploadedItems.length) % uploadedItems.length)}
                          data-testid="button-lightbox-prev"
                        >
                          <ChevronDown className="h-4 w-4 rotate-90" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="bg-background/80 rounded-full shadow pointer-events-auto"
                          onClick={() => setMockupLightboxIndex((mockupLightboxIndex + 1) % uploadedItems.length)}
                          data-testid="button-lightbox-next"
                        >
                          <ChevronUp className="h-4 w-4 rotate-90" />
                        </Button>
                      </div>
                    )}
                  </div>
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
        <div className="flex items-start min-w-[720px]">
          {statusSteps.map((step, index) => {
            const isCompleted = index < currentIndex;
            const isCurrent = index === currentIndex;
            const Icon = step.icon;
            
            return (
              <div key={step.status} className="flex flex-col items-center flex-1 min-w-0">
                <div className="flex items-center w-full">
                  {index > 0 && (
                    <div className={`flex-1 h-0.5 mt-0 ${isCompleted ? 'bg-primary' : 'bg-muted'}`} />
                  )}
                  <div
                    className={`flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 transition-colors shrink-0 ${
                      isCompleted
                        ? 'bg-primary border-primary text-primary-foreground'
                        : isCurrent
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-muted bg-background text-muted-foreground'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                  </div>
                  {index < statusSteps.length - 1 && (
                    <div className={`flex-1 h-0.5 ${isCompleted ? 'bg-primary' : 'bg-muted'}`} />
                  )}
                </div>
                <span className={`text-[9px] mt-1.5 text-center leading-tight px-0.5 ${isCurrent ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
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

const CARRIERS = [
  { value: "usps", label: "USPS", urlTemplate: "https://tools.usps.com/go/TrackConfirmAction?tLabels=" },
  { value: "ups", label: "UPS", urlTemplate: "https://www.ups.com/track?tracknum=" },
  { value: "fedex", label: "FedEx", urlTemplate: "https://www.fedex.com/fedextrack/?trknbr=" },
  { value: "dhl", label: "DHL", urlTemplate: "https://www.dhl.com/us-en/home/tracking.html?tracking-id=" },
  { value: "other", label: "Other", urlTemplate: "" },
];

function TrackingSection({ order }: { order: WholesaleOrder }) {
  const { toast } = useToast();
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || "");
  const [carrier, setCarrier] = useState(order.trackingCarrier || "usps");
  const [isEditing, setIsEditing] = useState(!order.trackingNumber);

  const updateTracking = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PATCH", `/api/admin/orders/${order.id}`, {
        trackingNumber: trackingNumber.trim() || null,
        trackingCarrier: trackingNumber.trim() ? carrier : null,
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({ title: "Tracking Updated", description: "Tracking information saved successfully" });
      setIsEditing(false);
      if (data?.order) {
        setTrackingNumber(data.order.trackingNumber || "");
        setCarrier(data.order.trackingCarrier || "usps");
      }
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save tracking information", variant: "destructive" });
    },
  });

  const carrierInfo = CARRIERS.find(c => c.value === carrier);
  const savedTrackingNumber = trackingNumber.trim();
  const trackingUrl = carrierInfo?.urlTemplate && savedTrackingNumber
    ? `${carrierInfo.urlTemplate}${savedTrackingNumber}`
    : null;

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
        <Truck className="h-4 w-4" />
        Shipping & Tracking
      </h4>

      {!isEditing && savedTrackingNumber ? (
        <div className="flex items-center gap-3 p-3 rounded-md border bg-muted/30">
          <Package className="h-5 w-5 text-muted-foreground flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline">{carrierInfo?.label || carrier}</Badge>
              <span className="text-sm font-mono" data-testid="text-tracking-number">{savedTrackingNumber}</span>
            </div>
            {trackingUrl && (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline mt-1 inline-flex items-center gap-1"
                data-testid="link-track-package"
              >
                Track Package <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsEditing(true)}
            data-testid="button-edit-tracking"
          >
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="space-y-3 p-3 rounded-md border bg-muted/30">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="w-full sm:w-32">
              <Label className="text-xs mb-1 block">Carrier</Label>
              <Select value={carrier} onValueChange={setCarrier}>
                <SelectTrigger data-testid="select-carrier">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CARRIERS.map(c => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Label className="text-xs mb-1 block">Tracking Number</Label>
              <Input
                placeholder="Enter tracking number"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                data-testid="input-tracking-number"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => updateTracking.mutate()}
              disabled={updateTracking.isPending}
              data-testid="button-save-tracking"
            >
              {updateTracking.isPending ? "Saving..." : "Save Tracking"}
            </Button>
            {order.trackingNumber && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setTrackingNumber(order.trackingNumber || "");
                  setCarrier(order.trackingCarrier || "usps");
                  setIsEditing(false);
                }}
                data-testid="button-cancel-tracking"
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NicknameEditor({ order }: { order: WholesaleOrder }) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(order.nickname || "");

  const updateNickname = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PATCH", `/api/admin/orders/${order.id}`, {
        nickname: value.trim() || null,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Nickname updated" });
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
    },
    onError: () => {
      toast({ title: "Failed to update nickname", variant: "destructive" });
    },
  });

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Nickname:</span>
        <span className="text-sm font-medium">{order.nickname || "—"}</span>
        <Button variant="ghost" size="sm" onClick={() => { setValue(order.nickname || ""); setEditing(true); }} data-testid={`button-edit-nickname-${order.id}`}>
          <Pencil className="h-3 w-3" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">Nickname:</span>
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="e.g. Smith Family Reunion"
        className="text-sm w-48"
        autoFocus
        onKeyDown={(e) => {
          if (e.key === "Enter") updateNickname.mutate();
          if (e.key === "Escape") setEditing(false);
        }}
        data-testid={`input-nickname-${order.id}`}
      />
      <Button variant="ghost" size="sm" onClick={() => updateNickname.mutate()} disabled={updateNickname.isPending} data-testid={`button-save-nickname-${order.id}`}>
        <Check className="h-3 w-3" />
      </Button>
    </div>
  );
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusTimeline currentStatus={order.status} />
        <NicknameEditor order={order} />
      </div>
      
      <Separator />
      
      {(order.status === 'quote' || order.status === 'quote_sent') && (
        <div className="flex flex-wrap gap-2 justify-end">
          <EditQuoteButton order={order} />
          <SendQuoteButton order={order} />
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
            <p><span className="text-muted-foreground">Color:</span> {(() => {
              // Extract color from garmentStyle if garmentColor is placeholder
              if (!order.garmentColor || order.garmentColor === 'To be discussed' || order.garmentColor === '') {
                const colorMatch = order.garmentStyle?.match(/\s-\s+(.+?)$/i);
                if (colorMatch) return colorMatch[1].trim();
              }
              return order.garmentColor;
            })()}</p>
            <p><span className="text-muted-foreground">Quantity:</span> {order.quantity}</p>
            <p><span className="text-muted-foreground">Print Locations:</span> {printLocations?.length || 0}</p>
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

      <TrackingSection order={order} />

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
  const [, setLocation] = useLocation();
  const [linkCopied, setLinkCopied] = useState(false);

  const copyQuoteLink = () => {
    const url = `${window.location.origin}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
    navigator.clipboard.writeText(url).then(() => {
      setLinkCopied(true);
      toast({ title: "Link copied", description: "Quote link copied to clipboard" });
      setTimeout(() => setLinkCopied(false), 2000);
    }).catch(() => {
      toast({ title: "Error", description: "Failed to copy link", variant: "destructive" });
    });
  };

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
        id={`order-row-${order.id}`}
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
          {order.nickname || order.orderNumber}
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

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => copyQuoteLink()}
                  data-testid={`button-copy-link-${order.id}`}
                >
                  {linkCopied ? <Check className="h-4 w-4 text-green-600" /> : <Link2 className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copy quote link</TooltipContent>
            </Tooltip>

            <Button 
              size="icon" 
              variant="ghost" 
              onClick={() => setLocation(`/admin/quote/${order.id}`)}
              data-testid={`button-edit-${order.id}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>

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

// ── Kanban Detail Panel ───────────────────────────────────────────────────────

function PanelActionButtons({
  order,
  proofs,
  onOpenFullDetail,
}: {
  order: WholesaleOrder;
  proofs: Proof[];
  onOpenFullDetail: () => void;
}) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const updateStatus = useMutation({
    mutationFn: async (newStatus: string) => {
      const res = await apiRequest("PATCH", `/api/admin/orders/${order.id}`, { status: newStatus });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to update");
      return data;
    },
    onSuccess: (_, newStatus) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({ title: "Status updated" });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const resendProof = useMutation({
    mutationFn: async (proofId: string) => {
      const res = await apiRequest("POST", `/api/proofs/${proofId}/send`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proofs/order", order.id] });
      toast({ title: "Proof Resent", description: "Proof email sent to customer." });
    },
    onError: () => toast({ title: "Error", description: "Failed to resend proof.", variant: "destructive" }),
  });

  const latestProof = proofs[proofs.length - 1];

  return (
    <div className="flex flex-wrap gap-2">
      {/* Quote stage */}
      {order.status === "quote" && (
        <>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setLocation(`/admin/quote/${order.id}`)}>
            <Pencil className="h-3.5 w-3.5" /> Edit Quote
          </Button>
          <SendQuoteButton order={order} />
        </>
      )}

      {/* Quote sent — resend */}
      {order.status === "quote_sent" && (
        <>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setLocation(`/admin/quote/${order.id}`)}>
            <Pencil className="h-3.5 w-3.5" /> Edit Quote
          </Button>
          <SendQuoteButton order={order} />
        </>
      )}

      {/* Pending art — open full detail to upload */}
      {order.status === "pending_proof" && (
        <Button size="sm" className="gap-1.5" onClick={onOpenFullDetail}>
          <ImageIcon className="h-3.5 w-3.5" /> Upload &amp; Send Proof
        </Button>
      )}

      {/* Proof sent — resend */}
      {order.status === "proof_sent" && latestProof && (
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => resendProof.mutate(latestProof.id)}
          disabled={resendProof.isPending}
        >
          <Send className="h-3.5 w-3.5" />
          {resendProof.isPending ? "Sending…" : "Resend Proof"}
        </Button>
      )}

      {/* Invoice sent — open full detail for invoice actions */}
      {order.status === "invoice_sent" && (
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onOpenFullDetail}>
          <CreditCard className="h-3.5 w-3.5" /> Resend Invoice
        </Button>
      )}

      {/* Payment received — move to production */}
      {(order.status === "paid" || order.status === "proof_approved") && (
        <Button
          size="sm"
          className="gap-1.5"
          onClick={() => updateStatus.mutate("in_production")}
          disabled={updateStatus.isPending}
        >
          <Package className="h-3.5 w-3.5" />
          {updateStatus.isPending ? "Updating…" : "Move to Production"}
        </Button>
      )}

      {/* Mid-production steps */}
      {order.status === "in_production" && (
        <Button size="sm" className="gap-1.5" onClick={() => updateStatus.mutate("quality_check")} disabled={updateStatus.isPending}>
          <ClipboardCheck className="h-3.5 w-3.5" />
          {updateStatus.isPending ? "Updating…" : "Mark QC Complete"}
        </Button>
      )}
      {order.status === "quality_check" && (
        <Button size="sm" className="gap-1.5" onClick={() => updateStatus.mutate("shipped")} disabled={updateStatus.isPending}>
          <Truck className="h-3.5 w-3.5" />
          {updateStatus.isPending ? "Updating…" : "Mark Shipped"}
        </Button>
      )}
      {order.status === "shipped" && (
        <Button size="sm" className="gap-1.5" onClick={() => updateStatus.mutate("delivered")} disabled={updateStatus.isPending}>
          <CheckCircle2 className="h-3.5 w-3.5" />
          {updateStatus.isPending ? "Updating…" : "Mark Delivered"}
        </Button>
      )}
    </div>
  );
}

function KanbanDetailPanel({
  order,
  onClose,
  onOpenFullDetail,
}: {
  order: WholesaleOrder | null;
  onClose: () => void;
  onOpenFullDetail: (order: WholesaleOrder) => void;
}) {
  const isOpen = order !== null;

  // Escape key to close
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  // Fetch proofs for this order
  const { data: proofsData } = useQuery<{ success: boolean; proofs: Proof[] }>({
    queryKey: ["/api/proofs/order", order?.id],
    queryFn: async () => {
      const res = await fetch(`/api/proofs/order/${order!.id}`, { credentials: "include" });
      return res.json();
    },
    enabled: !!order?.id,
  });
  const proofs = proofsData?.proofs || [];

  // ── Derived data ──────────────────────────────────────────────────────────

  // Print locations: admin quotes use `colorCount`, customer form uses `colors`
  const printLocations = (order?.printLocations as Array<{ location: string; colors?: number; colorCount?: number; method?: string }> | null) ?? [];

  // Garment color: strip from garmentStyle if placeholder
  const garmentColor = (() => {
    if (!order) return "";
    if (!order.garmentColor || order.garmentColor === "To be discussed" || order.garmentColor === "") {
      const m = order.garmentStyle?.match(/\s-\s+(.+?)$/i);
      if (m) return m[1].trim();
    }
    return order.garmentColor;
  })();

  // Notes: extract customerNotes + productionNotes from JSON, fall back to raw string
  const parsedNotes = (() => {
    if (!order?.notes) return null;
    try {
      const p = JSON.parse(order.notes as string);
      if (p && typeof p === "object") {
        const parts: { label: string; text: string }[] = [];
        if (p.customerNotes) parts.push({ label: "Customer", text: p.customerNotes });
        if (p.productionNotes) parts.push({ label: "Production", text: p.productionNotes });
        return parts.length > 0 ? parts : null;
      }
    } catch { /* not JSON */ }
    // Raw string — treat as customer note
    return [{ label: "Notes", text: order.notes as string }];
  })();

  return (
    <>
      {/* Dimmed backdrop */}
      <div
        className={`fixed inset-0 bg-black/40 z-40 transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full sm:w-[480px] bg-background shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${isOpen ? "translate-x-0" : "translate-x-full"}`}
        aria-modal="true"
        role="dialog"
      >
        {order && (
          <>
            {/* ── Header ── */}
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b shrink-0">
              <div className="min-w-0">
                <h2 className="font-semibold text-base truncate">{order.nickname || order.orderNumber}</h2>
                <p className="text-sm text-muted-foreground mt-0.5 truncate">
                  {order.contactName}{order.organizationName ? ` · ${order.organizationName}` : ""}
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0 -mr-1" data-testid="button-close-panel">
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* ── Scrollable body ── */}
            <div className="flex-1 overflow-y-auto">

              {/* Status progress */}
              <div className="px-5 pt-4 pb-2">
                <StatusTimeline currentStatus={order.status} />
              </div>

              {/* Action buttons */}
              <div className="px-5 pb-4">
                <PanelActionButtons
                  order={order}
                  proofs={proofs}
                  onOpenFullDetail={() => onOpenFullDetail(order)}
                />
              </div>

              <Separator />

              <div className="px-5 py-5 space-y-5">

                {/* ── Contact ── */}
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Contact</p>
                  <div className="space-y-1 text-sm">
                    <p className="font-medium">{order.contactName}</p>
                    <p className="text-muted-foreground">{order.contactEmail}</p>
                    {order.contactPhone && <p className="text-muted-foreground">{order.contactPhone}</p>}
                    {order.organizationName && <p className="text-muted-foreground">{order.organizationName}</p>}
                  </div>
                </div>

                {/* ── Order details ── */}
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Order Details</p>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex gap-2">
                      <span className="text-muted-foreground shrink-0 w-24">Garment</span>
                      <span className="font-medium">{order.garmentStyle}</span>
                    </div>
                    {garmentColor && (
                      <div className="flex gap-2">
                        <span className="text-muted-foreground shrink-0 w-24">Color</span>
                        <span>{garmentColor}</span>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <span className="text-muted-foreground shrink-0 w-24">Quantity</span>
                      <span>{order.quantity} pcs</span>
                    </div>
                    {printLocations.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-muted-foreground">Print Locations</span>
                        <div className="pl-2 space-y-0.5">
                          {printLocations.map((loc, i) => {
                            const colorCount = loc.colorCount ?? loc.colors ?? 1;
                            const method = loc.method ? ` — ${loc.method.charAt(0).toUpperCase() + loc.method.slice(1)}` : "";
                            return (
                              <p key={i} className="text-sm">
                                {loc.location}{method}, {colorCount} color{colorCount !== 1 ? "s" : ""}
                              </p>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* ── Pricing ── */}
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Pricing</p>
                  <div className="rounded-md border divide-y text-sm">
                    {[
                      { label: "Garment cost", value: order.garmentCost },
                      { label: "Labor cost", value: order.laborCost },
                      { label: "Per item", value: order.pricePerItem },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex justify-between px-3 py-2">
                        <span className="text-muted-foreground">{label}</span>
                        <span>{formatCurrency(value)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between px-3 py-2 font-semibold">
                      <span>Total</span>
                      <span>{formatCurrency(order.totalPrice)}</span>
                    </div>
                  </div>
                </div>

                {/* ── Notes ── */}
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Notes</p>
                  {parsedNotes ? (
                    <div className="space-y-2">
                      {parsedNotes.map((n) => (
                        <div key={n.label}>
                          {parsedNotes.length > 1 && (
                            <p className="text-xs font-medium text-muted-foreground mb-0.5">{n.label}</p>
                          )}
                          <p className="text-sm whitespace-pre-wrap">{n.text}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No notes added.</p>
                  )}
                </div>

                {/* ── Proofs ── */}
                {proofs.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                      Proofs ({proofs.length})
                    </p>
                    <div className="space-y-3">
                      {proofs.map((proof) => (
                        <div key={proof.id} className="rounded-md border overflow-hidden">
                          <div className="flex items-center justify-between px-3 py-2 bg-muted/40">
                            <div className="min-w-0">
                              <p className="text-xs font-medium truncate">{proof.title || "Proof"}</p>
                              <p className="text-[10px] text-muted-foreground capitalize">{proof.status}</p>
                            </div>
                          </div>
                          {proof.items && proof.items.length > 0 && (
                            <div className="flex flex-wrap gap-2 p-2">
                              {proof.items.map((item) => (
                                <a
                                  key={item.id}
                                  href={item.imageUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block"
                                  data-testid={`proof-image-${item.id}`}
                                >
                                  <img
                                    src={item.imageUrl}
                                    alt={item.name || "Proof"}
                                    className="h-24 w-24 object-contain rounded border bg-white hover:opacity-90 transition-opacity"
                                  />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>

            {/* ── Footer ── */}
            <div className="border-t px-5 py-3 shrink-0">
              <Button
                variant="ghost"
                size="sm"
                className="w-full gap-1.5 text-muted-foreground hover:text-foreground"
                onClick={() => onOpenFullDetail(order)}
                data-testid="button-open-full-detail"
              >
                <ArrowUpRight className="h-3.5 w-3.5" /> Open full detail
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function tabForOrder(order: WholesaleOrder): string {
  if (order.status === "quote" || order.status === "quote_sent" || order.status === "pending_payment") return "quotes";
  if (order.status === "delivered" || order.status === "shipped") return "completed";
  if (order.status === "cancelled") return "cancelled";
  return "active";
}

export default function AdminOrders() {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("quotes");
  const [viewMode, setViewMode] = useState<"list" | "kanban">("kanban");
  const [panelOrder, setPanelOrder] = useState<WholesaleOrder | null>(null);
  const search = useSearch();
  const appliedRef = useRef(false);
  const expandedRef = useRef<HTMLDivElement | null>(null);

  const { data, isLoading } = useQuery<OrdersResponse>({
    queryKey: ["/api/admin/orders"],
  });

  const allOrders = data?.orders || [];

  // Keep panel order in sync if data refreshes (e.g. after status mutation)
  useEffect(() => {
    if (!panelOrder) return;
    const updated = allOrders.find(o => o.id === panelOrder.id);
    if (updated) setPanelOrder(updated);
  }, [allOrders]); // eslint-disable-line react-hooks/exhaustive-deps

  // When orders load and we have a ?id= param, open the slide-out panel
  useEffect(() => {
    if (appliedRef.current || allOrders.length === 0) return;
    const params = new URLSearchParams(search);
    const targetId = params.get("id");
    if (!targetId) return;
    const order = allOrders.find(o => o.id === targetId);
    if (!order) return;
    appliedRef.current = true;
    // Open the panel over the Kanban view (default)
    setPanelOrder(order);
  }, [allOrders, search]);

  // Scroll expanded list row into view when opened in list mode
  useEffect(() => {
    if (!expandedOrderId) return;
    const timer = setTimeout(() => {
      const el = document.getElementById(`order-row-${expandedOrderId}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => clearTimeout(timer);
  }, [expandedOrderId]);

  // Quotes: new leads and quote_sent
  const quotes = allOrders.filter(o =>
    o.status === "quote" ||
    o.status === "quote_sent" ||
    o.status === "pending_payment"
  );
  // Active: everything between proof and production
  const activeOrders = allOrders.filter(o =>
    o.status !== "quote" &&
    o.status !== "quote_sent" &&
    o.status !== "pending_payment" &&
    o.status !== "delivered" &&
    o.status !== "shipped" &&
    o.status !== "cancelled"
  );
  const completedOrders = allOrders.filter(o => o.status === "delivered" || o.status === "shipped");
  const cancelledOrders = allOrders.filter(o => o.status === "cancelled");

  const handleToggle = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  // Kanban card click → open slide-out panel (no view change)
  const handleKanbanCardClick = (orderId: string) => {
    const order = allOrders.find(o => o.id === orderId);
    if (order) setPanelOrder(order);
  };

  // "Open full detail" from the panel → switch to list view and expand
  const handleOpenFullDetail = (order: WholesaleOrder) => {
    setPanelOrder(null);
    setViewMode("list");
    setActiveTab(tabForOrder(order));
    setExpandedOrderId(order.id);
  };

  return (
    <>
    <KanbanDetailPanel
      order={panelOrder}
      onClose={() => setPanelOrder(null)}
      onOpenFullDetail={handleOpenFullDetail}
    />
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <h1 className="text-xl sm:text-2xl font-bold">Orders & Quotes</h1>
        <div className="flex items-center gap-2 flex-wrap">
          {/* View toggle */}
          <div className="flex items-center border rounded-md overflow-hidden">
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${viewMode === "list" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              data-testid="button-view-list"
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
            <button
              onClick={() => setViewMode("kanban")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${viewMode === "kanban" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              data-testid="button-view-kanban"
            >
              <KanbanSquare className="h-3.5 w-3.5" /> Kanban
            </button>
          </div>
          <Button asChild data-testid="button-create-quote" size="sm">
            <a href="/admin/create-quote">
              <Plus className="h-4 w-4 mr-1" /> Create Quote
            </a>
          </Button>
        </div>
      </div>

      {/* Kanban view */}
      {viewMode === "kanban" ? (
        isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : (
          <KanbanView
            orders={allOrders.filter(o => o.status !== "cancelled")}
            onCardClick={handleKanbanCardClick}
          />
        )
      ) : (
        /* List view */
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
                      New leads and quotes awaiting customer approval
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
                      Orders from proof stage through production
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
      )}
    </div>
    </>
  );
}
