import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "Can Cipher Digital integrate with existing infrastructure?",
    a: "Yes. Our platform exposes REST and MQTT interfaces designed for enterprise middleware and legacy monitoring stacks.",
  },
  {
    q: "Does it require a subscription?",
    a: "Hardware operates indefinitely. Subscription unlocks advanced AI diagnostics and priority support channels.",
  },
  {
    q: "Is it suitable for outdoor deployments?",
    a: "Sensor probes are IP67 rated. Main units are splash-resistant and rated for controlled industrial environments.",
  },
  {
    q: "How long does the battery last?",
    a: "Standard telemetry intervals deliver approximately six months per charge via USB-C.",
  },
];

export function FaqSection() {
  return (
    <section className="faq-section flex min-h-screen items-center justify-center bg-cipher-5 px-cipher-5 py-cipher-12">
      <div className="w-full max-w-3xl">
        <h2 className="cipher-reveal mb-cipher-9 text-center text-[clamp(2rem,5vw,3.5rem)] leading-cipher-display text-cipher-1">
          <span className="cipher-line-mask">
            <span className="cipher-line-inner block">Common questions</span>
          </span>
        </h2>

        <Accordion type="single" collapsible className="space-y-cipher-3">
          {faqs.map((faq, i) => (
            <AccordionItem
              key={faq.q}
              value={`item-${i}`}
              className="faq-item rounded-cipher cipher-shadow-sm bg-cipher-6 px-cipher-5 data-[state=open]:cipher-shadow-md"
            >
              <AccordionTrigger className="text-cipher-sm leading-cipher-base text-cipher-1 transition-[color,opacity] duration-150 hover:text-cipher-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cipher-2">
                {faq.q}
              </AccordionTrigger>
              <AccordionContent className="text-cipher-sm leading-cipher-relaxed text-cipher-2">
                {faq.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
