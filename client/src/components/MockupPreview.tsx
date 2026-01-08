import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RotateCcw, ZoomIn, ZoomOut, Move } from 'lucide-react';

interface LocationSetting {
  artworkPreset: string;
  artworkWidth: number;
  artworkHeight: number;
  colorCount: number;
}

interface DesignUpload {
  id: string;
  fileName: string;
  previewUrl: string | null;
  notes: string;
  location: string;
  artworkPreset: string;
  artworkWidth: number;
  artworkHeight: number;
}

interface PrintLocation {
  id: string;
  label: string;
}

// Position mapping for each print location (percentage-based coordinates on garment)
const LOCATION_POSITIONS: Record<string, { x: number; y: number; side: 'front' | 'back' }> = {
  'front': { x: 50, y: 45, side: 'front' },
  'back': { x: 50, y: 45, side: 'back' },
  'left-chest': { x: 30, y: 30, side: 'front' },
  'right-chest': { x: 70, y: 30, side: 'front' },
  'left-sleeve': { x: 15, y: 35, side: 'front' },
  'right-sleeve': { x: 85, y: 35, side: 'front' },
  'nape': { x: 50, y: 15, side: 'back' },
};

// Garment dimensions in inches (approximate for scaling)
const GARMENT_WIDTH_INCHES = 20;

interface MockupPreviewProps {
  productImage: string | null;
  productName: string;
  selectedLocations: string[];
  locationSettings: Record<string, LocationSetting>;
  designs: DesignUpload[];
  printLocations: PrintLocation[];
  onUpdateLocationSettings: (locationId: string, updates: Partial<LocationSetting>) => void;
}

interface ArtworkOverlayProps {
  design: DesignUpload | null;
  locationId: string;
  settings: LocationSetting;
  containerWidth: number;
  onResize: (width: number, height: number) => void;
}

function ArtworkOverlay({ design, locationId, settings, containerWidth, onResize }: ArtworkOverlayProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [startPos, setStartPos] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const overlayRef = useRef<HTMLDivElement>(null);

  // Convert inches to pixels based on container width
  const inchesToPixels = containerWidth / GARMENT_WIDTH_INCHES;
  const widthPx = settings.artworkWidth * inchesToPixels;
  const heightPx = settings.artworkHeight * inchesToPixels;

  const locationPos = LOCATION_POSITIONS[locationId] || { x: 50, y: 50 };

  const handleMouseDown = (e: React.MouseEvent, action: 'drag' | 'resize') => {
    e.preventDefault();
    e.stopPropagation();
    
    if (action === 'drag') {
      setIsDragging(true);
      setStartPos({ x: e.clientX - position.x, y: e.clientY - position.y, width: widthPx, height: heightPx });
    } else {
      setIsResizing(true);
      setStartPos({ x: e.clientX, y: e.clientY, width: widthPx, height: heightPx });
    }
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isDragging) {
      setPosition({
        x: e.clientX - startPos.x,
        y: e.clientY - startPos.y,
      });
    } else if (isResizing) {
      const dx = e.clientX - startPos.x;
      const dy = e.clientY - startPos.y;
      // Use the larger delta to maintain aspect ratio
      const aspectRatio = startPos.width / startPos.height;
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy * aspectRatio;
      
      const newWidth = Math.max(20, startPos.width + delta);
      const newHeight = newWidth / aspectRatio;
      
      // Convert back to inches
      const newWidthInches = Math.round((newWidth / inchesToPixels) * 10) / 10;
      const newHeightInches = Math.round((newHeight / inchesToPixels) * 10) / 10;
      
      onResize(
        Math.max(1, Math.min(22, newWidthInches)),
        Math.max(1, Math.min(48, newHeightInches))
      );
    }
  }, [isDragging, isResizing, startPos, inchesToPixels, onResize]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setIsResizing(false);
  }, []);

  useEffect(() => {
    if (isDragging || isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, isResizing, handleMouseMove, handleMouseUp]);

  const hasPreview = design?.previewUrl;

  return (
    <div
      ref={overlayRef}
      className={`absolute cursor-move select-none ${isDragging || isResizing ? 'z-50' : 'z-10'}`}
      style={{
        left: `calc(${locationPos.x}% + ${position.x}px)`,
        top: `calc(${locationPos.y}% + ${position.y}px)`,
        transform: 'translate(-50%, -50%)',
        width: widthPx,
        height: heightPx,
      }}
      data-testid={`artwork-overlay-${locationId}`}
    >
      <div
        className="relative w-full h-full border-2 border-dashed border-primary/60 rounded bg-primary/10 flex items-center justify-center overflow-hidden"
        onMouseDown={(e) => handleMouseDown(e, 'drag')}
      >
        {hasPreview ? (
          <img
            src={design.previewUrl!}
            alt="Artwork"
            className="max-w-full max-h-full object-contain pointer-events-none"
            draggable={false}
          />
        ) : (
          <div className="text-xs text-center text-muted-foreground p-2">
            {design?.fileName || 'Artwork'}
          </div>
        )}
        
        {/* Resize handle */}
        <div
          className="absolute bottom-0 right-0 w-4 h-4 bg-primary rounded-tl cursor-se-resize flex items-center justify-center"
          onMouseDown={(e) => handleMouseDown(e, 'resize')}
          data-testid={`resize-handle-${locationId}`}
        >
          <svg className="w-2 h-2 text-primary-foreground" viewBox="0 0 6 6">
            <path d="M6 0v6H0" fill="none" stroke="currentColor" strokeWidth="1.5"/>
          </svg>
        </div>
      </div>
      
      {/* Size indicator */}
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap">
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
          {settings.artworkWidth}" × {settings.artworkHeight}"
        </Badge>
      </div>
    </div>
  );
}

export function MockupPreview({
  productImage,
  productName,
  selectedLocations,
  locationSettings,
  designs,
  printLocations,
  onUpdateLocationSettings,
}: MockupPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(300);
  const [zoom, setZoom] = useState(1);
  const [activeTab, setActiveTab] = useState<'front' | 'back'>('front');

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.offsetWidth);
      }
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Separate locations by side
  const frontLocations = selectedLocations.filter(loc => 
    (LOCATION_POSITIONS[loc]?.side || 'front') === 'front'
  );
  const backLocations = selectedLocations.filter(loc => 
    (LOCATION_POSITIONS[loc]?.side || 'front') === 'back'
  );

  const handleResize = (locationId: string, width: number, height: number) => {
    onUpdateLocationSettings(locationId, { artworkWidth: width, artworkHeight: height });
  };

  const resetPosition = () => {
    // Force re-render to reset positions
    setZoom(1);
  };

  // Find design assigned to each location (if any)
  const getDesignForLocation = (locationId: string) => {
    return designs.find(d => d.location === locationId) || designs[0] || null;
  };

  const renderMockup = (locations: string[]) => (
    <div 
      ref={containerRef}
      className="relative bg-muted/30 rounded-lg overflow-hidden"
      style={{ 
        aspectRatio: '3/4',
        transform: `scale(${zoom})`,
        transformOrigin: 'center center',
      }}
      data-testid="mockup-canvas"
    >
      {/* Product base image */}
      {productImage ? (
        <img
          src={productImage.startsWith('http') ? productImage : `https://www.ssactivewear.com/${productImage}`}
          alt={productName}
          className="w-full h-full object-contain"
          draggable={false}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
          No product image
        </div>
      )}

      {/* Artwork overlays for each selected location */}
      {locations.map(locationId => {
        const settings = locationSettings[locationId];
        if (!settings) return null;
        
        const design = getDesignForLocation(locationId);
        const location = printLocations.find(l => l.id === locationId);
        
        return (
          <ArtworkOverlay
            key={locationId}
            design={design}
            locationId={locationId}
            settings={settings}
            containerWidth={containerWidth}
            onResize={(w, h) => handleResize(locationId, w, h)}
          />
        );
      })}

      {/* Location labels */}
      {locations.map(locationId => {
        const location = printLocations.find(l => l.id === locationId);
        const pos = LOCATION_POSITIONS[locationId] || { x: 50, y: 50 };
        
        return (
          <div
            key={`label-${locationId}`}
            className="absolute pointer-events-none"
            style={{
              left: `${pos.x}%`,
              top: `${pos.y - 15}%`,
              transform: 'translateX(-50%)',
            }}
          >
            <Badge variant="outline" className="text-[10px] bg-background/80 backdrop-blur-sm">
              {location?.label}
            </Badge>
          </div>
        );
      })}
    </div>
  );

  const hasFrontLocations = frontLocations.length > 0;
  const hasBackLocations = backLocations.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="font-medium">Mockup Preview</h3>
          <p className="text-sm text-muted-foreground">Drag to reposition, resize from corner handle</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="outline"
            onClick={() => setZoom(z => Math.max(0.5, z - 0.1))}
            data-testid="button-zoom-out"
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="outline"
            onClick={() => setZoom(z => Math.min(2, z + 0.1))}
            data-testid="button-zoom-in"
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="outline"
            onClick={resetPosition}
            data-testid="button-reset-mockup"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {hasFrontLocations && hasBackLocations ? (
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'front' | 'back')}>
          <TabsList className="w-full">
            <TabsTrigger value="front" className="flex-1" data-testid="tab-front">
              Front ({frontLocations.length})
            </TabsTrigger>
            <TabsTrigger value="back" className="flex-1" data-testid="tab-back">
              Back ({backLocations.length})
            </TabsTrigger>
          </TabsList>
          <TabsContent value="front" className="mt-4">
            {renderMockup(frontLocations)}
          </TabsContent>
          <TabsContent value="back" className="mt-4">
            {renderMockup(backLocations)}
          </TabsContent>
        </Tabs>
      ) : (
        renderMockup(hasFrontLocations ? frontLocations : backLocations)
      )}

      <div className="bg-muted/50 rounded-lg p-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Move className="h-4 w-4" />
          <span>Drag artwork to reposition. Use corner handle to resize while maintaining proportions.</span>
        </div>
      </div>
    </div>
  );
}
