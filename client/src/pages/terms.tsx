import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { FileText } from "lucide-react";

export default function Terms() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Terms of Service" description="Terms and conditions for ordering custom apparel from Neighborhood Print Shop. Production policies, payment terms, and more." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-2">
              <FileText className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-terms-title">
                Terms of Service
              </h1>
            </div>
            <p className="text-lg text-muted-foreground">
              Last updated: January 2026
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="prose prose-gray dark:prose-invert max-w-none">
            <p className="lead">
              Welcome to Neighborhood Print Shop. By using our website and services, you agree to 
              these Terms of Service. Please read them carefully.
            </p>

            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing our website or placing an order, you agree to be bound by these Terms of 
              Service, our Privacy Policy, and any additional terms that apply to specific services. 
              If you do not agree, please do not use our services.
            </p>

            <h2>2. Services</h2>
            <p>
              Neighborhood Print Shop provides custom apparel printing services, including screen 
              printing, DTF (Direct-to-Film) printing, and embroidery. We sell both custom-printed 
              garments and retail merchandise.
            </p>

            <h2>3. Orders and Payment</h2>
            <h3>Placing Orders</h3>
            <ul>
              <li>All orders are subject to acceptance and availability</li>
              <li>Prices are subject to change without notice until an order is confirmed</li>
              <li>We reserve the right to refuse any order</li>
            </ul>
            
            <h3>Payment</h3>
            <ul>
              <li>Full payment is required before production begins</li>
              <li>We accept major credit cards and ACH transfers</li>
              <li>All prices are in US Dollars</li>
            </ul>

            <h2>4. Artwork and Design</h2>
            <h3>Customer Artwork</h3>
            <ul>
              <li>You must own or have the right to use all artwork submitted</li>
              <li>You are responsible for ensuring artwork does not infringe on any trademarks, 
              copyrights, or other intellectual property rights</li>
              <li>We reserve the right to refuse artwork that we deem inappropriate, offensive, 
              or potentially infringing</li>
            </ul>
            
            <h3>Proof Approval</h3>
            <ul>
              <li>Digital proofs will be provided before production</li>
              <li>You must review and approve proofs before we begin production</li>
              <li>Once approved, you accept responsibility for any errors in the design</li>
              <li>Color on screen may vary from printed colors due to monitor differences</li>
            </ul>

            <h2>5. Production and Delivery</h2>
            <h3>Turnaround Times</h3>
            <ul>
              <li>Production begins after payment and proof approval</li>
              <li>Standard turnaround times are estimates, not guarantees</li>
              <li>Rush orders are subject to availability and additional fees</li>
            </ul>
            
            <h3>Shipping</h3>
            <ul>
              <li>We ship via UPS and FedEx</li>
              <li>Shipping times are estimates provided by carriers</li>
              <li>We are not responsible for carrier delays</li>
              <li>Risk of loss passes to you upon delivery to the carrier</li>
            </ul>

            <h2>6. Returns and Refunds</h2>
            <p>
              Due to the custom nature of our products, all sales are final. We will replace or 
              refund items only in cases of:
            </p>
            <ul>
              <li>Print defects or errors on our part</li>
              <li>Wrong items shipped</li>
              <li>Damaged items (must be reported within 48 hours)</li>
            </ul>
            <p>
              We cannot accept returns for approved artwork, sizing issues when ordered correctly, 
              or change of mind after production.
            </p>

            <h2>7. Cancellations</h2>
            <ul>
              <li>Orders may be cancelled before proof approval for a full refund</li>
              <li>After proof approval, a 50% cancellation fee may apply</li>
              <li>Orders cannot be cancelled once production has begun</li>
            </ul>

            <h2>8. Intellectual Property</h2>
            <p>
              All content on our website, including text, graphics, logos, and images, is the 
              property of Neighborhood Print Shop or our licensors and is protected by copyright 
              and trademark laws.
            </p>

            <h2>9. Limitation of Liability</h2>
            <p>
              To the maximum extent permitted by law, Neighborhood Print Shop shall not be liable 
              for any indirect, incidental, special, consequential, or punitive damages, or any 
              loss of profits or revenues, whether incurred directly or indirectly.
            </p>
            <p>
              Our total liability for any claim arising from your use of our services shall not 
              exceed the amount you paid for the specific order giving rise to the claim.
            </p>

            <h2>10. Indemnification</h2>
            <p>
              You agree to indemnify and hold harmless Neighborhood Print Shop, its affiliates, 
              officers, directors, employees, and agents from any claims, damages, losses, or 
              expenses (including legal fees) arising from your use of our services or violation 
              of these Terms.
            </p>

            <h2>11. Prohibited Uses</h2>
            <p>You agree not to:</p>
            <ul>
              <li>Submit artwork that infringes on intellectual property rights</li>
              <li>Order products for resale without proper licensing</li>
              <li>Use our services for any unlawful purpose</li>
              <li>Attempt to gain unauthorized access to our systems</li>
            </ul>

            <h2>12. Changes to Terms</h2>
            <p>
              We reserve the right to modify these Terms at any time. Changes will be effective 
              immediately upon posting to our website. Your continued use of our services 
              constitutes acceptance of the modified Terms.
            </p>

            <h2>13. Governing Law</h2>
            <p>
              These Terms shall be governed by the laws of the State of North Carolina, without 
              regard to its conflict of law provisions. Any disputes shall be resolved in the 
              courts of Mecklenburg County, North Carolina.
            </p>

            <h2>14. Contact Information</h2>
            <p>
              Questions about these Terms should be directed to:
            </p>
            <p>
              <strong>Email:</strong> support@neighborhoodclt.com<br />
              <strong>Address:</strong> Charlotte, NC
            </p>

            <h2>15. Mission Statement</h2>
            <p>
              Neighborhood Print Shop is operated in support of Home Front ministries' Gospel 
              education and training programs. All proceeds from our services support this mission.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
