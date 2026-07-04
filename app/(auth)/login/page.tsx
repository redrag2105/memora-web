import Link from "next/link";
import { Navbar } from "@/components/ui/navbar";

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-ring-background">
      <Navbar />
      <div className="flex min-h-[80vh] flex-col items-center justify-center px-6 text-center">
        <p className="bioring-label mb-4 text-ring-accent/70">Account</p>
        <h1 className="mb-4 font-serif text-4xl font-medium text-ring-primary">Sign in</h1>
        <p className="mb-10 max-w-md bioring-body text-ring-primary/60">
          Ring Studio works without an account on web. Sign in to manage orders and memory cards.
        </p>
        <Link href="/" className="promo-btn-outline px-10 py-4">
          Back to home
        </Link>
      </div>
    </main>
  );
}
