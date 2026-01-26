import { useState, useRef, useEffect, useCallback } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, RotateCcw, RotateCw, ZoomIn, ZoomOut, Move, Save, Undo } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ArtworkState {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

type ViewType = 'front' | 'back' | 'left' | 'right';

export default function MockupEditor() {
  const [, params] = useRoute("/admin/mockup-editor/:quoteId/:itemId/:imprintId");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const quoteId = params?.quoteId ? parseInt(params.quoteId) : null;
  const itemId = params?.itemId || null;
  const imprintId = params?.imprintId || null;
  
  const [currentView, setCurrentView] = useState<ViewType>('front');
  const [artwork, setArtwork] = useState<ArtworkState>({
    x: 50,
    y: 40,
    width: 8,
    height: 8,
    rotation: 0,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [initialArtwork, setInitialArtwork] = useState<ArtworkState | null>(null);
  
  const canvasRef = useRef<HTMLDivElement>(null);

  const { data: quote, isLoading } = useQuery<any>({
    queryKey: ['/api/admin/quotes', quoteId],
    enabled: !!quoteId,
  });

  const currentItem = quote?.items?.find((item: any) => item.id === itemId);
  const currentImprint = currentItem?.imprints?.find((imp: any) => imp.id === imprintId);

  useEffect(() => {
    if (currentImprint) {
      const newState = {
        x: currentImprint.artworkX ?? 50,
        y: currentImprint.artworkY ?? 40,
        width: currentImprint.artworkWidth ?? 8,
        height: currentImprint.artworkHeight ?? 8,
        rotation: currentImprint.artworkRotation ?? 0,
      };
      setArtwork(newState);
      if (!initialArtwork) {
        setInitialArtwork(newState);
      }
    }
  }, [currentImprint, initialArtwork]);

  const saveMutation = useMutation({
    mutationFn: async (artworkState: ArtworkState) => {
      return apiRequest('PATCH', `/api/admin/quotes/${quoteId}/artwork`, {
        itemId,
        imprintId,
        artworkX: artworkState.x,
        artworkY: artworkState.y,
        artworkWidth: artworkState.width,
        artworkHeight: artworkState.height,
        artworkRotation: artworkState.rotation,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/quotes', quoteId] });
      toast({ title: "Mockup saved", description: "Artwork position has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save mockup.", variant: "destructive" });
    },
  });

  const getProductImage = useCallback(() => {
    if (!currentItem?.colorData) return currentItem?.productImage;
    
    const colorData = currentItem.colorData.find((c: any) => c.colorName === currentItem.color);
    if (!colorData) return currentItem?.productImage;
    
    switch (currentView) {
      case 'front':
        return colorData.colorFrontImage || currentItem?.productImage;
      case 'back':
        return colorData.colorBackImage || colorData.colorFrontImage || currentItem?.productImage;
      case 'left':
      case 'right':
        return colorData.colorSideImage || colorData.colorFrontImage || currentItem?.productImage;
      default:
        return currentItem?.productImage;
    }
  }, [currentItem, currentView]);

  const hasViewImage = useCallback((view: ViewType) => {
    if (!currentItem?.colorData) return view === 'front';
    const colorData = currentItem.colorData.find((c: any) => c.colorName === currentItem.color);
    if (!colorData) return view === 'front';
    
    switch (view) {
      case 'front': return true;
      case 'back': return !!colorData.colorBackImage;
      case 'left':
      case 'right': return !!colorData.colorSideImage;
      default: return false;
    }
  }, [currentItem]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    
    setIsDragging(true);
    setDragStart({ x: x - artwork.x, y: y - artwork.y });
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    
    setArtwork(prev => ({
      ...prev,
      x: Math.max(0, Math.min(100, x - dragStart.x)),
      y: Math.max(0, Math.min(100, y - dragStart.y)),
    }));
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setIsResizing(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const adjustSize = (delta: number) => {
    setArtwork(prev => ({
      ...prev,
      width: Math.max(1, Math.min(20, prev.width + delta)),
      height: Math.max(1, Math.min(20, prev.height + delta)),
    }));
  };

  const adjustRotation = (delta: number) => {
    setArtwork(prev => ({
      ...prev,
      rotation: (prev.rotation + delta + 360) % 360,
    }));
  };

  const resetArtwork = () => {
    if (initialArtwork) {
      setArtwork(initialArtwork);
    }
  };

  const handleSave = () => {
    saveMutation.mutate(artwork);
  };

  const pxPerInch = 20;
  const artworkWidthPx = artwork.width * pxPerInch;
  const artworkHeightPx = artwork.height * pxPerInch;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-muted-foreground">Loading mockup editor...</p>
      </div>
    );
  }

  if (!quote || !currentItem || !currentImprint) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-muted-foreground">Quote or item not found.</p>
        <Button onClick={() => navigate('/admin/quotes')} data-testid="button-back-to-quotes">
          Back to Quotes
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background border-b">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              onClick={() => navigate(`/admin/quote/${quoteId}`)}
              data-testid="button-back-to-quote"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Quote
            </Button>
            <div>
              <h1 className="text-xl font-semibold">Mockup Creator</h1>
              <p className="text-sm text-muted-foreground">
                Drag to position, use controls to resize and rotate
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              onClick={resetArtwork}
              data-testid="button-reset-artwork"
            >
              <Undo className="w-4 h-4 mr-2" />
              Reset
            </Button>
            <Button 
              onClick={handleSave}
              disabled={saveMutation.isPending}
              data-testid="button-save-mockup"
            >
              <Save className="w-4 h-4 mr-2" />
              {saveMutation.isPending ? 'Saving...' : 'Save Mockup'}
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row gap-6 p-6">
        <aside className="lg:w-64 space-y-6">
          <Card className="p-4">
            <h3 className="font-medium mb-3">Product</h3>
            <div className="space-y-2 text-sm">
              <p className="font-medium">{currentItem.productName}</p>
              <p className="text-muted-foreground">{currentItem.color}</p>
              <p className="text-muted-foreground">Qty: {currentItem.totalQuantity}</p>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="font-medium mb-3">Imprint: {currentImprint.location}</h3>
            <div className="space-y-2 text-sm">
              <p className="text-muted-foreground">{currentImprint.method}</p>
              {currentImprint.artworkUrl && (
                <div className="mt-2">
                  <img 
                    src={currentImprint.artworkUrl} 
                    alt="Artwork"
                    className="w-full h-24 object-contain bg-muted rounded border"
                  />
                </div>
              )}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="font-medium mb-3">Size (inches)</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Width</Label>
                <Input
                  type="number"
                  step="0.5"
                  min="1"
                  max="20"
                  value={artwork.width}
                  onChange={(e) => setArtwork(prev => ({ ...prev, width: parseFloat(e.target.value) || 1 }))}
                  data-testid="input-artwork-width"
                />
              </div>
              <div>
                <Label className="text-xs">Height</Label>
                <Input
                  type="number"
                  step="0.5"
                  min="1"
                  max="20"
                  value={artwork.height}
                  onChange={(e) => setArtwork(prev => ({ ...prev, height: parseFloat(e.target.value) || 1 }))}
                  data-testid="input-artwork-height"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => adjustSize(-0.5)}
                className="flex-1"
                data-testid="button-size-decrease"
              >
                <ZoomOut className="w-4 h-4" />
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => adjustSize(0.5)}
                className="flex-1"
                data-testid="button-size-increase"
              >
                <ZoomIn className="w-4 h-4" />
              </Button>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="font-medium mb-3">Rotation</h3>
            <div className="flex items-center gap-3">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => adjustRotation(-15)}
                data-testid="button-rotate-left"
              >
                <RotateCcw className="w-4 h-4" />
              </Button>
              <div className="flex-1 text-center">
                <span className="text-sm font-medium">{artwork.rotation}°</span>
              </div>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => adjustRotation(15)}
                data-testid="button-rotate-right"
              >
                <RotateCw className="w-4 h-4" />
              </Button>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              className="w-full mt-2"
              onClick={() => setArtwork(prev => ({ ...prev, rotation: 0 }))}
              data-testid="button-rotation-reset"
            >
              Reset to 0°
            </Button>
          </Card>

          <Card className="p-4">
            <h3 className="font-medium mb-3">Position</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">X (%)</Label>
                <Input
                  type="number"
                  step="1"
                  min="0"
                  max="100"
                  value={Math.round(artwork.x)}
                  onChange={(e) => setArtwork(prev => ({ ...prev, x: parseFloat(e.target.value) || 0 }))}
                  data-testid="input-artwork-x"
                />
              </div>
              <div>
                <Label className="text-xs">Y (%)</Label>
                <Input
                  type="number"
                  step="1"
                  min="0"
                  max="100"
                  value={Math.round(artwork.y)}
                  onChange={(e) => setArtwork(prev => ({ ...prev, y: parseFloat(e.target.value) || 0 }))}
                  data-testid="input-artwork-y"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
              <Move className="w-3 h-3" />
              Drag artwork to reposition
            </p>
          </Card>
        </aside>

        <main className="flex-1">
          <div className="flex gap-2 mb-4">
            {(['front', 'back', 'left', 'right'] as const).map(view => (
              <Button
                key={view}
                size="sm"
                variant={currentView === view ? 'default' : 'outline'}
                disabled={!hasViewImage(view)}
                onClick={() => setCurrentView(view)}
                data-testid={`button-view-${view}`}
              >
                {view.charAt(0).toUpperCase() + view.slice(1)}
              </Button>
            ))}
          </div>

          <div 
            ref={canvasRef}
            className="relative bg-muted rounded-lg border-2 border-dashed overflow-hidden"
            style={{ 
              width: '100%', 
              maxWidth: '600px',
              aspectRatio: '3/4',
            }}
          >
            <img
              src={getProductImage()}
              alt={currentItem.productName}
              className={`absolute inset-0 w-full h-full object-contain ${currentView === 'right' ? 'scale-x-[-1]' : ''}`}
              draggable={false}
            />

            {currentImprint.artworkUrl && (currentView === 'front' || currentImprint.location.toLowerCase().includes(currentView)) && (
              <div
                className={`absolute cursor-move select-none ${isDragging ? 'opacity-80' : ''}`}
                style={{
                  left: `${artwork.x}%`,
                  top: `${artwork.y}%`,
                  transform: `translate(-50%, -50%) rotate(${artwork.rotation}deg)`,
                  width: `${artworkWidthPx}px`,
                  height: `${artworkHeightPx}px`,
                }}
                onMouseDown={handleMouseDown}
                data-testid="draggable-artwork"
              >
                <div className="relative w-full h-full border-2 border-dashed border-primary/50 rounded">
                  <img
                    src={currentImprint.artworkUrl}
                    alt="Artwork"
                    className="w-full h-full object-contain"
                    draggable={false}
                  />
                  <div className="absolute -top-1 -left-1 w-3 h-3 bg-primary rounded-full" />
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full" />
                  <div className="absolute -bottom-1 -left-1 w-3 h-3 bg-primary rounded-full" />
                  <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-primary rounded-full" />
                </div>
              </div>
            )}

            {!currentImprint.artworkUrl && (
              <div 
                className="absolute inset-0 flex items-center justify-center"
              >
                <p className="text-muted-foreground bg-background/80 px-4 py-2 rounded">
                  No artwork uploaded for this imprint
                </p>
              </div>
            )}
          </div>

          <p className="text-sm text-muted-foreground mt-4">
            Click and drag the artwork to reposition it on the product. Use the controls on the left to adjust size and rotation.
          </p>
        </main>
      </div>
    </div>
  );
}
