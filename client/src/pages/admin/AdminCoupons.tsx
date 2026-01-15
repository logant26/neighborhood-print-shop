import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, Pencil, Trash2, Tag, Percent, DollarSign, Calendar, Users, Check, X } from "lucide-react";
import { format } from "date-fns";

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discountType: "percentage" | "fixed";
  discountValue: string;
  minOrderAmount: string | null;
  maxDiscountAmount: string | null;
  usageLimit: number | null;
  usageCount: number;
  isActive: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CouponFormData {
  code: string;
  description: string;
  discountType: "percentage" | "fixed";
  discountValue: string;
  minOrderAmount: string;
  maxDiscountAmount: string;
  usageLimit: string;
  isActive: boolean;
  startsAt: string;
  expiresAt: string;
}

const emptyCouponForm: CouponFormData = {
  code: "",
  description: "",
  discountType: "percentage",
  discountValue: "",
  minOrderAmount: "",
  maxDiscountAmount: "",
  usageLimit: "",
  isActive: true,
  startsAt: "",
  expiresAt: "",
};

export default function AdminCoupons() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [formData, setFormData] = useState<CouponFormData>(emptyCouponForm);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ success: boolean; coupons: Coupon[] }>({
    queryKey: ["/api/admin/coupons"],
  });

  const createMutation = useMutation({
    mutationFn: async (couponData: CouponFormData) => {
      const payload = {
        code: couponData.code,
        description: couponData.description || null,
        discountType: couponData.discountType,
        discountValue: couponData.discountValue ? parseFloat(couponData.discountValue) : 0,
        minOrderAmount: couponData.minOrderAmount ? parseFloat(couponData.minOrderAmount) : null,
        maxDiscountAmount: couponData.maxDiscountAmount ? parseFloat(couponData.maxDiscountAmount) : null,
        usageLimit: couponData.usageLimit ? parseInt(couponData.usageLimit, 10) : null,
        isActive: couponData.isActive,
        startsAt: couponData.startsAt || null,
        expiresAt: couponData.expiresAt || null,
      };
      const response = await apiRequest("POST", "/api/admin/coupons", payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/coupons"] });
      toast({ title: "Created", description: "Coupon created successfully" });
      setDialogOpen(false);
      setFormData(emptyCouponForm);
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to create coupon";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CouponFormData }) => {
      const payload = {
        code: data.code,
        description: data.description || null,
        discountType: data.discountType,
        discountValue: data.discountValue ? parseFloat(data.discountValue) : 0,
        minOrderAmount: data.minOrderAmount ? parseFloat(data.minOrderAmount) : null,
        maxDiscountAmount: data.maxDiscountAmount ? parseFloat(data.maxDiscountAmount) : null,
        usageLimit: data.usageLimit ? parseInt(data.usageLimit, 10) : null,
        isActive: data.isActive,
        startsAt: data.startsAt || null,
        expiresAt: data.expiresAt || null,
      };
      const response = await apiRequest("PATCH", `/api/admin/coupons/${id}`, payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/coupons"] });
      toast({ title: "Updated", description: "Coupon updated successfully" });
      setDialogOpen(false);
      setEditingCoupon(null);
      setFormData(emptyCouponForm);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update coupon", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/admin/coupons/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/coupons"] });
      toast({ title: "Deleted", description: "Coupon deleted successfully" });
      setDeleteConfirmId(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete coupon", variant: "destructive" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const response = await apiRequest("PATCH", `/api/admin/coupons/${id}`, { isActive });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/coupons"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update coupon status", variant: "destructive" });
    },
  });

  const handleOpenCreate = () => {
    setEditingCoupon(null);
    setFormData(emptyCouponForm);
    setDialogOpen(true);
  };

  const handleOpenEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setFormData({
      code: coupon.code,
      description: coupon.description || "",
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount || "",
      maxDiscountAmount: coupon.maxDiscountAmount || "",
      usageLimit: coupon.usageLimit?.toString() || "",
      isActive: coupon.isActive,
      startsAt: coupon.startsAt ? coupon.startsAt.split("T")[0] : "",
      expiresAt: coupon.expiresAt ? coupon.expiresAt.split("T")[0] : "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCoupon) {
      updateMutation.mutate({ id: editingCoupon.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getCouponStatus = (coupon: Coupon): { label: string; variant: "default" | "secondary" | "destructive" | "outline" } => {
    if (!coupon.isActive) return { label: "Inactive", variant: "secondary" };
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return { label: "Expired", variant: "destructive" };
    if (coupon.startsAt && new Date(coupon.startsAt) > new Date()) return { label: "Scheduled", variant: "outline" };
    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) return { label: "Limit Reached", variant: "destructive" };
    return { label: "Active", variant: "default" };
  };

  const formatDiscount = (coupon: Coupon): string => {
    if (coupon.discountType === "percentage") {
      return `${coupon.discountValue}%`;
    }
    return `$${parseFloat(coupon.discountValue).toFixed(2)}`;
  };

  const coupons = data?.coupons || [];

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded mb-6" />
        <div className="h-64 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Tag className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
            <span className="truncate">Coupon Management</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">Create and manage discount codes for your customers</p>
        </div>
        <Button onClick={handleOpenCreate} data-testid="button-create-coupon" className="w-full sm:w-auto">
          <Plus className="h-4 w-4 mr-2" />
          Create Coupon
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Coupons</CardTitle>
          <CardDescription>
            {coupons.length} coupon{coupons.length !== 1 ? "s" : ""} configured
          </CardDescription>
        </CardHeader>
        <CardContent>
          {coupons.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Tag className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No coupons created yet</p>
              <p className="text-sm">Click "Create Coupon" to add your first discount code</p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-3 sm:mx-0">
            <Table className="min-w-[600px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">Code</TableHead>
                  <TableHead className="whitespace-nowrap">Discount</TableHead>
                  <TableHead className="whitespace-nowrap">Status</TableHead>
                  <TableHead className="whitespace-nowrap">Usage</TableHead>
                  <TableHead className="whitespace-nowrap">Valid Period</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {coupons.map((coupon) => {
                  const status = getCouponStatus(coupon);
                  return (
                    <TableRow key={coupon.id} data-testid={`row-coupon-${coupon.id}`}>
                      <TableCell>
                        <div className="font-mono font-semibold">{coupon.code}</div>
                        {coupon.description && (
                          <div className="text-sm text-muted-foreground">{coupon.description}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {coupon.discountType === "percentage" ? (
                            <Percent className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <DollarSign className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span className="font-medium">{formatDiscount(coupon)}</span>
                        </div>
                        {coupon.minOrderAmount && (
                          <div className="text-xs text-muted-foreground">
                            Min order: ${parseFloat(coupon.minOrderAmount).toFixed(2)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          <span>
                            {coupon.usageCount}
                            {coupon.usageLimit && ` / ${coupon.usageLimit}`}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {coupon.startsAt || coupon.expiresAt ? (
                          <div className="text-sm">
                            {coupon.startsAt && (
                              <div>{format(new Date(coupon.startsAt), "MMM d, yyyy")}</div>
                            )}
                            {coupon.expiresAt && (
                              <div className="text-muted-foreground">
                                to {format(new Date(coupon.expiresAt), "MMM d, yyyy")}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No limit</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Switch
                            checked={coupon.isActive}
                            onCheckedChange={(isActive) => 
                              toggleActiveMutation.mutate({ id: coupon.id, isActive })
                            }
                            data-testid={`switch-coupon-active-${coupon.id}`}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenEdit(coupon)}
                            data-testid={`button-edit-coupon-${coupon.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {deleteConfirmId === coupon.id ? (
                            <div className="flex items-center gap-1">
                              <Button
                                variant="destructive"
                                size="icon"
                                onClick={() => deleteMutation.mutate(coupon.id)}
                                data-testid={`button-confirm-delete-${coupon.id}`}
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeleteConfirmId(null)}
                                data-testid={`button-cancel-delete-${coupon.id}`}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteConfirmId(coupon.id)}
                              data-testid={`button-delete-coupon-${coupon.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCoupon ? "Edit Coupon" : "Create Coupon"}</DialogTitle>
            <DialogDescription>
              {editingCoupon ? "Update the coupon details below" : "Set up a new discount code for your customers"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="code">Coupon Code</Label>
              <Input
                id="code"
                placeholder="SUMMER25"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                className="font-mono uppercase"
                required
                data-testid="input-coupon-code"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Input
                id="description"
                placeholder="Summer sale discount"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                data-testid="input-coupon-description"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="discountType">Discount Type</Label>
                <Select
                  value={formData.discountType}
                  onValueChange={(value: "percentage" | "fixed") => 
                    setFormData({ ...formData, discountType: value })
                  }
                >
                  <SelectTrigger data-testid="select-discount-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage</SelectItem>
                    <SelectItem value="fixed">Fixed Amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="discountValue">
                  {formData.discountType === "percentage" ? "Discount %" : "Discount $"}
                </Label>
                <Input
                  id="discountValue"
                  type="number"
                  step={formData.discountType === "percentage" ? "1" : "0.01"}
                  placeholder={formData.discountType === "percentage" ? "25" : "10.00"}
                  value={formData.discountValue}
                  onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                  required
                  data-testid="input-discount-value"
                />
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="minOrderAmount">Min Order Amount</Label>
                <Input
                  id="minOrderAmount"
                  type="number"
                  step="0.01"
                  placeholder="50.00"
                  value={formData.minOrderAmount}
                  onChange={(e) => setFormData({ ...formData, minOrderAmount: e.target.value })}
                  data-testid="input-min-order"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxDiscountAmount">Max Discount</Label>
                <Input
                  id="maxDiscountAmount"
                  type="number"
                  step="0.01"
                  placeholder="100.00"
                  value={formData.maxDiscountAmount}
                  onChange={(e) => setFormData({ ...formData, maxDiscountAmount: e.target.value })}
                  data-testid="input-max-discount"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="usageLimit">Usage Limit (leave empty for unlimited)</Label>
              <Input
                id="usageLimit"
                type="number"
                placeholder="100"
                value={formData.usageLimit}
                onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
                data-testid="input-usage-limit"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startsAt">Start Date</Label>
                <Input
                  id="startsAt"
                  type="date"
                  value={formData.startsAt}
                  onChange={(e) => setFormData({ ...formData, startsAt: e.target.value })}
                  data-testid="input-start-date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expiresAt">Expiry Date</Label>
                <Input
                  id="expiresAt"
                  type="date"
                  value={formData.expiresAt}
                  onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
                  data-testid="input-expiry-date"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(isActive) => setFormData({ ...formData, isActive })}
                data-testid="switch-is-active"
              />
              <Label htmlFor="isActive">Active</Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-submit-coupon"
              >
                {createMutation.isPending || updateMutation.isPending ? "Saving..." : editingCoupon ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
