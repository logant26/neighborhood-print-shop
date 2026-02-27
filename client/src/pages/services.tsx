import { useRoute } from "wouter";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Footer from "@/components/Footer";
import { 
  Printer, Sparkles, Palette, Zap, CheckCircle, ArrowRight,
  Clock, DollarSign, Users, Award
} from "lucide-react";
import SEOHead from "@/components/SEOHead";

const services = {
  "screen-printing": {
    title: "Screen Printing",
    subtitle: "The gold standard for custom apparel",
    icon: Printer,
    description: "Screen printing is our specialty. This time-tested method produces vibrant, durable prints that last wash after wash. Perfect for bulk orders and bold designs.",
    benefits: [
      "Exceptional durability - prints last for years",
      "Vibrant, solid colors that pop",
      "Cost-effective for large orders (25+ pieces)",
      "Works on cotton, polyester, and blends",
      "Up to 6 ink colors available",
    ],
    bestFor: ["Team uniforms", "Event t-shirts", "Company apparel", "Merchandise", "Promotional items"],
    process: [
      { step: "Design Review", desc: "We review your artwork and prepare it for printing" },
      { step: "Screen Creation", desc: "Custom screens are made for each color in your design" },
      { step: "Ink Mixing", desc: "We match your brand colors precisely" },
      { step: "Printing", desc: "Each garment is printed by hand with care" },
      { step: "Curing", desc: "Heat-cured for maximum durability" },
    ],
    pricing: "Starting at $8/piece for orders of 24+",
    turnaround: "10-14 business days standard",
  },
  "embroidery": {
    title: "Embroidery",
    subtitle: "Premium stitched logos and designs",
    icon: Sparkles,
    description: "Embroidery adds a professional, upscale look to any garment. Thread is stitched directly into the fabric for a textured, dimensional finish that never fades.",
    benefits: [
      "Professional, high-end appearance",
      "Extremely durable - outlasts the garment",
      "Perfect for logos and text",
      "Works on polos, jackets, hats, and bags",
      "Thread colors matched to your brand",
    ],
    bestFor: ["Corporate polos", "Staff uniforms", "Hats and caps", "Jackets", "Golf apparel"],
    process: [
      { step: "Digitization", desc: "Your logo is converted to stitch format" },
      { step: "Thread Selection", desc: "We select threads that match your colors" },
      { step: "Hooping", desc: "Garments are positioned for precise placement" },
      { step: "Stitching", desc: "Multi-needle machines embroider your design" },
      { step: "Finishing", desc: "Backing is trimmed and garments inspected" },
    ],
    pricing: "Starting at $6/location for orders of 12+",
    turnaround: "14-21 business days standard",
  },
  "design": {
    title: "Design Services",
    subtitle: "Let us bring your vision to life",
    icon: Palette,
    description: "Don't have artwork? No problem! Our design team can create custom graphics, logos, and layouts for your project. We'll work with you until it's perfect.",
    benefits: [
      "Professional graphic design",
      "Unlimited revisions until you're happy",
      "Print-ready files included",
      "Logo recreation and vectorization",
      "Layout and typography expertise",
    ],
    bestFor: ["New businesses needing logos", "Events without artwork", "Updating old designs", "Complex multi-color layouts", "Photo-to-print conversions"],
    process: [
      { step: "Consultation", desc: "Tell us your vision and requirements" },
      { step: "Concept Development", desc: "We create initial design concepts" },
      { step: "Revisions", desc: "You provide feedback, we refine" },
      { step: "Finalization", desc: "Design is approved and print-ready" },
      { step: "Production", desc: "Your design goes to print!" },
    ],
    pricing: "Starting at $50 for simple designs",
    turnaround: "2-5 business days for design",
  },
  "rush": {
    title: "Rush Orders",
    subtitle: "When you need it fast",
    icon: Zap,
    description: "Deadline approaching? We offer rush production for those times when you need custom apparel quickly. Our team works overtime to meet your timeline.",
    benefits: [
      "Expedited production timeline",
      "Priority scheduling",
      "Same quality standards",
      "Direct communication with production",
      "Delivery tracking included",
    ],
    bestFor: ["Last-minute events", "Trade shows", "Emergency reorders", "Surprise celebrations", "Time-sensitive campaigns"],
    process: [
      { step: "Rush Quote", desc: "Contact us immediately for availability" },
      { step: "Artwork Approval", desc: "Quick turnaround on proofs" },
      { step: "Priority Production", desc: "Your order jumps to the front" },
      { step: "Quality Check", desc: "Same rigorous inspection" },
      { step: "Fast Shipping", desc: "Expedited delivery options available" },
    ],
    pricing: "25% rush fee added to standard pricing",
    turnaround: "5-7 business days (screen print) / 3-5 days (DTF)",
  },
};

type ServiceKey = keyof typeof services;

export default function Services() {
  const [, params] = useRoute("/services/:type");
  const serviceType = (params?.type || "screen-printing") as ServiceKey;
  const service = services[serviceType] || services["screen-printing"];
  const Icon = service.icon;

  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title={service.title + " Services"} description={service.description} />
      <main className="flex-1">
        <div className="bg-primary text-primary-foreground py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-full bg-primary-foreground/10 flex items-center justify-center">
                <Icon className="h-8 w-8" />
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-service-title">{service.title}</h1>
                <p className="text-lg opacity-90">{service.subtitle}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-8">
              <div>
                <p className="text-lg text-muted-foreground leading-relaxed">
                  {service.description}
                </p>
              </div>

              <div>
                <h2 className="text-xl font-semibold mb-4">Why Choose {service.title}?</h2>
                <ul className="space-y-3">
                  {service.benefits.map((benefit, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h2 className="text-xl font-semibold mb-4">Our Process</h2>
                <div className="space-y-4">
                  {service.process.map((item, i) => (
                    <div key={i} className="flex gap-4">
                      <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm flex-shrink-0">
                        {i + 1}
                      </div>
                      <div>
                        <div className="font-medium">{item.step}</div>
                        <div className="text-sm text-muted-foreground">{item.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-xl font-semibold mb-4">Best For</h2>
                <div className="flex flex-wrap gap-2">
                  {service.bestFor.map((item, i) => (
                    <Badge key={i} variant="secondary">{item}</Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5" />
                    Pricing
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-semibold text-primary">{service.pricing}</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Volume discounts available for larger orders
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Turnaround
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="font-medium">{service.turnaround}</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Rush options available for faster delivery
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-primary text-primary-foreground">
                <CardContent className="pt-6">
                  <h3 className="font-semibold text-lg mb-2">Ready to get started?</h3>
                  <p className="text-sm opacity-90 mb-4">
                    Get a free quote for your project today.
                  </p>
                  <Link href="/wholesale">
                    <Button variant="secondary" className="w-full" data-testid="button-get-quote">
                      Get a Free Quote
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-2">Or contact us directly</p>
                <Link href="/contact">
                  <Button variant="outline" className="w-full" data-testid="button-contact">
                    Contact Us
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-16 border-t pt-12">
            <h2 className="text-xl font-semibold mb-6 text-center">Explore Our Services</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(services).map(([key, svc]) => {
                const SvcIcon = svc.icon;
                const isActive = key === serviceType;
                return (
                  <Link key={key} href={`/services/${key}`}>
                    <Card className={`hover-elevate cursor-pointer h-full ${isActive ? 'border-primary' : ''}`}>
                      <CardContent className="pt-6 text-center">
                        <SvcIcon className={`h-8 w-8 mx-auto mb-2 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                        <div className="font-medium">{svc.title}</div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
