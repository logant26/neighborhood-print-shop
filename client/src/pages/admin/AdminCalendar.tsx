import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  addDays,
  subDays,
  startOfWeek,
  endOfWeek,
  parseISO,
} from "date-fns";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Trash2, Package, GripVertical, Loader2, X, User, Shirt, Hash } from "lucide-react";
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
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { CalendarEvent, WholesaleOrder, Proof, ProofItem } from "@shared/schema";

interface EventsResponse {
  success: boolean;
  events: CalendarEvent[];
}

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

interface ProofsResponse {
  success: boolean;
  proofs: (Proof & { items?: ProofItem[] })[];
}

const eventTypeColors: Record<string, string> = {
  production: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  deadline: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  delivery: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  other: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
};

const orderStatusColors: Record<string, string> = {
  quote: "bg-gray-100 border-gray-300 text-gray-700",
  pending_payment: "bg-yellow-100 border-yellow-300 text-yellow-800",
  paid: "bg-blue-100 border-blue-300 text-blue-800",
  pending_proof: "bg-purple-100 border-purple-300 text-purple-800",
  proof_sent: "bg-indigo-100 border-indigo-300 text-indigo-800",
  proof_approved: "bg-cyan-100 border-cyan-300 text-cyan-800",
  in_production: "bg-orange-100 border-orange-300 text-orange-800",
  shipped: "bg-emerald-100 border-emerald-300 text-emerald-800",
  delivered: "bg-green-100 border-green-300 text-green-800",
  cancelled: "bg-red-100 border-red-300 text-red-800",
};

const eventTypes = ["production", "deadline", "delivery", "other"] as const;

function EventBadge({ event, onClick }: { event: CalendarEvent; onClick: () => void }) {
  return (
    <Badge
      variant="secondary"
      className={`${eventTypeColors[event.eventType] || eventTypeColors.other} cursor-pointer truncate max-w-full text-xs`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      data-testid={`badge-event-${event.id}`}
    >
      {event.title}
    </Badge>
  );
}

function OrderPreviewDialog({ order, open, onClose }: { order: WholesaleOrder | null; open: boolean; onClose: () => void }) {
  const { data: proofsData, isLoading: proofsLoading } = useQuery<ProofsResponse>({
    queryKey: [`/api/proofs/order/${order?.id}`],
    enabled: !!order?.id && open,
  });

  if (!order) return null;

  const sizeBreakdown = order.sizeBreakdown as Record<string, number> | null;
  const proofs = proofsData?.proofs || [];
  const mockupImages: { name: string; url: string }[] = [];
  proofs.forEach(proof => {
    if (proof.items) {
      proof.items.forEach(item => {
        mockupImages.push({ name: item.name, url: item.imageUrl });
      });
    }
  });

  const displayColor = (() => {
    if (!order.garmentColor || order.garmentColor === 'To be discussed' || order.garmentColor === '') {
      const colorMatch = order.garmentStyle?.match(/\s-\s+(.+?)$/i);
      if (colorMatch) return colorMatch[1].trim();
    }
    return order.garmentColor;
  })();

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {order.nickname || order.orderNumber}
            {order.nickname && (
              <span className="text-sm font-normal text-muted-foreground">({order.orderNumber})</span>
            )}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Badge className={orderStatusColors[order.status] || "bg-gray-100"}>
              {order.status.replace(/_/g, " ")}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="text-muted-foreground text-xs">Customer</div>
                <div className="font-medium">{order.contactName}</div>
                {order.organizationName && (
                  <div className="text-xs text-muted-foreground">{order.organizationName}</div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="text-muted-foreground text-xs">Quantity</div>
                <div className="font-medium">{order.quantity} pcs</div>
              </div>
            </div>
          </div>

          {(order.estimatedDelivery || order.scheduledProductionDate) && (
            <div className="grid grid-cols-2 gap-3 text-sm">
              {order.estimatedDelivery && (
                <div>
                  <div className="text-muted-foreground text-xs">Customer Due</div>
                  <div className="font-medium">{format(new Date(order.estimatedDelivery), "MMM d, yyyy")}</div>
                </div>
              )}
              {order.scheduledProductionDate && (
                <div>
                  <div className="text-muted-foreground text-xs">Production Due</div>
                  <div className="font-medium">{format(new Date(order.scheduledProductionDate), "MMM d, yyyy")}</div>
                </div>
              )}
            </div>
          )}

          <div className="border-t pt-3">
            <div className="flex items-center gap-2 mb-2">
              <Shirt className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-sm">Garment</span>
            </div>
            <div className="text-sm bg-muted/50 rounded-md p-2">
              <div>{order.garmentStyle}</div>
              <div className="text-muted-foreground">Color: {displayColor}</div>
            </div>
          </div>

          {sizeBreakdown && Object.keys(sizeBreakdown).length > 0 && (
            <div className="border-t pt-3">
              <div className="font-medium text-sm mb-2">Sizes & Quantities</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(sizeBreakdown)
                  .filter(([, qty]) => qty > 0)
                  .map(([size, qty]) => (
                    <div key={size} className="bg-muted/50 rounded-md px-3 py-1 text-sm">
                      <span className="font-medium">{size}</span>
                      <span className="text-muted-foreground ml-1">x{qty}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {proofsLoading && (
            <div className="border-t pt-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading mockups...
              </div>
            </div>
          )}

          {!proofsLoading && mockupImages.length > 0 && (
            <div className="border-t pt-3">
              <div className="font-medium text-sm mb-2">Mockups</div>
              <div className="grid grid-cols-2 gap-2">
                {mockupImages.map((img, i) => (
                  <div key={i} className="rounded-md border overflow-hidden bg-white">
                    <img
                      src={img.url}
                      alt={img.name}
                      className="w-full h-40 object-contain p-1"
                    />
                    <div className="text-xs text-center p-1 bg-muted text-muted-foreground truncate">{img.name}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {order.notes && !order.notes.startsWith('{') && !order.notes.startsWith('[') && (
            <div className="border-t pt-3">
              <div className="font-medium text-sm mb-1">Notes</div>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{order.notes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type ViewMode = "month" | "week" | "day";

export default function AdminCalendar() {
  const { toast } = useToast();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [previewOrder, setPreviewOrder] = useState<WholesaleOrder | null>(null);
  const [draggedOrder, setDraggedOrder] = useState<WholesaleOrder | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    eventType: "production" as string,
    startDate: "",
  });

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const weekStart = startOfWeek(currentDate);
  const weekEnd = endOfWeek(currentDate);
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

  const navigateBack = () => {
    if (viewMode === "month") setCurrentDate(subMonths(currentDate, 1));
    else if (viewMode === "week") setCurrentDate(subWeeks(currentDate, 1));
    else setCurrentDate(subDays(currentDate, 1));
  };

  const navigateForward = () => {
    if (viewMode === "month") setCurrentDate(addMonths(currentDate, 1));
    else if (viewMode === "week") setCurrentDate(addWeeks(currentDate, 1));
    else setCurrentDate(addDays(currentDate, 1));
  };

  const getHeaderLabel = () => {
    if (viewMode === "month") return format(currentDate, "MMMM yyyy");
    if (viewMode === "week") return `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d, yyyy")}`;
    return format(currentDate, "EEEE, MMMM d, yyyy");
  };

  const { data: eventsData, isLoading: loadingEvents } = useQuery<EventsResponse>({
    queryKey: ["/api/admin/calendar"],
  });

  const { data: ordersData, isLoading: loadingOrders } = useQuery<OrdersResponse>({
    queryKey: ["/api/admin/orders"],
  });

  const events = eventsData?.events || [];
  const orders = ordersData?.orders || [];

  const scheduledOrders = orders.filter(o => o.scheduledProductionDate);
  const unscheduledOrders = orders.filter(o => 
    !o.scheduledProductionDate && 
    o.status !== "quote" && 
    o.status !== "cancelled" && 
    o.status !== "delivered"
  );

  const updateScheduleMutation = useMutation({
    mutationFn: async ({ orderId, date }: { orderId: string; date: string | null }) => {
      const response = await apiRequest("PATCH", `/api/admin/orders/${orderId}/schedule`, { date });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({ title: "Production date updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update", description: error.message, variant: "destructive" });
    },
  });

  const createEvent = useMutation({
    mutationFn: async (eventData: typeof formData) => {
      const res = await apiRequest("POST", "/api/admin/calendar", {
        title: eventData.title,
        description: eventData.description,
        eventType: eventData.eventType,
        startDate: new Date(eventData.startDate).toISOString(),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/calendar"] });
      setIsAddDialogOpen(false);
      resetForm();
      toast({ title: "Event Created" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create event.", variant: "destructive" });
    },
  });

  const updateEvent = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const res = await apiRequest("PATCH", `/api/admin/calendar/${id}`, {
        title: data.title,
        description: data.description,
        eventType: data.eventType,
        startDate: new Date(data.startDate).toISOString(),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/calendar"] });
      setIsEditDialogOpen(false);
      setSelectedEvent(null);
      resetForm();
      toast({ title: "Event Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update event.", variant: "destructive" });
    },
  });

  const deleteEvent = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/admin/calendar/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/calendar"] });
      setIsEditDialogOpen(false);
      setSelectedEvent(null);
      toast({ title: "Event Deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete event.", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({ title: "", description: "", eventType: "production", startDate: "" });
  };

  const handleAddEvent = (date: Date) => {
    setSelectedDate(date);
    setFormData({ ...formData, startDate: format(date, "yyyy-MM-dd") });
    setIsAddDialogOpen(true);
  };

  const handleEditEvent = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setFormData({
      title: event.title,
      description: event.description || "",
      eventType: event.eventType,
      startDate: format(new Date(event.startDate), "yyyy-MM-dd"),
    });
    setIsEditDialogOpen(true);
  };

  const getEventsForDay = (day: Date) => {
    return events.filter((event) => isSameDay(new Date(event.startDate), day));
  };

  const getOrdersForDay = (day: Date) => {
    return scheduledOrders.filter(order => {
      if (!order.scheduledProductionDate) return false;
      const dateStr = typeof order.scheduledProductionDate === "string"
        ? order.scheduledProductionDate
        : order.scheduledProductionDate.toISOString();
      const dateOnly = dateStr.substring(0, 10);
      return dateOnly === format(day, "yyyy-MM-dd");
    });
  };

  const getOrderDisplayName = (order: WholesaleOrder) => {
    return order.nickname || order.orderNumber;
  };

  const handleDragStart = (e: React.DragEvent, order: WholesaleOrder) => {
    setDraggedOrder(order);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", order.id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, day: Date) => {
    e.preventDefault();
    e.stopPropagation();
    if (draggedOrder) {
      updateScheduleMutation.mutate({
        orderId: draggedOrder.id,
        date: format(day, "yyyy-MM-dd"),
      });
    }
    setDraggedOrder(null);
  };

  const handleDropUnschedule = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedOrder) {
      updateScheduleMutation.mutate({
        orderId: draggedOrder.id,
        date: null,
      });
    }
    setDraggedOrder(null);
  };

  const handleDragEnd = () => {
    setDraggedOrder(null);
  };

  const handleOrderClick = (e: React.MouseEvent, order: WholesaleOrder) => {
    e.stopPropagation();
    e.preventDefault();
    setPreviewOrder(order);
  };

  const renderOrderChip = (order: WholesaleOrder, compact = false) => (
    <div
      key={order.id}
      draggable
      onDragStart={(e) => handleDragStart(e, order)}
      onDragEnd={handleDragEnd}
      onClick={(e) => handleOrderClick(e, order)}
      className={`text-xs p-1 rounded border cursor-grab active:cursor-grabbing ${
        orderStatusColors[order.status] || "bg-gray-100 border-gray-300"
      }`}
      data-testid={`calendar-order-${order.id}`}
    >
      <div className="flex items-center gap-1">
        <GripVertical className="h-3 w-3 flex-shrink-0 opacity-50" />
        <span className="truncate font-medium">{getOrderDisplayName(order)}</span>
      </div>
      {!compact && (
        <div className="text-[10px] opacity-75 truncate ml-4">
          {order.contactName} - {order.quantity} pcs
        </div>
      )}
    </div>
  );

  const renderMonthView = () => (
    <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
      {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day, i) => (
        <div key={day} className="text-center text-[10px] sm:text-sm font-medium text-muted-foreground py-1 sm:py-2">
          <span className="sm:hidden">{day}</span>
          <span className="hidden sm:inline">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][i]}</span>
        </div>
      ))}
      {calendarDays.map((day) => {
        const dayEvents = getEventsForDay(day);
        const dayOrders = getOrdersForDay(day);
        const isCurrentMonth = isSameMonth(day, currentDate);
        const isToday = isSameDay(day, new Date());

        return (
          <div
            key={day.toISOString()}
            className={`min-h-28 p-1 border rounded-md transition-colors ${
              isCurrentMonth ? "bg-background" : "bg-muted/30"
            } ${isToday ? "ring-2 ring-primary" : ""} ${
              draggedOrder ? "hover:bg-primary/10 border-dashed" : ""
            }`}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, day)}
            data-testid={`cell-day-${format(day, "yyyy-MM-dd")}`}
          >
            <div className={`text-sm font-medium mb-1 ${
              isToday ? "h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center" : ""
            } ${!isCurrentMonth ? "text-muted-foreground" : ""}`}>
              {format(day, "d")}
            </div>
            <div className="space-y-1">
              {dayOrders.slice(0, 2).map((order) => renderOrderChip(order, true))}
              {dayEvents.slice(0, 2).map((event) => (
                <EventBadge key={event.id} event={event} onClick={() => handleEditEvent(event)} />
              ))}
              {(dayOrders.length + dayEvents.length) > 4 && (
                <span className="text-xs text-muted-foreground">
                  +{dayOrders.length + dayEvents.length - 4} more
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderWeekView = () => (
    <div className="grid grid-cols-7 gap-1">
      {weekDays.map((day) => {
        const dayEvents = getEventsForDay(day);
        const dayOrders = getOrdersForDay(day);
        const isToday = isSameDay(day, new Date());

        return (
          <div
            key={day.toISOString()}
            className={`min-h-[400px] p-2 border rounded-md bg-background transition-colors ${
              isToday ? "ring-2 ring-primary" : ""
            } ${draggedOrder ? "hover:bg-primary/10 border-dashed" : ""}`}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, day)}
            data-testid={`cell-day-${format(day, "yyyy-MM-dd")}`}
          >
            <div className="text-center mb-2">
              <div className="text-xs text-muted-foreground">{format(day, "EEE")}</div>
              <div className={`text-lg font-semibold ${
                isToday ? "h-8 w-8 mx-auto rounded-full bg-primary text-primary-foreground flex items-center justify-center" : ""
              }`}>
                {format(day, "d")}
              </div>
            </div>
            <div className="space-y-1">
              {dayOrders.map((order) => renderOrderChip(order))}
              {dayEvents.map((event) => (
                <EventBadge key={event.id} event={event} onClick={() => handleEditEvent(event)} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderDayView = () => {
    const dayOrders = getOrdersForDay(currentDate);
    const dayEvents = getEventsForDay(currentDate);
    const hours = Array.from({ length: 12 }, (_, i) => i + 7);

    return (
      <div className="space-y-0">
        <div
          className={`p-4 border rounded-md mb-4 ${
            draggedOrder ? "hover:bg-primary/10 ring-2 ring-dashed ring-primary/30" : ""
          }`}
          onDragOver={handleDragOver}
          onDrop={(e) => handleDrop(e, currentDate)}
          data-testid={`cell-day-${format(currentDate, "yyyy-MM-dd")}`}
        >
          <div className="font-medium text-sm mb-3">Scheduled Orders</div>
          {dayOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No orders scheduled for this day. Drag orders here to schedule them.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {dayOrders.map((order) => renderOrderChip(order))}
            </div>
          )}
        </div>

        {dayEvents.length > 0 && (
          <div className="p-4 border rounded-md mb-4">
            <div className="font-medium text-sm mb-3">Events</div>
            <div className="space-y-2">
              {dayEvents.map((event) => (
                <div
                  key={event.id}
                  onClick={() => handleEditEvent(event)}
                  className={`p-2 rounded border cursor-pointer ${eventTypeColors[event.eventType] || eventTypeColors.other}`}
                >
                  <div className="font-medium text-sm">{event.title}</div>
                  {event.description && (
                    <div className="text-xs mt-1 opacity-75">{event.description}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border rounded-md overflow-hidden">
          <div className="font-medium text-sm p-3 border-b bg-muted/30">Timeline</div>
          {hours.map((hour) => (
            <div key={hour} className="flex border-b last:border-b-0">
              <div className="w-16 sm:w-20 py-3 px-2 text-xs text-muted-foreground border-r text-right shrink-0">
                {format(new Date(2000, 0, 1, hour), "h a")}
              </div>
              <div className="flex-1 py-3 px-2 min-h-[44px] hover:bg-muted/20" />
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="flex items-center gap-3">
          <CalendarIcon className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-lg sm:text-2xl font-semibold truncate">Production Calendar</h2>
            <p className="text-xs sm:text-sm text-muted-foreground hidden sm:block">Drag orders to schedule production dates</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex border rounded-md overflow-hidden" data-testid="view-mode-toggle">
            {(["month", "week", "day"] as ViewMode[]).map((mode) => (
              <Button
                key={mode}
                variant={viewMode === mode ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode(mode)}
                className="rounded-none capitalize"
                data-testid={`button-view-${mode}`}
              >
                {mode}
              </Button>
            ))}
          </div>
          <Button onClick={() => handleAddEvent(new Date())} data-testid="button-add-event" size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Add Event
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="lg:col-span-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
              <div className="flex items-center gap-2">
                <CardTitle data-testid="text-current-period" className="text-base sm:text-lg">
                  {getHeaderLabel()}
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentDate(new Date())}
                  className="text-xs"
                  data-testid="button-today"
                >
                  Today
                </Button>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={navigateBack}
                  data-testid="button-prev"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={navigateForward}
                  data-testid="button-next"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {viewMode === "month" && renderMonthView()}
              {viewMode === "week" && renderWeekView()}
              {viewMode === "day" && renderDayView()}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card
            onDragOver={handleDragOver}
            onDrop={handleDropUnschedule}
            className={draggedOrder ? "ring-2 ring-dashed ring-muted-foreground" : ""}
          >
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-4 w-4" />
                Unscheduled Orders
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingOrders ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : unscheduledOrders.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  All orders scheduled
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {unscheduledOrders.map(order => (
                    <div
                      key={order.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, order)}
                      onDragEnd={handleDragEnd}
                      onClick={(e) => handleOrderClick(e, order)}
                      className={`p-2 rounded border cursor-grab active:cursor-grabbing ${
                        orderStatusColors[order.status] || "bg-gray-100 border-gray-300"
                      }`}
                      data-testid={`unscheduled-order-${order.id}`}
                    >
                      <div className="flex items-center gap-2">
                        <GripVertical className="h-4 w-4 flex-shrink-0 opacity-50" />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">{getOrderDisplayName(order)}</div>
                          <div className="text-xs opacity-75 truncate">
                            {order.contactName} - {order.quantity} pcs
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Status Legend</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1 text-xs">
                {["paid", "pending_proof", "proof_approved", "in_production", "shipped"].map((status) => (
                  <div key={status} className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded border ${orderStatusColors[status]}`} />
                    <span className="capitalize">{status.replace(/_/g, " ")}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <OrderPreviewDialog
        order={previewOrder}
        open={!!previewOrder}
        onClose={() => setPreviewOrder(null)}
      />

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Event title"
                data-testid="input-event-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="eventType">Type</Label>
              <Select
                value={formData.eventType}
                onValueChange={(value) => setFormData({ ...formData, eventType: value })}
              >
                <SelectTrigger data-testid="select-event-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {eventTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="startDate">Date</Label>
              <Input
                id="startDate"
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                data-testid="input-event-date"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Event description (optional)"
                data-testid="input-event-description"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createEvent.mutate(formData)}
              disabled={!formData.title || !formData.startDate || createEvent.isPending}
              data-testid="button-save-event"
            >
              {createEvent.isPending ? "Creating..." : "Create Event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                data-testid="input-edit-event-title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-eventType">Type</Label>
              <Select
                value={formData.eventType}
                onValueChange={(value) => setFormData({ ...formData, eventType: value })}
              >
                <SelectTrigger data-testid="select-edit-event-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {eventTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-startDate">Date</Label>
              <Input
                id="edit-startDate"
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                data-testid="input-edit-event-date"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                data-testid="input-edit-event-description"
              />
            </div>
          </div>
          <DialogFooter className="flex gap-2 justify-between">
            <Button
              variant="destructive"
              onClick={() => selectedEvent && deleteEvent.mutate(selectedEvent.id)}
              disabled={deleteEvent.isPending}
              data-testid="button-delete-event"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => selectedEvent && updateEvent.mutate({ id: selectedEvent.id, data: formData })}
                disabled={!formData.title || !formData.startDate || updateEvent.isPending}
                data-testid="button-update-event"
              >
                {updateEvent.isPending ? "Updating..." : "Update Event"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
