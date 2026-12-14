/**
 * Payload-First Security Test Specification for REDEEMHUB VIP ACCESS Firestore Rules.
 * Run against Firebase Rules Unit Testing emulator when @firebase/rules-unit-testing is configured.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated VIP pass read', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user PII read on vip_passes/{otherUid}', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Blanket list query on vip_passes by non-admin', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unverified email spoof matching admin email', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Identity spoofing ownerId != request.auth.uid', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field injection (extra isAdmin field)', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Self-assigned admin write to admins/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Queue number tampering on vip_passes update', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client-forged createdAt timestamp instead of request.time', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized/invalid document ID poisoning', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Value poisoning exceeding max string length', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-admin write to settings/launch', expected: 'PERMISSION_DENIED' },
] as const;
