import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Image, Download, ExternalLink, FileImage, CreditCard } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { WholesaleOrder, OrderDesignFile } from "@shared/schema";
import businessCardFront from "@assets/generated_images/business-card-front.png";
import businessCardBack from "@assets/generated_images/business-card-back.png";

interface OrdersResponse {
  success: boolean;
  orders: WholesaleOrder[];
}

interface FilesResponse {
  success: boolean;
  files: OrderDesignFile[];
}

interface ArtworkItem {
  file: OrderDesignFile;
  orderNumber: string;
  orderId: string;
}

function isImageFile(fileName: string): boolean {
  const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp"];
  const lower = fileName.toLowerCase();
  return imageExtensions.some((ext) => lower.endsWith(ext));
}

function ArtworkCard({ item }: { item: ArtworkItem }) {
  const isImage = isImageFile(item.file.fileName);

  return (
    <Card className="overflow-hidden" data-testid={`card-artwork-${item.file.id}`}>
      <div className="aspect-square bg-muted flex items-center justify-center">
        {isImage ? (
          <img
            src={item.file.objectPath}
            alt={item.file.fileName}
            className="h-full w-full object-cover"
            data-testid={`img-artwork-${item.file.id}`}
          />
        ) : (
          <FileImage className="h-16 w-16 text-muted-foreground" />
        )}
      </div>
      <CardContent className="p-4 space-y-3">
        <div className="space-y-1">
          <p className="text-sm font-medium truncate" data-testid={`text-filename-${item.file.id}`}>
            {item.file.fileName}
          </p>
          <Badge variant="secondary" data-testid={`badge-order-${item.file.id}`}>
            {item.orderNumber}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground" data-testid={`text-date-${item.file.id}`}>
          {item.file.createdAt ? format(new Date(item.file.createdAt), "MMM d, yyyy") : "Unknown date"}
        </p>
        <div className="flex gap-2">
          {isImage && (
            <Button
              variant="outline"
              size="sm"
              asChild
              data-testid={`button-view-${item.file.id}`}
            >
              <a href={item.file.objectPath} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4 mr-1" />
                View
              </a>
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            asChild
            data-testid={`button-download-${item.file.id}`}
          >
            <a href={item.file.objectPath} download={item.file.fileName}>
              <Download className="h-4 w-4 mr-1" />
              Download
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface BusinessCardProps {
  src: string;
  label: string;
  fileName: string;
}

function BusinessCardDesign({ src, label, fileName }: BusinessCardProps) {
  return (
    <Card className="overflow-hidden" data-testid={`card-business-${fileName}`}>
      <div className="aspect-[1.75/1] bg-[#111] flex items-center justify-center">
        <img
          src={src}
          alt={label}
          className="h-full w-full object-contain"
          data-testid={`img-business-${fileName}`}
        />
      </div>
      <CardContent className="p-4 space-y-3">
        <div className="space-y-1">
          <p className="text-sm font-medium" data-testid={`text-business-${fileName}`}>
            {label}
          </p>
          <Badge variant="outline" data-testid={`badge-business-${fileName}`}>
            Business Card
          </Badge>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            asChild
            data-testid={`button-view-business-${fileName}`}
          >
            <a href={src} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4 mr-1" />
              View
            </a>
          </Button>
          <Button
            variant="outline"
            size="sm"
            asChild
            data-testid={`button-download-business-${fileName}`}
          >
            <a href={src} download={fileName}>
              <Download className="h-4 w-4 mr-1" />
              Download
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminArtwork() {
  const { data: ordersData, isLoading: ordersLoading } = useQuery<OrdersResponse>({
    queryKey: ["/api/admin/orders"],
  });

  const orderIds = ordersData?.orders?.map((o) => o.id) || [];

  const filesQueries = orderIds.map((orderId) => ({
    queryKey: ["/api/admin/orders", orderId, "files"],
    enabled: orderIds.length > 0,
  }));

  const { data: allFilesData, isLoading: filesLoading } = useQuery<ArtworkItem[]>({
    queryKey: ["/api/admin/artwork/all", orderIds],
    enabled: orderIds.length > 0,
    queryFn: async () => {
      const items: ArtworkItem[] = [];
      for (const order of ordersData?.orders || []) {
        try {
          const res = await fetch(`/api/admin/orders/${order.id}/files`, {
            credentials: "include",
          });
          if (res.ok) {
            const data: FilesResponse = await res.json();
            for (const file of data.files || []) {
              items.push({
                file,
                orderNumber: order.orderNumber,
                orderId: order.id,
              });
            }
          }
        } catch {
        }
      }
      return items;
    },
  });

  const isLoading = ordersLoading || filesLoading;
  const artworkItems = allFilesData || [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Image className="h-6 w-6" />
        <h2 className="text-2xl font-semibold">Artwork Gallery</h2>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-medium">Business Card Designs</h3>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <BusinessCardDesign
            src={businessCardFront}
            label="NPS Business Card - Front"
            fileName="NPS-Business-Card-Front.png"
          />
          <BusinessCardDesign
            src={businessCardBack}
            label="NPS Business Card - Back"
            fileName="NPS-Business-Card-Back.png"
          />
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-lg font-medium">Order Artwork</h3>
        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="aspect-square" />
                <CardContent className="p-4 space-y-3">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-3 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : artworkItems.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <FileImage className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium">No Order Artwork Yet</h3>
              <p className="text-muted-foreground mt-1">
                Design files will appear here when orders have uploaded artwork.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {artworkItems.map((item) => (
              <ArtworkCard key={item.file.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
