import { caseStudies, offerings, offeringPath, page, services } from '../content';

const offeringOptions = offerings.map((item) => ({
  value: item.slug === 'index' ? item.pillar : item.slug,
  label: item.title,
  path: offeringPath(item),
}));
export const serviceOptions = [
  ...offeringOptions,
  ...services
    .filter((item) => !offeringOptions.some((option) => option.value === item.slug))
    .map((item) => ({
      value: item.slug,
      label: item.title,
      path: `/services/${item.slug}/`,
    })),
];
export const caseStudyOptions = caseStudies.map((item) => ({
  value: `case-study:${item.slug}`,
  label: item.enquiry_label || item.title,
  path: `/case-studies/${item.slug}/`,
}));
export const legacyOptions = page('contact-us').form!.fields.find(
  (f) => f.name === 'services',
)!.options!;
export const enquiryValues = new Set([
  ...serviceOptions.map((item) => item.value),
  ...caseStudyOptions.map((item) => item.value),
  ...legacyOptions.map((item) => item.value),
  'security-products',
]);

export function pageTopic(pathname: string) {
  const path = `${pathname.replace(/\/$/, '')}/`;
  const topic = [...serviceOptions, ...caseStudyOptions].find((item) => item.path === path);
  if (topic) return topic.value;
  const service = services.find((item) => path === `/services/${item.slug}/`);
  return service && enquiryValues.has(service.slug) ? service.slug : undefined;
}
