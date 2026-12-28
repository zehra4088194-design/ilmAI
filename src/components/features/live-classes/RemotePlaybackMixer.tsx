'use client';

import { useEffect, useState } from 'react';
import { AudioTrack, useRemoteParticipants, useTracks } from '@livekit/components-react';
import { RoomEvent, Track, type RemoteParticipant } from 'livekit-client';
import { Volume2, VolumeX } from 'lucide-react';
import { canAdjustPlayback, normalizePlaybackVolume } from '@/lib/live-classes/playback-volume';

type Props = {
  role: 'teacher' | 'student';
  teacherIdentity: string;
  grantedStudentIdentities: readonly string[];
};

const micPermission = Track.sourceToProto(Track.Source.Microphone);

/**
 * Renders each remote audio track exactly once, as RoomAudioRenderer does,
 * but with local recipient-only playback volume. No microphone settings,
 * participant permissions, media subscriptions or other listeners change.
 */
export function RemotePlaybackMixer({ role, teacherIdentity, grantedStudentIdentities }: Props) {
  const participants = useRemoteParticipants({
    updateOnlyOn: [RoomEvent.ParticipantPermissionsChanged, RoomEvent.Reconnected],
  });
  const tracks = useTracks(
    [Track.Source.Microphone, Track.Source.ScreenShareAudio, Track.Source.Unknown],
    { onlySubscribed: true, updateOnlyOn: [] },
  ).filter(ref => !ref.participant.isLocal && ref.publication.kind === Track.Kind.Audio);

  // Per classroom component (memory-only); a teacher's choice survives
  // a microphone track reattachment or participant reconnect.
  const [volumes, setVolumes] = useState<Map<string, number>>(() => new Map());
  const allowed = (participant: RemoteParticipant) => canAdjustPlayback({
    viewerRole: role,
    teacherIdentity,
    participantIdentity: participant.identity,
    handGranted: grantedStudentIdentities.includes(participant.identity),
    canPublishMicrophone: participant.permissions?.canPublish === true &&
      participant.permissions.canPublishSources.includes(micPermission),
  });
  const adjustable = participants.filter(allowed);
  const adjustableIds = new Set(adjustable.map(p => p.identity));

  useEffect(() => {
    for (const participant of participants) {
      if (!volumes.has(participant.identity)) continue;
      // SDK remembers this per participant/source even if no track is
      // present. Reset stale local attenuation when the grant is revoked.
      participant.setVolume(
        allowed(participant) ? volumes.get(participant.identity)! : 1,
        Track.Source.Microphone,
      );
    }
    // Re-evaluate on room permission updates, reconnect and DB hand changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participants, volumes, role, teacherIdentity, grantedStudentIdentities]);

  return (
    <>
      <div hidden>
        {tracks.map(trackRef => {
          const identity = trackRef.participant.identity;
          const volume = trackRef.source === Track.Source.Microphone && volumes.has(identity)
            ? (adjustableIds.has(identity) ? volumes.get(identity) : 1)
            : undefined;
          return <AudioTrack key={trackRef.publication.trackSid} trackRef={trackRef} volume={volume} />;
        })}
      </div>
      {adjustable.length > 0 && (
        <section aria-label="Live class audio volume" className="border-border bg-card/60 space-y-2 rounded-xl border p-3">
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
            <Volume2 className="h-3.5 w-3.5" /> Audio volume (only you)
          </p>
          {adjustable.map(participant => {
            const label = role === 'student' ? 'Teacher' : participant.name || 'Student';
            const volume = volumes.get(participant.identity) ?? 1;
            return (
              <label className="flex items-center gap-3 text-sm" key={participant.identity}>
                {volume === 0 ? <VolumeX className="h-4 w-4 shrink-0" /> : <Volume2 className="h-4 w-4 shrink-0" />}
                <span className="min-w-16 max-w-36 truncate">{label}</span>
                <input
                  type="range" min="0" max="100" step="5"
                  aria-label={`${label} playback volume`}
                  value={Math.round(volume * 100)}
                  className="accent-primary min-w-0 flex-1"
                  onChange={event => {
                    if (!allowed(participant)) return;
                    const nextVolume = normalizePlaybackVolume(Number(event.currentTarget.value) / 100);
                    setVolumes(prev => new Map(prev).set(participant.identity, nextVolume));
                  }}
                />
                <span className="text-muted-foreground w-10 text-right tabular-nums">{Math.round(volume * 100)}%</span>
              </label>
            );
          })}
        </section>
      )}
    </>
  );
}
