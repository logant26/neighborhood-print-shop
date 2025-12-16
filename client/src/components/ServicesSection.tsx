import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Printer, PenTool, Palette } from "lucide-react";

const services = [
  {
    icon: Printer,
    title: "Screen Printing",
    description: "High-quality screen printing for vibrant, long-lasting prints. Perfect for bulk orders with bold designs.",
    features: ["Up to 8 colors", "Photo-realistic prints", "Specialty inks available"],
  },
  {
    icon: PenTool,
    title: "Embroidery",
    description: "Professional embroidery for a premium, textured finish. Ideal for logos, polos, and corporate apparel.",
    features: ["Complex designs", "Premium threads", "Durable stitching"],
  },
  {
    icon: Palette,
    title: "Design Services",
    description: "Need help with your design? Our in-house team can create or optimize your artwork at no extra cost.",
    features: ["Free design help", "Mockup previews", "Vector conversion"],
  },
];

export default function ServicesSection() {
  return (
    <section className="py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-services-title">Our Services</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            From screen printing to embroidery, we offer a complete range of customization options
            to bring your vision to life.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {services.map((service, index) => (
            <Card key={service.title} className="text-center hover-elevate" data-testid={`card-service-${index}`}>
              <CardHeader>
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <service.icon className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="text-xl">{service.title}</CardTitle>
                <CardDescription className="text-base">{service.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {service.features.map((feature) => (
                    <li key={feature} className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
