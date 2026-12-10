"use client";

import { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, FileText, Loader2, Paperclip, Search, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useRequireLogin } from "@/lib/useRequireLogin";
import { useActiveCompany } from "@/context/ActiveCompanyContext";
import { track } from "@/lib/track";
import {
  ACCEPTED_FILE_TYPES,
  MAX_FILES,
  MAX_FILE_BYTES,
  SOURCING_BUCKET,
  formatCairo,
  safeFileName,
} from "@/lib/sourcing";
import { useLanguage } from "@/context/LanguageContext";
import type { MessageKey } from "@/locales/en";

type Tab = "item" | "invoice";
type FileState = { file: File; status: "waiting" | "uploading" | "done" | "error" };
// A translated message, or a raw server message (English only; Arabic falls back to the generic error)
type FormError = { key: MessageKey; vars?: Record<string, string | number>; raw?: string };

const POLICY: MessageKey[] = ["src.policy1", "src.policy2", "src.policy3", "src.policy4"];

function PolicyBox() {
  const { t } = useLanguage();
  return (
    <ul className="bg-[#1B4D2E]/5 border border-[#1B4D2E]/15 rounded-xl px-4 py-3 space-y-2 text-xs text-gray-700">
      {POLICY.map((key) => (
        <li key={key} className="flex gap-2">
          <CheckCircle2 size={14} className="text-[#177A41] flex-shrink-0 mt-0.5" />
          <span>{t(key)}</span>
        </li>
      ))}
    </ul>
  );
}

function SourcingNewContent() {
  const { user, loading } = useRequireLogin();
  const { t, lang } = useLanguage();
  const { companies, activeCompany } = useActiveCompany();
  const multiCompany = companies.length > 1;
  // Group buyers pick the company; default to the one currently chosen in the header
  const [companyChoice, setCompanyChoice] = useState<string | null>(null);
  const companyId = companyChoice ?? activeCompany?.id ?? companies[0]?.id ?? "";
  const params = useSearchParams();
  const initialTab: Tab = params.get("tab") === "invoice" ? "invoice" : "item";
  const [tab, setTab] = useState<Tab>(initialTab);
  const [details, setDetails] = useState(params.get("q") ?? "");
  const [quantity, setQuantity] = useState("");
  const [files, setFiles] = useState<FileState[]>([]);
  const [error, setError] = useState<FormError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ id: string; ref: string; due_at: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError(null);
    const incoming = Array.from(list);
    const tooBig = incoming.find((f) => f.size > MAX_FILE_BYTES);
    if (tooBig) {
      setError({ key: "src.err.tooBig", vars: { name: tooBig.name } });
      return;
    }
    const wrongType = incoming.find((f) => !ACCEPTED_FILE_TYPES.split(",").includes(f.type));
    if (wrongType) {
      setError({ key: "src.err.type", vars: { name: wrongType.name } });
      return;
    }
    setFiles((prev) => {
      const next = [...prev, ...incoming.map((file) => ({ file, status: "waiting" as const }))];
      if (next.length > MAX_FILES) setError({ key: "src.err.max", vars: { max: MAX_FILES } });
      return next.slice(0, MAX_FILES);
    });
    if (fileInput.current) fileInput.current.value = "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);

    if (tab === "item" && details.trim().length < 3 && files.length === 0) {
      setError({ key: "src.err.details" });
      return;
    }
    if (tab === "invoice" && files.length === 0) {
      setError({ key: "src.err.invoice" });
      return;
    }
    if (multiCompany && !companyId) {
      setError({ key: "src.err.company" });
      return;
    }

    setSubmitting(true);
    const paths: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setFiles((prev) => prev.map((f, j) => (j === i ? { ...f, status: "uploading" } : f)));
        const path = `${user.id}/${Date.now()}-${safeFileName(files[i].file.name)}`;
        const { error: upErr } = await supabase.storage
          .from(SOURCING_BUCKET)
          .upload(path, files[i].file, { contentType: files[i].file.type, upsert: false });
        if (upErr) {
          setFiles((prev) => prev.map((f, j) => (j === i ? { ...f, status: "error" } : f)));
          setError({ key: "src.err.upload", vars: { name: files[i].file.name } });
          setSubmitting(false);
          return;
        }
        paths.push(path);
        setFiles((prev) => prev.map((f, j) => (j === i ? { ...f, status: "done" } : f)));
      }

      const { data, error: rpcErr } = await supabase.rpc("sourcing_submit", {
        p_kind: tab,
        p_details: details.trim(),
        p_quantity: tab === "item" ? quantity.trim() : "",
        p_attachments: paths,
        p_customer: companyId || null,
      });
      if (rpcErr) {
        setError({ key: "common.error", raw: rpcErr.message });
        setSubmitting(false);
        return;
      }
      track("sourcing_submit", { kind: tab });
      setDone(data as { id: string; ref: string; due_at: string });
    } catch (err) {
      setError({ key: "common.error", raw: err instanceof Error ? err.message : undefined });
      setSubmitting(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[#1B4D2E]" />
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-[70vh] bg-[#F7F7F5] flex items-center justify-center px-4 py-12">
        <div className="bg-white border border-gray-200 rounded-2xl p-8 max-w-md w-full text-center">
          <CheckCircle2 size={44} className="text-[#177A41] mx-auto mb-4" />
          <h1 className="text-xl font-bold text-[#111111]">{t("src.received", { ref: done.ref })}</h1>
          <p className="text-gray-600 text-sm mt-4">
            {t("req.readyBy")} <span className="font-semibold text-[#111111]">{formatCairo(done.due_at, lang)}</span>
          </p>
          <Link
            href={`/account/requests/${done.id}`}
            className="mt-6 inline-flex w-full justify-center bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] text-sm"
          >
            {t("src.track")}
          </Link>
        </div>
      </div>
    );
  }

  const inp = "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-[#1B4D2E] bg-white";

  return (
    <div className="min-h-screen bg-[#F7F7F5]">
      <div className="bg-[#111111] text-white">
        <div className="max-w-2xl mx-auto px-4 py-8">
          <h1 className="text-2xl font-bold">{t("src.title")}</h1>
          <p className="text-gray-300 text-sm mt-3">{t("src.intro")}</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-5">
        <PolicyBox />

        <div className="grid grid-cols-2 gap-2 bg-white border border-gray-200 rounded-xl p-1">
          {(
            [
              ["item", "src.tabItem"],
              ["invoice", "src.tabInvoice"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setError(null);
              }}
              className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                tab === key ? "bg-[#1B4D2E] text-white" : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {t(label)}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          {multiCompany && (
            <label className="block">
              <span className="block text-xs font-semibold text-gray-600 mb-1.5">
                {t("src.company")} <span className="text-red-400">*</span>
              </span>
              <select
                value={companyId}
                onChange={(e) => setCompanyChoice(e.target.value)}
                dir="auto"
                required
                className={inp}
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.business_name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {tab === "item" ? (
            <>
              <label className="block">
                <span className="block text-xs font-semibold text-gray-600 mb-1.5">
                  {t("src.need")}
                </span>
                <textarea
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  dir="auto"
                  className={`${inp} resize-none`}
                  placeholder={t("src.needPh")}
                />
                <span className="block text-[11px] text-gray-400 mt-1">{t("src.needHint")}</span>
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-gray-600 mb-1.5">
                  {t("src.quantity")}
                </span>
                <input
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  dir="auto"
                  className={inp}
                  placeholder={t("src.quantityPh")}
                />
              </label>
            </>
          ) : (
            <label className="block">
              <span className="block text-xs font-semibold text-gray-600 mb-1.5">
                {t("src.note")}
              </span>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                dir="auto"
                className={`${inp} resize-none`}
                placeholder={t("src.notePh")}
              />
            </label>
          )}

          <div>
            <span className="block text-xs font-semibold text-gray-600 mb-1.5">
              {tab === "invoice" ? t("src.invoiceFiles") : t("src.photos")}
            </span>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={tab === "invoice" ? ACCEPTED_FILE_TYPES : "image/jpeg,image/png,image/webp,image/heic,image/heif"}
              onChange={(e) => addFiles(e.target.files)}
              className="hidden"
              id="sourcing-files"
            />
            <label
              htmlFor="sourcing-files"
              className={`flex items-center justify-center gap-2 border-2 border-dashed rounded-xl py-5 text-sm cursor-pointer transition-colors ${
                files.length >= MAX_FILES
                  ? "border-gray-200 text-gray-300 pointer-events-none"
                  : "border-gray-300 text-gray-500 hover:border-[#1B4D2E] hover:text-[#1B4D2E]"
              }`}
            >
              <Paperclip size={16} /> {t("src.addFiles", { n: files.length, max: MAX_FILES })}
            </label>
            {files.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {files.map((f, i) => (
                  <li key={`${f.file.name}-${i}`} className="flex items-center gap-2 text-sm bg-gray-50 rounded-lg px-3 py-2">
                    <FileText size={14} className="text-gray-400 flex-shrink-0" />
                    <span className="truncate flex-1" dir="auto">
                      {f.file.name}
                    </span>
                    <span className="text-xs text-gray-400 flex-shrink-0">
                      {f.status === "uploading" ? (
                        <Loader2 size={13} className="animate-spin text-[#1B4D2E]" />
                      ) : f.status === "done" ? (
                        <CheckCircle2 size={13} className="text-[#177A41]" />
                      ) : f.status === "error" ? (
                        <AlertCircle size={13} className="text-red-500" />
                      ) : (
                        `${(f.file.size / 1024 / 1024).toFixed(1)} MB`
                      )}
                    </span>
                    {!submitting && (
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                        className="text-gray-400 hover:text-red-500"
                        aria-label={t("src.remove", { name: f.file.name })}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2.5">
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5" /> <span>{lang === "en" && error.raw ? error.raw : t(error.key, error.vars)}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-[#1B4D2E] text-white font-semibold py-3 rounded-lg hover:bg-[#163d24] text-sm disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                {files.some((f) => f.status === "uploading")
                  ? t("src.uploading", { i: files.filter((f) => f.status === "done").length + 1, n: files.length })
                  : t("auth.sending")}
              </>
            ) : (
              <>
                <Search size={15} /> {t("src.submit")}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function SourcingNewPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <Loader2 size={24} className="animate-spin text-[#1B4D2E]" />
        </div>
      }
    >
      <SourcingNewContent />
    </Suspense>
  );
}
