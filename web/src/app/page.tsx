import { SiteHeader } from "@/components/common/layout/site-header";
import { SideNav } from "@/components/common/layout/side-nav";
import { ScrollToTopButton } from "@/components/common/layout/scroll-to-top-button";
import { HeroSection } from "@/components/landing/hero-section";
import { EyeConditionsSection } from "@/components/landing/eye-conditions-section";
import { ServicesSection } from "@/components/landing/services-section";
import { EvidenceSection } from "@/components/landing/evidence-section";
import { HowItWorks } from "@/components/landing/how-it-works";
import { CtaSection } from "@/components/landing/cta-section";
import { SiteFooter } from "@/components/landing/site-footer";

export default function Home() {
  return (
    <div className="font-display flex flex-1 flex-col">
      <SiteHeader />
      <SideNav />
      <ScrollToTopButton />
      <main className="flex-1">
        <HeroSection />
        <EyeConditionsSection />
        <ServicesSection />
        <EvidenceSection />
        <HowItWorks />
        <CtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}
