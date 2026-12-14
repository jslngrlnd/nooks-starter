import { IntentButton } from "@/components/IntentButton";

export default function Home() {
  return (
    <section className="max-w-xl py-12 sm:py-20">
      <h1 className="text-4xl font-semibold tracking-tight text-balance">
        The product goes here
      </h1>
      <p className="mt-4 text-lg text-muted">
        Tracking, the dashboard and the design page already work. Send an event to
        check the whole loop.
      </p>
      <IntentButton />
    </section>
  );
}
