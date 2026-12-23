"use client";
import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { whatsappLink } from "@albayan/validation";

/** Mobile quick-contact. Hidden on the quote flow so it can never overlap the Submit button. */
export function WhatsAppFab({ number, message, label }: { number: string; message: string; label: string }) {
  const path = usePathname();
  if (/\/quote(\/|$)/.test(path)) return null;
  return (
    <a href={whatsappLink(number, message)} target="_blank" rel="noopener noreferrer" aria-label={label}
      className="fixed bottom-4 end-4 z-30 inline-flex size-14 items-center justify-center rounded-full bg-[#0f7a40] text-white shadow-pop hover:bg-[#0c6636] md:hidden">
      <MessageCircle className="size-7" aria-hidden />
    </a>
  );
}
