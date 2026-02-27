import Hero from "@/components/Hero";
import DualPathCards from "@/components/DualPathCards";
import ServicesSection from "@/components/ServicesSection";
import MissionBanner from "@/components/MissionBanner";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Custom Screen Printing & Embroidery in Charlotte, NC" description="Premium custom apparel with screen printing, DTF, and embroidery. Wholesale bulk orders, retail shop, and custom fundraising stores. All proceeds support Home Front Ministries' Gospel education programs." />
      <main className="flex-1">
        <Hero />
        <DualPathCards />
        <ServicesSection />
        <MissionBanner />
      </main>
      <Footer />
    </div>
  );
}
