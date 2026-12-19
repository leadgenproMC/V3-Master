export interface HeroContent {
  title: string;
  subtitle: string;
  ctaText?: string;
  locale?: string;
}

export interface LandingSection {
  id: string;
  page_id: string;
  position: number;
  type: "hero" | string;
  content: HeroContent;
}

