import Link from "next/link";
import { Navbar } from "@/components/ui/navbar";

export default function RegisterPage() {
  return (
    <main className="min-h-screen bg-ring-background">
      <Navbar />
      <div className="flex min-h-[80vh] flex-col items-center justify-center px-6 text-center">
        <p className="bioring-label mb-4 text-ring-accent/70">Account</p>
        <h1 className="mb-4 font-serif text-4xl font-medium text-ring-primary">Create account</h1>
        <p className="mb-10 max-w-md bioring-body text-ring-primary/60">
          Save design codes, track atelier appointments, and manage memory card settings.
        </p>
        <Link href="/shop" className="promo-btn-primary px-10 py-4">
          Start designing
        </Link>
      </div>
    </main>
  );
}
