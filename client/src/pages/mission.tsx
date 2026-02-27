import { Heart, ExternalLink, Users, BookOpen, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";

export default function Mission() {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead title="Our Mission" description="Every order supports Home Front Ministries' Gospel education and training programs. Learn how your custom apparel purchase makes a difference in our community." />
      <main className="flex-1">
        <div className="bg-primary/5 py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
              <Heart className="h-10 w-10 text-primary" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-mission-page-title">
              Our Mission
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto" data-testid="text-mission-page-subtitle">
              Every order from Neighborhood Print Shop directly supports Home Front Ministries and their work in our community.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="space-y-12">
            <section>
              <h2 className="text-2xl font-bold mb-4" data-testid="text-why-title">Why We Exist</h2>
              <div className="space-y-4 text-muted-foreground">
                <p>
                  Neighborhood Print Shop isn't just a custom apparel business — it's a ministry. 
                  100% of our proceeds go directly to support Home Front Ministries, an organization 
                  dedicated to equipping our neighbors with the Gospel through education and training programs.
                </p>
                <p>
                  When you place an order with us — whether it's custom screen printed t-shirts for your 
                  team, embroidered polos for your business, or a retail purchase from our shop — you're 
                  doing more than getting great apparel. You're investing in lives and communities right 
                  here in Charlotte, NC.
                </p>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold mb-6" data-testid="text-homefront-title">About Home Front Ministries</h2>
              <div className="grid md:grid-cols-3 gap-6 mb-8">
                <Card>
                  <CardContent className="pt-6 text-center">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <BookOpen className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="font-semibold mb-2">Gospel Education</h3>
                    <p className="text-sm text-muted-foreground">
                      Providing Gospel-centered education and discipleship to build strong foundations of faith.
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6 text-center">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Users className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="font-semibold mb-2">Training Programs</h3>
                    <p className="text-sm text-muted-foreground">
                      Equipping individuals with practical skills and spiritual growth through hands-on training.
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6 text-center">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Globe className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="font-semibold mb-2">Community Impact</h3>
                    <p className="text-sm text-muted-foreground">
                      Serving and strengthening neighborhoods by meeting real needs with the love of Christ.
                    </p>
                  </CardContent>
                </Card>
              </div>
              <div className="space-y-4 text-muted-foreground">
                <p>
                  Home Front Ministries exists to equip our neighbors with the Gospel through education 
                  and training. Their programs create lasting change by addressing both spiritual and 
                  practical needs in the community.
                </p>
                <p>
                  By choosing Neighborhood Print Shop for your custom apparel needs, you become a 
                  partner in this mission. Together, we're making a real difference — one order at a time.
                </p>
              </div>
            </section>

            <section className="bg-muted/30 rounded-2xl p-8 text-center">
              <h2 className="text-2xl font-bold mb-4" data-testid="text-visit-homefront-title">
                Visit Home Front Ministries
              </h2>
              <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
                Want to learn more about the work Home Front Ministries is doing? Visit their website 
                to see how they're making an impact and how you can get involved beyond placing an order.
              </p>
              <a href="https://homefrontministries.com" target="_blank" rel="noopener noreferrer">
                <Button size="lg" data-testid="button-visit-homefront">
                  Visit HomeFrontMinistries.com
                  <ExternalLink className="h-4 w-4 ml-2" />
                </Button>
              </a>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
