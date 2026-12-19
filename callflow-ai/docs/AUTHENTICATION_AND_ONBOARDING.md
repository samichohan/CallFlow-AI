# CallFlow AI — Authentication & Company Onboarding

## Public Company Signup Flow (`/signup` -> `POST /api/auth/register`)
1. A new company enters full name, work email, password (min 8 chars), company name, and timezone.
2. Step 2 allows independently selecting required modules (`crm`, `hcm`, `finance`, `voice`, `knowledge`, `automation`) and a subscription plan (`starter`, `growth`, `enterprise`).
3. Inside a single `prisma.$transaction`, the backend creates:
   - `User` (scrypt/PBKDF2 hashed password)
   - `Organization` (unique slug, 14-day trial)
   - Organization roles (`owner`, `admin`, `manager`, `agent`, `employee`)
   - `OrganizationMember` assigning the registrant as `owner`
   - `Subscription` + `SubscriptionItem`s for the selected modules
   - `EmailVerificationToken` + `UserSession` (`callflow_admin_session` HttpOnly cookie)

## Full Auth Lifecycle
- **Login**: `POST /api/admin/auth/login` (`authenticateAnyUser` supports both `User` and `AdminUser`)
- **Email Verification**: `/verify-email` (`POST /api/auth/verify-email`)
- **Password Reset**: `/forgot-password` (`POST /api/auth/forgot-password` & `POST /api/auth/reset-password`, revoking active sessions on reset)
- **Organization Switching**: `GET/POST /api/auth/switch-org` and Header Organization Switcher dropdown.
