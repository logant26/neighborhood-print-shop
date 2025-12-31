import { useState, useRef, useCallback, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { 
  Type, Image, Layout, Trash2, Move, RotateCw, 
  ZoomIn, ZoomOut, Download, Undo, Redo, Copy,
  AlignLeft, AlignCenter, AlignRight, Bold, Italic,
  Star, Heart, Circle, Square, Triangle, Hexagon,
  Crown, Shield, Award, Flame, Zap, Target, 
  Music, Camera, Gamepad2, Palette, Brush, Sparkles,
  Upload, Layers, ChevronUp, ChevronDown, Eye, EyeOff,
  Users, Hash, RotateCcw, FlipHorizontal, Sun, Moon,
  GraduationCap, Trophy, PartyPopper, Briefcase, Building2, Coffee,
  Dumbbell, Bike, Mountain, Waves, Plane, Utensils,
  Gift, Cake, Baby, Dog, Cat, Leaf, Loader2
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface SSProductColor {
  colorName: string;
  colorCode: string;
  colorHex: string;
  colorFrontImage: string;
  colorBackImage: string;
  colorSideImage: string;
}

interface DesignElement {
  id: string;
  type: "text" | "clipart" | "shape" | "image";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  content: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  textAlign?: string;
  color: string;
  icon?: string;
  visible: boolean;
  locked: boolean;
  arcAngle?: number;
  shadowEnabled?: boolean;
  shadowColor?: string;
  shadowBlur?: number;
  outlineEnabled?: boolean;
  outlineColor?: string;
  outlineWidth?: number;
  imageUrl?: string;
  printArea: PrintArea;
}

type PrintArea = "front" | "back" | "left-sleeve" | "right-sleeve";

interface Template {
  id: string;
  name: string;
  category: string;
  elements: Omit<DesignElement, "id" | "visible" | "locked" | "printArea">[];
  preview: string;
}

const clipartItems = [
  { id: "star", icon: Star, name: "Star", category: "Shapes" },
  { id: "heart", icon: Heart, name: "Heart", category: "Shapes" },
  { id: "circle", icon: Circle, name: "Circle", category: "Shapes" },
  { id: "square", icon: Square, name: "Square", category: "Shapes" },
  { id: "triangle", icon: Triangle, name: "Triangle", category: "Shapes" },
  { id: "hexagon", icon: Hexagon, name: "Hexagon", category: "Shapes" },
  { id: "crown", icon: Crown, name: "Royalty", category: "Icons" },
  { id: "shield", icon: Shield, name: "Shield", category: "Icons" },
  { id: "award", icon: Award, name: "Award", category: "Icons" },
  { id: "flame", icon: Flame, name: "Flame", category: "Icons" },
  { id: "zap", icon: Zap, name: "Lightning", category: "Icons" },
  { id: "target", icon: Target, name: "Target", category: "Icons" },
  { id: "music", icon: Music, name: "Music", category: "Lifestyle" },
  { id: "camera", icon: Camera, name: "Camera", category: "Lifestyle" },
  { id: "gamepad", icon: Gamepad2, name: "Gaming", category: "Lifestyle" },
  { id: "palette", icon: Palette, name: "Art", category: "Lifestyle" },
  { id: "brush", icon: Brush, name: "Brush", category: "Lifestyle" },
  { id: "sparkles", icon: Sparkles, name: "Sparkles", category: "Effects" },
  { id: "trophy", icon: Trophy, name: "Trophy", category: "Sports" },
  { id: "dumbbell", icon: Dumbbell, name: "Fitness", category: "Sports" },
  { id: "bike", icon: Bike, name: "Cycling", category: "Sports" },
  { id: "mountain", icon: Mountain, name: "Hiking", category: "Sports" },
  { id: "waves", icon: Waves, name: "Swimming", category: "Sports" },
  { id: "graduation", icon: GraduationCap, name: "Graduation", category: "Education" },
  { id: "building", icon: Building2, name: "School", category: "Education" },
  { id: "briefcase", icon: Briefcase, name: "Business", category: "Work" },
  { id: "coffee", icon: Coffee, name: "Coffee", category: "Work" },
  { id: "party", icon: PartyPopper, name: "Party", category: "Events" },
  { id: "gift", icon: Gift, name: "Gift", category: "Events" },
  { id: "cake", icon: Cake, name: "Birthday", category: "Events" },
  { id: "plane", icon: Plane, name: "Travel", category: "Travel" },
  { id: "utensils", icon: Utensils, name: "Food", category: "Lifestyle" },
  { id: "baby", icon: Baby, name: "Baby", category: "Family" },
  { id: "dog", icon: Dog, name: "Dog", category: "Animals" },
  { id: "cat", icon: Cat, name: "Cat", category: "Animals" },
  { id: "leaf", icon: Leaf, name: "Nature", category: "Nature" },
  { id: "sun", icon: Sun, name: "Sun", category: "Nature" },
];

const fontFamilies = [
  "Arial",
  "Georgia", 
  "Times New Roman",
  "Courier New",
  "Verdana",
  "Impact",
  "Comic Sans MS",
  "Trebuchet MS",
  "Palatino",
  "Garamond",
  "Tahoma",
  "Lucida Console",
];

const templates: Template[] = [
  {
    id: "team-sports",
    name: "Team Sports",
    category: "Sports",
    preview: "TEAM NAME",
    elements: [
      { type: "text", x: 150, y: 80, width: 200, height: 50, rotation: 0, content: "TEAM NAME", fontSize: 32, fontFamily: "Impact", fontWeight: "bold", textAlign: "center", color: "#1E40AF" },
      { type: "text", x: 150, y: 140, width: 200, height: 30, rotation: 0, content: "EST. 2024", fontSize: 16, fontFamily: "Arial", textAlign: "center", color: "#374151" },
    ],
  },
  {
    id: "school-spirit",
    name: "School Spirit",
    category: "Education",
    preview: "GO EAGLES",
    elements: [
      { type: "clipart", x: 150, y: 60, width: 60, height: 60, rotation: 0, content: "shield", icon: "shield", color: "#DC2626" },
      { type: "text", x: 150, y: 140, width: 200, height: 40, rotation: 0, content: "GO EAGLES!", fontSize: 28, fontFamily: "Impact", fontWeight: "bold", textAlign: "center", color: "#DC2626" },
    ],
  },
  {
    id: "event-promo",
    name: "Event Promo",
    category: "Events",
    preview: "SUMMER 2024",
    elements: [
      { type: "text", x: 150, y: 60, width: 200, height: 40, rotation: 0, content: "SUMMER", fontSize: 36, fontFamily: "Impact", fontWeight: "bold", textAlign: "center", color: "#F59E0B" },
      { type: "text", x: 150, y: 110, width: 200, height: 30, rotation: 0, content: "FEST 2024", fontSize: 24, fontFamily: "Arial", textAlign: "center", color: "#374151" },
      { type: "clipart", x: 150, y: 160, width: 40, height: 40, rotation: 0, content: "sparkles", icon: "sparkles", color: "#F59E0B" },
    ],
  },
  {
    id: "vintage-badge",
    name: "Vintage Badge",
    category: "Classic",
    preview: "CLASSIC",
    elements: [
      { type: "clipart", x: 150, y: 100, width: 120, height: 120, rotation: 0, content: "circle", icon: "circle", color: "#78716C" },
      { type: "text", x: 150, y: 100, width: 100, height: 30, rotation: 0, content: "CLASSIC", fontSize: 20, fontFamily: "Georgia", fontWeight: "bold", textAlign: "center", color: "#292524" },
    ],
  },
  {
    id: "minimalist",
    name: "Minimalist",
    category: "Modern",
    preview: "minimal",
    elements: [
      { type: "text", x: 150, y: 100, width: 200, height: 40, rotation: 0, content: "minimal.", fontSize: 28, fontFamily: "Arial", textAlign: "center", color: "#000000" },
    ],
  },
  {
    id: "bold-statement",
    name: "Bold Statement",
    category: "Modern",
    preview: "BOLD",
    elements: [
      { type: "text", x: 150, y: 80, width: 200, height: 60, rotation: 0, content: "BOLD", fontSize: 48, fontFamily: "Impact", fontWeight: "bold", textAlign: "center", color: "#000000" },
      { type: "text", x: 150, y: 140, width: 200, height: 25, rotation: 0, content: "STATEMENT", fontSize: 18, fontFamily: "Arial", textAlign: "center", color: "#6B7280" },
    ],
  },
  {
    id: "jersey-number",
    name: "Jersey Back",
    category: "Sports",
    preview: "00",
    elements: [
      { type: "text", x: 150, y: 60, width: 200, height: 30, rotation: 0, content: "PLAYER NAME", fontSize: 20, fontFamily: "Impact", fontWeight: "bold", textAlign: "center", color: "#1E40AF" },
      { type: "text", x: 150, y: 120, width: 150, height: 80, rotation: 0, content: "00", fontSize: 72, fontFamily: "Impact", fontWeight: "bold", textAlign: "center", color: "#1E40AF" },
    ],
  },
  {
    id: "family-reunion",
    name: "Family Reunion",
    category: "Events",
    preview: "THE SMITHS",
    elements: [
      { type: "text", x: 150, y: 50, width: 200, height: 35, rotation: 0, content: "THE SMITHS", fontSize: 26, fontFamily: "Georgia", fontWeight: "bold", textAlign: "center", color: "#166534" },
      { type: "text", x: 150, y: 90, width: 200, height: 25, rotation: 0, content: "Family Reunion", fontSize: 18, fontFamily: "Georgia", fontStyle: "italic", textAlign: "center", color: "#374151" },
      { type: "text", x: 150, y: 130, width: 200, height: 25, rotation: 0, content: "Summer 2024", fontSize: 16, fontFamily: "Arial", textAlign: "center", color: "#6B7280" },
      { type: "clipart", x: 150, y: 170, width: 40, height: 40, rotation: 0, content: "heart", icon: "heart", color: "#DC2626" },
    ],
  },
  {
    id: "corporate-logo",
    name: "Corporate",
    category: "Business",
    preview: "COMPANY",
    elements: [
      { type: "clipart", x: 150, y: 60, width: 50, height: 50, rotation: 0, content: "briefcase", icon: "briefcase", color: "#1F2937" },
      { type: "text", x: 150, y: 120, width: 200, height: 35, rotation: 0, content: "COMPANY NAME", fontSize: 22, fontFamily: "Arial", fontWeight: "bold", textAlign: "center", color: "#1F2937" },
      { type: "text", x: 150, y: 155, width: 200, height: 20, rotation: 0, content: "Established 2024", fontSize: 12, fontFamily: "Arial", textAlign: "center", color: "#6B7280" },
    ],
  },
  {
    id: "graduation",
    name: "Graduation",
    category: "Education",
    preview: "CLASS OF",
    elements: [
      { type: "clipart", x: 150, y: 50, width: 60, height: 60, rotation: 0, content: "graduation", icon: "graduation", color: "#7C3AED" },
      { type: "text", x: 150, y: 115, width: 200, height: 30, rotation: 0, content: "CLASS OF 2024", fontSize: 24, fontFamily: "Impact", fontWeight: "bold", textAlign: "center", color: "#7C3AED" },
      { type: "text", x: 150, y: 155, width: 200, height: 25, rotation: 0, content: "High School Name", fontSize: 16, fontFamily: "Georgia", textAlign: "center", color: "#374151" },
    ],
  },
  {
    id: "5k-run",
    name: "5K Run/Walk",
    category: "Sports",
    preview: "5K RUN",
    elements: [
      { type: "text", x: 150, y: 50, width: 200, height: 45, rotation: 0, content: "5K RUN", fontSize: 40, fontFamily: "Impact", fontWeight: "bold", textAlign: "center", color: "#059669" },
      { type: "text", x: 150, y: 95, width: 200, height: 25, rotation: 0, content: "FOR A CAUSE", fontSize: 18, fontFamily: "Arial", textAlign: "center", color: "#374151" },
      { type: "clipart", x: 150, y: 145, width: 50, height: 50, rotation: 0, content: "heart", icon: "heart", color: "#DC2626" },
      { type: "text", x: 150, y: 185, width: 200, height: 20, rotation: 0, content: "City Name - Date", fontSize: 12, fontFamily: "Arial", textAlign: "center", color: "#6B7280" },
    ],
  },
  {
    id: "birthday-party",
    name: "Birthday Party",
    category: "Events",
    preview: "BIRTHDAY",
    elements: [
      { type: "clipart", x: 100, y: 60, width: 40, height: 40, rotation: -15, content: "party", icon: "party", color: "#EC4899" },
      { type: "clipart", x: 200, y: 60, width: 40, height: 40, rotation: 15, content: "cake", icon: "cake", color: "#F59E0B" },
      { type: "text", x: 150, y: 110, width: 200, height: 35, rotation: 0, content: "Happy Birthday!", fontSize: 26, fontFamily: "Comic Sans MS", fontWeight: "bold", textAlign: "center", color: "#7C3AED" },
      { type: "text", x: 150, y: 155, width: 200, height: 30, rotation: 0, content: "NAME", fontSize: 22, fontFamily: "Comic Sans MS", textAlign: "center", color: "#EC4899" },
    ],
  },
];

const colorPalette = [
  "#000000", "#FFFFFF", "#EF4444", "#F97316", "#F59E0B", "#EAB308",
  "#84CC16", "#22C55E", "#10B981", "#14B8A6", "#06B6D4", "#0EA5E9",
  "#3B82F6", "#6366F1", "#8B5CF6", "#A855F7", "#D946EF", "#EC4899",
  "#F43F5E", "#78716C", "#374151", "#1F2937", "#7C3AED", "#DC2626",
  "#166534", "#0D9488", "#0369A1", "#4338CA", "#9333EA", "#BE185D",
];


interface DesignEditorProps {
  onDesignUpdate?: (elements: DesignElement[]) => void;
}

export default function DesignEditor({ onDesignUpdate }: DesignEditorProps) {
  const [elements, setElements] = useState<DesignElement[]>([]);
  const [selectedElement, setSelectedElement] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("text");
  const [newText, setNewText] = useState("Your Text Here");
  const [clipartSearch, setClipartSearch] = useState("");
  const [zoom, setZoom] = useState(100);
  const [history, setHistory] = useState<DesignElement[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [resizeCorner, setResizeCorner] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [printArea, setPrintArea] = useState<PrintArea>("front");
  const [selectedColorName, setSelectedColorName] = useState<string>("White");
  const [showLayers, setShowLayers] = useState(true);
  const [namesNumbersEnabled, setNamesNumbersEnabled] = useState(false);
  const [namesNumbersList, setNamesNumbersList] = useState<{name: string; number: string}[]>([
    { name: "", number: "" }
  ]);

  const { data: ssProductData, isLoading: isLoadingProducts } = useQuery<{ success: boolean; products: SSProductColor[] }>({
    queryKey: ['/api/ss-activewear/products', '3214'],
  });

  const fallbackColors: SSProductColor[] = [
    { colorName: "White", colorCode: "00", colorHex: "#FFFFFF", colorFrontImage: "", colorBackImage: "", colorSideImage: "" },
    { colorName: "Black", colorCode: "01", colorHex: "#1F2937", colorFrontImage: "", colorBackImage: "", colorSideImage: "" },
    { colorName: "Navy", colorCode: "02", colorHex: "#1E3A5F", colorFrontImage: "", colorBackImage: "", colorSideImage: "" },
    { colorName: "Red", colorCode: "03", colorHex: "#DC2626", colorFrontImage: "", colorBackImage: "", colorSideImage: "" },
    { colorName: "Royal", colorCode: "04", colorHex: "#2563EB", colorFrontImage: "", colorBackImage: "", colorSideImage: "" },
    { colorName: "Forest Green", colorCode: "05", colorHex: "#166534", colorFrontImage: "", colorBackImage: "", colorSideImage: "" },
    { colorName: "Maroon", colorCode: "06", colorHex: "#7F1D1D", colorFrontImage: "", colorBackImage: "", colorSideImage: "" },
    { colorName: "Sport Grey", colorCode: "07", colorHex: "#6B7280", colorFrontImage: "", colorBackImage: "", colorSideImage: "" },
  ];

  const availableColors = ssProductData?.products?.length ? ssProductData.products : fallbackColors;
  const selectedColor = availableColors.find(c => c.colorName === selectedColorName) || availableColors[0];
  
  const getShirtImage = () => {
    if (!selectedColor) return '';
    if (printArea === 'front') return selectedColor.colorFrontImage;
    if (printArea === 'back') return selectedColor.colorBackImage;
    // Use front image for sleeves since API doesn't have separate sleeve images
    if (printArea === 'left-sleeve' || printArea === 'right-sleeve') return selectedColor.colorFrontImage;
    return selectedColor.colorSideImage || selectedColor.colorFrontImage;
  };
  
  const colorHexMap: Record<string, string> = {
    "White": "#FFFFFF",
    "Black": "#1F2937",
    "Navy": "#1E3A5F",
    "Red": "#DC2626",
    "Royal": "#2563EB",
    "Forest Green": "#166534",
    "Maroon": "#7F1D1D",
    "Sport Grey": "#6B7280",
    "Orange": "#EA580C",
    "Purple": "#7C3AED",
    "Gold": "#CA8A04",
    "Heliconia": "#EC4899",
    "Carolina Blue": "#5B9BD5",
    "Kelly Green": "#22C55E",
    "Charcoal": "#374151",
    "Ash Grey": "#9CA3AF",
  };

  const addToHistory = useCallback((newElements: DesignElement[]) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newElements);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [history, historyIndex]);

  const updateElements = useCallback((newElements: DesignElement[]) => {
    setElements(newElements);
    addToHistory(newElements);
    onDesignUpdate?.(newElements);
  }, [addToHistory, onDesignUpdate]);

  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setElements(history[historyIndex - 1]);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setElements(history[historyIndex + 1]);
    }
  };

  const generateId = () => `element-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const addTextElement = () => {
    const newElement: DesignElement = {
      id: generateId(),
      type: "text",
      x: 150,
      y: 100,
      width: 200,
      height: 40,
      rotation: 0,
      content: newText,
      fontSize: 24,
      fontFamily: "Arial",
      fontWeight: "normal",
      fontStyle: "normal",
      textAlign: "center",
      color: "#000000",
      visible: true,
      locked: false,
      arcAngle: 0,
      shadowEnabled: false,
      shadowColor: "#000000",
      shadowBlur: 4,
      outlineEnabled: false,
      outlineColor: "#FFFFFF",
      outlineWidth: 2,
      printArea,
    };
    updateElements([...elements, newElement]);
    setSelectedElement(newElement.id);
  };

  const addClipartElement = (clipart: typeof clipartItems[0]) => {
    const newElement: DesignElement = {
      id: generateId(),
      type: "clipart",
      x: 150,
      y: 100,
      width: 60,
      height: 60,
      rotation: 0,
      content: clipart.id,
      icon: clipart.id,
      color: "#000000",
      visible: true,
      locked: false,
      printArea,
    };
    updateElements([...elements, newElement]);
    setSelectedElement(newElement.id);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      alert("File size must be less than 10MB");
      return;
    }
    
    const isImage = file.type.startsWith("image/") || /\.(png|jpg|jpeg)$/i.test(file.name);
    const isVectorOrPdf = /\.(ai|eps|pdf)$/i.test(file.name);
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const imageUrl = isImage ? (event.target?.result as string) : undefined;
      const newElement: DesignElement = {
        id: generateId(),
        type: "image",
        x: 200,
        y: 160,
        width: 120,
        height: 120,
        rotation: 0,
        content: file.name,
        imageUrl,
        color: "#000000",
        visible: true,
        locked: false,
        printArea,
      };
      updateElements([...elements, newElement]);
      setSelectedElement(newElement.id);
    };
    reader.readAsDataURL(file);
  };

  const applyTemplate = (template: Template) => {
    const newElements = template.elements.map(el => ({
      ...el,
      id: generateId(),
      visible: true,
      locked: false,
      printArea,
    }));
    const otherAreaElements = elements.filter(el => el.printArea !== printArea);
    updateElements([...otherAreaElements, ...newElements]);
    setSelectedElement(null);
  };

  const updateElement = (id: string, updates: Partial<DesignElement>) => {
    const newElements = elements.map(el => 
      el.id === id ? { ...el, ...updates } : el
    );
    updateElements(newElements);
  };

  const deleteElement = (id: string) => {
    updateElements(elements.filter(el => el.id !== id));
    if (selectedElement === id) {
      setSelectedElement(null);
    }
  };

  const duplicateElement = (id: string) => {
    const element = elements.find(el => el.id === id);
    if (element) {
      const newElement = {
        ...element,
        id: generateId(),
        x: element.x + 20,
        y: element.y + 20,
      };
      updateElements([...elements, newElement]);
      setSelectedElement(newElement.id);
    }
  };

  const moveElementInStack = (id: string, direction: "up" | "down") => {
    const index = elements.findIndex(el => el.id === id);
    if (index === -1) return;
    
    const newElements = [...elements];
    if (direction === "up" && index < elements.length - 1) {
      [newElements[index], newElements[index + 1]] = [newElements[index + 1], newElements[index]];
    } else if (direction === "down" && index > 0) {
      [newElements[index], newElements[index - 1]] = [newElements[index - 1], newElements[index]];
    }
    updateElements(newElements);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent, elementId: string) => {
    e.stopPropagation();
    const element = elements.find(el => el.id === elementId);
    if (element?.locked) return;
    
    setSelectedElement(elementId);
    if (element && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const scale = zoom / 100;
      setDragOffset({
        x: (e.clientX - rect.left) / scale - element.x,
        y: (e.clientY - rect.top) / scale - element.y,
      });
      setIsDragging(true);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (isDragging && selectedElement && canvasRef.current) {
      const element = elements.find(el => el.id === selectedElement);
      if (element?.locked) return;
      
      const rect = canvasRef.current.getBoundingClientRect();
      const scale = zoom / 100;
      const newX = (e.clientX - rect.left) / scale - dragOffset.x;
      const newY = (e.clientY - rect.top) / scale - dragOffset.y;
      
      setElements(prev => prev.map(el => 
        el.id === selectedElement 
          ? { ...el, x: Math.max(0, Math.min(300, newX)), y: Math.max(0, Math.min(200, newY)) }
          : el
      ));
    }
  };

  const handleCanvasMouseUp = () => {
    if (isDragging) {
      setIsDragging(false);
      addToHistory(elements);
    }
  };

  const selectedEl = elements.find(el => el.id === selectedElement);

  const filteredClipart = clipartItems.filter(item => 
    item.name.toLowerCase().includes(clipartSearch.toLowerCase()) ||
    item.category.toLowerCase().includes(clipartSearch.toLowerCase())
  );

  const clipartCategories = Array.from(new Set(clipartItems.map(c => c.category)));

  const getClipartIcon = (iconId: string) => {
    const item = clipartItems.find(c => c.id === iconId);
    return item?.icon;
  };

  const getTextStyle = (el: DesignElement): React.CSSProperties => {
    const style: React.CSSProperties = {
      fontSize: el.fontSize,
      fontFamily: el.fontFamily,
      fontWeight: el.fontWeight,
      fontStyle: el.fontStyle,
      textAlign: el.textAlign as any,
      color: el.color,
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: el.textAlign === 'left' ? 'flex-start' : el.textAlign === 'right' ? 'flex-end' : 'center',
      whiteSpace: 'nowrap',
      overflow: 'visible',
    };
    
    if (el.shadowEnabled) {
      style.textShadow = `2px 2px ${el.shadowBlur || 4}px ${el.shadowColor || '#000000'}`;
    }
    
    if (el.outlineEnabled) {
      style.WebkitTextStroke = `${el.outlineWidth || 2}px ${el.outlineColor || '#FFFFFF'}`;
    }
    
    return style;
  };

  const addNamesNumbersRow = () => {
    setNamesNumbersList([...namesNumbersList, { name: "", number: "" }]);
  };

  const updateNamesNumbers = (index: number, field: "name" | "number", value: string) => {
    const updated = [...namesNumbersList];
    updated[index][field] = value;
    setNamesNumbersList(updated);
  };

  const removeNamesNumbersRow = (index: number) => {
    if (namesNumbersList.length > 1) {
      setNamesNumbersList(namesNumbersList.filter((_, i) => i !== index));
    }
  };

  const applyNamesNumbers = () => {
    const validEntries = namesNumbersList.filter(item => item.name.trim() || item.number.trim());
    if (validEntries.length === 0) return;
    
    const firstEntry = validEntries[0];
    const newElements: DesignElement[] = [];
    
    if (firstEntry.name.trim()) {
      newElements.push({
        id: generateId(),
        type: "text",
        x: 150,
        y: 60,
        width: 200,
        height: 30,
        rotation: 0,
        content: firstEntry.name.toUpperCase(),
        fontSize: 20,
        fontFamily: "Impact",
        fontWeight: "bold",
        fontStyle: "normal",
        textAlign: "center",
        color: "#000000",
        visible: true,
        locked: false,
        printArea: "back",
      });
    }
    
    if (firstEntry.number.trim()) {
      newElements.push({
        id: generateId(),
        type: "text",
        x: 150,
        y: 120,
        width: 150,
        height: 80,
        rotation: 0,
        content: firstEntry.number,
        fontSize: 72,
        fontFamily: "Impact",
        fontWeight: "bold",
        fontStyle: "normal",
        textAlign: "center",
        color: "#000000",
        visible: true,
        locked: false,
        printArea: "back",
      });
    }
    
    if (newElements.length > 0) {
      updateElements([...elements, ...newElements]);
      setPrintArea("back");
      setSelectedElement(newElements[0].id);
    }
  };

  const handlePrintAreaChange = (area: PrintArea) => {
    if (selectedElement) {
      const selectedEl = elements.find(el => el.id === selectedElement);
      if (selectedEl && selectedEl.printArea !== area) {
        setSelectedElement(null);
      }
    }
    setPrintArea(area);
  };

  const printAreaLabels: Record<PrintArea, string> = {
    "front": "Front",
    "back": "Back", 
    "left-sleeve": "Left Sleeve",
    "right-sleeve": "Right Sleeve",
  };

  return (
    <div className="grid lg:grid-cols-4 gap-6">
      <div className="lg:col-span-3 space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-4">
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-5 w-5" />
                  Design Canvas
                </CardTitle>
                <div className="flex gap-1">
                  {(["front", "back", "left-sleeve", "right-sleeve"] as PrintArea[]).map((area) => (
                    <Button
                      key={area}
                      size="sm"
                      variant={printArea === area ? "default" : "outline"}
                      onClick={() => handlePrintAreaChange(area)}
                      data-testid={`button-print-area-${area}`}
                    >
                      {printAreaLabels[area]}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="icon" variant="ghost" onClick={undo} disabled={historyIndex === 0} data-testid="button-undo">
                  <Undo className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={redo} disabled={historyIndex === history.length - 1} data-testid="button-redo">
                  <Redo className="h-4 w-4" />
                </Button>
                <div className="flex items-center gap-1 border rounded-md px-2">
                  <Button size="icon" variant="ghost" onClick={() => setZoom(z => Math.max(50, z - 10))} data-testid="button-zoom-out">
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                  <span className="text-sm w-12 text-center">{zoom}%</span>
                  <Button size="icon" variant="ghost" onClick={() => setZoom(z => Math.min(150, z + 10))} data-testid="button-zoom-in">
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <div 
                className="flex-1 border-2 border-dashed rounded-lg bg-muted/30 flex items-center justify-center p-4 overflow-hidden"
                onClick={() => setSelectedElement(null)}
              >
                <div className="relative">
                  {isLoadingProducts ? (
                    <div 
                      className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center"
                      style={{ 
                        width: 480 * (zoom / 100), 
                        height: 400 * (zoom / 100),
                        top: -40 * (zoom / 100),
                      }}
                    >
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : getShirtImage() ? (
                    <img 
                      src={getShirtImage()}
                      alt={`Gildan 5000 ${selectedColorName} ${printArea} view`}
                      className="absolute left-1/2 -translate-x-1/2 object-contain pointer-events-none"
                      style={{ 
                        width: 480 * (zoom / 100), 
                        height: 400 * (zoom / 100),
                        top: -40 * (zoom / 100),
                      }}
                    />
                  ) : (
                    <div 
                      className="absolute left-1/2 -translate-x-1/2 rounded-lg flex items-center justify-center"
                      style={{ 
                        width: 400 * (zoom / 100), 
                        height: 380 * (zoom / 100),
                        top: -30 * (zoom / 100),
                        backgroundColor: selectedColor?.colorHex || "#FFFFFF",
                        border: selectedColor?.colorHex === "#FFFFFF" ? "1px solid #E5E7EB" : "none",
                      }}
                    >
                      <span className="text-xs" style={{ color: (selectedColor?.colorHex === "#FFFFFF" || selectedColorName === "Ash Grey") ? "#374151" : "#FFFFFF" }}>
                        {selectedColorName} T-Shirt
                      </span>
                    </div>
                  )}
                  <div
                    ref={canvasRef}
                    className="relative rounded shadow-sm border border-dashed border-gray-400/50"
                    style={{ 
                      width: 400 * (zoom / 100), 
                      height: 320 * (zoom / 100),
                      backgroundColor: 'transparent',
                    }}
                    onMouseMove={handleCanvasMouseMove}
                    onMouseUp={handleCanvasMouseUp}
                    onMouseLeave={handleCanvasMouseUp}
                    data-testid="design-canvas"
                  >
                    <div 
                      className="absolute inset-0"
                      style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}
                    >
                      {elements.filter(el => el.visible && el.printArea === printArea).map((el) => {
                        const IconComponent = el.type === "clipart" ? getClipartIcon(el.icon || "") : null;
                        
                        return (
                          <div
                            key={el.id}
                            className={`absolute ${el.locked ? 'cursor-not-allowed' : 'cursor-move'} ${selectedElement === el.id ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                            style={{
                              left: el.x - el.width / 2,
                              top: el.y - el.height / 2,
                              width: el.width,
                              height: el.height,
                              transform: `rotate(${el.rotation}deg)`,
                              opacity: el.locked ? 0.7 : 1,
                            }}
                            onMouseDown={(e) => handleCanvasMouseDown(e, el.id)}
                            data-testid={`element-${el.id}`}
                          >
                            {el.type === "text" && (
                              <div style={getTextStyle(el)}>
                                {el.content}
                              </div>
                            )}
                            {el.type === "clipart" && IconComponent && (
                              <IconComponent 
                                className="w-full h-full" 
                                style={{ color: el.color }}
                              />
                            )}
                            {el.type === "image" && el.imageUrl && (
                              <img 
                                src={el.imageUrl} 
                                alt={el.content}
                                className="w-full h-full object-contain"
                                draggable={false}
                              />
                            )}
                            {el.type === "image" && !el.imageUrl && (
                              <div className="w-full h-full bg-muted rounded flex flex-col items-center justify-center text-muted-foreground border-2 border-dashed">
                                <Upload className="h-6 w-6 mb-1" />
                                <span className="text-xs text-center px-1 truncate w-full">{el.content}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      
                      {elements.filter(el => el.printArea === printArea).length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
                          Add text or upload your design
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              {showLayers && (
                <Card className="w-48 flex-shrink-0">
                  <CardHeader className="py-2 px-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Layers className="h-4 w-4" />
                      Layers
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-2">
                    <ScrollArea className="h-40">
                      <div className="space-y-1">
                        {[...elements].filter(el => el.printArea === printArea).reverse().map((el, idx) => (
                          <div 
                            key={el.id}
                            className={`flex items-center gap-1 p-1.5 rounded text-xs cursor-pointer ${selectedElement === el.id ? 'bg-primary/10' : 'hover-elevate'}`}
                            onClick={() => setSelectedElement(el.id)}
                            data-testid={`layer-${el.id}`}
                          >
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              className="h-5 w-5"
                              onClick={(e) => { e.stopPropagation(); updateElement(el.id, { visible: !el.visible }); }}
                              data-testid={`button-visibility-${el.id}`}
                            >
                              {el.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            </Button>
                            <span className="flex-1 truncate">
                              {el.type === "text" ? el.content.substring(0, 10) : el.type}
                            </span>
                            <div className="flex gap-0.5">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-4 w-4"
                                onClick={(e) => { e.stopPropagation(); moveElementInStack(el.id, "up"); }}
                                disabled={idx === 0}
                                data-testid={`button-layer-up-${el.id}`}
                              >
                                <ChevronUp className="h-3 w-3" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-4 w-4"
                                onClick={(e) => { e.stopPropagation(); moveElementInStack(el.id, "down"); }}
                                disabled={idx === elements.filter(e => e.printArea === printArea).length - 1}
                                data-testid={`button-layer-down-${el.id}`}
                              >
                                <ChevronDown className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                        {elements.filter(el => el.printArea === printArea).length === 0 && (
                          <div className="text-xs text-muted-foreground text-center py-4">
                            No elements yet
                          </div>
                        )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}
            </div>
            
            <div className="mt-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Move className="h-4 w-4" />
                <span>Click and drag elements to reposition</span>
              </div>
              <div className="flex items-center gap-2">
                <Label className="text-sm">Shirt Color:</Label>
                {isLoadingProducts ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ScrollArea className="max-w-xs">
                    <div className="flex gap-1">
                      {availableColors.slice(0, 12).map((color) => (
                        <button
                          key={color.colorName}
                          className={`w-6 h-6 rounded border-2 flex-shrink-0 ${selectedColorName === color.colorName ? 'border-primary ring-2 ring-primary' : 'border-muted'}`}
                          style={{ 
                            backgroundColor: color.colorHex || "#CCCCCC",
                          }}
                          onClick={() => setSelectedColorName(color.colorName)}
                          title={color.colorName}
                          data-testid={`shirt-color-${color.colorName.replace(/\s+/g, '-').toLowerCase()}`}
                        />
                      ))}
                    </div>
                  </ScrollArea>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowLayers(!showLayers)}
                  data-testid="button-toggle-layers"
                >
                  <Layers className="h-4 w-4 mr-1" />
                  {showLayers ? "Hide" : "Show"} Layers
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {selectedEl && (
          <Card data-testid="card-element-properties">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Element Properties</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                <Button size="icon" variant="outline" onClick={() => duplicateElement(selectedEl.id)} data-testid="button-duplicate">
                  <Copy className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="outline" onClick={() => deleteElement(selectedEl.id)} data-testid="button-delete">
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Button 
                  size="icon" 
                  variant={selectedEl.locked ? "default" : "outline"} 
                  onClick={() => updateElement(selectedEl.id, { locked: !selectedEl.locked })}
                  data-testid="button-lock"
                >
                  {selectedEl.locked ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </Button>
                <div className="flex-1" />
                <div className="flex items-center gap-2">
                  <RotateCw className="h-4 w-4 text-muted-foreground" />
                  <Slider
                    value={[selectedEl.rotation]}
                    onValueChange={([v]) => updateElement(selectedEl.id, { rotation: v })}
                    min={-180}
                    max={180}
                    step={5}
                    className="w-24"
                    data-testid="slider-rotation"
                  />
                  <span className="text-sm w-10">{selectedEl.rotation}</span>
                </div>
              </div>

              {selectedEl.type === "text" && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Text Content</Label>
                    <Input
                      value={selectedEl.content}
                      onChange={(e) => updateElement(selectedEl.id, { content: e.target.value })}
                      data-testid="input-text-content"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Font Family</Label>
                      <select
                        className="w-full p-2 border rounded-md bg-background"
                        value={selectedEl.fontFamily}
                        onChange={(e) => updateElement(selectedEl.id, { fontFamily: e.target.value })}
                        data-testid="select-font-family-element"
                      >
                        {fontFamilies.map(font => (
                          <option key={font} value={font} style={{ fontFamily: font }}>{font}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label>Font Size</Label>
                      <Input
                        type="number"
                        value={selectedEl.fontSize}
                        onChange={(e) => updateElement(selectedEl.id, { fontSize: parseInt(e.target.value) || 12 })}
                        min={8}
                        max={72}
                        data-testid="input-font-size"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      size="icon"
                      variant={selectedEl.fontWeight === "bold" ? "default" : "outline"}
                      onClick={() => updateElement(selectedEl.id, { fontWeight: selectedEl.fontWeight === "bold" ? "normal" : "bold" })}
                      data-testid="button-bold"
                    >
                      <Bold className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant={selectedEl.fontStyle === "italic" ? "default" : "outline"}
                      onClick={() => updateElement(selectedEl.id, { fontStyle: selectedEl.fontStyle === "italic" ? "normal" : "italic" })}
                      data-testid="button-italic"
                    >
                      <Italic className="h-4 w-4" />
                    </Button>
                    <div className="h-6 w-px bg-border mx-1" />
                    <Button
                      size="icon"
                      variant={selectedEl.textAlign === "left" ? "default" : "outline"}
                      onClick={() => updateElement(selectedEl.id, { textAlign: "left" })}
                      data-testid="button-align-left"
                    >
                      <AlignLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant={selectedEl.textAlign === "center" ? "default" : "outline"}
                      onClick={() => updateElement(selectedEl.id, { textAlign: "center" })}
                      data-testid="button-align-center"
                    >
                      <AlignCenter className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant={selectedEl.textAlign === "right" ? "default" : "outline"}
                      onClick={() => updateElement(selectedEl.id, { textAlign: "right" })}
                      data-testid="button-align-right"
                    >
                      <AlignRight className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>Text Shadow</Label>
                        <Switch
                          checked={selectedEl.shadowEnabled || false}
                          onCheckedChange={(checked) => updateElement(selectedEl.id, { shadowEnabled: checked })}
                          data-testid="switch-shadow"
                        />
                      </div>
                      {selectedEl.shadowEnabled && (
                        <div className="flex gap-2">
                          <input
                            type="color"
                            value={selectedEl.shadowColor || "#000000"}
                            onChange={(e) => updateElement(selectedEl.id, { shadowColor: e.target.value })}
                            className="w-8 h-8 rounded cursor-pointer"
                            data-testid="input-shadow-color"
                          />
                          <Input
                            type="number"
                            value={selectedEl.shadowBlur || 4}
                            onChange={(e) => updateElement(selectedEl.id, { shadowBlur: parseInt(e.target.value) || 4 })}
                            min={1}
                            max={20}
                            className="w-20"
                            placeholder="Blur"
                            data-testid="input-shadow-blur"
                          />
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>Text Outline</Label>
                        <Switch
                          checked={selectedEl.outlineEnabled || false}
                          onCheckedChange={(checked) => updateElement(selectedEl.id, { outlineEnabled: checked })}
                          data-testid="switch-outline"
                        />
                      </div>
                      {selectedEl.outlineEnabled && (
                        <div className="flex gap-2">
                          <input
                            type="color"
                            value={selectedEl.outlineColor || "#FFFFFF"}
                            onChange={(e) => updateElement(selectedEl.id, { outlineColor: e.target.value })}
                            className="w-8 h-8 rounded cursor-pointer"
                            data-testid="input-outline-color"
                          />
                          <Input
                            type="number"
                            value={selectedEl.outlineWidth || 2}
                            onChange={(e) => updateElement(selectedEl.id, { outlineWidth: parseInt(e.target.value) || 2 })}
                            min={1}
                            max={10}
                            className="w-20"
                            placeholder="Width"
                            data-testid="input-outline-width"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {selectedEl.type !== "image" && (
                <div className="space-y-2">
                  <Label>Color</Label>
                  <div className="flex flex-wrap gap-1">
                    {colorPalette.map(color => (
                      <button
                        key={color}
                        className={`w-6 h-6 rounded border-2 ${selectedEl.color === color ? 'border-primary' : 'border-transparent'}`}
                        style={{ backgroundColor: color }}
                        onClick={() => updateElement(selectedEl.id, { color })}
                        data-testid={`color-${color.replace('#', '')}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Width</Label>
                  <Input
                    type="number"
                    value={selectedEl.width}
                    onChange={(e) => updateElement(selectedEl.id, { width: parseInt(e.target.value) || 50 })}
                    min={20}
                    max={300}
                    data-testid="input-width"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Height</Label>
                  <Input
                    type="number"
                    value={selectedEl.height}
                    onChange={(e) => updateElement(selectedEl.id, { height: parseInt(e.target.value) || 50 })}
                    min={20}
                    max={200}
                    data-testid="input-height"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="space-y-4">
        <Card>
          <CardContent className="pt-4">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid grid-cols-2 w-full">
                <TabsTrigger value="text" data-testid="tab-text">
                  <Type className="h-4 w-4 mr-2" />
                  Add Text
                </TabsTrigger>
                <TabsTrigger value="upload" className="text-xs" data-testid="tab-upload">
                  <Upload className="h-4 w-4 mr-1" />
                  Upload
                </TabsTrigger>
              </TabsList>

              <TabsContent value="text" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Add Text</Label>
                  <Input
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="Enter your text"
                    data-testid="input-new-text"
                  />
                  <Button onClick={addTextElement} className="w-full" data-testid="button-add-text">
                    <Type className="h-4 w-4 mr-2" />
                    Add Text
                  </Button>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm text-muted-foreground">Quick Text Styles</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setNewText("TEAM NAME"); addTextElement(); }} data-testid="button-quick-team">
                      Team Name
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => { setNewText("EST. 2024"); addTextElement(); }} data-testid="button-quick-est">
                      Established
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => { setNewText("PLAYER"); addTextElement(); }} data-testid="button-quick-player">
                      Player Name
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => { setNewText("00"); addTextElement(); }} data-testid="button-quick-number">
                      Number
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="upload" className="space-y-4 mt-4">
                <div className="border-2 border-dashed rounded-lg p-6 text-center">
                  <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground mb-2">
                    Upload your own logo or design
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.ai,.eps,.pdf,image/png,image/jpeg,application/pdf,application/postscript,application/illustrator"
                    onChange={handleImageUpload}
                    className="hidden"
                    data-testid="input-file-upload"
                  />
                  <Button onClick={() => fileInputRef.current?.click()} data-testid="button-upload-image">
                    Choose File
                  </Button>
                  <p className="text-xs text-muted-foreground mt-2">
                    PNG, JPG, AI, EPS, or PDF up to 10MB
                  </p>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="h-4 w-4" />
              Names & Numbers
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm">Enable personalization</Label>
              <Switch 
                checked={namesNumbersEnabled} 
                onCheckedChange={setNamesNumbersEnabled}
                data-testid="switch-names-numbers"
              />
            </div>
            {namesNumbersEnabled && (
              <div className="space-y-2">
                <div className="grid grid-cols-5 gap-2 text-xs text-muted-foreground">
                  <span className="col-span-2">Name</span>
                  <span className="col-span-2">Number</span>
                  <span></span>
                </div>
                {namesNumbersList.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-5 gap-2">
                    <Input
                      className="col-span-2 h-8 text-sm"
                      value={item.name}
                      onChange={(e) => updateNamesNumbers(idx, "name", e.target.value)}
                      placeholder="Name"
                      data-testid={`input-name-${idx}`}
                    />
                    <Input
                      className="col-span-2 h-8 text-sm"
                      value={item.number}
                      onChange={(e) => updateNamesNumbers(idx, "number", e.target.value)}
                      placeholder="##"
                      data-testid={`input-number-${idx}`}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => removeNamesNumbersRow(idx)}
                      disabled={namesNumbersList.length === 1}
                      data-testid={`button-remove-row-${idx}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={addNamesNumbersRow}
                    className="flex-1"
                    data-testid="button-add-name-number"
                  >
                    Add Row
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={applyNamesNumbers}
                    className="flex-1"
                    disabled={!namesNumbersList.some(item => item.name.trim() || item.number.trim())}
                    data-testid="button-apply-names-numbers"
                  >
                    Apply to Back
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Creates name and number elements on the back of the shirt
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
