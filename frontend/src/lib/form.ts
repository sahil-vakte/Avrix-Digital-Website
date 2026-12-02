import { z } from 'zod';
import { enquiryValues } from './enquiry-topics';
export const serviceSlugs = [
  'web-application-development',
  'web-development',
  'aws-consulting',
  'ai-automation',
  'voice-call-agent',
  'talent-acquisition',
  'penetration-testing',
  'managed-soc',
  'security-compliance',
  'incident-response',
  'security-training',
  'security-products',
  'not-sure',
] as const;
export const enquirySchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  email: z.string().email(),
  phone: z.string().max(40).optional(),
  company: z.string().max(160).optional(),
  website: z
    .union([
      z
        .string()
        .url()
        .regex(/^https?:\/\//),
      z.literal(''),
    ])
    .optional(),
  services: z
    .array(
      z.string().refine((value) => enquiryValues.has(value), 'Choose a service or case study.'),
    )
    .min(1)
    .max(30),
  budget: z.enum([
    'under-1k',
    '1k-3k',
    '3k-5k',
    '5k-10k',
    '10k-plus',
    'monthly-retainer',
    'not-sure',
  ]),
  timeline: z.enum(['', 'asap', '1-3-months', '3-6-months', 'exploring']).optional(),
  message: z.string().trim().min(20).max(5000),
  preferred_contact: z.enum(['email', 'phone', 'video-call']),
  marketing_opt_in: z.boolean(),
  privacy_ack: z.boolean().refine((v) => v, 'Please acknowledge the privacy policy.'),
  company_website_hp: z.string().optional(),
});
export type EnquiryInput = z.infer<typeof enquirySchema>;
