"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ApiError } from "@albayan/api-client";
import { publicCatalogueContact } from "@albayan/api-client/fetch";
import { normalizePhone } from "@albayan/validation";
import { Alert, Button, Checkbox, FormField, Input, Textarea } from "@albayan/ui";
import { useI18n } from "@/lib/i18n";

type Props = { privacyNoticeVersion: string; whatsappHref: string };

/** Contact form: validates client-side for UX; the server re-validates. Entered values survive any failure. */
export function ContactForm({ privacyNoticeVersion, whatsappHref }: Props) {
  const { m } = useI18n();
  const v = m.quote.validation;
  const schema = z
    .object({
      name: z.string().trim().min(2, v.required).max(120),
      email: z.string().trim().refine((s) => s === "" || z.string().email().safeParse(s).success, v.email),
      phone: z.string().trim().refine((s) => s === "" || normalizePhone(s) !== null, v.phone),
      message: z.string().trim().min(5, v.required).max(4000),
      privacy: z.boolean(),
    })
    .superRefine((f, ctx) => {
      if (!f.email && !f.phone) ctx.addIssue({ code: "custom", path: ["phone"], message: v.channel });
      if (!f.privacy) ctx.addIssue({ code: "custom", path: ["privacy"], message: v.privacy });
    });
  type Values = z.infer<typeof schema>;
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", email: "", phone: "", message: "", privacy: false } });
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");

  const submit = handleSubmit(async (values) => {
    setState("idle");
    try {
      await publicCatalogueContact({
        name: values.name,
        ...(values.email ? { email: values.email } : {}),
        ...(values.phone ? { phone: values.phone } : {}),
        message: values.message,
        privacyAccepted: true,
        privacyNoticeVersion,
      });
      setState("sent");
    } catch (e) {
      if (e instanceof ApiError && e.code === "VALIDATION_FAILED") for (const i of e.issues) setError(i.path as keyof Values, { message: i.message });
      setState("error");
    }
  });

  if (state === "sent") return <Alert tone="success" title={m.contact.successTitle}>{m.contact.success}</Alert>;

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {state === "error" ? (
        <Alert tone="danger" role="alert">{m.contact.error} <a href={whatsappHref} className="font-semibold underline" target="_blank" rel="noopener noreferrer">{m.whatsappFallback}</a></Alert>
      ) : null}
      <FormField id="ct-name" label={m.contact.name} required requiredLabel={m.common.required} error={errors.name?.message}>{(a) => <Input {...a} autoComplete="name" {...register("name")} />}</FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="ct-phone" label={m.contact.phone} error={errors.phone?.message} hint={m.contact.channelHint} optionalLabel={m.common.optional}>{(a) => <Input {...a} type="tel" dir="ltr" autoComplete="tel" {...register("phone")} />}</FormField>
        <FormField id="ct-email" label={m.contact.email} error={errors.email?.message} optionalLabel={m.common.optional}>{(a) => <Input {...a} type="email" dir="ltr" autoComplete="email" {...register("email")} />}</FormField>
      </div>
      <FormField id="ct-msg" label={m.contact.message} required requiredLabel={m.common.required} error={errors.message?.message}>{(a) => <Textarea {...a} rows={6} {...register("message")} />}</FormField>
      <div className="space-y-1">
        <label className="flex items-start gap-3"><Checkbox className="mt-1" aria-invalid={!!errors.privacy} {...register("privacy")} /><span>{m.quote.submit.privacy}</span></label>
        {errors.privacy ? <p role="alert" className="text-sm font-medium text-danger">{errors.privacy.message}</p> : null}
      </div>
      <Button type="submit" size="lg" loading={isSubmitting}>{isSubmitting ? m.contact.sending : m.contact.send}</Button>
    </form>
  );
}
