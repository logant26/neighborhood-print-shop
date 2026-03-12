import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation, Route, Switch } from "wouter";
import {
  LayoutDashboard,
  Package,
  Image,
  Calendar,
  Mail,
  BarChart3,
  ShoppingBag,
  Store,
  ShoppingCart,
  DollarSign,
  Tag,
  UserCheck,
  UserPlus,
  Users,
  KanbanSquare,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import AdminDashboard from "./AdminDashboard";
import AdminOrders from "./AdminOrders";
import AdminArtwork from "./AdminArtwork";
import AdminCalendar from "./AdminCalendar";
import AdminMessages from "./AdminMessages";
import AdminAnalytics from "./AdminAnalytics";
import AdminCatalog from "./AdminCatalog";
import AdminRetailProducts from "./AdminRetailProducts";
import AdminPricing from "./AdminPricing";
import AdminCoupons from "./AdminCoupons";
import AdminCustomerPricing from "./AdminCustomerPricing";
import AdminCustomers from "./AdminCustomers";
import AdminLeads from "./AdminLeads";
import AdminCustomStores from "./AdminCustomStores";
import CreateQuote from "./CreateQuote";
import MockupEditor from "./MockupEditor";

interface AdminUser {
  id: string;
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  isAdmin: boolean;
}

interface AdminStatusResponse {
  success: boolean;
  isAdmin: boolean;
  isAuthenticated: boolean;
  user?: AdminUser;
}

const navSections = [
  {
    label: "Sales",
    items: [
      { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
      { title: "Leads", url: "/admin/leads", icon: UserPlus },
      { title: "Quotes", url: "/admin/orders", icon: KanbanSquare },
      { title: "Customers", url: "/admin/customers", icon: Users },
      { title: "Coupons", url: "/admin/coupons", icon: Tag },
    ],
  },
  {
    label: "Production",
    items: [
      { title: "Pipeline", url: "/admin/orders", icon: Package },
      { title: "Calendar", url: "/admin/calendar", icon: Calendar },
      { title: "Artwork", url: "/admin/artwork", icon: Image },
      { title: "Catalog", url: "/admin/catalog", icon: ShoppingBag },
    ],
  },
  {
    label: "Store & Settings",
    items: [
      { title: "Retail Shop", url: "/admin/retail", icon: Store },
      { title: "Custom Stores", url: "/admin/stores", icon: ShoppingCart },
      { title: "Pricing", url: "/admin/pricing", icon: DollarSign },
      { title: "Analytics", url: "/admin/analytics", icon: BarChart3 },
    ],
  },
];

function AdminSidebar({ user }: { user?: AdminUser }) {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground font-semibold text-sm">
            NPS
          </div>
          <span className="font-semibold text-sidebar-foreground">Admin</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {navSections.map((section) => (
          <SidebarGroup key={section.label}>
            <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  const isActive = location === item.url ||
                    (item.url !== "/admin" && location.startsWith(item.url));
                  return (
                    <SidebarMenuItem key={`${section.label}-${item.title}`}>
                      <SidebarMenuButton asChild isActive={isActive}>
                        <Link href={item.url} data-testid={`link-admin-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t p-4">
        {user ? (
          <div className="flex items-center gap-3">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="text-xs">
                {user.firstName?.[0] || user.username?.[0]?.toUpperCase() || "A"}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-medium text-sidebar-foreground truncate" data-testid="text-admin-username">
                {user.firstName || user.username}
              </span>
              <span className="text-xs text-muted-foreground truncate">
                Administrator
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="flex flex-col gap-1">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

function BecomeAdminScreen({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { toast } = useToast();
  
  const becomeAdminMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/make-admin");
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "You are now an admin!" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/status"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-foreground">Access Denied</h1>
          <p className="mt-2 text-muted-foreground">Please log in to access the admin dashboard.</p>
          <a href="/auth" className="mt-4 inline-block" data-testid="link-login">
            <Button>Sign In</Button>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen items-center justify-center">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-semibold text-foreground">Admin Setup</h1>
        <p className="mt-2 text-muted-foreground">
          You are logged in but don't have admin access yet. Click below to become the first administrator.
        </p>
        <Button 
          onClick={() => becomeAdminMutation.mutate()}
          disabled={becomeAdminMutation.isPending}
          className="mt-4"
          data-testid="button-become-admin"
        >
          {becomeAdminMutation.isPending ? "Setting up..." : "Become Admin"}
        </Button>
        <div className="mt-4">
          <Link href="/" className="text-sm text-muted-foreground underline" data-testid="link-go-home">
            Go to Homepage
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { data, isLoading, error } = useQuery<AdminStatusResponse>({
    queryKey: ["/api/admin/status"],
  });

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (error || !data?.isAdmin) {
    return <BecomeAdminScreen isAuthenticated={data?.isAuthenticated || false} />;
  }

  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={sidebarStyle as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AdminSidebar user={data.user} />
        <div className="flex flex-1 flex-col overflow-hidden">
          <header className="flex h-12 sm:h-14 items-center gap-2 sm:gap-4 border-b bg-background px-3 sm:px-4">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <h1 className="text-base sm:text-lg font-semibold truncate">Admin Dashboard</h1>
          </header>
          <main className="flex-1 overflow-auto bg-muted/30">
            <Switch>
              <Route path="/admin" component={AdminDashboard} />
              <Route path="/admin/orders" component={AdminOrders} />
              <Route path="/admin/create-quote" component={CreateQuote} />
              <Route path="/admin/quote/:id" component={CreateQuote} />
              <Route path="/admin/mockup-editor/:quoteId/:itemId/:imprintId" component={MockupEditor} />
              <Route path="/admin/catalog" component={AdminCatalog} />
              <Route path="/admin/retail" component={AdminRetailProducts} />
              <Route path="/admin/pricing" component={AdminPricing} />
              <Route path="/admin/customers" component={AdminCustomers} />
              <Route path="/admin/leads" component={AdminLeads} />
              <Route path="/admin/customer-pricing" component={AdminCustomerPricing} />
              <Route path="/admin/stores" component={AdminCustomStores} />
              <Route path="/admin/coupons" component={AdminCoupons} />
              <Route path="/admin/artwork" component={AdminArtwork} />
              <Route path="/admin/calendar" component={AdminCalendar} />
              <Route path="/admin/messages" component={AdminMessages} />
              <Route path="/admin/analytics" component={AdminAnalytics} />
            </Switch>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
