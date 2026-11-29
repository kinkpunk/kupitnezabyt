import type { Prisma } from "@kupitnezabyt/database";
import { isLegalConsent, PRIVACY_VERSION, TERMS_VERSION } from "@kupitnezabyt/shared";
import type { LegalConsent } from "@kupitnezabyt/shared";

export type UserConsentColumns = {
  termsAcceptedAt: Date | null;
  termsAcceptedVersion: string | null;
  privacyAcceptedAt: Date | null;
  privacyAcceptedVersion: string | null;
};

export const userConsentSelect = {
  termsAcceptedAt: true,
  termsAcceptedVersion: true,
  privacyAcceptedAt: true,
  privacyAcceptedVersion: true
} satisfies Prisma.UserSelect;

export function readLegalConsent(value: unknown): LegalConsent | null {
  return isLegalConsent(value) ? value : null;
}

/**
 * Consent counts as recorded only for the current document versions: after a
 * TERMS_VERSION / PRIVACY_VERSION bump users must re-accept (ДС: экран
 * «Обновление условий»).
 */
export function hasRecordedConsent(user: UserConsentColumns | null | undefined): boolean {
  return Boolean(
    user?.termsAcceptedAt &&
      user.termsAcceptedVersion === TERMS_VERSION &&
      user.privacyAcceptedAt &&
      user.privacyAcceptedVersion === PRIVACY_VERSION
  );
}

export function buildConsentCreateData(consent: LegalConsent | null): Prisma.UserCreateInput {
  if (!consent) {
    return {};
  }

  const acceptedAt = new Date(consent.acceptedAt);
  return {
    termsAcceptedAt: acceptedAt,
    termsAcceptedVersion: consent.termsVersion,
    privacyAcceptedAt: acceptedAt,
    privacyAcceptedVersion: consent.privacyVersion
  };
}

export function buildConsentUpdateData(
  existing: UserConsentColumns | null | undefined,
  consent: LegalConsent | null
): Prisma.UserUpdateInput {
  if (!consent) {
    return {};
  }

  const acceptedAt = new Date(consent.acceptedAt);
  const data: Prisma.UserUpdateInput = {};

  if (!existing?.termsAcceptedAt || existing.termsAcceptedVersion !== consent.termsVersion) {
    data.termsAcceptedAt = acceptedAt;
    data.termsAcceptedVersion = consent.termsVersion;
  }

  if (!existing?.privacyAcceptedAt || existing.privacyAcceptedVersion !== consent.privacyVersion) {
    data.privacyAcceptedAt = acceptedAt;
    data.privacyAcceptedVersion = consent.privacyVersion;
  }

  return data;
}
