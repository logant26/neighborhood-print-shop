import Hero from "@/components/Hero";
import DualPathCards from "@/components/DualPathCards";
import ServicesSection from "@/components/ServicesSection";
import MissionBanner from "@/components/MissionBanner";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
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
