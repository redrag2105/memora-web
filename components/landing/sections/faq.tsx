import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "Can I use this for non-orchid plants?",
    a: "Absolutely. While tuned for Orchids, our AI has templates for Monsteras, Ferns, and Bonsai trees.",
  },
  {
    q: "Does it require a subscription?",
    a: "The hardware works forever without a fee. The subscription ($3/mo) is only for the advanced AI prediction and Expert Chat features.",
  },
  {
    q: "Is it waterproof?",
    a: "The sensor probe is IP67 waterproof. The main unit is splash-resistant but should not be submerged.",
  },
  {
    q: "How long does the battery last?",
    a: "On standard settings (checking every hour), the battery lasts about 6 months. It charges via USB-C.",
  },
];

export function FaqSection() {
  return (
    <section className="faq-section flex min-h-screen items-center justify-center bg-paper-dark px-6 py-24">
      <div className="w-full max-w-3xl">
        <h2 className="reveal-text mb-12 text-center font-serif text-5xl font-bold text-ink">
          Common Questions
        </h2>

        <Accordion type="single" collapsible className="space-y-4">
          {faqs.map((faq, i) => (
            <AccordionItem
              key={i}
              value={`item-${i}`}
              className="faq-item rounded-xl border border-white/10 bg-white/5 px-6 data-[state=open]:bg-white/10"
            >
              <AccordionTrigger className="text-lg font-medium text-ink hover:text-orchid-deep hover:no-underline">
                {faq.q}
              </AccordionTrigger>
              <AccordionContent className="text-base text-ink-light">
                {faq.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
