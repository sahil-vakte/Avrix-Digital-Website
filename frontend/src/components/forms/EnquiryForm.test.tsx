import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import EnquiryForm from './EnquiryForm';
import { post } from '../../lib/api';
import { caseStudyOptions, serviceOptions } from '../../lib/enquiry-topics';
import { enquirySchema } from '../../lib/form';
import backendTopics from '../../../../backend/enquiries/topic_choices.json';

vi.mock('../../lib/api', () => ({
  post: vi.fn().mockResolvedValue({ id: 'test-enquiry' }),
  ApiError: class extends Error {},
}));
vi.mock('../../lib/analytics', () => ({ lead: vi.fn() }));
vi.mock('./Turnstile', () => ({
  default: ({ onToken }: { onToken: (token: string) => void }) => (
    <button type="button" onClick={() => onToken('test-token')}>
      Verify
    </button>
  ),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it('offers compact service and case-study groups, all accepted by the API', () => {
  vi.stubEnv('VITE_PUBLIC_FORMS_ENABLED', 'true');
  render(<EnquiryForm service="case-study:ai-dental-practice-workspace" />);
  const select = screen.getByLabelText('What can we help with? *') as HTMLSelectElement;
  expect(select.value).toBe('case-study:ai-dental-practice-workspace');
  expect(select.querySelectorAll('optgroup').length).toBe(2);
  for (const option of [...serviceOptions, ...caseStudyOptions]) {
    expect(backendTopics).toContain(option.value);
    expect(enquirySchema.shape.services.safeParse([option.value]).success).toBe(true);
  }
  fireEvent.change(select, { target: { value: 'ai-voice-agents' } });
  expect(select.value).toBe('ai-voice-agents');
});

it('submits the selected case study and its originating page', async () => {
  vi.stubEnv('VITE_PUBLIC_FORMS_ENABLED', 'true');
  window.history.replaceState({}, '', '/case-studies/ai-dental-practice-workspace/');
  render(<EnquiryForm service="case-study:ai-dental-practice-workspace" />);
  fireEvent.change(screen.getByLabelText('Your name *'), { target: { value: 'Test Enquiry' } });
  fireEvent.change(screen.getByLabelText('Work email *'), {
    target: { value: 'test@example.com' },
  });
  fireEvent.change(screen.getByLabelText('Indicative budget *'), { target: { value: 'not-sure' } });
  fireEvent.change(screen.getByLabelText('What do you need help with? *'), {
    target: { value: 'Please discuss a similar dental practice platform.' },
  });
  fireEvent.click(screen.getByLabelText(/I've read the privacy policy/));
  fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
  fireEvent.click(screen.getByRole('button', { name: /Send my enquiry/ }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      'enquiries',
      expect.objectContaining({
        services: ['case-study:ai-dental-practice-workspace'],
        source_page: '/case-studies/ai-dental-practice-workspace/',
      }),
    ),
  );
  window.history.replaceState({}, '', '/');
});
