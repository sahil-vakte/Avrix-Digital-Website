import { z } from 'zod';
const text = z.string().min(1);
export const link = z.object({ label: text, href: text.optional(), action: text.optional() });
export const image = z
  .object({ src: text, alt: z.string(), decorative: z.boolean().optional() })
  .refine((v) => v.decorative || v.alt.trim().length > 0, 'Image needs alt text');
export const item = z.object({
  title: text,
  text: text,
  icon: text.optional(),
  n: text.optional(),
  services: z.array(text).optional(),
  key: text.optional(),
  label: text.optional(),
  href: text.optional(),
  bullets: z.array(text).optional(),
});
export const faq = z.object({ q: text, a: text, show_on_home: z.boolean().optional() });
const date = z
  .union([z.string(), z.date()])
  .transform((v) => new Date(v).toISOString().slice(0, 10));
const meta = { seo_title: text, seo_description: text };
const field = z.object({
  name: text,
  label: text,
  type: text,
  required: z.boolean().optional(),
  autocomplete: text.optional(),
  placeholder: text.optional(),
  minLength: z.number().optional(),
  options: z.array(z.object({ value: text, label: text })).optional(),
});
export const pageSchema = z.object({
  ...meta,
  slug: text,
  h1: text,
  eyebrow: text.optional(),
  lead: text.optional(),
  updated: date.optional(),
  last_updated: date.optional(),
  hide_cta_band: z.boolean().optional(),
  robots: text.optional(),
  team_image: image.nullable().optional(),
  team: z
    .array(z.object({ name: text, role: text, photo: image, linkedin: text.optional(), bio: text }))
    .optional(),
  values: z.array(item).optional(),
  links: z.array(link).optional(),
  search_placeholder: text.optional(),
  filters: z.array(z.object({ key: text, label: text })).optional(),
  helper: z
    .object({
      title: text,
      scenarios: z.array(z.object({ problem: text, service: text, then: text.nullable() })),
    })
    .optional(),
  categories: z.array(z.object({ key: text, label: text })).optional(),
  more: z.array(z.object({ solution: text, industry: text, area: text })).optional(),
  pillar_overview: z
    .array(z.object({ pillar: text, title: text, text: text, share: text.optional() }))
    .optional(),
  newsletter: z.object({ title: text, text: text, consent: text }).optional(),
  next_steps: z.array(item).optional(),
  side_card: z.object({ title: text, text: text }).optional(),
  privacy_note: text.optional(),
  faqs: z.array(faq).optional(),
  form: z
    .object({
      title: text,
      submit_label: text,
      success_title: text,
      success_text: text,
      error_text: text,
      fields: z.array(field),
    })
    .optional(),
  review_required: z.boolean().optional(),
  highlights: z.array(item).optional(),
  sections: z
    .array(
      z.object({
        id: text.optional(),
        eyebrow: text.optional(),
        title: text,
        intro: text.optional(),
        items: z.array(item),
      }),
    )
    .optional(),
});
export const pillars = ['offensive', 'managed', 'compliance', 'response'] as const;
export const serviceSchema = z.object({
  ...meta,
  slug: text.regex(/^[a-z0-9-]+$/),
  title: text,
  h1: text,
  pillar: z.enum(pillars),
  order: z.number().int(),
  icon: text,
  summary: text.max(140),
  intro: text,
  tags: z.array(text).max(4).optional(),
  explainer: z.object({ title: text, intro: text.optional(), cards: z.array(item) }).optional(),
  included: z.array(item),
  outcomes: z.array(item),
  tools: z.array(text),
  process: z.array(item).min(4).max(6),
  deliverables: z.array(item).optional(),
  faqs: z.array(faq),
  related: z.array(text).min(2).max(3),
  updated: date,
});
export const industrySchema = z.object({
  ...meta,
  slug: text.regex(/^[a-z0-9-]+$/),
  title: text,
  h1: text,
  eyebrow: text,
  icon: text,
  order: z.number().int(),
  summary: text.max(180),
  lead: text,
  tagline: text,
  tags: z.array(text).length(4),
  points: z.array(item).length(3),
  pillars: z.array(item).min(3).max(6),
  lifecycle: z.array(item).min(3).max(5),
  frameworks: z.array(text),
  services: z.array(text).min(2),
  faqs: z.array(faq),
  updated: date,
});
export const solutionSchema = z.object({
  ...meta,
  slug: text.regex(/^[a-z0-9-]+$/),
  title: text,
  h1: text,
  eyebrow: text,
  summary: text.max(180),
  lead: text,
  icon: text,
  order: z.number().int(),
  preview: image,
  highlights: z.array(item),
  sections: z.array(
    z.object({ id: text, title: text, intro: text.optional(), items: z.array(item) }),
  ),
  workflow: z.array(item),
  industries: z.array(item),
  setup_note: text,
  faqs: z.array(faq),
  updated: date,
});
export const pillarKeys = [
  'digital-transformation',
  'ai-solutions',
  'cyber-security',
  'professional-services',
] as const;
export type PillarKey = (typeof pillarKeys)[number];
const block = z.object({
  id: text.optional(),
  eyebrow: text.optional(),
  title: text,
  intro: text.optional(),
  style: z.enum(['cards', 'numbered', 'checklist', 'table', 'points', 'band']).default('cards'),
  art: text.optional(),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
  items: z.array(item).optional(),
  table: z.object({ headers: z.array(text), rows: z.array(z.array(text)) }).optional(),
  tone: z.enum(['light', 'tint']).optional(),
});
export type Block = z.infer<typeof block>;
/** A pillar hub (slug "index") or one of its sub-pages. */
export const offeringSchema = z.object({
  ...meta,
  pillar: z.enum(pillarKeys),
  slug: text.regex(/^[a-z0-9-]+$/),
  title: text,
  h1: text,
  eyebrow: text,
  icon: text,
  order: z.number().int(),
  summary: text.max(220),
  intro: text,
  tags: z.array(text).max(8).optional(),
  group: z.enum(pillars).optional(),
  deliver_title: text.optional(),
  proof: z.object({ slug: text, title: text, text: text }).optional(),
  featured: z.array(text).optional(),
  deliver_intro: text.optional(),
  blocks: z.array(block),
  process_title: text.optional(),
  process: z.array(item).optional(),
  services: z.array(text).optional(),
  case_studies: z.array(text).optional(),
  cross_links: z.array(item).optional(),
  faqs: z.array(faq),
  updated: date,
});
export const sectorKeys = [
  'healthcare',
  'retail-logistics',
  'education',
  'marketing',
  'business-services',
  'community',
] as const;
export const caseStudySchema = z.object({
  ...meta,
  slug: text.regex(/^[a-z0-9-]+$/),
  title: text,
  enquiry_label: text.max(60).optional(),
  h1: text.optional(),
  art: text.optional(),
  video: z
    .object({
      eyebrow: text,
      title: text,
      text: text,
      src: text,
      src_mobile: text.optional(),
      poster: text,
      duration: text.regex(/^PT(\d+M)?\d+S$/),
      upload_date: date,
    })
    .optional(),
  order: z.number().int(),
  summary: text.max(220),
  industry: text,
  sector: z.enum(sectorKeys),
  areas: z.array(z.enum(pillarKeys)).min(1),
  solution_area: text,
  technology: z.array(text),
  problem: text,
  objective: text,
  solution: text,
  features: z.array(text).min(3),
  phases: z.array(item).length(4),
  secure: text.optional(),
  outcome: text,
  workflow: z.array(z.object({ label: text, icon: text })).optional(),
  outcome_points: z.array(item).optional(),
  related: z.array(link.extend({ href: text })).min(1),
  updated: date,
});
export const blogSchema = z.object({
  ...meta,
  slug: text,
  title: text,
  excerpt: text.max(200),
  category: z.enum(['threats', 'compliance', 'guides', 'ai', 'transformation', 'talent']),
  author: text,
  published: date,
  updated: date,
  cover: image,
  related_service: text.optional(),
  related_offerings: z
    .array(text.regex(/^[a-z-]+\/[a-z-]+$/))
    .max(3)
    .optional(),
  related_case_study: text.optional(),
  faqs: z.array(faq).optional(),
  draft: z.boolean(),
});
export const sectionSchema = z.object({
  type: z.enum([
    'hero',
    'ticker',
    'pillars',
    'industries_grid',
    'insights',
    'problem',
    'connected',
    'proof',
    'people',
    'services_carousel',
    'industries_tabs',
    'capabilities',
    'frameworks',
    'advantage',
    'engagement',
    'testimonials',
    'faq',
    'final_cta',
  ]),
  eyebrow: text.optional(),
  h1: text.optional(),
  title: text.optional(),
  lead: text.optional(),
  text: text.optional(),
  intro: text.optional(),
  statement: text.optional(),
  body: text.optional(),
  label: text.optional(),
  items: z.union([z.array(text), z.array(item)]).optional(),
  steps: z.array(item).optional(),
  promises: z.array(item).optional(),
  promises_title: text.optional(),
  signal_chips: z.array(text).optional(),
  pillar_tabs: z.array(z.object({ label: text, text: text, href: text })).optional(),
  primary_cta: link.optional(),
  secondary_cta: link.optional(),
  link: link.optional(),
  count: z.number().optional(),
  trust: z.array(text).optional(),
  paragraphs: z.array(text).optional(),
});
export const homeSchema = z.object({ ...meta, sections: z.array(sectionSchema) });
export const siteSchema = z.object({
  brand_name: text,
  legal_name: text.nullable(),
  company_number: text.nullable(),
  registered_office: text.nullable(),
  vat_number: text.nullable(),
  show_solutions: z.boolean().default(true),
  tagline: text,
  site_url: z.string().url(),
  email: z.string().email(),
  phone: text.nullable(),
  booking_url: z.string().url().nullable(),
  booking_label: text,
  response_promise: text,
  service_area: text,
  opening_hours: text,
  socials: z.record(z.string().url().nullable()),
  default_og_image: text,
  favicon: text,
  logo: z.object({
    light_on_dark: text,
    dark_on_light: text,
    mark: text,
    search: text.optional(),
    alt: text,
  }),
  analytics: z.object({ ga4_id: text.nullable(), gtm_id: text.nullable() }),
});
const evidence = { id: text, verified: z.boolean(), evidence_note: z.string() };
export const statSchema = z
  .object({ ...evidence, value: text, label: text, source_note: z.string() })
  .refine((v) => !v.verified || v.evidence_note.trim().length > 0, 'Verified claims need evidence');
export const testimonialSchema = z
  .object({
    ...evidence,
    name: text,
    role: text,
    company: text.nullable(),
    location: text,
    service: z.array(text),
    quote: text,
  })
  .refine(
    (v) => !v.verified || v.evidence_note.trim().length > 0,
    'Verified reviews need evidence',
  );
export const navSchema = z.object({
  header: z.array(
    link.extend({ menu: z.enum(['services', 'solutions', 'industries', 'resources']).optional() }),
  ),
  header_cta: link,
  mega_menu: z.array(
    z.object({
      pillar: z.enum(pillarKeys),
      label: text,
      href: text,
      blurb: text,
      icon: text,
      links: z.array(link),
    }),
  ),
  resources: z.array(link.extend({ text: text })),
  footer: z.object({
    tagline: text,
    explore: z.array(link),
    shortcuts: z.array(link),
    legal: z.array(link),
  }),
  sticky_cta: z.object({
    kicker: text,
    title: text,
    question: text,
    intro: text,
    options: z
      .array(z.object({ label: text, icon: text, topic: text }))
      .min(2)
      .max(6),
    promise: text,
    incident: z.object({ text: text, label: text, href: text }),
  }),
});
export type Section = z.infer<typeof sectionSchema>;
export type Item = z.infer<typeof item>;
export type Faq = z.infer<typeof faq>;
export type Service = z.infer<typeof serviceSchema> & {
  html: string;
  toc: { id: string; text: string }[];
};
export type Page = z.infer<typeof pageSchema> & {
  html: string;
  toc: { id: string; text: string }[];
};
export type Post = z.infer<typeof blogSchema> & {
  html: string;
  toc: { id: string; text: string }[];
  readTime: number;
};
export type Site = z.infer<typeof siteSchema>;
export type Industry = z.infer<typeof industrySchema> & {
  html: string;
  toc: { id: string; text: string }[];
};
export type Offering = z.infer<typeof offeringSchema>;
export type CaseStudy = z.infer<typeof caseStudySchema>;
export type Solution = z.infer<typeof solutionSchema> & {
  html: string;
  toc: { id: string; text: string }[];
};
export const accreditationsSchema = z.object({
  eyebrow: z.string(),
  title: z.string(),
  intro: z.string().max(400),
  items: z.array(
    z.object({
      name: z.string().min(2),
      label: z.string().max(40),
      text: z.string().max(140),
      logo: z.string().regex(/^\/media\/accreditations\/[a-z0-9-]+\.(svg|png|webp)$/),
      reference: z.string().nullable(),
      href: z.string().url().nullable(),
      show: z.boolean().default(true),
    }),
  ),
});
export type Content = {
  site: Site;
  home: z.infer<typeof homeSchema>;
  nav: z.infer<typeof navSchema>;
  services: Service[];
  solutions: Solution[];
  offerings: Offering[];
  caseStudies: CaseStudy[];
  industries: Industry[];
  posts: Post[];
  pages: Page[];
  legal: Page[];
  faqs: { groups: { key: string; label: string; items: Faq[] }[] };
  stats: z.infer<typeof statSchema>[];
  testimonials: z.infer<typeof testimonialSchema>[];
  accreditations: z.infer<typeof accreditationsSchema>;
  ui: Record<string, string>;
  hasLogo: boolean;
};
