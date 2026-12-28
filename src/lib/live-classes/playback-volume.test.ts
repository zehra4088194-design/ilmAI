import { describe, expect, it } from 'vitest';
import { canAdjustPlayback, normalizePlaybackVolume } from './playback-volume';

const base = {
  teacherIdentity: 'owner',
  participantIdentity: 'other',
  handGranted: false,
  canPublishMicrophone: false,
};

describe('recipient-only volume authorization', () => {
  it('allows a student to adjust the exact teacher only, not another active speaker', () => {
    expect(canAdjustPlayback({ ...base, viewerRole: 'student', participantIdentity: 'owner' })).toBe(true);
    expect(canAdjustPlayback({ ...base, viewerRole: 'student', handGranted: true, canPublishMicrophone: true })).toBe(false);
  });
  it('requires both live grant and SDK microphone permission for teacher', () => {
    expect(canAdjustPlayback({ ...base, viewerRole: 'teacher', handGranted: true })).toBe(false);
    expect(canAdjustPlayback({ ...base, viewerRole: 'teacher', canPublishMicrophone: true })).toBe(false);
    expect(canAdjustPlayback({ ...base, viewerRole: 'teacher', handGranted: true, canPublishMicrophone: true })).toBe(true);
  });
  it('does not permit the teacher to adjust their own playback', () => {
    expect(canAdjustPlayback({ ...base, viewerRole: 'teacher', participantIdentity: 'owner', handGranted: true, canPublishMicrophone: true })).toBe(false);
  });
  it('preserves mute and clamps out-of-range values', () => {
    expect(normalizePlaybackVolume(0)).toBe(0);
    expect(normalizePlaybackVolume(-1)).toBe(0);
    expect(normalizePlaybackVolume(2)).toBe(1);
    expect(normalizePlaybackVolume(NaN)).toBe(1);
  });
});
