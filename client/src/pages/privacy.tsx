import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Shield } from "lucide-react";

export default function Privacy() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Privacy Policy" description="How Neighborhood Print Shop collects, uses, and protects your personal information when you use our custom apparel services." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-2">
              <Shield className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-privacy-title">
                Privacy Policy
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
              Neighborhood Print Shop ("we," "our," or "us") is committed to protecting your privacy. 
              This Privacy Policy explains how we collect, use, and safeguard your information when 
              you visit our website or use our services.
            </p>

            <h2>Information We Collect</h2>
            <h3>Personal Information</h3>
            <p>We collect information you provide directly to us, including:</p>
            <ul>
              <li>Name and contact information (email, phone, address)</li>
              <li>Billing and shipping addresses</li>
              <li>Payment information (processed securely through Stripe)</li>
              <li>Order details and design files</li>
              <li>Communications you send to us</li>
            </ul>

            <h3>Automatically Collected Information</h3>
            <p>When you visit our website, we automatically collect:</p>
            <ul>
              <li>IP address and browser type</li>
              <li>Pages viewed and time spent on site</li>
              <li>Referring website</li>
              <li>Device information</li>
            </ul>

            <h2>How We Use Your Information</h2>
            <p>We use the information we collect to:</p>
            <ul>
              <li>Process and fulfill your orders</li>
              <li>Communicate with you about your order status</li>
              <li>Send order confirmations and shipping notifications</li>
              <li>Respond to your inquiries and provide customer support</li>
              <li>Improve our website and services</li>
              <li>Send promotional emails (with your consent)</li>
              <li>Prevent fraud and enhance security</li>
            </ul>

            <h2>Information Sharing</h2>
            <p>We do not sell your personal information. We may share your information with:</p>
            <ul>
              <li><strong>Service Providers:</strong> Third parties that help us operate our business 
              (payment processors, shipping carriers, email services)</li>
              <li><strong>Legal Requirements:</strong> When required by law or to protect our rights</li>
              <li><strong>Business Transfers:</strong> In connection with a merger, sale, or acquisition</li>
            </ul>

            <h2>Payment Security</h2>
            <p>
              We use Stripe to process payments. Your payment information is encrypted and transmitted 
              directly to Stripe. We do not store your full credit card number on our servers. 
              Stripe's privacy policy can be found at stripe.com/privacy.
            </p>

            <h2>Data Retention</h2>
            <p>
              We retain your personal information for as long as necessary to fulfill the purposes 
              for which it was collected, including order fulfillment, legal compliance, and dispute 
              resolution. Order records are typically retained for 7 years for tax and legal purposes.
            </p>

            <h2>Your Rights</h2>
            <p>You have the right to:</p>
            <ul>
              <li>Access the personal information we hold about you</li>
              <li>Request correction of inaccurate information</li>
              <li>Request deletion of your information (subject to legal requirements)</li>
              <li>Opt out of marketing communications</li>
              <li>Object to processing of your information</li>
            </ul>

            <h2>Cookies</h2>
            <p>
              We use cookies and similar technologies to enhance your experience, analyze site 
              traffic, and personalize content. You can control cookies through your browser settings.
            </p>

            <h2>Children's Privacy</h2>
            <p>
              Our services are not directed to children under 13. We do not knowingly collect 
              personal information from children under 13. If you believe we have collected 
              information from a child, please contact us.
            </p>

            <h2>Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of any 
              changes by posting the new policy on this page and updating the "Last updated" date.
            </p>

            <h2>Contact Us</h2>
            <p>
              If you have questions about this Privacy Policy or our data practices, please contact us:
            </p>
            <p>
              <strong>Email:</strong> support@neighborhoodclt.com<br />
              <strong>Address:</strong> Charlotte, NC
            </p>

            <h2>California Privacy Rights</h2>
            <p>
              California residents have additional rights under the California Consumer Privacy Act 
              (CCPA), including the right to know what personal information we collect and the right 
              to request deletion. To exercise these rights, contact us at support@neighborhoodclt.com.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
