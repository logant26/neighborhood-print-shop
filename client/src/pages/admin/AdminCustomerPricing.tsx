import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, Pencil, Trash2, UserCheck, Percent, AlertCircle } from "lucide-react";
import { format } from "date-fns";

interface CustomerPricing {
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

interface Customer {
  id: string;
  email: string;
  name: string;
  company: string | null;
}

interface PricingFormData {
  userId: string;
  discountPercentage: string;
  garmentMarkupOverride: string;
  decorationMarkupOverride: string;
  notes: string;
  isActive: boolean;
}

const emptyFormData: PricingFormData = {
  userId: "",
  discountPercentage: "0",
  garmentMarkupOverride: "",
  decorationMarkupOverride: "",
  notes: "",
  isActive: true,
};

export default function AdminCustomerPricing() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPricing, setEditingPricing] = useState<CustomerPricing | null>(null);
  const [formData, setFormData] = useState<PricingFormData>(emptyFormData);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const { data: pricingData, isLoading } = useQuery<{ success: boolean; pricingList: CustomerPricing[] }>({
    queryKey: ["/api/admin/customer-pricing"],
  });

  const { data: customersData } = useQuery<{ success: boolean; customers: Customer[] }>({
    queryKey: ["/api/admin/customers"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: PricingFormData) => {
      const payload = {
        userId: data.userId,
        discountPercentage: data.discountPercentage ? parseFloat(data.discountPercentage) / 100 : 0,
        garmentMarkupOverride: data.garmentMarkupOverride ? parseFloat(data.garmentMarkupOverride) / 100 : null,
        decorationMarkupOverride: data.decorationMarkupOverride ? parseFloat(data.decorationMarkupOverride) / 100 : null,
        notes: data.notes || null,
        isActive: data.isActive,
      };
      const response = await apiRequest("POST", "/api/admin/customer-pricing", payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customer-pricing"] });
      toast({ title: "Created", description: "Customer pricing created successfully" });
      setDialogOpen(false);
      setFormData(emptyFormData);
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to create customer pricing";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: PricingFormData }) => {
      const payload = {
        discountPercentage: data.discountPercentage ? parseFloat(data.discountPercentage) / 100 : 0,
        garmentMarkupOverride: data.garmentMarkupOverride ? parseFloat(data.garmentMarkupOverride) / 100 : null,
        decorationMarkupOverride: data.decorationMarkupOverride ? parseFloat(data.decorationMarkupOverride) / 100 : null,
        notes: data.notes || null,
        isActive: data.isActive,
      };
      const response = await apiRequest("PATCH", `/api/admin/customer-pricing/${id}`, payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customer-pricing"] });
      toast({ title: "Updated", description: "Customer pricing updated successfully" });
      setDialogOpen(false);
      setEditingPricing(null);
      setFormData(emptyFormData);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update customer pricing", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/customer-pricing/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customer-pricing"] });
      toast({ title: "Deleted", description: "Customer pricing deleted successfully" });
      setDeleteConfirmId(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete customer pricing", variant: "destructive" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const response = await apiRequest("PATCH", `/api/admin/customer-pricing/${id}`, { isActive });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customer-pricing"] });
      toast({ title: "Updated", description: "Customer pricing status updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update status", variant: "destructive" });
    },
  });

  const handleOpenCreate = () => {
    setEditingPricing(null);
    setFormData(emptyFormData);
    setDialogOpen(true);
  };

  const handleOpenEdit = (pricing: CustomerPricing) => {
    setEditingPricing(pricing);
    setFormData({
      userId: pricing.userId,
      discountPercentage: String(Math.round(pricing.discountPercentage * 100)),
      garmentMarkupOverride: pricing.garmentMarkupOverride !== null ? String(Math.round(pricing.garmentMarkupOverride * 100)) : "",
      decorationMarkupOverride: pricing.decorationMarkupOverride !== null ? String(Math.round(pricing.decorationMarkupOverride * 100)) : "",
      notes: pricing.notes || "",
      isActive: pricing.isActive,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.userId && !editingPricing) {
      toast({ title: "Error", description: "Please select a customer", variant: "destructive" });
      return;
    }

    if (editingPricing) {
      updateMutation.mutate({ id: editingPricing.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getCustomerName = (userId: string): string => {
    const customer = customersData?.customers?.find(c => c.id === userId || c.email === userId);
    if (customer) {
      return customer.name || customer.email;
    }
    return userId;
  };

  const getCustomerEmail = (userId: string): string => {
    const customer = customersData?.customers?.find(c => c.id === userId || c.email === userId);
    return customer?.email || "";
  };

  const pricingList = pricingData?.pricingList || [];
  const customers = customersData?.customers || [];
  const existingUserIds = pricingList.map(p => p.userId);
  const availableCustomers = customers.filter(c => !existingUserIds.includes(c.id) && !existingUserIds.includes(c.email));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Customer Pricing</h1>
          <p className="text-sm text-muted-foreground">
            Set up custom discounts and markup overrides for specific customers
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleOpenCreate} data-testid="button-add-customer-pricing">
              <Plus className="mr-2 h-4 w-4" />
              Add Customer Pricing
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>{editingPricing ? "Edit" : "Add"} Customer Pricing</DialogTitle>
              <DialogDescription>
                Configure custom pricing for a specific customer
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {!editingPricing && (
                <div className="space-y-2">
                  <Label>Customer</Label>
                  <Select
                    value={formData.userId}
                    onValueChange={(value) => setFormData({ ...formData, userId: value })}
                  >
                    <SelectTrigger data-testid="select-customer">
                      <SelectValue placeholder="Select a customer" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableCustomers.length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground">
                          No customers available without custom pricing
                        </div>
                      ) : (
                        availableCustomers.map((customer) => (
                          <SelectItem key={customer.id} value={customer.email}>
                            {customer.name || customer.email}
                            {customer.company && ` (${customer.company})`}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}
              
              {editingPricing && (
                <div className="space-y-2">
                  <Label>Customer</Label>
                  <div className="p-2 bg-muted rounded-md text-sm">
                    {getCustomerName(editingPricing.userId)}
                    {getCustomerEmail(editingPricing.userId) && (
                      <span className="text-muted-foreground ml-2">
                        ({getCustomerEmail(editingPricing.userId)})
                      </span>
                    )}
                  </div>
                </div>
              )}

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="discountPercentage">Discount Percentage</Label>
                <div className="relative">
                  <Input
                    id="discountPercentage"
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={formData.discountPercentage}
                    onChange={(e) => setFormData({ ...formData, discountPercentage: e.target.value })}
                    className="pr-8"
                    data-testid="input-discount-percentage"
                  />
                  <Percent className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
                <p className="text-xs text-muted-foreground">
                  Overall discount applied to final order totals
                </p>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-500" />
                  <span className="text-sm font-medium">Advanced Overrides (Optional)</span>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="garmentMarkupOverride">Garment Markup Override</Label>
                  <div className="relative">
                    <Input
                      id="garmentMarkupOverride"
                      type="number"
                      min="0"
                      max="200"
                      step="1"
                      value={formData.garmentMarkupOverride}
                      onChange={(e) => setFormData({ ...formData, garmentMarkupOverride: e.target.value })}
                      placeholder="Leave blank to use default"
                      className="pr-8"
                      data-testid="input-garment-markup"
                    />
                    <Percent className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="decorationMarkupOverride">Decoration Markup Override</Label>
                  <div className="relative">
                    <Input
                      id="decorationMarkupOverride"
                      type="number"
                      min="0"
                      max="200"
                      step="1"
                      value={formData.decorationMarkupOverride}
                      onChange={(e) => setFormData({ ...formData, decorationMarkupOverride: e.target.value })}
                      placeholder="Leave blank to use default"
                      className="pr-8"
                      data-testid="input-decoration-markup"
                    />
                    <Percent className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Internal notes about this customer's pricing..."
                  rows={3}
                  data-testid="input-notes"
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="isActive">Active</Label>
                <Switch
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                  data-testid="switch-is-active"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDialogOpen(false)}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-submit"
              >
                {createMutation.isPending || updateMutation.isPending
                  ? "Saving..."
                  : editingPricing
                  ? "Update"
                  : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-5 w-5" />
            Customer Pricing Rules
          </CardTitle>
          <CardDescription>
            Customers with custom pricing receive automatic discounts when placing orders
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : pricingList.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <UserCheck className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
              <p>No customer pricing rules configured yet</p>
              <p className="text-sm mt-1">Add custom pricing for specific customers</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Discount</TableHead>
                  <TableHead>Markup Overrides</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pricingList.map((pricing) => (
                  <TableRow key={pricing.id} data-testid={`row-customer-pricing-${pricing.id}`}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{getCustomerName(pricing.userId)}</div>
                        {getCustomerEmail(pricing.userId) && (
                          <div className="text-sm text-muted-foreground">
                            {getCustomerEmail(pricing.userId)}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-mono">
                        {Math.round(pricing.discountPercentage * 100)}% off
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1 text-sm">
                        {pricing.garmentMarkupOverride !== null && (
                          <div>Garment: {Math.round(pricing.garmentMarkupOverride * 100)}%</div>
                        )}
                        {pricing.decorationMarkupOverride !== null && (
                          <div>Decoration: {Math.round(pricing.decorationMarkupOverride * 100)}%</div>
                        )}
                        {pricing.garmentMarkupOverride === null && pricing.decorationMarkupOverride === null && (
                          <span className="text-muted-foreground">Default</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={pricing.isActive}
                        onCheckedChange={(checked) =>
                          toggleActiveMutation.mutate({ id: pricing.id, isActive: checked })
                        }
                        data-testid={`switch-active-${pricing.id}`}
                      />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {pricing.updatedAt ? format(new Date(pricing.updatedAt), "MMM d, yyyy") : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEdit(pricing)}
                          data-testid={`button-edit-${pricing.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {deleteConfirmId === pricing.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => deleteMutation.mutate(pricing.id)}
                              disabled={deleteMutation.isPending}
                              data-testid={`button-confirm-delete-${pricing.id}`}
                            >
                              Delete
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteConfirmId(null)}
                              data-testid={`button-cancel-delete-${pricing.id}`}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteConfirmId(pricing.id)}
                            data-testid={`button-delete-${pricing.id}`}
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
          )}
        </CardContent>
      </Card>

      {pricingList.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              <strong>Discount Percentage:</strong> Applied to the final order total after all calculations.
              A 10% discount means the customer pays 90% of the regular price.
            </p>
            <p>
              <strong>Markup Overrides:</strong> Replace the default markup percentages for garments and decorations.
              Leave blank to use standard pricing.
            </p>
            <p>
              <strong>When Applied:</strong> Custom pricing is automatically applied when a customer with configured
              pricing is associated with an order. The customer must be logged in or selected during order creation.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
