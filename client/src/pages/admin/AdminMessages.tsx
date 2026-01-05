import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { Mail, Plus, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { EmailLog, WholesaleOrder } from "@shared/schema";

interface EmailsResponse {
  success: boolean;
  emails: EmailLog[];
}

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

const emailTemplates = [
  { value: "quote_sent", label: "Quote Sent" },
  { value: "proof_ready", label: "Proof Ready" },
  { value: "order_update", label: "Order Update" },
  { value: "shipping_notice", label: "Shipping Notice" },
  { value: "custom", label: "Custom" },
] as const;

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  sent: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  failed: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export default function AdminMessages() {
  const { toast } = useToast();
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [formData, setFormData] = useState({
    orderId: "",
    recipientEmail: "",
    recipientName: "",
    emailType: "custom",
    subject: "",
    body: "",
  });

  const { data: emailsData, isLoading: emailsLoading } = useQuery<EmailsResponse>({
    queryKey: ["/api/admin/emails"],
  });

  const { data: ordersData } = useQuery<OrdersResponse>({
    queryKey: ["/api/admin/orders"],
  });

  const emails = emailsData?.emails || [];
  const orders = ordersData?.orders || [];

  const sendEmail = useMutation({
    mutationFn: async (data: typeof formData) => {
      const payload = {
        ...data,
        orderId: data.orderId || undefined,
      };
      const res = await apiRequest("POST", "/api/admin/emails/send", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/emails"] });
      setIsComposeOpen(false);
      resetForm();
      toast({ title: "Email Sent", description: "Your email has been sent successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send email.", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      orderId: "",
      recipientEmail: "",
      recipientName: "",
      emailType: "custom",
      subject: "",
      body: "",
    });
  };

  const handleOrderSelect = (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (order) {
      setFormData({
        ...formData,
        orderId,
        recipientEmail: order.contactEmail,
        recipientName: order.contactName,
      });
    } else {
      setFormData({
        ...formData,
        orderId: "",
      });
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Mail className="h-6 w-6" />
          <h2 className="text-2xl font-semibold">Messages</h2>
        </div>
        <Button onClick={() => setIsComposeOpen(true)} data-testid="button-compose-email">
          <Plus className="h-4 w-4 mr-2" />
          Compose Email
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sent Emails</CardTitle>
        </CardHeader>
        <CardContent>
          {emailsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : emails.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No emails sent yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {emails.map((email) => (
                  <TableRow key={email.id} data-testid={`row-email-${email.id}`}>
                    <TableCell data-testid={`text-recipient-${email.id}`}>
                      <div>
                        <p className="font-medium">{email.recipientName || "Unknown"}</p>
                        <p className="text-sm text-muted-foreground">{email.recipientEmail}</p>
                      </div>
                    </TableCell>
                    <TableCell data-testid={`text-subject-${email.id}`}>
                      {email.subject}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" data-testid={`badge-type-${email.id}`}>
                        {email.emailType.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={statusColors[email.status] || ""}
                        data-testid={`badge-status-${email.id}`}
                      >
                        {email.status}
                      </Badge>
                    </TableCell>
                    <TableCell data-testid={`text-date-${email.id}`}>
                      {email.createdAt
                        ? format(new Date(email.createdAt), "MMM d, yyyy h:mm a")
                        : "N/A"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isComposeOpen} onOpenChange={setIsComposeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Compose Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="order">Order (Optional)</Label>
              <Select value={formData.orderId} onValueChange={handleOrderSelect}>
                <SelectTrigger data-testid="select-order">
                  <SelectValue placeholder="Select an order" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No order</SelectItem>
                  {orders.map((order) => (
                    <SelectItem key={order.id} value={order.id}>
                      {order.orderNumber} - {order.contactName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="recipientName">Recipient Name</Label>
                <Input
                  id="recipientName"
                  value={formData.recipientName}
                  onChange={(e) => setFormData({ ...formData, recipientName: e.target.value })}
                  placeholder="John Doe"
                  data-testid="input-recipient-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipientEmail">Recipient Email</Label>
                <Input
                  id="recipientEmail"
                  type="email"
                  value={formData.recipientEmail}
                  onChange={(e) => setFormData({ ...formData, recipientEmail: e.target.value })}
                  placeholder="john@example.com"
                  data-testid="input-recipient-email"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="emailType">Template</Label>
              <Select
                value={formData.emailType}
                onValueChange={(value) => setFormData({ ...formData, emailType: value })}
              >
                <SelectTrigger data-testid="select-template">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {emailTemplates.map((template) => (
                    <SelectItem key={template.value} value={template.value}>
                      {template.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder="Email subject"
                data-testid="input-subject"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="body">Message</Label>
              <Textarea
                id="body"
                value={formData.body}
                onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                placeholder="Write your message..."
                rows={6}
                data-testid="input-body"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsComposeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => sendEmail.mutate(formData)}
              disabled={
                !formData.recipientEmail || !formData.subject || sendEmail.isPending
              }
              data-testid="button-send-email"
            >
              <Send className="h-4 w-4 mr-2" />
              {sendEmail.isPending ? "Sending..." : "Send Email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
