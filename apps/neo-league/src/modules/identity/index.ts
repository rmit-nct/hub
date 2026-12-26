// Public API of the identity module.
export { signOut } from './application/actions';
export { confirmEmailLink, exchangeAuthCode } from './application/auth';
export { canResetPassword } from './application/email-auth';
export {
  type EventSettings,
  getAdminIdentityData,
  getSettings,
  getViewer,
  homePath,
  requireAdmin,
  requireCheckinStaff,
  requireJudge,
  requireParticipant,
  requireStaff,
  requireViewer,
  type Viewer,
} from './application/queries';
export { AUTH_COPY, BACKGROUND_LABELS, type Background } from './domain';
export {
  LoginCodeIssueForm,
  SettingsForm,
  StaffInviteForm,
} from './ui/admin-identity';
export {
  ContinueLinkForm,
  ForgotPasswordForm,
  NewPasswordForm,
  SignUpForm,
} from './ui/email-auth-forms';
export { PlatformHeader, Wordmark } from './ui/platform-header';
export { ProfileForm } from './ui/profile-form';
export { AuthCard, SignInCard } from './ui/sign-in-card';
