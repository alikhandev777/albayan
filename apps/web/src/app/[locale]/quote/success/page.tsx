import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Container, Ltr, buttonVariants } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { whatsappLink } from "@albayan/validation";
import { getContent, getSettings } from "@/lib/api.server";
import { text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { one } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  // Confirmation pages must never be indexed or shared.
  return buildMetadata({ settings, locale, path: "/quote/success", title: getMessages(locale).quote.success.title, noindex: true });
}

/** The reference is shown only after the server confirmed persistence (the wizard navigates here on a 201). */
export default async function SuccessPage({ params, searchParams }: Props) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const ref = one((await searchParams).ref);
  const blocks = await getContent(["rfq.copy"]);
  const valid = ref && /^AB-RFQ-\d{4}-\d{6,}$/.test(ref) ? ref : null;
  const starter = (locale === "ar" ? settings.whatsappStarterAr : null) ?? settings.whatsappStarterEn;
  return (
    <Container className="max-w-2xl py-16 text-center">
      <CheckCircle2 className="mx-auto size-16 text-success" aria-hidden />
      <h1 className="mt-4 text-3xl font-bold text-navy">{text(blocks, "rfq.copy", "successTitle", locale, m.quote.success.title).text}</h1>
      <p className="mt-2 text-lg text-muted">{text(blocks, "rfq.copy", "success", locale, m.quote.success.body).text}</p>
      {valid ? (
        <div className="mx-auto mt-8 max-w-sm rounded-lg border border-line bg-mint p-5">
          <p className="text-sm font-semibold text-muted">{m.quote.success.reference}</p>
          <p className="mt-1 text-2xl font-bold tracking-wide text-navy"><Ltr className="font-mono">{valid}</Ltr></p>
          <p className="mt-1 text-sm text-muted">{m.quote.success.referenceHint}</p>
        </div>
      ) : null}
      <p className="mt-6 text-muted">{m.quote.success.next}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a href={whatsappLink(settings.contact.whatsapp, valid ? `${starter} (${valid})` : starter)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>{m.quote.success.whatsapp}</a>
        <Link href={localePath(locale)} className={buttonVariants({ size: "lg" })}>{m.quote.success.backHome}</Link>
      </div>
    </Container>
  );
}
