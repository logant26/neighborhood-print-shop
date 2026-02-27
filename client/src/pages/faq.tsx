import Footer from "@/components/Footer";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HelpCircle, Mail } from "lucide-react";
import SEOHead from "@/components/SEOHead";

const faqs = [
  {
    category: "Ordering",
    questions: [
      {
        q: "What is the minimum order quantity?",
        a: "For screen printing, our minimum is typically 12 pieces per design. For DTF printing, we can accommodate smaller orders with no minimum. Embroidery minimums vary by design complexity."
      },
      {
        q: "How do I place an order?",
        a: "Start by using our online quote builder at /wholesale. Select your garments, upload your design, choose quantities by size, and submit for a quote. We'll review and get back to you within 1-2 business days."
      },
      {
        q: "Can I order samples before placing a bulk order?",
        a: "Yes! We can provide blank garment samples so you can feel the fabric quality and check sizing. For printed samples, there's typically a setup fee that can be credited toward your bulk order."
      },
      {
        q: "Do you offer rush orders?",
        a: "Yes, we offer rush production for an additional 25% fee. Rush screen printing is 5-7 business days, and rush DTF is 3-5 business days. Contact us to confirm availability for your deadline."
      },
    ]
  },
  {
    category: "Artwork & Design",
    questions: [
      {
        q: "What file formats do you accept?",
        a: "We prefer vector files (AI, EPS, PDF) for the best print quality. We also accept high-resolution PNG and JPG files (300 DPI minimum). If you only have a low-resolution image, our design team can help recreate it."
      },
      {
        q: "Can you help design my artwork?",
        a: "Absolutely! Our design services start at $50 for simple designs. We'll work with you to bring your vision to life with unlimited revisions until you're satisfied."
      },
      {
        q: "What is a proof and why do I need to approve it?",
        a: "A proof is a digital mockup showing exactly how your design will look on the garment. We require your approval before printing to ensure you're happy with the placement, sizing, and colors."
      },
      {
        q: "How many colors can I use in my design?",
        a: "Screen printing supports up to 6 colors. Each color requires a separate screen, so costs increase with more colors. DTF printing has no color limit and is ideal for photo-realistic or gradient designs."
      },
    ]
  },
  {
    category: "Pricing & Payment",
    questions: [
      {
        q: "How is pricing determined?",
        a: "Pricing depends on the garment type, print method, number of colors, print locations, and quantity. Volume discounts apply: 5% off at 25+, 10% at 50+, 15% at 100+, and 20% at 250+ pieces."
      },
      {
        q: "Do you require a deposit?",
        a: "Yes, we require 100% payment before production begins. For very large orders, we may discuss alternative payment arrangements."
      },
      {
        q: "What payment methods do you accept?",
        a: "We accept all major credit cards (Visa, Mastercard, American Express) and ACH bank transfers for larger orders."
      },
      {
        q: "Are there any hidden fees?",
        a: "No hidden fees! Your quote includes everything: garments, printing, and standard shipping. Rush fees, design services, and expedited shipping are clearly communicated before you approve."
      },
    ]
  },
  {
    category: "Production & Shipping",
    questions: [
      {
        q: "How long does production take?",
        a: "Standard turnaround is 10-14 business days for screen printing, 7-10 days for DTF, and 14-21 days for embroidery. This begins after artwork approval and payment."
      },
      {
        q: "Do you ship nationwide?",
        a: "Yes! We ship anywhere in the continental United States. International shipping is available upon request. Contact us for a shipping quote."
      },
      {
        q: "Can I pick up my order?",
        a: "Yes, local pickup is available at our Charlotte, NC location. We'll notify you when your order is ready for pickup."
      },
      {
        q: "What if there's a problem with my order?",
        a: "We stand behind our work. If there's a defect or error on our part, we'll reprint or refund at no additional cost. Please inspect your order within 48 hours of delivery and contact us immediately with any issues."
      },
    ]
  },
  {
    category: "Products & Services",
    questions: [
      {
        q: "What types of garments do you print on?",
        a: "We print on t-shirts, hoodies, sweatshirts, polos, tank tops, long sleeves, jackets, hats, bags, and more. We carry brands like Bella+Canvas, Gildan, Next Level, and Comfort Colors."
      },
      {
        q: "What's the difference between screen printing and DTF?",
        a: "Screen printing is best for large orders with 1-6 colors - it's durable and cost-effective at volume. DTF (Direct-to-Film) is better for smaller orders or designs with many colors, gradients, or photo elements."
      },
      {
        q: "Do you offer embroidery?",
        a: "Yes! Embroidery is perfect for a professional, upscale look on polos, jackets, hats, and bags. It's extremely durable and adds a textured, premium feel."
      },
      {
        q: "Can you print on items I provide?",
        a: "We generally recommend using our blank garments to ensure print quality. However, we can discuss printing on customer-provided items on a case-by-case basis."
      },
    ]
  },
];

export default function FAQ() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Frequently Asked Questions" description="Common questions about custom apparel orders, pricing, turnaround times, artwork requirements, and more. Find answers to your printing questions." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-2">
              <HelpCircle className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-faq-title">
                Frequently Asked Questions
              </h1>
            </div>
            <p className="text-lg text-muted-foreground">
              Find answers to common questions about our custom printing services.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="space-y-8">
            {faqs.map((section) => (
              <div key={section.category}>
                <h2 className="text-xl font-semibold mb-4">{section.category}</h2>
                <Accordion type="single" collapsible className="w-full">
                  {section.questions.map((item, i) => (
                    <AccordionItem key={i} value={`${section.category}-${i}`}>
                      <AccordionTrigger className="text-left" data-testid={`accordion-${section.category}-${i}`}>
                        {item.q}
                      </AccordionTrigger>
                      <AccordionContent className="text-muted-foreground">
                        {item.a}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            ))}
          </div>

          <div className="mt-12 p-6 bg-muted/30 rounded-lg text-center">
            <h3 className="font-semibold text-lg mb-2">Still have questions?</h3>
            <p className="text-muted-foreground mb-4">
              Our team is here to help. Reach out and we'll get back to you promptly.
            </p>
            <Link href="/contact">
              <Button data-testid="button-contact-us">
                <Mail className="mr-2 h-4 w-4" />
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
