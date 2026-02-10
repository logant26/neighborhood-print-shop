import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Plus, Pencil, Trash2, Search, Users, Mail, Phone, Building2,
  StickyNote, ArrowLeft, Package, DollarSign, Percent, Link2, Check,
  ChevronRight, ExternalLink,
} from "lucide-react";
import { format } from "date-fns";
import type { Customer, WholesaleOrder } from "@shared/schema";

interface CustomerFormData {
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
}

interface CustomerPricingData {
  id: string;
  userId: string;
  discountPercentage: number;
  garmentMarkupOverride: number | null;
  decorationMarkupOverride: number | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

const emptyForm: CustomerFormData = {
  name: "",
  email: "",
  phone: "",
  company: "",
  notes: "",
};

function formatCurrency(value: string | number | null | undefined): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (num == null || isNaN(num)) return "$0.00";
  return `$${num.toFixed(2)}`;
}

function formatStatus(status: string): string {
  return status.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

const statusColors: Record<string, string> = {
  quote: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  in_production: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  completed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  shipped: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  delivered: "bg-green-200 text-green-900 dark:bg-green-900 dark:text-green-100",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

function CustomerDetail({
  customer,
  onBack,
  onEdit,
}: {
  customer: Customer;
  onBack: () => void;
  onEdit: () => void;
}) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [linkCopied, setLinkCopied] = useState<string | null>(null);
  const [pricingDialogOpen, setPricingDialogOpen] = useState(false);
  const [editingPricing, setEditingPricing] = useState<CustomerPricingData | null>(null);
  const [pricingForm, setPricingForm] = useState({
    discountPercentage: "0",
    garmentMarkupOverride: "",
    decorationMarkupOverride: "",
    notes: "",
    isActive: true,
  });

  const { data: ordersData, isLoading: ordersLoading } = useQuery<{ success: boolean; orders: WholesaleOrder[] }>({
    queryKey: ["/api/admin/customers", customer.id, "orders"],
    queryFn: async () => {
      const res = await fetch(`/api/admin/customers/${customer.id}/orders`);
      return res.json();
    },
  });

  const { data: pricingData, isLoading: pricingLoading } = useQuery<{ success: boolean; pricingList: CustomerPricingData[] }>({
    queryKey: ["/api/admin/customer-pricing"],
  });

  const customerPricing = pricingData?.pricingList?.filter(p => p.userId === customer.email) || [];

  const createPricingMutation = useMutation({
    mutationFn: async (data: typeof pricingForm) => {
      const response = await apiRequest("POST", "/api/admin/customer-pricing", {
        userId: customer.email,
        discountPercentage: data.discountPercentage ? parseFloat(data.discountPercentage) / 100 : 0,
        garmentMarkupOverride: data.garmentMarkupOverride ? parseFloat(data.garmentMarkupOverride) / 100 : null,
        decorationMarkupOverride: data.decorationMarkupOverride ? parseFloat(data.decorationMarkupOverride) / 100 : null,
        notes: data.notes || null,
        isActive: data.isActive,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customer-pricing"] });
      toast({ title: "Created", description: "Pricing rule added" });
      setPricingDialogOpen(false);
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to create pricing";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const updatePricingMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof pricingForm }) => {
      const response = await apiRequest("PATCH", `/api/admin/customer-pricing/${id}`, {
        discountPercentage: data.discountPercentage ? parseFloat(data.discountPercentage) / 100 : 0,
        garmentMarkupOverride: data.garmentMarkupOverride ? parseFloat(data.garmentMarkupOverride) / 100 : null,
        decorationMarkupOverride: data.decorationMarkupOverride ? parseFloat(data.decorationMarkupOverride) / 100 : null,
        notes: data.notes || null,
        isActive: data.isActive,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customer-pricing"] });
      toast({ title: "Updated", description: "Pricing rule updated" });
      setPricingDialogOpen(false);
      setEditingPricing(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update pricing", variant: "destructive" });
    },
  });

  const deletePricingMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/customer-pricing/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customer-pricing"] });
      toast({ title: "Deleted", description: "Pricing rule removed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete pricing", variant: "destructive" });
    },
  });

  const orders = ordersData?.orders || [];

  const copyOrderLink = (orderNumber: string) => {
    const url = `${window.location.origin}/track-order?order=${encodeURIComponent(orderNumber)}`;
    navigator.clipboard.writeText(url).then(() => {
      setLinkCopied(orderNumber);
      toast({ title: "Link copied", description: "Quote link copied to clipboard" });
      setTimeout(() => setLinkCopied(null), 2000);
    });
  };

  const openCreatePricing = () => {
    setEditingPricing(null);
    setPricingForm({ discountPercentage: "0", garmentMarkupOverride: "", decorationMarkupOverride: "", notes: "", isActive: true });
    setPricingDialogOpen(true);
  };

  const openEditPricing = (p: CustomerPricingData) => {
    setEditingPricing(p);
    setPricingForm({
      discountPercentage: String(Math.round(p.discountPercentage * 100)),
      garmentMarkupOverride: p.garmentMarkupOverride !== null ? String(Math.round(p.garmentMarkupOverride * 100)) : "",
      decorationMarkupOverride: p.decorationMarkupOverride !== null ? String(Math.round(p.decorationMarkupOverride * 100)) : "",
      notes: p.notes || "",
      isActive: p.isActive,
    });
    setPricingDialogOpen(true);
  };

  const handlePricingSubmit = () => {
    if (editingPricing) {
      updatePricingMutation.mutate({ id: editingPricing.id, data: pricingForm });
    } else {
      createPricingMutation.mutate(pricingForm);
    }
  };

  const totalSpent = orders.reduce((sum, o) => sum + parseFloat(String(o.totalPrice || 0)), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} data-testid="button-back-to-list">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-semibold truncate" data-testid="text-customer-detail-name">
            {customer.name || customer.email}
          </h2>
          {customer.company && (
            <p className="text-sm text-muted-foreground">{customer.company}</p>
          )}
        </div>
        <Button variant="outline" onClick={onEdit} data-testid="button-edit-customer-detail">
          <Pencil className="h-4 w-4 mr-2" />
          Edit
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Mail className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="text-sm font-medium truncate" data-testid="text-customer-email">{customer.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Phone className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Phone</p>
                <p className="text-sm font-medium" data-testid="text-customer-phone">{customer.phone || "Not provided"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Building2 className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Company</p>
                <p className="text-sm font-medium" data-testid="text-customer-company">{customer.company || "Not provided"}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <Package className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Orders</p>
                <p className="text-lg font-semibold" data-testid="text-customer-total-orders">{customer.totalOrders || 0}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <DollarSign className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Spent</p>
                <p className="text-lg font-semibold" data-testid="text-customer-total-spent">{formatCurrency(totalSpent)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground mb-1">Customer Since</p>
            <p className="text-sm font-medium mb-4" data-testid="text-customer-since">
              {customer.createdAt ? format(new Date(customer.createdAt), "MMMM d, yyyy") : "Unknown"}
            </p>
            <p className="text-xs text-muted-foreground mb-1">Last Order</p>
            <p className="text-sm font-medium mb-4" data-testid="text-customer-last-order">
              {customer.lastOrderAt ? format(new Date(customer.lastOrderAt), "MMMM d, yyyy") : "No orders yet"}
            </p>
            {customer.notes && (
              <>
                <p className="text-xs text-muted-foreground mb-1">Notes</p>
                <p className="text-sm" data-testid="text-customer-notes">{customer.notes}</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
          <CardTitle className="text-base">Order History</CardTitle>
          <Badge variant="secondary">{orders.length}</Badge>
        </CardHeader>
        <CardContent>
          {ordersLoading ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Loading orders...</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No orders found for this customer</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order #</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead className="hidden sm:table-cell">Payment</TableHead>
                    <TableHead className="hidden md:table-cell">Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow key={order.id} data-testid={`row-order-${order.id}`}>
                      <TableCell className="font-medium" data-testid={`text-order-number-${order.id}`}>
                        {order.orderNumber}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={statusColors[order.status] || ""} data-testid={`badge-order-status-${order.id}`}>
                          {formatStatus(order.status)}
                        </Badge>
                      </TableCell>
                      <TableCell data-testid={`text-order-total-${order.id}`}>
                        {formatCurrency(order.totalPrice)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant="secondary" data-testid={`badge-payment-${order.id}`}>
                          {order.paymentStatus === "paid" ? "Paid" : order.paymentStatus === "partial" ? "Partial" : "Unpaid"}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground" data-testid={`text-order-date-${order.id}`}>
                        {order.createdAt ? format(new Date(order.createdAt), "MMM d, yyyy") : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => copyOrderLink(order.orderNumber)}
                                data-testid={`button-copy-order-link-${order.id}`}
                              >
                                {linkCopied === order.orderNumber ? <Check className="h-4 w-4 text-green-600" /> : <Link2 className="h-4 w-4" />}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Copy tracking link</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => setLocation(`/admin/quote/${order.id}`)}
                                data-testid={`button-view-order-${order.id}`}
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>View / edit order</TooltipContent>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
          <div>
            <CardTitle className="text-base">Custom Pricing</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">Special discounts or markup overrides for this customer</p>
          </div>
          {customerPricing.length === 0 && (
            <Button size="sm" variant="outline" onClick={openCreatePricing} data-testid="button-add-pricing">
              <Plus className="h-4 w-4 mr-2" />
              Add Pricing
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {pricingLoading ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Loading...</p>
          ) : customerPricing.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No custom pricing rules for this customer</p>
          ) : (
            <div className="space-y-3">
              {customerPricing.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3" data-testid={`row-pricing-${p.id}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge variant="secondary" data-testid={`badge-discount-${p.id}`}>
                      <Percent className="h-3 w-3 mr-1" />
                      {Math.round(p.discountPercentage * 100)}% discount
                    </Badge>
                    {p.garmentMarkupOverride !== null && (
                      <Badge variant="outline" data-testid={`badge-garment-markup-${p.id}`}>
                        Garment: {Math.round(p.garmentMarkupOverride * 100)}%
                      </Badge>
                    )}
                    {p.decorationMarkupOverride !== null && (
                      <Badge variant="outline" data-testid={`badge-decoration-markup-${p.id}`}>
                        Decoration: {Math.round(p.decorationMarkupOverride * 100)}%
                      </Badge>
                    )}
                    {!p.isActive && <Badge variant="destructive">Inactive</Badge>}
                    {p.notes && <span className="text-xs text-muted-foreground">{p.notes}</span>}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openEditPricing(p)} data-testid={`button-edit-pricing-${p.id}`}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deletePricingMutation.mutate(p.id)}
                      disabled={deletePricingMutation.isPending}
                      data-testid={`button-delete-pricing-${p.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={pricingDialogOpen} onOpenChange={setPricingDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingPricing ? "Edit Custom Pricing" : "Add Custom Pricing"}</DialogTitle>
            <DialogDescription>
              Set discount and markup overrides for {customer.name || customer.email}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="pricing-discount">Discount Percentage</Label>
              <div className="relative">
                <Input
                  id="pricing-discount"
                  type="number"
                  min="0"
                  max="100"
                  placeholder="10"
                  value={pricingForm.discountPercentage}
                  onChange={(e) => setPricingForm(prev => ({ ...prev, discountPercentage: e.target.value }))}
                  data-testid="input-pricing-discount"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pricing-garment">Garment Markup Override (optional)</Label>
              <div className="relative">
                <Input
                  id="pricing-garment"
                  type="number"
                  placeholder="Leave blank for default"
                  value={pricingForm.garmentMarkupOverride}
                  onChange={(e) => setPricingForm(prev => ({ ...prev, garmentMarkupOverride: e.target.value }))}
                  data-testid="input-pricing-garment"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pricing-decoration">Decoration Markup Override (optional)</Label>
              <div className="relative">
                <Input
                  id="pricing-decoration"
                  type="number"
                  placeholder="Leave blank for default"
                  value={pricingForm.decorationMarkupOverride}
                  onChange={(e) => setPricingForm(prev => ({ ...prev, decorationMarkupOverride: e.target.value }))}
                  data-testid="input-pricing-decoration"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pricing-notes">Notes</Label>
              <Textarea
                id="pricing-notes"
                placeholder="Notes about this pricing arrangement..."
                value={pricingForm.notes}
                onChange={(e) => setPricingForm(prev => ({ ...prev, notes: e.target.value }))}
                rows={2}
                data-testid="input-pricing-notes"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="pricing-active"
                checked={pricingForm.isActive}
                onCheckedChange={(checked) => setPricingForm(prev => ({ ...prev, isActive: checked }))}
                data-testid="switch-pricing-active"
              />
              <Label htmlFor="pricing-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPricingDialogOpen(false)} data-testid="button-cancel-pricing">
              Cancel
            </Button>
            <Button
              onClick={handlePricingSubmit}
              disabled={createPricingMutation.isPending || updatePricingMutation.isPending}
              data-testid="button-save-pricing"
            >
              {(createPricingMutation.isPending || updatePricingMutation.isPending) ? "Saving..." : editingPricing ? "Save" : "Add Pricing"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminCustomers() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [formData, setFormData] = useState<CustomerFormData>(emptyForm);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const { data, isLoading } = useQuery<{ success: boolean; customers: Customer[] }>({
    queryKey: ["/api/admin/customers"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: CustomerFormData) => {
      const response = await apiRequest("POST", "/api/admin/customers", {
        email: data.email,
        name: data.name || null,
        phone: data.phone || null,
        company: data.company || null,
        notes: data.notes || null,
      });
      return response.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customers"] });
      toast({ title: "Created", description: "Customer added successfully" });
      setDialogOpen(false);
      setFormData(emptyForm);
      if (result.customer) {
        setSelectedCustomer(result.customer);
      }
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to create customer";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CustomerFormData }) => {
      const response = await apiRequest("PATCH", `/api/admin/customers/${id}`, {
        email: data.email,
        name: data.name || null,
        phone: data.phone || null,
        company: data.company || null,
        notes: data.notes || null,
      });
      return response.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customers"] });
      toast({ title: "Updated", description: "Customer updated successfully" });
      setDialogOpen(false);
      setEditingCustomer(null);
      setFormData(emptyForm);
      if (result.customer) {
        setSelectedCustomer(result.customer);
      }
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to update customer";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/customers/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customers"] });
      toast({ title: "Deleted", description: "Customer removed" });
      setDeleteConfirmId(null);
      if (selectedCustomer && selectedCustomer.id === deleteConfirmId) {
        setSelectedCustomer(null);
      }
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to delete customer";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const openCreateDialog = () => {
    setEditingCustomer(null);
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormData({
      name: customer.name || "",
      email: customer.email,
      phone: customer.phone || "",
      company: customer.company || "",
      notes: customer.notes || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.email.trim()) {
      toast({ title: "Error", description: "Email is required", variant: "destructive" });
      return;
    }
    if (editingCustomer) {
      updateMutation.mutate({ id: editingCustomer.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const customers = data?.customers || [];
  const filteredCustomers = searchQuery.trim()
    ? customers.filter(c =>
        c.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.company?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone?.includes(searchQuery)
      )
    : customers;

  if (selectedCustomer) {
    return (
      <div className="p-4 sm:p-6 max-w-7xl mx-auto">
        <CustomerDetail
          customer={selectedCustomer}
          onBack={() => setSelectedCustomer(null)}
          onEdit={() => openEditDialog(selectedCustomer)}
        />

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Customer</DialogTitle>
              <DialogDescription>Update this customer's information.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="customer-name">Name</Label>
                <div className="relative">
                  <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="customer-name" placeholder="John Smith" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} className="pl-9" data-testid="input-customer-name" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-email">Email <span className="text-destructive">*</span></Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="customer-email" type="email" placeholder="john@example.com" value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} className="pl-9" data-testid="input-customer-email" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-phone">Phone</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="customer-phone" placeholder="(555) 123-4567" value={formData.phone} onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))} className="pl-9" data-testid="input-customer-phone" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-company">Company</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="customer-company" placeholder="Acme Corp" value={formData.company} onChange={(e) => setFormData(prev => ({ ...prev, company: e.target.value }))} className="pl-9" data-testid="input-customer-company" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customer-notes">Notes</Label>
                <Textarea id="customer-notes" placeholder="Any notes about this customer..." value={formData.notes} onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))} rows={3} data-testid="input-customer-notes" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} data-testid="button-cancel-customer">Cancel</Button>
              <Button onClick={handleSubmit} disabled={updateMutation.isPending} data-testid="button-save-customer">
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold" data-testid="text-customers-title">Customer Directory</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {customers.length} total customer{customers.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button onClick={openCreateDialog} data-testid="button-add-customer">
          <Plus className="h-4 w-4 mr-2" />
          Add Customer
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, email, company, phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
          data-testid="input-customer-search"
        />
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Loading customers...
          </CardContent>
        </Card>
      ) : filteredCustomers.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">
              {searchQuery ? "No customers match your search" : "No customers yet"}
            </p>
            {!searchQuery && (
              <Button variant="outline" className="mt-4" onClick={openCreateDialog} data-testid="button-add-first-customer">
                <Plus className="h-4 w-4 mr-2" />
                Add your first customer
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="hidden md:table-cell">Phone</TableHead>
                  <TableHead className="hidden md:table-cell">Company</TableHead>
                  <TableHead className="hidden sm:table-cell">Orders</TableHead>
                  <TableHead className="hidden lg:table-cell">Last Order</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCustomers.map((customer) => (
                  <TableRow
                    key={customer.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedCustomer(customer)}
                    data-testid={`row-customer-${customer.id}`}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {customer.name || <span className="text-muted-foreground italic">No name</span>}
                        {customer.notes && (
                          <StickyNote className="h-3 w-3 text-muted-foreground" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{customer.email}</span>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {customer.phone || <span className="text-muted-foreground">-</span>}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {customer.company || <span className="text-muted-foreground">-</span>}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant="secondary">
                        {customer.totalOrders || 0}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                      {customer.lastOrderAt
                        ? format(new Date(customer.lastOrderAt), "MMM d, yyyy")
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setSelectedCustomer(customer)}
                          data-testid={`button-view-customer-${customer.id}`}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditDialog(customer)}
                          data-testid={`button-edit-customer-${customer.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {deleteConfirmId === customer.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => deleteMutation.mutate(customer.id)}
                              disabled={deleteMutation.isPending}
                              data-testid={`button-confirm-delete-customer-${customer.id}`}
                            >
                              Delete
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteConfirmId(null)}
                              data-testid={`button-cancel-delete-customer-${customer.id}`}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteConfirmId(customer.id)}
                            data-testid={`button-delete-customer-${customer.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCustomer ? "Edit Customer" : "Add Customer"}</DialogTitle>
            <DialogDescription>
              {editingCustomer ? "Update this customer's information." : "Add a new customer to your directory."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="customer-name">Name</Label>
              <div className="relative">
                <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="customer-name" placeholder="John Smith" value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} className="pl-9" data-testid="input-customer-name" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-email">Email <span className="text-destructive">*</span></Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="customer-email" type="email" placeholder="john@example.com" value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} className="pl-9" data-testid="input-customer-email" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-phone">Phone</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="customer-phone" placeholder="(555) 123-4567" value={formData.phone} onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))} className="pl-9" data-testid="input-customer-phone" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-company">Company</Label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="customer-company" placeholder="Acme Corp" value={formData.company} onChange={(e) => setFormData(prev => ({ ...prev, company: e.target.value }))} className="pl-9" data-testid="input-customer-company" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-notes">Notes</Label>
              <Textarea id="customer-notes" placeholder="Any notes about this customer..." value={formData.notes} onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))} rows={3} data-testid="input-customer-notes" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} data-testid="button-cancel-customer">Cancel</Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-customer">
              {(createMutation.isPending || updateMutation.isPending) ? "Saving..." : editingCustomer ? "Save Changes" : "Add Customer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
