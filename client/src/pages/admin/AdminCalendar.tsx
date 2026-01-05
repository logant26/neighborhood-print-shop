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
  startOfWeek,
  endOfWeek,
} from "date-fns";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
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
import type { CalendarEvent } from "@shared/schema";

interface EventsResponse {
  success: boolean;
  events: CalendarEvent[];
}

const eventTypeColors: Record<string, string> = {
  production: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  deadline: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  delivery: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  other: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
};

const eventTypes = ["production", "deadline", "delivery", "other"] as const;

function EventBadge({ event, onClick }: { event: CalendarEvent; onClick: () => void }) {
  return (
    <Badge
      variant="secondary"
      className={`${eventTypeColors[event.eventType] || eventTypeColors.other} cursor-pointer truncate max-w-full`}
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

export default function AdminCalendar() {
  const { toast } = useToast();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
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

  const { data, isLoading } = useQuery<EventsResponse>({
    queryKey: ["/api/admin/calendar"],
  });

  const events = data?.events || [];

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
      toast({ title: "Event Created", description: "Calendar event has been added." });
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
      toast({ title: "Event Updated", description: "Calendar event has been updated." });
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
      toast({ title: "Event Deleted", description: "Calendar event has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete event.", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      eventType: "production",
      startDate: "",
    });
  };

  const handleAddEvent = (date: Date) => {
    setSelectedDate(date);
    setFormData({
      ...formData,
      startDate: format(date, "yyyy-MM-dd"),
    });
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

  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getEventsForDay = (day: Date) => {
    return events.filter((event) => isSameDay(new Date(event.startDate), day));
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <CalendarIcon className="h-6 w-6" />
          <h2 className="text-2xl font-semibold">Production Calendar</h2>
        </div>
        <Button onClick={() => handleAddEvent(new Date())} data-testid="button-add-event">
          <Plus className="h-4 w-4 mr-2" />
          Add Event
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle data-testid="text-current-month">
            {format(currentDate, "MMMM yyyy")}
          </CardTitle>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentDate(subMonths(currentDate, 1))}
              data-testid="button-prev-month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentDate(addMonths(currentDate, 1))}
              data-testid="button-next-month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-px bg-border rounded-md overflow-hidden">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div
                key={day}
                className="bg-muted p-2 text-center text-sm font-medium text-muted-foreground"
              >
                {day}
              </div>
            ))}
            {calendarDays.map((day) => {
              const dayEvents = getEventsForDay(day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isToday = isSameDay(day, new Date());

              return (
                <div
                  key={day.toISOString()}
                  className={`bg-background min-h-24 p-2 cursor-pointer hover-elevate ${
                    !isCurrentMonth ? "opacity-40" : ""
                  }`}
                  onClick={() => handleAddEvent(day)}
                  data-testid={`cell-day-${format(day, "yyyy-MM-dd")}`}
                >
                  <div
                    className={`text-sm font-medium mb-1 ${
                      isToday
                        ? "h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center"
                        : ""
                    }`}
                  >
                    {format(day, "d")}
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((event) => (
                      <EventBadge
                        key={event.id}
                        event={event}
                        onClick={() => handleEditEvent(event)}
                      />
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="text-xs text-muted-foreground">
                        +{dayEvents.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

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
                placeholder="Event title"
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
                placeholder="Event description (optional)"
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
                onClick={() =>
                  selectedEvent && updateEvent.mutate({ id: selectedEvent.id, data: formData })
                }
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
