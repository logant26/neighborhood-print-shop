import { Card, CardContent } from "@/components/ui/card";
import Footer from "@/components/Footer";
import { Award, Users, Clock, MapPin } from "lucide-react";

const stats = [
  { icon: Award, label: "Years in Business", value: "15+" },
  { icon: Users, label: "Happy Customers", value: "10,000+" },
  { icon: Clock, label: "Orders Completed", value: "50,000+" },
  { icon: MapPin, label: "States Served", value: "All 50" },
];

export default function About() {
  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl md:text-4xl font-bold mb-2" data-testid="text-about-title">About Custom Apparel Co</h1>
            <p className="text-lg text-muted-foreground">
              Your trusted partner for premium custom apparel since 2010.
            </p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid md:grid-cols-2 gap-12 items-center mb-16">
            <div>
              <h2 className="text-2xl font-bold mb-4">Our Story</h2>
              <div className="space-y-4 text-muted-foreground">
                <p>
                  Founded in 2010, Custom Apparel Co began as a small screen printing shop 
                  with a simple mission: provide high-quality custom apparel at fair prices 
                  with exceptional customer service.
                </p>
                <p>
                  Over the years, we've grown from a two-person operation into a full-service 
                  custom apparel provider, serving businesses, schools, sports teams, and 
                  organizations across the country.
                </p>
                <p>
                  Today, we combine state-of-the-art printing technology with old-fashioned 
                  attention to detail, ensuring every order meets our exacting standards.
                </p>
              </div>
            </div>
            <div className="bg-muted/50 rounded-xl aspect-video flex items-center justify-center">
              <span className="text-muted-foreground">Team Photo</span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-16">
            {stats.map((stat, index) => (
              <Card key={index} className="text-center" data-testid={`card-stat-${index}`}>
                <CardContent className="pt-6">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <stat.icon className="h-6 w-6 text-primary" />
                  </div>
                  <div className="text-3xl font-bold mb-1">{stat.value}</div>
                  <div className="text-sm text-muted-foreground">{stat.label}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="text-center mb-16">
            <h2 className="text-2xl font-bold mb-4">Our Values</h2>
            <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
              <div>
                <h3 className="font-semibold mb-2">Quality First</h3>
                <p className="text-sm text-muted-foreground">
                  We never compromise on materials or craftsmanship. Every item is inspected 
                  before shipping.
                </p>
              </div>
              <div>
                <h3 className="font-semibold mb-2">Customer Focus</h3>
                <p className="text-sm text-muted-foreground">
                  Your success is our success. We work closely with you to ensure complete 
                  satisfaction.
                </p>
              </div>
              <div>
                <h3 className="font-semibold mb-2">Fair Pricing</h3>
                <p className="text-sm text-muted-foreground">
                  Transparent pricing with no hidden fees. We believe quality shouldn't 
                  break the bank.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
