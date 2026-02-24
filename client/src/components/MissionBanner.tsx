import { Heart } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function MissionBanner() {
  return (
    <section className="py-8 md:py-10 bg-primary/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-center gap-6 text-center md:text-left">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Heart className="h-8 w-8 text-primary" />
          </div>
          <div className="max-w-2xl">
            <h3 className="text-xl font-semibold mb-2" data-testid="text-mission-title">Apparel With Purpose</h3>
            <p className="text-muted-foreground mb-3" data-testid="text-mission-description">
              All proceeds from Neighborhood Print Shop support Home Front Ministries — equipping our neighbors with the Gospel through education and training programs. Every order makes a difference.
            </p>
            <Link href="/mission">
              <Button variant="outline" size="sm" data-testid="link-learn-mission">
                Learn More About Our Mission
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
