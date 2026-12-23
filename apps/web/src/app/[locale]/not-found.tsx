import Link from "next/link";
import { Container, buttonVariants } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";

/** Branded 404 rendered inside the locale layout, so it inherits direction, fonts, header and footer. */
export default function NotFound() {
  const m = getMessages("en");
  return (
    <Container className="py-24 text-center">
      <p className="text-6xl font-bold text-teal" aria-hidden>404</p>
      <h1 className="mt-4 text-3xl font-bold text-navy">{m.notFound.title}</h1>
      <p className="mx-auto mt-2 max-w-md text-muted">{m.notFound.body}</p>
      <Link href="/" className={`${buttonVariants({ size: "lg" })} mt-8`}>{m.notFound.cta}</Link>
    </Container>
  );
}
