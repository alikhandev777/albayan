"use client";
import { Button, Container } from "@albayan/ui";
import { useI18n } from "@/lib/i18n";

export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { m } = useI18n();
  return (
    <Container className="py-24 text-center" >
      <div role="alert">
        <h1 className="text-3xl font-bold text-navy">{m.error.title}</h1>
        <p className="mx-auto mt-2 max-w-md text-muted">{m.error.body}</p>
      </div>
      <Button size="lg" className="mt-8" onClick={reset}>{m.error.cta}</Button>
    </Container>
  );
}
