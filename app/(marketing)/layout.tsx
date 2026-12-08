import { MarketingScrollProvider } from "@/components/shared/marketing-scroll-provider";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MarketingScrollProvider>{children}</MarketingScrollProvider>;
}
