import { z } from 'zod';

export const BACKGROUNDS = ['tech', 'business', 'design', 'other'] as const;
export type Background = (typeof BACKGROUNDS)[number];

export const BACKGROUND_LABELS: Record<Background, string> = {
  tech: 'Tech',
  business: 'Business',
  design: 'Design',
  other: 'Other',
};

export const OTHER_UNIVERSITY = '__other__';

const collapse = (s: string) => s.trim().replace(/\s+/g, ' ');

/**
 * Profile form rules (R1.profile.fields). The database enforces the same
 * rules in nl_upsert_profile; this schema only gives instant feedback.
 */
export const profileSchema = z
  .object({
    fullName: z
      .string()
      .transform(collapse)
      .pipe(
        z
          .string()
          .min(2, 'Use 2–100 characters.')
          .max(100, 'Use 2–100 characters.')
      ),
    university: z.string().transform(collapse),
    universityOther: z.string().transform(collapse).optional(),
    studentId: z
      .string()
      .transform((s) => s.replace(/\s+/g, '').toUpperCase())
      .pipe(
        z.string().regex(/^[A-Z0-9]{3,20}$/, 'Use 3–20 letters or digits.')
      ),
    background: z.enum(BACKGROUNDS, { message: 'Choose your background.' }),
    isAdult: z.literal(true, { message: 'You must be 18 or older.' }),
    isUndergrad: z.literal(true, {
      message: 'You must be currently enrolled as an undergraduate.',
    }),
    consent: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const name =
      v.university === OTHER_UNIVERSITY
        ? (v.universityOther ?? '')
        : v.university;
    if (name.length < 2 || name.length > 120) {
      ctx.addIssue({
        code: 'custom',
        path: [
          v.university === OTHER_UNIVERSITY ? 'universityOther' : 'university',
        ],
        message: 'Choose your university, or type it under "Other".',
      });
    }
  });

export type ProfileInput = z.input<typeof profileSchema>;
export type ProfileValues = z.output<typeof profileSchema>;

/** Database field name (DETAIL of NL_INVALID_FIELD) → form field name. */
export const PROFILE_DB_FIELDS: Record<string, keyof ProfileInput> = {
  full_name: 'fullName',
  university: 'university',
  student_id: 'studentId',
  background: 'background',
  is_adult_confirmed: 'isAdult',
  is_undergrad_confirmed: 'isUndergrad',
  consent: 'consent',
};

export const SIGN_IN_COPY = {
  button: 'Continue with Google',
  hint: 'Use your personal Google account, or an email and password.',
  rmitNote:
    'RMIT student accounts are Microsoft accounts, so "Continue with Google" does not work with them. Use a personal Gmail, or create an account with any email address.',
} as const;

export const CONSENT_TEXT =
  "I agree that NEO League (RMIT NEO Culture Technology Club) processes my name, email, university, student ID and background to run the competition. My team's submissions may also be read by an AI service that suggests scores and feedback to the judges; only the judges decide the scores. My email and student ID are never shown to other participants. All NEO League data is deleted by 27 August 2027.";

/** R1.profile.fields: the three confirmations, accepted together in one dialog. */
export const PARTICIPANT_TERMS = [
  'I am 18 or older.',
  'I am currently enrolled as an undergraduate.',
  CONSENT_TEXT,
] as const;

/** Staff roles an admin can invite (D24 adds check-in staff); judge by default. */
export function staffRoleFrom(value: unknown): 'admin' | 'judge' | 'checkin' {
  return value === 'admin' || value === 'checkin' ? value : 'judge';
}
