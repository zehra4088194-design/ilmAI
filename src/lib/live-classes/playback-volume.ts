/**
 * Playback permissions are deliberately separate from publish permissions.
 * A student's mic grant must be confirmed both by classroom state and by the
 * currently connected media participant before a teacher gets their slider.
 */
export function canAdjustPlayback(input: {
  viewerRole: 'teacher' | 'student';
  teacherIdentity: string;
  participantIdentity: string;
  handGranted: boolean;
  canPublishMicrophone: boolean;
}): boolean {
  const { viewerRole, teacherIdentity, participantIdentity, handGranted, canPublishMicrophone } = input;
  if (!teacherIdentity || !participantIdentity) return false;
  if (viewerRole === 'student') return participantIdentity === teacherIdentity;
  return participantIdentity !== teacherIdentity && handGranted && canPublishMicrophone;
}

export function normalizePlaybackVolume(value: number): number {
  // In particular don't coalesce zero to a default volume: zero is mute.
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1;
}
