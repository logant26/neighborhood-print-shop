import { useState } from "react";
import { MessageCircle, X, Mail, HelpCircle, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export default function SupportBubble() {
  const [isOpen, setIsOpen] = useState(false);

  const supportEmail = "support@neighborhoodprintshop.com";

  const helpTopics = [
    {
      icon: HelpCircle,
      title: "Help choosing a garment",
      subject: "Help selecting the right garment for my order",
      body: "Hi, I need help choosing the right garment for my project. Here's what I'm looking for:\n\n- Type of event/purpose:\n- Quantity needed:\n- Budget range:\n- Any specific requirements:\n\nThank you!",
    },
    {
      icon: Palette,
      title: "Artwork & design help",
      subject: "Help with my artwork/design",
      body: "Hi, I need help with my artwork or design. Here's my situation:\n\n- Do you have existing artwork? (yes/no):\n- Preferred print locations:\n- Number of colors:\n- Any reference images or ideas:\n\nThank you!",
    },
    {
      icon: Mail,
      title: "General questions",
      subject: "General inquiry about custom apparel",
      body: "Hi, I have a question about your custom apparel services:\n\n",
    },
  ];

  const handleEmailClick = (subject: string, body: string) => {
    const mailtoLink = `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoLink;
    setIsOpen(false);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            size="lg"
            className="h-14 w-14 rounded-full shadow-lg"
            data-testid="button-support-bubble"
          >
            {isOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <MessageCircle className="h-6 w-6" />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent 
          side="top" 
          align="end" 
          className="w-80 p-0"
          sideOffset={12}
        >
          <div className="p-4 border-b">
            <h3 className="font-semibold text-lg">Need Help?</h3>
            <p className="text-sm text-muted-foreground">
              We're here to help with garment selection, artwork, or any questions.
            </p>
          </div>
          <div className="p-2">
            {helpTopics.map((topic, index) => (
              <button
                key={index}
                onClick={() => handleEmailClick(topic.subject, topic.body)}
                className="w-full flex items-start gap-3 p-3 rounded-lg text-left hover-elevate transition-colors"
                data-testid={`button-support-topic-${index}`}
              >
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <topic.icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">{topic.title}</p>
                  <p className="text-xs text-muted-foreground">
                    Click to send us an email
                  </p>
                </div>
              </button>
            ))}
          </div>
          <div className="p-4 border-t bg-muted/30">
            <p className="text-xs text-muted-foreground text-center">
              We typically respond within 24 hours
            </p>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
