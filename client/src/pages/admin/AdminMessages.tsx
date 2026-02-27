import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { 
  Mail, Plus, Send, FileText, Users, Loader2, ChevronRight, 
  Clock, CheckCircle, CreditCard, FileCheck, Package, Image,
  MessageSquare, Eye, ArrowRight, AlertCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { EmailLog, WholesaleOrder, Customer, EmailTemplate, OrderStatusHistory } from "@shared/schema";

interface EmailsResponse {
  success: boolean;
  emails: EmailLog[];
}

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

interface CustomersResponse {
  success: boolean;
  customers: Customer[];
}

interface TemplatesResponse {
  success: boolean;
  templates: EmailTemplate[];
}

interface Conversation {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  latestActivity: string;
  latestActivityTime: Date;
  unreadCount: number;
  status: string;
  emails: EmailLog[];
  activities: OrderStatusHistory[];
}

const activityIcons: Record<string, any> = {
  status_change: Clock,
  email_sent: Send,
  email_received: Mail,
  artwork_requested: Image,
  artwork_uploaded: FileCheck,
  proof_sent: FileText,
  proof_approved: CheckCircle,
  proof_rejected: AlertCircle,
  payment_received: CreditCard,
  payment_requested: CreditCard,
  note_added: MessageSquare,
  order_created: Package,
  order_updated: Package,
};

const activityColors: Record<string, string> = {
  status_change: "text-blue-500",
  email_sent: "text-green-500",
  email_received: "text-emerald-500",
  artwork_requested: "text-orange-500",
  artwork_uploaded: "text-purple-500",
  proof_sent: "text-indigo-500",
  proof_approved: "text-green-600",
  proof_rejected: "text-red-500",
  payment_received: "text-green-600",
  payment_requested: "text-amber-500",
  note_added: "text-slate-500",
  order_created: "text-blue-600",
  order_updated: "text-blue-400",
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  sent: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  failed: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export default function AdminMessages() {
  const { toast } = useToast();
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [viewingEmail, setViewingEmail] = useState<EmailLog | null>(null);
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

  const { data: customersData } = useQuery<CustomersResponse>({
    queryKey: ["/api/admin/customers", customerSearch],
    queryFn: async () => {
      const url = customerSearch 
        ? `/api/admin/customers?search=${encodeURIComponent(customerSearch)}`
        : "/api/admin/customers";
      const res = await fetch(url, { credentials: "include" });
      return res.json();
    },
  });

  const { data: templatesData } = useQuery<TemplatesResponse>({
    queryKey: ["/api/admin/email-templates"],
  });

  const { data: historyData } = useQuery<{ success: boolean; history: OrderStatusHistory[] }>({
    queryKey: ["/api/wholesale/orders", selectedOrderId, "history"],
    enabled: !!selectedOrderId,
  });

  const emails = emailsData?.emails || [];
  const orders = ordersData?.orders || [];
  const customers = customersData?.customers || [];
  const templates = templatesData?.templates || [];
  const activities = historyData?.history || [];

  const conversations: Conversation[] = orders
    .filter(order => {
      const orderEmails = emails.filter(e => e.orderId === order.id);
      return orderEmails.length > 0 || order.status !== 'quote';
    })
    .map(order => {
      const orderEmails = emails.filter(e => e.orderId === order.id);
      const latestEmail = orderEmails[0];
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerName: order.contactName,
        customerEmail: order.contactEmail,
        latestActivity: latestEmail?.subject || `Order ${order.status.replace(/_/g, ' ')}`,
        latestActivityTime: latestEmail?.createdAt 
          ? new Date(latestEmail.createdAt) 
          : order.createdAt ? new Date(order.createdAt) : new Date(),
        unreadCount: 0,
        status: order.status,
        emails: orderEmails,
        activities: [],
      };
    })
    .sort((a, b) => b.latestActivityTime.getTime() - a.latestActivityTime.getTime());

  const selectedConversation = conversations.find(c => c.orderId === selectedOrderId);
  const selectedOrder = orders.find(o => o.id === selectedOrderId);

  const seedTemplates = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/email-templates/seed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/email-templates"] });
      toast({ title: "Templates Created", description: "Default email templates have been created." });
    },
  });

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
      queryClient.invalidateQueries({ queryKey: ["/api/admin/customers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/wholesale/orders", selectedOrderId, "history"] });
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
    setCustomerSearch("");
  };

  const handleOrderSelect = (orderId: string) => {
    if (orderId === "none") {
      setFormData({ ...formData, orderId: "" });
      return;
    }
    const order = orders.find((o) => o.id === orderId);
    if (order) {
      setFormData({
        ...formData,
        orderId,
        recipientEmail: order.contactEmail,
        recipientName: order.contactName,
      });
    }
  };

  const handleCustomerSelect = (customer: Customer) => {
    setFormData({
      ...formData,
      recipientEmail: customer.email,
      recipientName: customer.name || "",
    });
    setIsCustomerOpen(false);
  };

  const handleTemplateSelect = (templateId: string) => {
    if (templateId === "none") {
      setFormData({ ...formData, emailType: "custom", subject: "", body: "" });
      return;
    }
    const template = templates.find((t) => t.id === templateId);
    if (template) {
      setFormData({
        ...formData,
        emailType: template.type,
        subject: template.subject,
        body: template.body,
      });
    }
  };

  const composeForOrder = (order: WholesaleOrder) => {
    setFormData({
      orderId: order.id,
      recipientEmail: order.contactEmail,
      recipientName: order.contactName,
      emailType: "custom",
      subject: `Re: Order ${order.orderNumber}`,
      body: "",
    });
    setIsComposeOpen(true);
  };

  useEffect(() => {
    if (templates.length === 0 && templatesData?.success) {
      seedTemplates.mutate();
    }
  }, [templatesData]);

  useEffect(() => {
    if (conversations.length > 0 && !selectedOrderId) {
      setSelectedOrderId(conversations[0].orderId);
    }
  }, [conversations, selectedOrderId]);

  return (
    <div className="flex h-[calc(100vh-4rem)]">
      <div className="w-80 border-r bg-card flex flex-col">
        <div className="p-4 border-b flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            <h2 className="font-semibold">Messages</h2>
          </div>
          <Button size="sm" onClick={() => setIsComposeOpen(true)} data-testid="button-compose-email">
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <Tabs defaultValue="latest" className="flex-1 flex flex-col">
          <div className="px-4 pt-2">
            <TabsList className="w-full">
              <TabsTrigger value="latest" className="flex-1">Latest</TabsTrigger>
              <TabsTrigger value="unread" className="flex-1">Unread</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="latest" className="flex-1 m-0">
            <ScrollArea className="h-full">
              {emailsLoading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Mail className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No conversations yet</p>
                </div>
              ) : (
                <div className="divide-y">
                  {conversations.map((conv) => (
                    <button
                      key={conv.orderId}
                      onClick={() => setSelectedOrderId(conv.orderId)}
                      className={`w-full p-4 text-left hover-elevate transition-colors ${
                        selectedOrderId === conv.orderId ? "bg-accent" : ""
                      }`}
                      data-testid={`conversation-${conv.orderId}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium truncate">{conv.customerName}</p>
                            {conv.unreadCount > 0 && (
                              <Badge variant="default" className="h-5 px-1.5 text-xs">
                                {conv.unreadCount}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground truncate">
                            Order #{conv.orderNumber}
                          </p>
                          <p className="text-sm text-muted-foreground truncate mt-1">
                            {conv.latestActivity}
                          </p>
                        </div>
                        <div className="text-xs text-muted-foreground whitespace-nowrap">
                          {format(conv.latestActivityTime, "MMM d")}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="unread" className="flex-1 m-0">
            <div className="p-8 text-center text-muted-foreground">
              <CheckCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">All caught up!</p>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <div className="flex-1 flex flex-col">
        {selectedConversation && selectedOrder ? (
          <>
            <div className="p-4 border-b bg-card flex items-center justify-between gap-4 flex-wrap">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-lg">Order #{selectedOrder.orderNumber}</h3>
                  <Badge variant="outline">{selectedOrder.status.replace(/_/g, " ")}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {selectedOrder.contactName} &lt;{selectedOrder.contactEmail}&gt;
                </p>
              </div>
              <Button onClick={() => composeForOrder(selectedOrder)} data-testid="button-reply">
                <Send className="h-4 w-4 mr-2" />
                Send Message
              </Button>
            </div>

            <ScrollArea className="flex-1 p-4">
              <div className="max-w-3xl mx-auto">
                <h4 className="font-medium mb-4 flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  History
                </h4>

                <div className="space-y-4">
                  {activities.length === 0 && selectedConversation.emails.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>No activity recorded yet</p>
                      <Button
                        variant="outline"
                        className="mt-4"
                        onClick={() => composeForOrder(selectedOrder)}
                      >
                        Send First Message
                      </Button>
                    </div>
                  ) : (
                    <>
                      {/* Show activities from order history - emails are now logged as activities */}
                      {activities.map((item: any, index) => {
                        const activityType = item.activityType || 'status_change';
                        const isEmailActivity = activityType === 'email_sent' || activityType === 'email_received';
                        const Icon = activityIcons[activityType] || Clock;
                        const colorClass = activityColors[activityType] || 'text-slate-500';

                        // For email activities, find the corresponding email log if emailId is present
                        const linkedEmail = item.emailId 
                          ? selectedConversation.emails.find((e: any) => e.id === item.emailId)
                          : null;

                        return (
                          <div key={item.id || index} className="flex gap-3" data-testid={`activity-${item.id}`}>
                            <div className={`mt-0.5 ${colorClass}`}>
                              <Icon className="h-5 w-5" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-start justify-between gap-2 flex-wrap">
                                <div className="flex-1">
                                  <p className="font-medium">
                                    {item.note || `Status: ${item.status?.replace(/_/g, ' ')}`}
                                  </p>
                                  {isEmailActivity && linkedEmail && (
                                    <>
                                      <p className="text-sm text-muted-foreground">
                                        Subject: {linkedEmail.subject}
                                      </p>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="p-0 h-auto text-primary hover:bg-transparent hover:underline"
                                        onClick={() => setViewingEmail(linkedEmail)}
                                        data-testid={`button-view-email-${linkedEmail.id}`}
                                      >
                                        <Eye className="h-3 w-3 mr-1" />
                                        View Email
                                      </Button>
                                    </>
                                  )}
                                  {item.actorName && (
                                    <p className="text-sm text-muted-foreground">
                                      by {item.actorName}
                                    </p>
                                  )}
                                </div>
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {item.createdAt 
                                    ? format(new Date(item.createdAt), "MMM d, yyyy 'at' h:mm a")
                                    : 'N/A'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {/* Show emails that don't have matching activity entries */}
                      {selectedConversation.emails
                        .filter((email: any) => !activities.some((a: any) => a.emailId === email.id))
                        .map((email: any, index: number) => (
                          <div key={`email-${email.id}`} className="flex gap-3" data-testid={`email-activity-${email.id}`}>
                            <div className="mt-0.5 text-green-500">
                              <Mail className="h-5 w-5" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-start justify-between gap-2 flex-wrap">
                                <div className="flex-1">
                                  <p className="font-medium">
                                    {email.emailType === 'custom' 
                                      ? 'Email sent to customer' 
                                      : `${email.emailType?.replace(/_/g, ' ') || 'Email'} sent`}
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    Subject: {email.subject}
                                  </p>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="p-0 h-auto text-primary hover:bg-transparent hover:underline"
                                    onClick={() => setViewingEmail(email)}
                                    data-testid={`button-view-email-${email.id}`}
                                  >
                                    <Eye className="h-3 w-3 mr-1" />
                                    View Email
                                  </Button>
                                </div>
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {email.createdAt 
                                    ? format(new Date(email.createdAt), "MMM d, yyyy 'at' h:mm a")
                                    : 'N/A'}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                    </>
                  )}
                </div>
              </div>
            </ScrollArea>

            <div className="p-4 border-t bg-card">
              <div className="max-w-3xl mx-auto flex gap-2">
                <Input
                  placeholder={`Reply to ${selectedOrder.contactName}...`}
                  className="flex-1"
                  onFocus={() => composeForOrder(selectedOrder)}
                  data-testid="input-quick-reply"
                />
                <Button onClick={() => composeForOrder(selectedOrder)}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Select a conversation to view</p>
            </div>
          </div>
        )}
      </div>

      <Dialog open={viewingEmail !== null} onOpenChange={() => setViewingEmail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Email Details</DialogTitle>
          </DialogHeader>
          {viewingEmail && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">To:</p>
                  <p className="font-medium">{viewingEmail.recipientName} &lt;{viewingEmail.recipientEmail}&gt;</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Sent:</p>
                  <p className="font-medium">
                    {viewingEmail.createdAt 
                      ? format(new Date(viewingEmail.createdAt), "MMM d, yyyy 'at' h:mm a")
                      : 'N/A'}
                  </p>
                </div>
              </div>
              <Separator />
              <div>
                <p className="font-semibold mb-2">{viewingEmail.subject}</p>
                <div className="bg-muted rounded-lg p-4 text-sm whitespace-pre-wrap max-h-64 overflow-auto">
                  {viewingEmail.body}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={statusColors[viewingEmail.status] || ""}>
                  {viewingEmail.status}
                </Badge>
                <Badge variant="outline">{viewingEmail.emailType.replace(/_/g, " ")}</Badge>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={isComposeOpen} onOpenChange={setIsComposeOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Compose Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="order">Link to Order (Optional)</Label>
                <Select value={formData.orderId || "none"} onValueChange={handleOrderSelect}>
                  <SelectTrigger data-testid="select-order">
                    <SelectValue placeholder="Select an order" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No order</SelectItem>
                    {orders.map((order) => (
                      <SelectItem key={order.id} value={order.id}>
                        {order.nickname ? `${order.nickname} (${order.orderNumber})` : `${order.orderNumber} - ${order.contactName}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Use Template</Label>
                <Select onValueChange={handleTemplateSelect}>
                  <SelectTrigger data-testid="select-template">
                    <SelectValue placeholder="Select a template" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No template (custom)</SelectItem>
                    {templates.map((template) => (
                      <SelectItem key={template.id} value={template.id}>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          {template.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Recipient</Label>
              <Popover open={isCustomerOpen} onOpenChange={setIsCustomerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-start font-normal"
                    data-testid="button-customer-search"
                  >
                    <Users className="h-4 w-4 mr-2 shrink-0" />
                    {formData.recipientEmail 
                      ? `${formData.recipientName || "Customer"} <${formData.recipientEmail}>`
                      : "Search customers or enter email..."
                    }
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[400px] p-0" align="start">
                  <Command>
                    <CommandInput 
                      placeholder="Type name or email..."
                      value={customerSearch}
                      onValueChange={setCustomerSearch}
                      data-testid="input-customer-search"
                    />
                    <CommandList>
                      <CommandEmpty>
                        <div className="p-2 text-sm text-muted-foreground">
                          No customers found. Enter email manually below.
                        </div>
                      </CommandEmpty>
                      <CommandGroup heading="Recent Customers">
                        {customers.map((customer) => (
                          <CommandItem
                            key={customer.id}
                            value={`${customer.email} ${customer.name || ""}`}
                            onSelect={() => handleCustomerSelect(customer)}
                            className="cursor-pointer"
                            data-testid={`item-customer-${customer.id}`}
                          >
                            <div className="flex flex-col">
                              <span className="font-medium">{customer.name || customer.email}</span>
                              <span className="text-sm text-muted-foreground">{customer.email}</span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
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
                rows={10}
                className="font-mono text-sm"
                data-testid="input-body"
              />
              <p className="text-xs text-muted-foreground">
                Use placeholders like {"{{name}}"}, {"{{orderNumber}}"}, {"{{totalPrice}}"} to personalize
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsComposeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => sendEmail.mutate(formData)}
              disabled={!formData.recipientEmail || !formData.subject || sendEmail.isPending}
              data-testid="button-send-email"
            >
              {sendEmail.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              {sendEmail.isPending ? "Sending..." : "Send Email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
