import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { RotateCcw, ZoomIn, ZoomOut, Move, Image as ImageIcon, X } from 'lucide-react';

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
  colorCount: number;
}

interface PrintLocation {
  id: string;
  label: string;
}

// Position mapping for each print location (percentage-based coordinates on garment)
const LOCATION_POSITIONS: Record<string, { x: number; y: number; side: 'front' | 'back' | 'left-sleeve' | 'right-sleeve' }> = {
  'front-center': { x: 50, y: 50, side: 'front' },
  'back-center': { x: 50, y: 50, side: 'back' },
  'left-chest': { x: 35, y: 32, side: 'front' },
  'right-chest': { x: 65, y: 32, side: 'front' },
  'left-sleeve': { x: 50, y: 40, side: 'left-sleeve' },
  'right-sleeve': { x: 50, y: 40, side: 'right-sleeve' },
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
  designAssignments: Record<string, string>; // locationId -> designId
  onAssignDesign: (locationId: string, designId: string | null) => void;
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

  // Use design dimensions if available, otherwise use location settings
  const artworkWidth = design?.artworkWidth || settings.artworkWidth;
  const artworkHeight = design?.artworkHeight || settings.artworkHeight;

  // Convert inches to pixels based on container width
  const inchesToPixels = containerWidth / GARMENT_WIDTH_INCHES;
  const widthPx = artworkWidth * inchesToPixels;
  const heightPx = artworkHeight * inchesToPixels;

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
      const aspectRatio = startPos.width / startPos.height;
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy * aspectRatio;
      
      const newWidth = Math.max(20, startPos.width + delta);
      const newHeight = newWidth / aspectRatio;
      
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

  if (!design) {
    return (
      <div
        className="absolute z-10"
        style={{
          left: `${locationPos.x}%`,
          top: `${locationPos.y}%`,
          transform: 'translate(-50%, -50%)',
          width: widthPx,
          height: heightPx,
        }}
        data-testid={`artwork-placeholder-${locationId}`}
      >
        <div className="w-full h-full border-2 border-dashed border-muted-foreground/30 rounded bg-muted/20 flex items-center justify-center">
          <div className="text-xs text-center text-muted-foreground p-2">
            No design assigned
          </div>
        </div>
      </div>
    );
  }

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
      
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap">
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
          {artworkWidth}" × {artworkHeight}"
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
  designAssignments,
  onAssignDesign,
}: MockupPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(300);
  const [zoom, setZoom] = useState(1);
  const [activeTab, setActiveTab] = useState<string>('front');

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

  // Group locations by view/side
  const locationsByView: Record<string, string[]> = {
    'front': [],
    'back': [],
    'left-sleeve': [],
    'right-sleeve': [],
  };

  selectedLocations.forEach(loc => {
    const side = LOCATION_POSITIONS[loc]?.side || 'front';
    if (!locationsByView[side]) locationsByView[side] = [];
    locationsByView[side].push(loc);
  });

  // Get available views (only those with selected locations)
  const availableViews = Object.entries(locationsByView)
    .filter(([_, locs]) => locs.length > 0)
    .map(([view]) => view);

  // Set initial active tab to first available view
  useEffect(() => {
    if (availableViews.length > 0 && !availableViews.includes(activeTab)) {
      setActiveTab(availableViews[0]);
    }
  }, [availableViews, activeTab]);

  const handleResize = (locationId: string, width: number, height: number) => {
    onUpdateLocationSettings(locationId, { artworkWidth: width, artworkHeight: height });
  };

  const resetPosition = () => {
    setZoom(1);
  };

  const getDesignForLocation = (locationId: string): DesignUpload | null => {
    const designId = designAssignments[locationId];
    if (designId) {
      return designs.find(d => d.id === designId) || null;
    }
    return null;
  };

  const viewLabels: Record<string, string> = {
    'front': 'Front',
    'back': 'Back',
    'left-sleeve': 'Left Sleeve',
    'right-sleeve': 'Right Sleeve',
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

      {locations.map(locationId => {
        const settings = locationSettings[locationId];
        if (!settings) return null;
        
        const design = getDesignForLocation(locationId);
        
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

      {locations.map(locationId => {
        const location = printLocations.find(l => l.id === locationId);
        const pos = LOCATION_POSITIONS[locationId] || { x: 50, y: 50 };
        
        return (
          <div
            key={`label-${locationId}`}
            className="absolute pointer-events-none"
            style={{
              left: `${pos.x}%`,
              top: `${pos.y - 18}%`,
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

  const renderDesignAssignmentPanel = () => (
    <div className="space-y-3 mt-4">
      <Label className="text-sm font-medium">Assign Designs to Locations</Label>
      <div className="grid gap-3">
        {selectedLocations.map(locationId => {
          const location = printLocations.find(l => l.id === locationId);
          const assignedDesignId = designAssignments[locationId];
          const assignedDesign = designs.find(d => d.id === assignedDesignId);
          
          return (
            <div 
              key={locationId} 
              className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg"
              data-testid={`design-assignment-${locationId}`}
            >
              <div className="flex-shrink-0 w-10 h-10 rounded bg-muted flex items-center justify-center overflow-hidden">
                {assignedDesign?.previewUrl ? (
                  <img 
                    src={assignedDesign.previewUrl} 
                    alt={assignedDesign.fileName}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <ImageIcon className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{location?.label}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {assignedDesign ? assignedDesign.fileName : 'No design assigned'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Select
                  value={assignedDesignId || 'none'}
                  onValueChange={(value) => onAssignDesign(locationId, value === 'none' ? null : value)}
                >
                  <SelectTrigger className="w-40" data-testid={`select-design-${locationId}`}>
                    <SelectValue placeholder="Select design" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No design</SelectItem>
                    {designs.map(design => (
                      <SelectItem key={design.id} value={design.id}>
                        {design.fileName.length > 20 
                          ? design.fileName.substring(0, 17) + '...' 
                          : design.fileName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {assignedDesignId && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => onAssignDesign(locationId, null)}
                    data-testid={`button-clear-design-${locationId}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (selectedLocations.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Select print locations to see the mockup preview</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="font-medium">Mockup Preview</h3>
          <p className="text-sm text-muted-foreground">Assign designs to locations, then drag to reposition</p>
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

      {availableViews.length > 1 ? (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full flex-wrap">
            {availableViews.map(view => (
              <TabsTrigger 
                key={view} 
                value={view} 
                className="flex-1"
                data-testid={`tab-${view}`}
              >
                {viewLabels[view]} ({locationsByView[view].length})
              </TabsTrigger>
            ))}
          </TabsList>
          {availableViews.map(view => (
            <TabsContent key={view} value={view} className="mt-4">
              {renderMockup(locationsByView[view])}
            </TabsContent>
          ))}
        </Tabs>
      ) : availableViews.length === 1 ? (
        renderMockup(locationsByView[availableViews[0]])
      ) : null}

      {renderDesignAssignmentPanel()}

      <div className="bg-muted/50 rounded-lg p-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Move className="h-4 w-4" />
          <span>Drag artwork to reposition. Use corner handle to resize while maintaining proportions.</span>
        </div>
      </div>
    </div>
  );
}
