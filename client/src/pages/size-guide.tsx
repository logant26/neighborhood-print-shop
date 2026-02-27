import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Ruler, Info } from "lucide-react";

const sizeCharts = {
  unisex: {
    title: "Unisex T-Shirts",
    description: "Standard adult unisex sizing (Gildan, Bella+Canvas, Next Level)",
    headers: ["Size", "Chest (in)", "Body Length (in)", "Sleeve Length (in)"],
    rows: [
      ["S", "34-36", "28", "15.5"],
      ["M", "38-40", "29", "17"],
      ["L", "42-44", "30", "18.5"],
      ["XL", "46-48", "31", "20"],
      ["2XL", "50-52", "32", "21.5"],
      ["3XL", "54-56", "33", "23"],
      ["4XL", "58-60", "34", "24.5"],
    ],
  },
  womens: {
    title: "Women's T-Shirts",
    description: "Ladies' fitted sizing (Bella+Canvas Women's, Next Level Women's)",
    headers: ["Size", "Chest (in)", "Body Length (in)", "Sleeve Length (in)"],
    rows: [
      ["S", "30-32", "25.5", "6.5"],
      ["M", "32-34", "26", "7"],
      ["L", "36-38", "27", "7.5"],
      ["XL", "40-42", "27.5", "8"],
      ["2XL", "44-46", "28", "8.5"],
    ],
  },
  youth: {
    title: "Youth T-Shirts",
    description: "Kids' sizing (Gildan Youth, Bella+Canvas Youth)",
    headers: ["Size", "Chest (in)", "Body Length (in)", "Age Range"],
    rows: [
      ["YXS", "24-26", "18", "2-4 yrs"],
      ["YS", "26-28", "20", "4-6 yrs"],
      ["YM", "30-32", "22", "8-10 yrs"],
      ["YL", "34-36", "24", "12-14 yrs"],
      ["YXL", "36-38", "26", "14-16 yrs"],
    ],
  },
  hoodies: {
    title: "Hoodies & Sweatshirts",
    description: "Standard hoodie and crewneck sizing",
    headers: ["Size", "Chest (in)", "Body Length (in)", "Sleeve Length (in)"],
    rows: [
      ["S", "38-40", "27", "33"],
      ["M", "42-44", "28", "34"],
      ["L", "46-48", "29", "35"],
      ["XL", "50-52", "30", "36"],
      ["2XL", "54-56", "31", "37"],
      ["3XL", "58-60", "32", "38"],
    ],
  },
  hats: {
    title: "Hats & Caps",
    description: "Standard hat sizing",
    headers: ["Size", "Head Circumference (in)", "Fit Type"],
    rows: [
      ["S/M", "21-22", "Fitted"],
      ["L/XL", "22.5-24", "Fitted"],
      ["OSFA", "20-23", "Adjustable Snapback"],
      ["OSFA", "20-24", "Adjustable Velcro"],
    ],
  },
};

type SizeChartKey = keyof typeof sizeCharts;

export default function SizeGuide() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Size Guide" description="Find your perfect fit with our sizing charts for t-shirts, hoodies, polos, and more. Measurements for all major apparel brands we carry." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-2">
              <Ruler className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-size-guide-title">
                Size Guide
              </h1>
            </div>
            <p className="text-lg text-muted-foreground">
              Find the perfect fit for your custom apparel order.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-muted/30 p-4 rounded-lg mb-8 flex items-start gap-3">
            <Info className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
            <div className="text-sm text-muted-foreground">
              <p className="font-medium text-foreground mb-1">Sizing Tips</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Measurements are approximate and may vary by brand</li>
                <li>When in doubt, size up for a more relaxed fit</li>
                <li>We recommend ordering a sample if you're unsure</li>
                <li>Contact us if you need help choosing sizes for your team</li>
              </ul>
            </div>
          </div>

          <Tabs defaultValue="unisex" className="w-full">
            <TabsList className="grid w-full grid-cols-5 mb-6">
              <TabsTrigger value="unisex" data-testid="tab-unisex">Unisex</TabsTrigger>
              <TabsTrigger value="womens" data-testid="tab-womens">Women's</TabsTrigger>
              <TabsTrigger value="youth" data-testid="tab-youth">Youth</TabsTrigger>
              <TabsTrigger value="hoodies" data-testid="tab-hoodies">Hoodies</TabsTrigger>
              <TabsTrigger value="hats" data-testid="tab-hats">Hats</TabsTrigger>
            </TabsList>

            {Object.entries(sizeCharts).map(([key, chart]) => (
              <TabsContent key={key} value={key}>
                <Card>
                  <CardHeader>
                    <CardTitle>{chart.title}</CardTitle>
                    <p className="text-sm text-muted-foreground">{chart.description}</p>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            {chart.headers.map((header, i) => (
                              <th key={i} className="text-left py-3 px-4 font-semibold">
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {chart.rows.map((row, i) => (
                            <tr key={i} className="border-b last:border-0">
                              {row.map((cell, j) => (
                                <td key={j} className={`py-3 px-4 ${j === 0 ? 'font-medium' : 'text-muted-foreground'}`}>
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>

          <div className="mt-12 space-y-8">
            <section>
              <h2 className="text-xl font-semibold mb-4">How to Measure</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="font-medium mb-2">Chest</h3>
                    <p className="text-sm text-muted-foreground">
                      Measure around the fullest part of the chest, keeping the tape horizontal.
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="font-medium mb-2">Body Length</h3>
                    <p className="text-sm text-muted-foreground">
                      Measure from the highest point of the shoulder down to the bottom hem.
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="font-medium mb-2">Sleeve Length</h3>
                    <p className="text-sm text-muted-foreground">
                      Measure from the center back of the neck to the end of the sleeve.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-semibold mb-4">Brand-Specific Notes</h2>
              <div className="space-y-3 text-muted-foreground">
                <p>
                  <strong className="text-foreground">Bella+Canvas:</strong> Tends to run slightly slim/fitted. 
                  Size up if you prefer a relaxed fit.
                </p>
                <p>
                  <strong className="text-foreground">Gildan:</strong> Classic, traditional fit. 
                  True to size for most people.
                </p>
                <p>
                  <strong className="text-foreground">Next Level:</strong> Fashion-forward fit, 
                  slightly slim. Great for retail brands.
                </p>
                <p>
                  <strong className="text-foreground">Comfort Colors:</strong> Relaxed, roomy fit. 
                  Pre-shrunk but may shrink slightly more with washing.
                </p>
              </div>
            </section>
          </div>

          <div className="mt-12 p-6 bg-primary text-primary-foreground rounded-lg text-center">
            <h3 className="font-semibold text-lg mb-2">Need Help with Sizing?</h3>
            <p className="opacity-90 mb-4">
              Our team can help you choose the right sizes for your order.
            </p>
            <Link href="/contact">
              <Button variant="secondary" data-testid="button-contact">
                Contact Us
              </Button>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
