import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  RotateCcw, 
  ZoomIn, 
  ZoomOut, 
  Move, 
  Image as ImageIcon, 
  X, 
  Plus,
  RotateCw,
  Maximize2,
  Eraser,
  Check,
  FileText,
  Info
} from 'lucide-react';

// Ensure S&S image URLs are fully qualified (fixes production DB legacy data)
const ensureFullSSUrl = (url: string | null | undefined): string | null => {
  if (!url || url.trim() === '') return null;
  // Already a full URL
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  // Data URL (base64)
  if (url.startsWith('data:')) return url;
  // Relative S&S path - add CDN prefix
  if (url.startsWith('Images/') || url.startsWith('/Images/') || url.startsWith('dw/') || url.startsWith('/dw/')) {
    const cleanPath = url.startsWith('/') ? url.slice(1) : url;
    return `https://www.ssactivewear.com/${cleanPath}`;
  }
  // Other relative paths
  return url;
};

const getFileTypeInfo = (fileName: string): { extension: string; label: string; color: string; isVector: boolean } => {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'ai':
      return { extension: 'AI', label: 'Adobe Illustrator', color: 'bg-orange-500', isVector: true };
    case 'eps':
      return { extension: 'EPS', label: 'Vector File', color: 'bg-purple-500', isVector: true };
    case 'pdf':
      return { extension: 'PDF', label: 'PDF Document', color: 'bg-red-500', isVector: true };
    case 'svg':
      return { extension: 'SVG', label: 'Vector File', color: 'bg-green-500', isVector: false };
    case 'png':
      return { extension: 'PNG', label: 'PNG Image', color: 'bg-blue-500', isVector: false };
    case 'jpg':
    case 'jpeg':
      return { extension: 'JPG', label: 'JPEG Image', color: 'bg-blue-400', isVector: false };
    default:
      return { extension: ext.toUpperCase(), label: 'File', color: 'bg-gray-500', isVector: true };
  }
};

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

interface ColorVariant {
  colorName: string;
  colorHex?: string;
  imageUrl?: string;
  frontImage?: string;
  backImage?: string;
  sideImage?: string;
  directSideImage?: string;
}

// Position mapping for each print location (percentage-based coordinates on garment)
// Positions are calibrated for typical garment product photos with 3:4 aspect ratio
// Note: x positions are from viewer's perspective looking at the shirt
// Left chest = wearer's left side = viewer's right (x: 62)
// Right chest = wearer's right side = viewer's left (x: 38)
export const LOCATION_POSITIONS: Record<string, { x: number; y: number; view: 'front' | 'back' | 'left' | 'right' }> = {
  'front-center': { x: 50, y: 48, view: 'front' },
  'back-center': { x: 50, y: 48, view: 'back' },
  'left-chest': { x: 62, y: 32, view: 'front' },
  'right-chest': { x: 38, y: 32, view: 'front' },
  'left-sleeve': { x: 78, y: 32, view: 'left' },
  'right-sleeve': { x: 22, y: 32, view: 'right' },
};

// Fixed print zone specifications - defines the visible print area boxes
// Sized to visually represent the printable area on a typical garment photo
// The dimensions represent the maximum print area for each location
export const PRINT_ZONE_SPECS: Record<string, { 
  widthPercent: number; 
  heightPercent: number;
  widthInches: number;
  heightInches: number;
  label: string;
}> = {
  'front-center': { widthPercent: 38, heightPercent: 42, widthInches: 14, heightInches: 19, label: 'Front' },
  'back-center': { widthPercent: 38, heightPercent: 42, widthInches: 14, heightInches: 19, label: 'Back' },
  'left-chest': { widthPercent: 14, heightPercent: 12, widthInches: 5, heightInches: 5, label: 'Left Chest' },
  'right-chest': { widthPercent: 14, heightPercent: 12, widthInches: 5, heightInches: 5, label: 'Right Chest' },
  'left-sleeve': { widthPercent: 12, heightPercent: 18, widthInches: 5, heightInches: 5, label: 'Left Sleeve' },
  'right-sleeve': { widthPercent: 12, heightPercent: 18, widthInches: 5, heightInches: 5, label: 'Right Sleeve' },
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
  designAssignments: Record<string, string>;
  onAssignDesign: (locationId: string, designId: string | null) => void;
  colorVariants?: ColorVariant[];
  onColorChange?: (colorName: string) => void;
  selectedColor?: string;
  onToggleLocation?: (locationId: string) => void;
  artworkStates?: Record<string, ArtworkState>;
  onArtworkStatesChange?: (states: Record<string, ArtworkState>) => void;
  onContainerWidthChange?: (width: number) => void;
}

export interface ArtworkState {
  rotation: number;
  offsetX: number;
  offsetY: number;
}

interface ArtworkOverlayProps {
  design: DesignUpload | null;
  locationId: string;
  settings: LocationSetting;
  containerWidth: number;
  artworkState: ArtworkState;
  onResize: (width: number, height: number) => void;
  onRotate: (degrees: number) => void;
  onMove: (x: number, y: number) => void;
  onRemove: () => void;
  isSelected: boolean;
  onSelect: () => void;
  colorEraseMode: boolean;
  erasedColors: string[];
  onEraseColor: (color: string) => void;
}

// Color matching tolerance (0-255 range for each channel)
const COLOR_TOLERANCE = 40;

// Check if two colors are similar within tolerance
function colorsMatch(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): boolean {
  return (
    Math.abs(r1 - r2) <= COLOR_TOLERANCE &&
    Math.abs(g1 - g2) <= COLOR_TOLERANCE &&
    Math.abs(b1 - b2) <= COLOR_TOLERANCE
  );
}

// Parse hex color to RGB
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
}

// Apply color erase to image and return modified data URL
function applyColorErase(
  imageUrl: string,
  erasedColors: string[],
  callback: (modifiedUrl: string) => void
): void {
  if (erasedColors.length === 0) {
    callback(imageUrl);
    return;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      callback(imageUrl);
      return;
    }

    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Parse erased colors to RGB
    const erasedRgb = erasedColors
      .map(hexToRgb)
      .filter((c): c is { r: number; g: number; b: number } => c !== null);

    // Process each pixel
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Check if this pixel matches any erased color
      for (const erased of erasedRgb) {
        if (colorsMatch(r, g, b, erased.r, erased.g, erased.b)) {
          // Make pixel transparent
          data[i + 3] = 0;
          break;
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
    callback(canvas.toDataURL('image/png'));
  };
  img.onerror = () => callback(imageUrl);
  img.src = imageUrl;
}

function ArtworkOverlay({ 
  design, 
  locationId, 
  settings, 
  containerWidth, 
  artworkState,
  onResize, 
  onRotate,
  onMove,
  onRemove,
  isSelected,
  onSelect,
  colorEraseMode,
  erasedColors,
  onEraseColor
}: ArtworkOverlayProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0, width: 0, height: 0, rotation: 0 });
  const [modifiedImageUrl, setModifiedImageUrl] = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Apply color erase when erasedColors change
  useEffect(() => {
    if (design?.previewUrl && erasedColors.length > 0) {
      applyColorErase(design.previewUrl, erasedColors, (url) => {
        setModifiedImageUrl(url);
      });
    } else {
      setModifiedImageUrl(null);
    }
  }, [design?.previewUrl, erasedColors]);
  
  // Handle click in color erase mode to detect color
  const handleColorEraseClick = (e: React.MouseEvent) => {
    if (!colorEraseMode || !design?.previewUrl || !imageRef.current) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const img = imageRef.current;
    const rect = img.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Scale to actual image dimensions
    const scaleX = img.naturalWidth / rect.width;
    const scaleY = img.naturalHeight / rect.height;
    const pixelX = Math.floor(x * scaleX);
    const pixelY = Math.floor(y * scaleY);
    
    // Create canvas to read pixel data
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.drawImage(img, 0, 0);
    const pixel = ctx.getImageData(pixelX, pixelY, 1, 1).data;
    
    // Convert to hex
    const hex = '#' + 
      pixel[0].toString(16).padStart(2, '0') +
      pixel[1].toString(16).padStart(2, '0') +
      pixel[2].toString(16).padStart(2, '0');
    
    // Only erase if pixel is not fully transparent
    if (pixel[3] > 10) {
      onEraseColor(hex);
    }
  };

  // Always use settings dimensions - these get updated by the resize handler
  // design.artworkWidth is only used as initial value when no settings exist
  const artworkWidth = settings.artworkWidth ?? design?.artworkWidth ?? 10;
  const artworkHeight = settings.artworkHeight ?? design?.artworkHeight ?? 10;

  // Get the zone specs for this location to size artwork relative to zone
  const zoneSpec = PRINT_ZONE_SPECS[locationId];
  const zoneWidthInches = zoneSpec?.widthInches || 14;
  const zoneHeightInches = zoneSpec?.heightInches || 19;
  
  // Calculate what percentage of the zone the artwork should fill
  // Artwork dimensions are in inches, zone dimensions are also in inches
  const widthRatio = Math.min(1, artworkWidth / zoneWidthInches);
  const heightRatio = Math.min(1, artworkHeight / zoneHeightInches);
  // Use the smaller ratio to fit the artwork within the zone
  const fillRatio = Math.min(widthRatio, heightRatio);
  
  // Convert to percentage of zone (which we'll apply as percentage width/height)
  const widthPercent = (artworkWidth / zoneWidthInches) * 100;
  const heightPercent = (artworkHeight / zoneHeightInches) * 100;
  
  // For resize calculations, still need pixel conversion
  const inchesToPixels = containerWidth / GARMENT_WIDTH_INCHES;
  const widthPx = artworkWidth * inchesToPixels;
  const heightPx = artworkHeight * inchesToPixels;

  const locationPos = LOCATION_POSITIONS[locationId] || { x: 50, y: 50 };

  const handlePointerDown = (e: React.PointerEvent, action: 'drag' | 'resize' | 'rotate') => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    onSelect();
    
    if (action === 'drag') {
      setIsDragging(true);
      setStartPos({ 
        x: e.clientX - artworkState.offsetX, 
        y: e.clientY - artworkState.offsetY, 
        width: widthPx, 
        height: heightPx,
        rotation: artworkState.rotation 
      });
    } else if (action === 'resize') {
      setIsResizing(true);
      setStartPos({ x: e.clientX, y: e.clientY, width: widthPx, height: heightPx, rotation: artworkState.rotation });
    } else if (action === 'rotate') {
      setIsRotating(true);
      const rect = overlayRef.current?.getBoundingClientRect();
      if (rect) {
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const startAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI);
        setStartPos({ x: centerX, y: centerY, width: startAngle, height: 0, rotation: artworkState.rotation });
      }
    }
  };

  const handlePointerMove = useCallback((e: PointerEvent) => {
    if (isDragging) {
      onMove(e.clientX - startPos.x, e.clientY - startPos.y);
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
        Math.max(0.5, newWidthInches),
        Math.max(0.5, newHeightInches)
      );
    } else if (isRotating) {
      const currentAngle = Math.atan2(e.clientY - startPos.y, e.clientX - startPos.x) * (180 / Math.PI);
      const deltaAngle = currentAngle - startPos.width;
      onRotate((startPos.rotation + deltaAngle + 360) % 360);
    }
  }, [isDragging, isResizing, isRotating, startPos, inchesToPixels, onResize, onMove, onRotate]);

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
    setIsResizing(false);
    setIsRotating(false);
  }, []);

  useEffect(() => {
    if (isDragging || isResizing || isRotating) {
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      return () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
      };
    }
  }, [isDragging, isResizing, isRotating, handlePointerMove, handlePointerUp]);

  // Check if the design has a renderable preview
  // Raw vector files (AI, EPS, PDF) can't be displayed as <img> tags
  // BUT if a vector was converted to PNG (data:image/ URI or image URL), it CAN be rendered
  const fileInfo = design ? getFileTypeInfo(design.fileName) : null;
  const previewIsRenderable = design?.previewUrl && (
    design.previewUrl.startsWith('data:image/') ||
    /\.(png|jpg|jpeg|gif|webp|svg)(\?|$)/i.test(design.previewUrl) ||
    (fileInfo && !fileInfo.isVector)
  );
  const hasPreview = !!previewIsRenderable;

  if (!design) {
    return null;
  }

  return (
    <div
      ref={overlayRef}
      className={`absolute cursor-move select-none ${isDragging || isResizing || isRotating ? 'z-50' : 'z-10'} ${isSelected ? 'ring-2 ring-primary ring-offset-2' : ''}`}
      style={{
        left: '50%',
        top: '50%',
        transform: `translate(calc(-50% + ${artworkState.offsetX}px), calc(-50% + ${artworkState.offsetY}px)) rotate(${artworkState.rotation}deg)`,
        width: `${widthPercent}%`,
        height: `${heightPercent}%`,
        touchAction: 'none',
        willChange: isDragging || isResizing || isRotating ? 'transform, width, height' : 'auto',
      }}
      onClick={(e) => { e.stopPropagation(); onSelect(); }}
      data-testid={`artwork-overlay-${locationId}`}
    >
      {/* Rotation handle - top center */}
      {isSelected && (
        <div
          className="absolute -top-8 left-1/2 -translate-x-1/2 w-6 h-6 bg-background border-2 border-primary rounded-full cursor-grab flex items-center justify-center shadow-sm z-[100]"
          style={{ touchAction: 'none' }}
          onPointerDown={(e) => handlePointerDown(e, 'rotate')}
          data-testid={`rotate-handle-${locationId}`}
          data-capture-hide
        >
          <RotateCw className="h-3 w-3 text-primary pointer-events-none" />
        </div>
      )}
      
      {/* Connection line to rotation handle */}
      {isSelected && (
        <div className="absolute -top-6 left-1/2 w-0.5 h-4 bg-primary -translate-x-1/2" data-capture-hide />
      )}

      <div
        className="relative w-full h-full border-2 border-dashed border-primary/60 rounded bg-primary/5 flex items-center justify-center overflow-hidden"
        onPointerDown={(e) => handlePointerDown(e, 'drag')}
      >
        {hasPreview ? (
          <img
            ref={imageRef}
            src={modifiedImageUrl || design.previewUrl!}
            alt="Artwork"
            className={`max-w-full max-h-full object-contain ${colorEraseMode ? 'cursor-crosshair' : 'pointer-events-none'}`}
            draggable={false}
            onClick={colorEraseMode ? handleColorEraseClick : undefined}
            crossOrigin="anonymous"
          />
        ) : design ? (
          <div className="flex flex-col items-center justify-center w-full h-full bg-white/90 border-2 border-dashed border-primary/50 rounded p-1">
            <div className={`${getFileTypeInfo(design.fileName).color} text-white text-[10px] font-bold px-1.5 py-0.5 rounded`}>
              {getFileTypeInfo(design.fileName).extension}
            </div>
            <FileText className="h-4 w-4 text-muted-foreground mt-1" />
            <span className="text-[8px] text-muted-foreground mt-0.5 truncate max-w-full text-center">
              {design.fileName.length > 15 ? design.fileName.substring(0, 12) + '...' : design.fileName}
            </span>
          </div>
        ) : null}
      </div>

      {/* Control buttons when selected */}
      {isSelected && (
        <>
          {/* Delete button - left side */}
          <div
            className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-destructive text-destructive-foreground rounded-full cursor-pointer flex items-center justify-center shadow-sm z-[100]"
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            data-testid={`delete-handle-${locationId}`}
            data-capture-hide
          >
            <X className="h-3 w-3 pointer-events-none" />
          </div>

          {/* Resize handle - bottom right */}
          <div
            className="absolute -bottom-3 -right-3 w-6 h-6 bg-primary text-primary-foreground rounded-full cursor-se-resize flex items-center justify-center shadow-sm z-[100]"
            style={{ touchAction: 'none' }}
            onPointerDown={(e) => handlePointerDown(e, 'resize')}
            data-testid={`resize-handle-${locationId}`}
            data-capture-hide
          >
            <Maximize2 className="h-3 w-3 pointer-events-none" />
          </div>
        </>
      )}
      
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
  colorVariants = [],
  onColorChange,
  selectedColor,
  onToggleLocation,
  artworkStates: externalArtworkStates,
  onArtworkStatesChange,
  onContainerWidthChange,
}: MockupPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(300);
  const [zoom, setZoom] = useState(1);
  const [activeView, setActiveView] = useState<'front' | 'back' | 'left' | 'right'>('front');
  const [selectedOverlay, setSelectedOverlay] = useState<string | null>(null);
  const [internalArtworkStates, setInternalArtworkStates] = useState<Record<string, ArtworkState>>({});
  const [colorEraseMode, setColorEraseMode] = useState(false);
  const [erasedColorsMap, setErasedColorsMap] = useState<Record<string, string[]>>({}); // designId -> erased colors
  const [showAllColors, setShowAllColors] = useState(false);

  // Use external state if provided, otherwise use internal state
  const artworkStates = externalArtworkStates ?? internalArtworkStates;
  const setArtworkStates = (updater: Record<string, ArtworkState> | ((prev: Record<string, ArtworkState>) => Record<string, ArtworkState>)) => {
    const newStates = typeof updater === 'function' ? updater(artworkStates) : updater;
    if (onArtworkStatesChange) {
      onArtworkStatesChange(newStates);
    } else {
      setInternalArtworkStates(newStates);
    }
  };

  // Function to add erased color for a specific design
  const addErasedColor = (designId: string, color: string) => {
    setErasedColorsMap(prev => {
      const existing = prev[designId] || [];
      if (existing.includes(color)) return prev;
      return { ...prev, [designId]: [...existing, color] };
    });
  };

  // Get erased colors for a design
  const getErasedColors = (designId: string): string[] => {
    return erasedColorsMap[designId] || [];
  };

  // Clear all erased colors
  const clearErasedColors = () => {
    setErasedColorsMap({});
  };

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        const width = containerRef.current.offsetWidth;
        setContainerWidth(width);
        if (onContainerWidthChange) {
          onContainerWidthChange(width);
        }
      }
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [onContainerWidthChange]);

  // Initialize artwork states for each location
  useEffect(() => {
    const newStates: Record<string, ArtworkState> = {};
    selectedLocations.forEach(locId => {
      if (!artworkStates[locId]) {
        newStates[locId] = { rotation: 0, offsetX: 0, offsetY: 0 };
      }
    });
    if (Object.keys(newStates).length > 0) {
      setArtworkStates(prev => ({ ...prev, ...newStates }));
    }
  }, [selectedLocations]);

  const getArtworkState = (locationId: string): ArtworkState => {
    return artworkStates[locationId] || { rotation: 0, offsetX: 0, offsetY: 0 };
  };

  const updateArtworkState = (locationId: string, updates: Partial<ArtworkState>) => {
    setArtworkStates(prev => ({
      ...prev,
      [locationId]: { ...getArtworkState(locationId), ...updates }
    }));
  };

  const getLocationsForView = (view: string) => {
    const locs = selectedLocations.filter(loc => 
      (LOCATION_POSITIONS[loc]?.view || 'front') === view
    );
    return Array.from(new Set(locs));
  };

  const viewLabels: Record<string, string> = {
    'front': 'Front',
    'back': 'Back',
    'left': 'Left',
    'right': 'Right',
  };

  const handleResize = (locationId: string, width: number, height: number) => {
    onUpdateLocationSettings(locationId, { artworkWidth: width, artworkHeight: height });
  };

  const handleRotate = (locationId: string, degrees: number) => {
    updateArtworkState(locationId, { rotation: degrees });
  };

  const handleMove = (locationId: string, x: number, y: number) => {
    updateArtworkState(locationId, { offsetX: x, offsetY: y });
  };

  const resetAll = () => {
    setZoom(1);
    setArtworkStates({});
    setSelectedOverlay(null);
  };

  const getDesignForLocation = (locationId: string): DesignUpload | null => {
    const designId = designAssignments[locationId];
    if (designId) {
      return designs.find(d => d.id === designId) || null;
    }
    return null;
  };

  const hasLocationsInView = (view: string) => getLocationsForView(view).length > 0;
  
  // Get all views that have locations or could have locations
  const availableViews = ['front', 'back', 'left', 'right'];

  // Get view-specific thumbnail image and whether it needs mirroring
  const getThumbnailImage = (view: 'front' | 'back' | 'left' | 'right'): { url: string | null; shouldMirror: boolean } => {
    // Try to find by selectedColor, fall back to first colorVariant if no match (production fallback)
    let colorVariant = colorVariants.find(v => v.colorName === selectedColor);
    if (!colorVariant && colorVariants.length > 0) {
      colorVariant = colorVariants[0];
    }
    if (colorVariant) {
      switch (view) {
        case 'back':
          const backUrl = ensureFullSSUrl(colorVariant.backImage);
          if (backUrl) return { url: backUrl, shouldMirror: false };
          break;
        case 'left':
          // sideImage already includes directSideImage as fallback from OrderBuilder
          const leftUrl = ensureFullSSUrl(colorVariant.sideImage);
          if (leftUrl) return { url: leftUrl, shouldMirror: false };
          break;
        case 'right':
          // For right sleeve, mirror the left sleeve image (S&S only provides left-side photos)
          const rightUrl = ensureFullSSUrl(colorVariant.sideImage);
          if (rightUrl) return { url: rightUrl, shouldMirror: true };
          break;
        case 'front':
          const frontUrl = ensureFullSSUrl(colorVariant.frontImage);
          if (frontUrl) return { url: frontUrl, shouldMirror: false };
          break;
      }
      // Fall back to front image or imageUrl
      const fallbackFront = ensureFullSSUrl(colorVariant.frontImage);
      if (fallbackFront) return { url: fallbackFront, shouldMirror: false };
      const fallbackUrl = ensureFullSSUrl(colorVariant.imageUrl);
      if (fallbackUrl) return { url: fallbackUrl, shouldMirror: false };
    }
    return { url: ensureFullSSUrl(productImage), shouldMirror: false };
  };

  const renderViewThumbnail = (view: 'front' | 'back' | 'left' | 'right') => {
    const isActive = activeView === view;
    const hasDesigns = getLocationsForView(view).some(loc => designAssignments[loc]);
    const { url: thumbnailImage, shouldMirror } = getThumbnailImage(view);
    const frontImageData = getThumbnailImage('front');
    const hasViewImage = !!thumbnailImage && thumbnailImage !== frontImageData.url;
    
    // Only show overlay indicators if using the same image for all views
    const getViewOverlay = () => {
      if (hasViewImage) return null; // Don't show overlay if we have a real view image
      
      switch (view) {
        case 'back':
          return (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-6 h-6 border-2 border-foreground/30 rounded-full flex items-center justify-center">
                <RotateCcw className="w-3 h-3 text-foreground/50" />
              </div>
            </div>
          );
        case 'left':
          return (
            <div className="absolute inset-0 flex items-center justify-start pl-1 pointer-events-none">
              <div className="w-1 h-8 bg-foreground/20 rounded" />
            </div>
          );
        case 'right':
          return (
            <div className="absolute inset-0 flex items-center justify-end pr-1 pointer-events-none">
              <div className="w-1 h-8 bg-foreground/20 rounded" />
            </div>
          );
        default:
          return null;
      }
    };
    
    return (
      <div
        key={view}
        className={`relative flex-shrink-0 w-16 h-20 rounded border-2 cursor-pointer transition-all overflow-hidden ${
          isActive ? 'border-primary bg-primary/5' : 'border-muted hover:border-muted-foreground/50'
        }`}
        onClick={() => setActiveView(view)}
        data-testid={`view-thumbnail-${view}`}
      >
        {thumbnailImage ? (
          <img
            src={thumbnailImage}
            alt={`${viewLabels[view]} view`}
            className="w-full h-full object-contain"
            style={shouldMirror ? { transform: 'scaleX(-1)' } : undefined}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted/50 text-muted-foreground text-xs">
            {viewLabels[view]}
          </div>
        )}
        {getViewOverlay()}
        <div className="absolute bottom-0 left-0 right-0 bg-background/80 text-[10px] text-center py-0.5">
          {viewLabels[view]}
        </div>
        {hasDesigns && (
          <div className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full" />
        )}
      </div>
    );
  };

  const renderMockup = () => {
    const locationsInView = getLocationsForView(activeView);
    
    // Get view-specific image based on selected color and active view
    // Reuse getThumbnailImage for consistent logic
    const { url: viewImage, shouldMirror: shouldMirrorMainImage } = getThumbnailImage(activeView);
    
    // Check if we're using a fallback image (not the view-specific one)
    const getViewSpecificImage = (view: string) => {
      // Try to find by selectedColor, fall back to first colorVariant if no match (production fallback)
      let colorVariant = colorVariants.find(v => v.colorName === selectedColor);
      if (!colorVariant && colorVariants.length > 0) {
        colorVariant = colorVariants[0];
      }
      if (!colorVariant) return null;
      switch (view) {
        case 'back': return ensureFullSSUrl(colorVariant.backImage);
        case 'left': return ensureFullSSUrl(colorVariant.sideImage);
        case 'right': return ensureFullSSUrl(colorVariant.sideImage);
        case 'front': return ensureFullSSUrl(colorVariant.frontImage) || ensureFullSSUrl(colorVariant.imageUrl);
        default: return null;
      }
    };
    
    const hasViewSpecificImage = !!getViewSpecificImage(activeView);
    const showFallbackNotice = activeView !== 'front' && !hasViewSpecificImage;
    
    return (
      <div 
        ref={containerRef}
        className="relative bg-muted/30 rounded-lg overflow-visible mockup-capture-area"
        style={{ 
          aspectRatio: '3/4',
          transform: `scale(${zoom})`,
          transformOrigin: 'center center',
          isolation: 'isolate',
        }}
        onClick={() => setSelectedOverlay(null)}
        data-testid="mockup-canvas"
      >
        {viewImage ? (
          <img
            src={viewImage}
            alt={`${productName} - ${activeView}`}
            className="w-full h-full object-contain"
            style={shouldMirrorMainImage ? { transform: 'scaleX(-1)' } : undefined}
            draggable={false}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
            No product image
          </div>
        )}
        
        {showFallbackNotice && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-muted/90 text-muted-foreground text-xs px-3 py-1.5 rounded-full border flex items-center gap-1.5" data-capture-hide>
            <Info className="h-3 w-3" />
            <span>Showing front view (no {activeView} photo available)</span>
          </div>
        )}

        {/* Artwork overlays - clean without borders */}
        {locationsInView.map(locationId => {
          const pos = LOCATION_POSITIONS[locationId] || { x: 50, y: 50 };
          const zoneSpec = PRINT_ZONE_SPECS[locationId];
          if (!zoneSpec) return null;
          
          const design = getDesignForLocation(locationId);
          const settings = locationSettings[locationId];
          
          // Only show if there's artwork assigned
          if (!design || !settings) return null;
          
          return (
            <div
              key={`zone-${locationId}`}
              className="absolute overflow-visible"
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                width: `${zoneSpec.widthPercent}%`,
                height: `${zoneSpec.heightPercent}%`,
                transform: 'translate(-50%, -50%)',
              }}
              data-testid={`print-zone-${locationId}`}
            >
              <ArtworkOverlay
                design={design}
                locationId={locationId}
                settings={settings}
                containerWidth={containerWidth}
                artworkState={getArtworkState(locationId)}
                onResize={(w, h) => handleResize(locationId, w, h)}
                onRotate={(deg) => handleRotate(locationId, deg)}
                onMove={(x, y) => handleMove(locationId, x, y)}
                onRemove={() => onAssignDesign(locationId, null)}
                isSelected={selectedOverlay === locationId}
                onSelect={() => setSelectedOverlay(locationId)}
                colorEraseMode={colorEraseMode}
                erasedColors={getErasedColors(design.id)}
                onEraseColor={(color) => addErasedColor(design.id, color)}
              />
            </div>
          );
        })}
      </div>
    );
  };

  // Track which location is showing its design picker
  const [pickerLocation, setPickerLocation] = useState<string | null>(null);
  
  // Close picker when clicking outside
  useEffect(() => {
    if (!pickerLocation) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-design-picker]')) {
        setPickerLocation(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [pickerLocation]);

  // Simple location panel - tap a location to place your uploaded design
  const renderSimpleLocationPanel = () => {
    // Group locations by view for clarity
    const frontLocations = printLocations.filter(l => ['front-center', 'left-chest', 'right-chest'].includes(l.id));
    const backLocations = printLocations.filter(l => ['back-center'].includes(l.id));
    const sleeveLocations = printLocations.filter(l => ['left-sleeve', 'right-sleeve'].includes(l.id));
    
    const renderLocationButton = (location: PrintLocation) => {
      const isActive = selectedLocations.includes(location.id);
      const assignedDesignId = designAssignments[location.id];
      const assignedDesign = designs.find(d => d.id === assignedDesignId);
      const showPicker = pickerLocation === location.id;
      
      const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        
        if (designs.length === 0) return;
        
        if (designs.length === 1) {
          if (isActive) {
            onToggleLocation?.(location.id);
            onAssignDesign(location.id, null);
          } else {
            onToggleLocation?.(location.id);
            onAssignDesign(location.id, designs[0].id);
          }
        } else {
          setPickerLocation(showPicker ? null : location.id);
        }
      };
      
      const handleSelectDesign = (designId: string) => {
        if (!isActive) {
          onToggleLocation?.(location.id);
        }
        onAssignDesign(location.id, designId);
        setPickerLocation(null);
      };
      
      const handleRemoveDesign = () => {
        onToggleLocation?.(location.id);
        onAssignDesign(location.id, null);
        setPickerLocation(null);
      };
      
      return (
        <div key={location.id} className="relative" data-design-picker>
          <button
            onClick={handleClick}
            className={`relative flex flex-col items-center gap-1 p-3 rounded-lg border-2 transition-all min-w-[70px] ${
              isActive 
                ? 'border-primary bg-primary/10' 
                : 'border-muted hover:border-muted-foreground/50 hover:bg-muted/50'
            }`}
            data-testid={`location-toggle-${location.id}`}
          >
            {/* Design preview or placeholder */}
            <div className="w-12 h-12 rounded bg-muted/50 flex items-center justify-center overflow-hidden">
              {assignedDesign?.previewUrl ? (
                <img 
                  src={assignedDesign.previewUrl} 
                  alt={assignedDesign.fileName}
                  className="w-full h-full object-contain"
                />
              ) : assignedDesign ? (
                <div className={`${getFileTypeInfo(assignedDesign.fileName).color} text-white text-[8px] font-bold px-1 rounded`}>
                  {getFileTypeInfo(assignedDesign.fileName).extension}
                </div>
              ) : (
                <Plus className="h-5 w-5 text-muted-foreground/60" />
              )}
            </div>
            <span className="text-xs text-center leading-tight font-medium">{location.label}</span>
            {isActive && (
              <div className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-primary rounded-full flex items-center justify-center shadow-sm">
                <Check className="h-3 w-3 text-primary-foreground" />
              </div>
            )}
          </button>
          
          {/* Design picker popup */}
          {showPicker && designs.length > 1 && (
            <div 
              data-design-picker
              className="absolute top-full left-0 mt-2 z-50 bg-background border rounded-lg shadow-lg p-3 min-w-[160px]"
            >
              <p className="text-xs text-muted-foreground mb-2 font-medium">Choose a design:</p>
              <div className="space-y-1">
                {designs.map(design => (
                  <button
                    key={design.id}
                    onClick={(e) => { e.stopPropagation(); handleSelectDesign(design.id); }}
                    className={`flex items-center gap-2 w-full p-2 rounded-md transition-colors ${
                      assignedDesignId === design.id 
                        ? 'bg-primary/10 border border-primary' 
                        : 'hover:bg-muted/50 border border-transparent'
                    }`}
                    data-testid={`picker-design-${design.id}`}
                  >
                    <div className="w-10 h-10 rounded bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                      {design.previewUrl ? (
                        <img src={design.previewUrl} alt={design.fileName} className="w-full h-full object-contain" />
                      ) : (
                        <div className={`${getFileTypeInfo(design.fileName).color} text-white text-[6px] font-bold px-1 rounded`}>
                          {getFileTypeInfo(design.fileName).extension}
                        </div>
                      )}
                    </div>
                    <span className="text-sm truncate flex-1 text-left">{design.fileName}</span>
                    {assignedDesignId === design.id && (
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                    )}
                  </button>
                ))}
                {isActive && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleRemoveDesign(); }}
                    className="flex items-center gap-2 w-full p-2 rounded-md hover:bg-destructive/10 text-destructive transition-colors mt-2 border-t pt-3"
                    data-testid="picker-remove"
                  >
                    <X className="h-4 w-4" />
                    <span className="text-sm">Remove from {location.label}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      );
    };
    
    return (
      <div className="space-y-4">
        <div>
          <Label className="text-sm font-medium">Where do you want your design?</Label>
          <p className="text-xs text-muted-foreground mt-1">
            {designs.length > 1 ? "Tap to choose which design goes where" : "Tap to add or remove"}
          </p>
        </div>
        
        {/* Front locations */}
        <div className="space-y-1">
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">Front</span>
          <div className="flex gap-2 flex-wrap">
            {frontLocations.map(renderLocationButton)}
          </div>
        </div>
        
        {/* Back locations */}
        <div className="space-y-1">
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">Back</span>
          <div className="flex gap-2 flex-wrap">
            {backLocations.map(renderLocationButton)}
          </div>
        </div>
        
        {/* Sleeve locations */}
        <div className="space-y-1">
          <span className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">Sleeves</span>
          <div className="flex gap-2 flex-wrap">
            {sleeveLocations.map(renderLocationButton)}
          </div>
        </div>
      </div>
    );
  };

  // Show product preview even without designs - just hide design-specific controls
  const hasDesigns = designs.length > 0;

  return (
    <div className="space-y-4">
      {/* Top toolbar - only show when designs exist */}
      {hasDesigns && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={colorEraseMode ? "default" : "outline"}
              onClick={() => setColorEraseMode(!colorEraseMode)}
              data-testid="button-color-erase"
            >
              <Eraser className="h-4 w-4 mr-1" />
              Color Erase
            </Button>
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
              onClick={resetAll}
              data-testid="button-reset-mockup"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Color erase mode info - only when designs exist */}
      {hasDesigns && colorEraseMode && (
        <div className="bg-primary/10 border border-primary/20 rounded-lg p-3 text-sm space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium">Color Erase Mode Active</p>
            {Object.values(erasedColorsMap).some(colors => colors.length > 0) && (
              <Button size="sm" variant="outline" onClick={clearErasedColors} data-testid="button-clear-erased">
                Clear All
              </Button>
            )}
          </div>
          <p className="text-muted-foreground">Click on a color in your design to remove it. This helps visualize how your design will look when printed.</p>
          {Object.entries(erasedColorsMap).map(([designId, colors]) => {
            if (colors.length === 0) return null;
            const design = designs.find(d => d.id === designId);
            return (
              <div key={designId} className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground">{design?.fileName}:</span>
                {colors.map((color, i) => (
                  <div
                    key={i}
                    className="w-5 h-5 rounded border border-border"
                    style={{ backgroundColor: color }}
                    title={`Erased: ${color}`}
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Main layout - stacks vertically on mobile for larger mockup */}
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Top row on mobile: View thumbnails + Main mockup */}
        <div className="flex gap-4 flex-1">
          {/* Left side - View thumbnails */}
          <div className="flex flex-col gap-2 flex-shrink-0">
            {availableViews.map(view => renderViewThumbnail(view as 'front' | 'back' | 'left' | 'right'))}
          </div>

          {/* Center - Main mockup - takes full remaining width on mobile */}
          <div className="flex-1 min-w-0">
            {renderMockup()}
          </div>
        </div>

        {/* Right side - Simple location panel - full width on mobile, fixed width on desktop */}
        <div className="w-full lg:w-52 space-y-4">
          {onToggleLocation && renderSimpleLocationPanel()}
        </div>
      </div>

      {/* Color variants row */}
      {colorVariants.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">Product Colors</Label>
            {colorVariants.length > 8 && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setShowAllColors(!showAllColors)}
                data-testid="button-toggle-all-colors"
              >
                {showAllColors ? 'Show Less' : `Show All ${colorVariants.length} Colors`}
              </Button>
            )}
          </div>
          <div className="flex gap-2 flex-wrap">
            {(showAllColors ? colorVariants : colorVariants.slice(0, 8)).map(variant => (
              <div
                key={variant.colorName}
                className={`relative w-12 h-12 rounded border-2 cursor-pointer overflow-hidden transition-all ${
                  selectedColor === variant.colorName ? 'border-primary ring-2 ring-primary/20' : 'border-muted hover:border-muted-foreground/50'
                }`}
                onClick={() => onColorChange?.(variant.colorName)}
                title={variant.colorName}
                data-testid={`color-variant-${variant.colorName}`}
              >
                {variant.imageUrl ? (
                  <img 
                    src={variant.imageUrl.startsWith('http') ? variant.imageUrl : `https://www.ssactivewear.com/${variant.imageUrl}`}
                    alt={variant.colorName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div 
                    className="w-full h-full"
                    style={{ backgroundColor: variant.colorHex || '#ccc' }}
                  />
                )}
                {selectedColor === variant.colorName && (
                  <div className="absolute top-0.5 right-0.5 w-3 h-3 bg-primary rounded-full flex items-center justify-center">
                    <Check className="h-2 w-2 text-primary-foreground" />
                  </div>
                )}
              </div>
            ))}
            {!showAllColors && colorVariants.length > 8 && (
              <button
                className="w-12 h-12 rounded border-2 border-dashed border-muted flex items-center justify-center text-xs text-muted-foreground cursor-pointer hover:border-primary hover:text-primary transition-colors"
                onClick={() => setShowAllColors(true)}
                data-testid="button-expand-colors"
              >
                +{colorVariants.length - 8}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Instructions - only show when there are designs placed */}
      {selectedLocations.length > 0 && (
        <div className="bg-muted/50 rounded-lg p-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Move className="h-4 w-4" />
            <span>Click your design to drag, resize, or rotate it.</span>
          </div>
        </div>
      )}
    </div>
  );
}
