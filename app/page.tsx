import LandingOrchestrator from "@/components/landing/landing-orchestrator";
import { Navbar } from "@/components/ui/navbar";

export default function HomePage() {
  return (
    <main>
      <Navbar />
      <LandingOrchestrator />
    </main>
  );
}
