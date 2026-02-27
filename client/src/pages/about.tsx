import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";

export default function About() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="About Us" description="Learn about Neighborhood Print Shop - custom apparel printing that supports Home Front Ministries' Gospel education and training programs in Charlotte, NC." />
      <main className="flex-1">
        <div className="bg-muted/30 py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl md:text-4xl font-bold mb-2" data-testid="text-about-title">About Neighborhood Print Shop</h1>
            <p className="text-lg text-muted-foreground">
              Custom apparel with a purpose - supporting Gospel education and training.
            </p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid md:grid-cols-2 gap-12 items-center mb-16">
            <div>
              <h2 className="text-2xl font-bold mb-4">Our Story</h2>
              <div className="space-y-4 text-muted-foreground">
                <p>
                  Neighborhood Print Shop exists to serve our community through quality 
                  custom apparel while supporting a greater mission. Every order you place 
                  directly supports Home Front ministries.
                </p>
                <p>
                  Home Front ministries equips our neighbors with the Gospel through education 
                  and training programs. When you order from us, you're not just getting 
                  great apparel - you're investing in lives and communities.
                </p>
              </div>
            </div>
            <div className="bg-muted/50 rounded-xl aspect-video flex items-center justify-center overflow-hidden">
              <img 
                src="/attached_assets/Screenshot_2026-01-14_at_12.11.04_PM_1768410672358.png" 
                alt="Home Front Ministry" 
                className="w-full h-full object-contain p-8"
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
