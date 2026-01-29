import { useState, useRef, useEffect } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Check, X, Loader2, ZoomIn, ZoomOut, RotateCcw, FileCheck, AlertTriangle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ProofItem {
  id: string;
  name: string;
  imageUrl: string;
  notes?: string;
}

interface Proof {
  id: string;
  proofToken: string;
  title?: string;
  instructions?: string;
  status: string;
  items: ProofItem[];
  approvedAt?: string;
  rejectedAt?: string;
  approvedByName?: string;
}

export default function ProofApproval() {
  const { token } = useParams<{ token: string }>();
  const { toast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [approverName, setApproverName] = useState("");
  const [approverEmail, setApproverEmail] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const { data, isLoading, error } = useQuery<{
    success: boolean;
    proof: Proof;
    orderNumber: string;
    customerName: string;
  }>({
    queryKey: ["/api/proof/approve", token],
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      const canvas = canvasRef.current;
      if (!canvas) throw new Error("Signature required");
      const signatureDataUrl = canvas.toDataURL("image/png");
      
      return apiRequest("POST", `/api/proof/approve/${token}`, {
        approvedByName: approverName,
        approvedByEmail: approverEmail,
        signatureDataUrl,
      });
    },
    onSuccess: () => {
      toast({ title: "Proof Approved", description: "Thank you for your approval!" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to submit approval", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/proof/reject/${token}`, {
        rejectionReason,
        customerName: approverName,
      });
    },
    onSuccess: () => {
      toast({ title: "Revision Requested", description: "We'll update your proof and send a new version." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to submit request", variant: "destructive" });
    },
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
  }, []);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    if ("touches" in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    
    setIsDrawing(true);
    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (!isDrawing) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    
    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;
    
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const handleApprove = () => {
    if (!approverName.trim()) {
      toast({ title: "Name Required", description: "Please enter your name", variant: "destructive" });
      return;
    }
    if (!hasSignature) {
      toast({ title: "Signature Required", description: "Please sign in the box above", variant: "destructive" });
      return;
    }
    approveMutation.mutate();
  };

  const handleReject = () => {
    if (!rejectionReason.trim()) {
      toast({ title: "Reason Required", description: "Please describe the changes needed", variant: "destructive" });
      return;
    }
    rejectMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background" data-testid="loading-proof">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data?.success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-destructive" />
            <h2 className="text-xl font-semibold mb-2">Proof Not Found</h2>
            <p className="text-muted-foreground">This proof link may have expired or is invalid.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { proof, orderNumber, customerName } = data;

  if (proof.status === "approved") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <FileCheck className="h-12 w-12 mx-auto mb-4 text-green-600" />
            <h2 className="text-xl font-semibold mb-2">Proof Already Approved</h2>
            <p className="text-muted-foreground">
              This proof was approved by {proof.approvedByName} on{" "}
              {proof.approvedAt ? new Date(proof.approvedAt).toLocaleDateString() : "an earlier date"}.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (proof.status === "rejected") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-amber-500" />
            <h2 className="text-xl font-semibold mb-2">Revision Requested</h2>
            <p className="text-muted-foreground">
              A revision was requested for this proof. A new proof will be sent once changes are made.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-4 md:p-8">
        <div className="text-center mb-8">
          <h1 className="text-2xl md:text-3xl font-bold mb-2">Proof Approval</h1>
          <p className="text-muted-foreground">
            Order #{orderNumber} for {customerName}
          </p>
        </div>

        {proof.title && (
          <div className="mb-6 text-center">
            <h2 className="text-xl font-semibold">{proof.title}</h2>
          </div>
        )}

        {proof.instructions && (
          <Card className="mb-6">
            <CardContent className="pt-4">
              <p className="text-muted-foreground">{proof.instructions}</p>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 mb-8">
          {proof.items.map((item) => (
            <Card key={item.id} data-testid={`proof-item-${item.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-lg">{item.name}</CardTitle>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedImage(selectedImage === item.imageUrl ? null : item.imageUrl)}
                    data-testid={`button-zoom-${item.id}`}
                  >
                    <ZoomIn className="h-4 w-4 mr-1" />
                    {selectedImage === item.imageUrl ? "Close" : "Enlarge"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div 
                  className={`relative bg-muted rounded-lg overflow-hidden transition-all ${
                    selectedImage === item.imageUrl ? "max-h-none" : "max-h-64"
                  }`}
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-auto object-contain"
                    style={{ transform: selectedImage === item.imageUrl ? `scale(${zoom})` : "scale(1)" }}
                    data-testid={`img-proof-${item.id}`}
                  />
                </div>
                {selectedImage === item.imageUrl && (
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <Button size="sm" variant="outline" onClick={() => setZoom(z => Math.max(0.5, z - 0.25))} data-testid="button-zoom-out">
                      <ZoomOut className="h-4 w-4" />
                    </Button>
                    <span className="text-sm text-muted-foreground">{Math.round(zoom * 100)}%</span>
                    <Button size="sm" variant="outline" onClick={() => setZoom(z => Math.min(3, z + 0.25))} data-testid="button-zoom-in">
                      <ZoomIn className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setZoom(1)} data-testid="button-zoom-reset">
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                {item.notes && (
                  <p className="text-sm text-muted-foreground mt-2">{item.notes}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {!showRejectForm ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Check className="h-5 w-5 text-green-600" />
                Approve Proof
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="approverName">Your Name *</Label>
                  <Input
                    id="approverName"
                    value={approverName}
                    onChange={(e) => setApproverName(e.target.value)}
                    placeholder="Enter your full name"
                    data-testid="input-approver-name"
                  />
                </div>
                <div>
                  <Label htmlFor="approverEmail">Your Email (optional)</Label>
                  <Input
                    id="approverEmail"
                    type="email"
                    value={approverEmail}
                    onChange={(e) => setApproverEmail(e.target.value)}
                    placeholder="email@example.com"
                    data-testid="input-approver-email"
                  />
                </div>
              </div>

              <div>
                <Label>Signature *</Label>
                <div className="border rounded-lg bg-white relative">
                  <canvas
                    ref={canvasRef}
                    width={600}
                    height={150}
                    className="w-full h-[150px] touch-none cursor-crosshair"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                    data-testid="canvas-signature"
                  />
                  {!hasSignature && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="text-muted-foreground text-sm">Sign here</span>
                    </div>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-1"
                  onClick={clearSignature}
                  data-testid="button-clear-signature"
                >
                  Clear Signature
                </Button>
              </div>

              <p className="text-sm text-muted-foreground">
                By signing above, you approve this proof and authorize production to begin. Please review carefully as changes cannot be made after approval.
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  className="flex-1"
                  onClick={handleApprove}
                  disabled={approveMutation.isPending || !approverName || !hasSignature}
                  data-testid="button-approve-proof"
                >
                  {approveMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4 mr-2" />
                  )}
                  Approve Proof
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowRejectForm(true)}
                  data-testid="button-request-changes"
                >
                  <X className="h-4 w-4 mr-2" />
                  Request Changes
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <X className="h-5 w-5 text-amber-500" />
                Request Changes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="rejectionReason">What changes are needed? *</Label>
                <Textarea
                  id="rejectionReason"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Please describe the changes you need..."
                  rows={4}
                  data-testid="textarea-rejection-reason"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  className="flex-1"
                  variant="secondary"
                  onClick={handleReject}
                  disabled={rejectMutation.isPending || !rejectionReason}
                  data-testid="button-submit-changes"
                >
                  {rejectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <X className="h-4 w-4 mr-2" />
                  )}
                  Submit Change Request
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowRejectForm(false)}
                  data-testid="button-back-to-approve"
                >
                  Back to Approval
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="text-center mt-8 text-sm text-muted-foreground">
          <p>Neighborhood Print Shop</p>
          <p>Questions? Contact us at your service representative.</p>
        </div>
      </div>
    </div>
  );
}
