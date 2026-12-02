import type { Metadata } from "next";
import { FiClock, FiMail, FiMapPin, FiMessageSquare } from "react-icons/fi";
import { ContactForm } from "@/components/website/ContactForm";
import {
  DEFAULT_CONTACT_CONTENT,
  WEBSITE_CONTENT_KEYS,
  getWebsiteSectionContent,
} from "@/lib/website/content";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact Devntom Solutions regarding INVENTOVEN plans, onboarding, or support.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const content = await getWebsiteSectionContent(
    WEBSITE_CONTENT_KEYS.contact,
    DEFAULT_CONTACT_CONTENT
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <div className="max-w-2xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
          <FiMessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{content.eyebrow}</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0F294A] sm:text-4xl text-balance">
          {content.title}
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          {content.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ContactForm />
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
            <h2 className="font-display text-lg font-bold text-[#0F294A]">
              Contact Information
            </h2>
            <div className="space-y-5 text-sm text-slate-600">
              <div className="flex items-start gap-3">
                <FiMail className="h-4 w-4 text-[#1D4ED8] mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Support Email</p>
                  <p className="mt-0.5">{content.supportEmail}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FiMail className="h-4 w-4 text-[#1D4ED8] mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Sales Email</p>
                  <p className="mt-0.5">{content.salesEmail || "sales@devntomsolutions.com"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FiClock className="h-4 w-4 text-[#1D4ED8] mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Support Hours</p>
                  <p className="mt-0.5">{content.supportHours}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FiMapPin className="h-4 w-4 text-[#1D4ED8] mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Company</p>
                  <p className="mt-0.5">{content.companyLabel}</p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
