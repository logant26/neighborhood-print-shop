import { useState, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { 
  Type, Image, Layout, Trash2, Move, RotateCw, 
  ZoomIn, ZoomOut, Download, Undo, Redo, Copy,
  AlignLeft, AlignCenter, AlignRight, Bold, Italic,
  Star, Heart, Circle, Square, Triangle, Hexagon,
  Crown, Shield, Award, Flame, Zap, Target, 
  Music, Camera, Gamepad2, Palette, Brush, Sparkles
} from "lucide-react";

interface DesignElement {
  id: string;
  type: "text" | "clipart" | "shape";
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
}

interface Template {
  id: string;
  name: string;
  category: string;
  elements: Omit<DesignElement, "id">[];
  preview: string;
}

const clipartItems = [
  { id: "star", icon: Star, name: "Star", category: "Shapes" },
  { id: "heart", icon: Heart, name: "Heart", category: "Shapes" },
  { id: "circle", icon: Circle, name: "Circle", category: "Shapes" },
  { id: "square", icon: Square, name: "Square", category: "Shapes" },
  { id: "triangle", icon: Triangle, name: "Triangle", category: "Shapes" },
  { id: "hexagon", icon: Hexagon, name: "Hexagon", category: "Shapes" },
  { id: "crown", icon: Crown, name: "Crown", category: "Icons" },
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
];

const fontFamilies = [
  "Arial",
  "Georgia", 
  "Times New Roman",
  "Courier New",
  "Verdana",
  "Impact",
  "Comic Sans MS",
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
];

const colorPalette = [
  "#000000", "#FFFFFF", "#EF4444", "#F97316", "#F59E0B", "#EAB308",
  "#84CC16", "#22C55E", "#10B981", "#14B8A6", "#06B6D4", "#0EA5E9",
  "#3B82F6", "#6366F1", "#8B5CF6", "#A855F7", "#D946EF", "#EC4899",
  "#F43F5E", "#78716C", "#374151", "#1F2937",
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
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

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
    };
    updateElements([...elements, newElement]);
    setSelectedElement(newElement.id);
  };

  const applyTemplate = (template: Template) => {
    const newElements = template.elements.map(el => ({
      ...el,
      id: generateId(),
    }));
    updateElements(newElements);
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

  const handleCanvasMouseDown = (e: React.MouseEvent, elementId: string) => {
    e.stopPropagation();
    setSelectedElement(elementId);
    const element = elements.find(el => el.id === elementId);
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

  const getClipartIcon = (iconId: string) => {
    const item = clipartItems.find(c => c.id === iconId);
    return item?.icon;
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-5 w-5" />
                Design Canvas
              </CardTitle>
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
            <div 
              className="border-2 border-dashed rounded-lg bg-muted/30 flex items-center justify-center p-4 overflow-hidden"
              onClick={() => setSelectedElement(null)}
            >
              <div
                ref={canvasRef}
                className="relative bg-white rounded shadow-sm"
                style={{ 
                  width: 300 * (zoom / 100), 
                  height: 200 * (zoom / 100),
                  transform: `scale(1)`,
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
                  {elements.map((el) => {
                    const IconComponent = el.type === "clipart" ? getClipartIcon(el.icon || "") : null;
                    
                    return (
                      <div
                        key={el.id}
                        className={`absolute cursor-move ${selectedElement === el.id ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                        style={{
                          left: el.x - el.width / 2,
                          top: el.y - el.height / 2,
                          width: el.width,
                          height: el.height,
                          transform: `rotate(${el.rotation}deg)`,
                        }}
                        onMouseDown={(e) => handleCanvasMouseDown(e, el.id)}
                        data-testid={`element-${el.id}`}
                      >
                        {el.type === "text" && (
                          <div
                            style={{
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
                            }}
                          >
                            {el.content}
                          </div>
                        )}
                        {el.type === "clipart" && IconComponent && (
                          <IconComponent 
                            className="w-full h-full" 
                            style={{ color: el.color }}
                          />
                        )}
                      </div>
                    );
                  })}
                  
                  {elements.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
                      Add text, clipart, or choose a template to start designing
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
              <Move className="h-4 w-4" />
              <span>Click and drag elements to reposition. Click outside to deselect.</span>
            </div>
          </CardContent>
        </Card>

        {selectedEl && (
          <Card data-testid="card-element-properties">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Element Properties</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Button size="icon" variant="outline" onClick={() => duplicateElement(selectedEl.id)} data-testid="button-duplicate">
                  <Copy className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="outline" onClick={() => deleteElement(selectedEl.id)} data-testid="button-delete">
                  <Trash2 className="h-4 w-4" />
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
                  <span className="text-sm w-10">{selectedEl.rotation}°</span>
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

                  <div className="flex items-center gap-2">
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
                </div>
              )}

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
                    onChange={(e) => updateElement(selectedEl.id, { height: parseInt(e.target.value) || 20 })}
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

      <div>
        <Card className="sticky top-20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Design Tools</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="w-full grid grid-cols-3 mx-4 mt-2" style={{ width: 'calc(100% - 2rem)' }}>
                <TabsTrigger value="text" data-testid="tab-text">
                  <Type className="h-4 w-4" />
                </TabsTrigger>
                <TabsTrigger value="clipart" data-testid="tab-clipart">
                  <Image className="h-4 w-4" />
                </TabsTrigger>
                <TabsTrigger value="templates" data-testid="tab-templates">
                  <Layout className="h-4 w-4" />
                </TabsTrigger>
              </TabsList>

              <TabsContent value="text" className="p-4 pt-2 space-y-4">
                <div className="space-y-2">
                  <Label>Add Text</Label>
                  <Input
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="Enter your text..."
                    data-testid="input-new-text"
                  />
                </div>
                <Button className="w-full" onClick={addTextElement} data-testid="button-add-text">
                  <Type className="h-4 w-4 mr-2" />
                  Add Text
                </Button>

                <div className="pt-4 border-t">
                  <Label className="text-sm text-muted-foreground">Quick Text Styles</Label>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        setNewText("HEADLINE");
                        const el: DesignElement = {
                          id: generateId(),
                          type: "text",
                          x: 150, y: 80,
                          width: 200, height: 50,
                          rotation: 0,
                          content: "HEADLINE",
                          fontSize: 36,
                          fontFamily: "Impact",
                          fontWeight: "bold",
                          textAlign: "center",
                          color: "#000000",
                        };
                        updateElements([...elements, el]);
                        setSelectedElement(el.id);
                      }}
                      data-testid="button-quick-headline"
                    >
                      Headline
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        const el: DesignElement = {
                          id: generateId(),
                          type: "text",
                          x: 150, y: 120,
                          width: 200, height: 30,
                          rotation: 0,
                          content: "Subheading",
                          fontSize: 18,
                          fontFamily: "Georgia",
                          fontWeight: "normal",
                          fontStyle: "italic",
                          textAlign: "center",
                          color: "#6B7280",
                        };
                        updateElements([...elements, el]);
                        setSelectedElement(el.id);
                      }}
                      data-testid="button-quick-subheading"
                    >
                      Subheading
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="clipart" className="p-4 pt-2 space-y-4">
                <Input
                  placeholder="Search clipart..."
                  value={clipartSearch}
                  onChange={(e) => setClipartSearch(e.target.value)}
                  data-testid="input-clipart-search"
                />
                <ScrollArea className="h-64">
                  <div className="grid grid-cols-4 gap-2">
                    {filteredClipart.map((item) => {
                      const IconComponent = item.icon;
                      return (
                        <button
                          key={item.id}
                          className="p-3 border rounded-md hover-elevate active-elevate-2 flex flex-col items-center gap-1"
                          onClick={() => addClipartElement(item)}
                          title={item.name}
                          data-testid={`clipart-${item.id}`}
                        >
                          <IconComponent className="h-6 w-6" />
                          <span className="text-xs text-muted-foreground truncate w-full text-center">{item.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="templates" className="p-4 pt-2 space-y-4">
                <div className="text-sm text-muted-foreground mb-2">
                  Start with a pre-made design
                </div>
                <ScrollArea className="h-64">
                  <div className="space-y-3">
                    {templates.map((template) => (
                      <button
                        key={template.id}
                        className="w-full p-3 border rounded-md text-left hover-elevate active-elevate-2"
                        onClick={() => applyTemplate(template)}
                        data-testid={`template-${template.id}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-medium text-sm">{template.name}</div>
                            <div className="text-xs text-muted-foreground">{template.category}</div>
                          </div>
                          <Badge variant="secondary">{template.elements.length} elements</Badge>
                        </div>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
