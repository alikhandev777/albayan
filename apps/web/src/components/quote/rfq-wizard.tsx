"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Controller, FormProvider, useFieldArray, useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Armchair, Check, FlaskConical, Layers, Wrench } from "lucide-react";
import { rfqCreate } from "@albayan/api-client/fetch";
import { QUANTITY_UNITS, DIMENSION_UNITS } from "@albayan/validation";
import { Alert, Button, Checkbox, FormField, Input, Select, Textarea, cn } from "@albayan/ui";
import { fmt } from "@albayan/i18n";
import { useI18n } from "@/lib/i18n";
import { localePath } from "@/lib/locale";
import { buildRfqSchema, classifyFailure, emptyForm, RFQ_TYPES, serverPathToField, toCreateRfq, type AttachmentState, type RfqFormValues, type RfqTypeValue } from "@/lib/rfq-form";
import { useQuoteHydrated, useQuoteStore } from "@/store/quote";
import { AttachmentsField } from "./attachments-field";
import { QuoteList } from "./quote-list";

type Props = { initialType: RfqTypeValue; prefill: { roomType?: string; code?: string; brand?: string }; privacyNoticeVersion: string; whatsappHref: string };

const STEP_FIELDS: Record<number, (type: RfqTypeValue) => FieldPath<RfqFormValues>[]> = {
  1: () => ["contact.name", "contact.city", "contact.phone", "contact.email"],
  2: (t) => [
    ...(t !== "LAB_PRODUCTS" && t !== "EQUIPMENT_SERVICE" ? (["project.roomType", "project.seatCount"] as FieldPath<RfqFormValues>[]) : []),
    ...(t === "EQUIPMENT_SERVICE" ? (["service.equipmentType", "service.issue"] as FieldPath<RfqFormValues>[]) : []),
    ...(t === "LAB_PRODUCTS" || t === "COMBINED" ? (["manualItems"] as FieldPath<RfqFormValues>[]) : []),
  ],
};

const TYPE_ICON = { LAB_PRODUCTS: FlaskConical, FURNITURE_PROJECT: Armchair, COMBINED: Layers, EQUIPMENT_SERVICE: Wrench } as const;

export function RfqWizard({ initialType, prefill, privacyNoticeVersion, whatsappHref }: Props) {
  const { m, locale } = useI18n();
  const router = useRouter();
  const hydrated = useQuoteHydrated();
  const catalogue = useQuoteStore((s) => s.items);
  const clearCatalogue = useQuoteStore((s) => s.clear);
  const schema = useMemo(() => buildRfqSchema(m), [m]);
  // Validate while typing (not on blur): an error that disappears on blur shifts the layout between mousedown and
  // mouseup of the Continue/Send button and swallows the tap.
  const form = useForm<RfqFormValues>({ resolver: zodResolver(schema), defaultValues: emptyForm(initialType, locale, prefill), mode: "onChange", reValidateMode: "onChange", shouldFocusError: true });
  const { register, control, handleSubmit, trigger, watch, setValue, getValues, setError, setFocus, getFieldState, formState: { errors } } = form;
  const manual = useFieldArray({ control, name: "manualItems" });
  const type = watch("type");
  const [step, setStep] = useState(prefill.code || prefill.roomType ? 1 : 0);
  const [banner, setBanner] = useState<{ tone: "danger" | "warning"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const inFlight = useRef(false);

  useEffect(() => { headingRef.current?.focus(); }, [step]);

  const needsProducts = type === "LAB_PRODUCTS" || type === "COMBINED";
  const needsProject = type === "FURNITURE_PROJECT" || type === "COMBINED";
  const isService = type === "EQUIPMENT_SERVICE";
  const steps = [m.quote.stepType, m.quote.stepContact, m.quote.stepDetails, m.quote.stepReview];

  const next = useCallback(async () => {
    setBanner(null);
    const fields = STEP_FIELDS[step]?.(type);
    if (fields && fields.length > 0) {
      // trigger() validates the WHOLE schema (including consent, which is only relevant on the last step), so its boolean
      // result is not usable per step. Judge only the fields that belong to this step.
      await trigger(fields);
      const bad = fields.filter((n) => getFieldState(n).error);
      if (bad.length > 0) {
        const first = bad[0];
        if (first && first !== "manualItems") setFocus(first);
        return;
      }
      // The phone-or-email rule lives on the whole form; surface it when moving past the contact step.
      if (step === 1 && !getValues("contact.phone") && !getValues("contact.email")) {
        setError("contact.phone", { type: "custom", message: m.quote.validation.channel }, { shouldFocus: true });
        return;
      }
    }
    setStep((s) => Math.min(3, s + 1));
  }, [step, type, trigger, getValues, getFieldState, setError, setFocus, m]);

  const totalLines = (needsProducts ? catalogue.length + getValues("manualItems").length : 0);
  const onValid = async (values: RfqFormValues) => {
    if (inFlight.current) return; // UX guard only — the server's Idempotency-Key is what guarantees no duplicates.
    setBanner(null);
    if (values.attachments.some((a) => a.status === "uploading")) return setBanner({ tone: "warning", text: m.quote.attachments.waitUploads });
    if (values.attachments.some((a) => a.status === "error")) return setBanner({ tone: "danger", text: m.quote.errors.attachmentInvalid });
    if (needsProducts && catalogue.length + values.manualItems.length === 0 && values.attachments.length === 0) {
      setStep(2);
      return setBanner({ tone: "danger", text: m.quote.validation.itemNeeded });
    }
    const payload = toCreateRfq(values, catalogue, locale, privacyNoticeVersion);
    const body = JSON.stringify(payload);
    // Same payload retried (double click, network error) => same key => server returns the SAME RFQ. New content => new key.
    if (!attempt.current || attempt.current.body !== body) attempt.current = { body, key: crypto.randomUUID() };
    inFlight.current = true;
    setSubmitting(true);
    try {
      const res = await rfqCreate(payload, { headers: { "Idempotency-Key": attempt.current.key } });
      clearCatalogue();
      router.push(`${localePath(locale, "/quote/success")}?ref=${encodeURIComponent(res.referenceNumber)}`);
    } catch (err) {
      const f = classifyFailure(err, m);
      if (f.kind === "fields") {
        let first: string | null = null;
        for (const issue of f.fields) {
          const path = serverPathToField(issue.path) as FieldPath<RfqFormValues>;
          setError(path, { type: "server", message: issue.message });
          first ??= issue.path.split(".")[0] ?? null;
        }
        setBanner({ tone: "danger", text: `${m.quote.errors.fixHighlighted} ${m.quote.errors.detailsKept}` });
        const stepFor = first === "contact" ? 1 : first === "items" || first === "project" || first === "service" ? 2 : 3;
        setStep(stepFor);
      } else {
        setBanner({ tone: "danger", text: `${f.message} ${m.quote.errors.detailsKept}` });
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const onInvalid = () => {
    setBanner({ tone: "danger", text: m.quote.errors.fixHighlighted });
    const keys = Object.keys(errors);
    setStep(keys.includes("contact") ? 1 : keys.includes("project") || keys.includes("service") || keys.includes("manualItems") ? 2 : 3);
  };

  const err = (path: string): string | undefined => {
    const parts = path.split(".");
    let cur: unknown = errors;
    for (const p of parts) cur = (cur as Record<string, unknown> | undefined)?.[p];
    return (cur as { message?: string } | undefined)?.message;
  };

  const attachments = watch("attachments");
  const setAttachments = (a: AttachmentState[]) => setValue("attachments", a, { shouldDirty: true });
  const getAttachments = () => getValues("attachments");

  const req = m.common.required;
  const opt = m.common.optional;

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onValid, onInvalid)} noValidate className="space-y-8">
        <nav aria-label={m.quote.title}>
          <ol className="flex flex-wrap gap-2">
            {steps.map((s, i) => (
              <li key={s} aria-current={i === step ? "step" : undefined} className={cn("flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold", i === step ? "bg-teal text-white" : i < step ? "bg-mint text-teal-dark" : "bg-surface-alt text-muted")}>
                <span className="grid size-5 place-items-center rounded-full bg-white/25 text-xs" aria-hidden>{i < step ? <Check className="size-3" /> : i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </nav>

        {banner ? <Alert tone={banner.tone} role="alert">{banner.text}</Alert> : null}

        <section aria-labelledby="step-title" className="space-y-6">
          <h2 id="step-title" ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-navy focus:outline-none">
            {steps[step]} <span className="ms-2 text-base font-normal text-muted">{fmt(m.quote.stepOf, { current: step + 1, total: 4 })}</span>
          </h2>

          {/* ---------- Step 0: type ---------- */}
          {step === 0 ? (
            <fieldset className="space-y-3">
              <legend className="mb-2 text-lg font-semibold text-navy">{m.quote.typeQuestion}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {RFQ_TYPES.map((t) => {
                  const Icon = TYPE_ICON[t];
                  const on = type === t;
                  return (
                    <label key={t} className={cn("flex cursor-pointer gap-3 rounded-lg border p-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-teal", on ? "border-teal bg-mint" : "border-navy/25 hover:border-teal")}>
                      <input type="radio" className="mt-1 size-5 accent-teal" value={t} checked={on} onChange={() => setValue("type", t, { shouldDirty: true })} />
                      <span>
                        <span className="flex items-center gap-2 font-semibold text-navy"><Icon className="size-5 text-teal" aria-hidden />{m.quote.types[t]}</span>
                        <span className="mt-1 block text-sm text-muted">{m.quote.typeHints[t]}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          {/* ---------- Step 1: contact ---------- */}
          {step === 1 ? (
            <div className="grid gap-5 md:grid-cols-2">
              <FormField id="c-name" label={m.quote.contact.name} required requiredLabel={req} error={err("contact.name")}>
                {(a) => <Input {...a} autoComplete="name" {...register("contact.name")} />}
              </FormField>
              <FormField id="c-city" label={m.quote.contact.city} required requiredLabel={req} error={err("contact.city")}>
                {(a) => <Input {...a} autoComplete="address-level2" {...register("contact.city")} />}
              </FormField>
              <FormField id="c-phone" label={m.quote.contact.phone} error={err("contact.phone")} hint={m.quote.contact.channelHint} optionalLabel={opt}>
                {(a) => <Input {...a} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="+966 5X XXX XXXX" {...register("contact.phone")} />}
              </FormField>
              <FormField id="c-email" label={m.quote.contact.email} error={err("contact.email")} optionalLabel={opt}>
                {(a) => <Input {...a} type="email" inputMode="email" autoComplete="email" dir="ltr" {...register("contact.email")} />}
              </FormField>
              <FormField id="c-company" label={m.quote.contact.company} optionalLabel={opt} error={err("contact.company")}>
                {(a) => <Input {...a} autoComplete="organization" {...register("contact.company")} />}
              </FormField>
              <FormField id="c-dept" label={m.quote.contact.department} optionalLabel={opt} error={err("contact.department")}>
                {(a) => <Input {...a} {...register("contact.department")} />}
              </FormField>
              <FormField id="c-lang" label={m.quote.contact.preferredLanguage} optionalLabel={opt}>
                {(a) => (
                  <Select {...a} {...register("contact.preferredLanguage")}>
                    <option value="">—</option>
                    <option value="en">English</option>
                    <option value="ar">العربية</option>
                  </Select>
                )}
              </FormField>
            </div>
          ) : null}

          {/* ---------- Step 2: requirements ---------- */}
          {step === 2 ? (
            <div className="space-y-10">
              {needsProducts ? (
                <section aria-labelledby="prod-h" className="space-y-5">
                  <h3 id="prod-h" className="text-xl font-semibold text-navy">{m.quote.products.title}</h3>
                  {hydrated && catalogue.length > 0 ? <div><p className="mb-2 text-sm font-semibold text-muted">{m.quote.products.fromCatalogue}</p><QuoteList compact /></div> : null}
                  <div className="space-y-3">
                    <div>
                      <p className="font-semibold text-navy">{m.quote.products.manualTitle}</p>
                      <p className="text-sm text-muted">{m.quote.products.manualHint}</p>
                    </div>
                    {manual.fields.map((f, i) => (
                      <fieldset key={f.id} className="grid gap-3 rounded-lg border border-line p-4 md:grid-cols-6">
                        <legend className="px-1 text-sm font-semibold text-muted">#{i + 1}</legend>
                        <FormField id={`mi-${i}-name`} className="md:col-span-3" label={m.quote.products.rowName} required requiredLabel={req} error={err(`manualItems.${i}.name`)}>
                          {(a) => <Input {...a} {...register(`manualItems.${i}.name`)} />}
                        </FormField>
                        <FormField id={`mi-${i}-brand`} className="md:col-span-3" label={m.quote.products.rowBrand} optionalLabel={opt}>
                          {(a) => <Input {...a} {...register(`manualItems.${i}.brand`)} />}
                        </FormField>
                        <FormField id={`mi-${i}-spec`} className="md:col-span-6" label={m.quote.products.rowSpec} optionalLabel={opt}>
                          {(a) => <Input {...a} {...register(`manualItems.${i}.specification`)} />}
                        </FormField>
                        <FormField id={`mi-${i}-qty`} className="md:col-span-2" label={m.quote.products.rowQty} required requiredLabel={req} error={err(`manualItems.${i}.quantity`)}>
                          {(a) => <Input {...a} inputMode="decimal" dir="ltr" {...register(`manualItems.${i}.quantity`)} />}
                        </FormField>
                        <FormField id={`mi-${i}-unit`} className="md:col-span-2" label={m.quote.products.rowUnit}>
                          {(a) => <Select {...a} {...register(`manualItems.${i}.unit`)}>{QUANTITY_UNITS.map((u) => <option key={u} value={u}>{m.quote.units[u]}</option>)}</Select>}
                        </FormField>
                        <FormField id={`mi-${i}-basis`} className="md:col-span-2" label={m.quote.products.rowBasis}>
                          {(a) => <Select {...a} {...register(`manualItems.${i}.basis`)}>{(["PACK", "PIECE", "OTHER"] as const).map((b) => <option key={b} value={b}>{m.quote.basis[b]}</option>)}</Select>}
                        </FormField>
                        <div className="md:col-span-6"><Button variant="ghost" size="sm" onClick={() => manual.remove(i)}>{m.common.remove}</Button></div>
                      </fieldset>
                    ))}
                    <Button variant="outline" onClick={() => manual.append({ name: "", brand: "", specification: "", quantity: "1", unit: "piece", basis: "PIECE", notes: "" })}>{m.quote.products.addRow}</Button>
                  </div>
                  <div className="space-y-2">
                    <p className="font-semibold text-navy">{m.quote.products.uploadList}</p>
                    <AttachmentsField attachments={attachments} onChange={setAttachments} getLatest={getAttachments} defaultPurpose="PRODUCT_LIST" purposes={["PRODUCT_LIST", "PRODUCT_LABEL", "PHOTO", "OTHER"]} />
                  </div>
                </section>
              ) : null}

              {needsProject ? (
                <section aria-labelledby="proj-h" className="space-y-5">
                  <h3 id="proj-h" className="text-xl font-semibold text-navy">{m.quote.furniture.title}</h3>
                  <p className="text-muted">{m.quote.furniture.guidance}</p>
                  <div className="grid gap-5 md:grid-cols-2">
                    <FormField id="p-room" label={m.quote.furniture.roomType} required requiredLabel={req} error={err("project.roomType")}>
                      {(a) => <Input {...a} placeholder={m.quote.furniture.roomTypePlaceholder} {...register("project.roomType")} />}
                    </FormField>
                    <FormField id="p-seats" label={m.quote.furniture.seatCount} optionalLabel={opt} error={err("project.seatCount")}>
                      {(a) => <Input {...a} inputMode="numeric" dir="ltr" {...register("project.seatCount")} />}
                    </FormField>
                    <FormField id="p-qty" className="md:col-span-2" label={m.quote.furniture.quantities} hint={m.quote.furniture.quantitiesHint} optionalLabel={opt}>
                      {(a) => <Textarea {...a} rows={2} {...register("project.quantitiesText")} />}
                    </FormField>
                    <FormField id="p-dim" label={m.quote.furniture.dimensions} optionalLabel={opt}>
                      {(a) => <Input {...a} dir="ltr" placeholder="8 × 6 × 3" {...register("project.dimensions")} />}
                    </FormField>
                    <FormField id="p-unit" label={m.quote.furniture.dimensionUnit} optionalLabel={opt}>
                      {(a) => <Select {...a} {...register("project.dimensionUnit")}><option value="">—</option>{DIMENSION_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</Select>}
                    </FormField>
                    <FormField id="p-mat" label={m.quote.furniture.materials} optionalLabel={opt}>
                      {(a) => <Input {...a} {...register("project.materials")} />}
                    </FormField>
                    <FormField id="p-site" label={m.quote.furniture.siteLocation} optionalLabel={opt}>
                      {(a) => <Input {...a} {...register("project.siteLocation")} />}
                    </FormField>
                    <FormField id="p-inst" className="md:col-span-2" label={m.quote.furniture.installation} optionalLabel={opt}>
                      {(a) => <Input {...a} {...register("project.installationNeeded")} />}
                    </FormField>
                  </div>
                  {!needsProducts ? (
                    <div className="space-y-2">
                      <p className="font-semibold text-navy">{m.quote.furniture.upload}</p>
                      <AttachmentsField attachments={attachments} onChange={setAttachments} getLatest={getAttachments} defaultPurpose="FLOOR_PLAN" purposes={["FLOOR_PLAN", "SKETCH", "PHOTO", "OTHER"]} />
                    </div>
                  ) : null}
                </section>
              ) : null}

              {isService ? (
                <section aria-labelledby="svc-h" className="space-y-5">
                  <h3 id="svc-h" className="text-xl font-semibold text-navy">{m.quote.service.title}</h3>
                  <div className="grid gap-5 md:grid-cols-2">
                    <FormField id="s-type" label={m.quote.service.equipmentType} required requiredLabel={req} error={err("service.equipmentType")}>{(a) => <Input {...a} {...register("service.equipmentType")} />}</FormField>
                    <FormField id="s-mfr" label={m.quote.service.manufacturer} optionalLabel={opt}>{(a) => <Input {...a} {...register("service.manufacturer")} />}</FormField>
                    <FormField id="s-model" label={m.quote.service.model} optionalLabel={opt}>{(a) => <Input {...a} dir="ltr" {...register("service.model")} />}</FormField>
                    <FormField id="s-site" label={m.quote.service.siteLocation} optionalLabel={opt}>{(a) => <Input {...a} {...register("service.siteLocation")} />}</FormField>
                    <FormField id="s-issue" className="md:col-span-2" label={m.quote.service.issue} required requiredLabel={req} error={err("service.issue")}>{(a) => <Textarea {...a} {...register("service.issue")} />}</FormField>
                  </div>
                  <Alert tone="info">{m.quote.service.note}</Alert>
                  <div className="space-y-2">
                    <p className="font-semibold text-navy">{m.quote.service.upload}</p>
                    <AttachmentsField attachments={attachments} onChange={setAttachments} getLatest={getAttachments} defaultPurpose="NAMEPLATE" purposes={["NAMEPLATE", "PHOTO", "OTHER"]} />
                  </div>
                </section>
              ) : null}

              {needsProject && needsProducts ? (
                <div className="space-y-2">
                  <p className="font-semibold text-navy">{m.quote.furniture.upload}</p>
                  <AttachmentsField attachments={attachments} onChange={setAttachments} getLatest={getAttachments} defaultPurpose="FLOOR_PLAN" />
                </div>
              ) : null}
            </div>
          ) : null}

          {/* ---------- Step 3: review & submit ---------- */}
          {step === 3 ? (
            <div className="space-y-6">
              <dl className="grid gap-x-8 gap-y-2 rounded-lg border border-line bg-surface-alt p-5 text-sm sm:grid-cols-[auto_1fr]">
                <dt className="font-semibold text-navy">{m.quote.stepType}</dt><dd>{m.quote.types[type]}</dd>
                <dt className="font-semibold text-navy">{m.quote.contact.name}</dt><dd>{watch("contact.name")}</dd>
                <dt className="font-semibold text-navy">{m.quote.contact.city}</dt><dd>{watch("contact.city")}</dd>
                <dt className="font-semibold text-navy">{m.quote.contact.phone}</dt><dd dir="ltr" className="text-start">{watch("contact.phone") || "—"}</dd>
                <dt className="font-semibold text-navy">{m.quote.contact.email}</dt><dd dir="ltr" className="text-start">{watch("contact.email") || "—"}</dd>
                {needsProducts ? (<><dt className="font-semibold text-navy">{m.quote.products.title}</dt><dd>{fmt(m.quote.items, { count: totalLines })}</dd></>) : null}
                {needsProject ? (<><dt className="font-semibold text-navy">{m.quote.furniture.roomType}</dt><dd>{watch("project.roomType")}</dd></>) : null}
                {isService ? (<><dt className="font-semibold text-navy">{m.quote.service.equipmentType}</dt><dd>{watch("service.equipmentType")}</dd></>) : null}
                <dt className="font-semibold text-navy">{m.quote.attachments.title}</dt><dd>{attachments.length}</dd>
              </dl>
              <div className="grid gap-5 md:grid-cols-2">
                <FormField id="r-date" label={m.quote.submit.deliveryDate} optionalLabel={opt} error={err("preferredDeliveryDate")}>
                  {(a) => <Input {...a} type="date" min={new Date().toISOString().slice(0, 10)} dir="ltr" {...register("preferredDeliveryDate")} />}
                </FormField>
                <FormField id="r-notes" className="md:col-span-2" label={m.quote.submit.notes} optionalLabel={opt} error={err("notes")}>
                  {(a) => <Textarea {...a} {...register("notes")} />}
                </FormField>
              </div>
              <div className="space-y-1">
                <Controller control={control} name="privacyAccepted" render={({ field }) => (
                  <label className="flex items-start gap-3 text-base">
                    <Checkbox checked={field.value} onChange={(e) => field.onChange(e.target.checked)} onBlur={field.onBlur} ref={field.ref} aria-invalid={!!errors.privacyAccepted} aria-describedby={errors.privacyAccepted ? "r-privacy-err" : undefined} className="mt-1" />
                    <span>{m.quote.submit.privacy} <Link href={localePath(locale, "/privacy")} target="_blank" className="font-semibold text-teal underline">{m.quote.submit.privacyLink}</Link></span>
                  </label>
                )} />
                {errors.privacyAccepted ? <p id="r-privacy-err" role="alert" className="text-sm font-medium text-danger">{errors.privacyAccepted.message}</p> : null}
              </div>
              {/* WhatsApp stays in the flow but is deliberately NOT adjacent to / overlapping the submit button. */}
              <div className="flex flex-col-reverse gap-6 sm:flex-row sm:items-center sm:justify-between">
                <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-teal underline">{m.quote.success.whatsapp}</a>
                <Button type="submit" size="lg" loading={submitting} disabled={submitting}>{submitting ? m.quote.submit.sending : m.quote.submit.send}</Button>
              </div>
            </div>
          ) : null}
        </section>

        <div className="flex items-center justify-between border-t border-line pt-6">
          <Button variant="outline" onClick={() => { setBanner(null); setStep((s) => Math.max(0, s - 1)); }} disabled={step === 0 || submitting}>{m.common.back}</Button>
          {step < 3 ? <Button onClick={() => void next()}>{m.common.continue}</Button> : <span />}
        </div>
      </form>
    </FormProvider>
  );
}
