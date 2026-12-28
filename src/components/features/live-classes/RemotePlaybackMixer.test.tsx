import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Track } from 'livekit-client';

const hooks = vi.hoisted(() => ({ participants: [] as any[], tracks: [] as any[] }));
vi.mock('@livekit/components-react', () => ({
  useRemoteParticipants: () => hooks.participants,
  useTracks: () => hooks.tracks,
  AudioTrack: ({ trackRef, volume }: any) => <audio data-testid={`track-${trackRef.publication.trackSid}`} data-volume={volume} />,
}));
import { RemotePlaybackMixer } from './RemotePlaybackMixer';

function remote(identity:string, name:string, canPublish = false, mic = false) {
  return {
    identity, name, isLocal: false, setVolume: vi.fn(),
    permissions: { canPublish, canPublishSources: mic ? [Track.sourceToProto(Track.Source.Microphone)] : [] },
  };
}
function track(participant: ReturnType<typeof remote>, trackSid: string, local = false) {
  return {
    participant: local ? { ...participant, isLocal: true } : participant,
    source: Track.Source.Microphone,
    publication: { kind: Track.Kind.Audio, trackSid },
  };
}
afterEach(() => { cleanup(); hooks.participants=[]; hooks.tracks=[]; });

describe('remote playback volume UI', () => {
  it('renders exact teacher slider for the student, not a granted peer or local audio', () => {
    const teacher = remote('owner','Teacher');
    const peer = remote('peer','Peer',true,true);
    hooks.participants=[teacher,peer];
    hooks.tracks=[track(teacher,'T'),track(peer,'P'),track(peer,'L',true)];
    render(<RemotePlaybackMixer role="student" teacherIdentity="owner" grantedStudentIdentities={['peer']} />);
    const slider = screen.getByRole('slider',{name:'Teacher playback volume'});
    expect(screen.getAllByRole('slider')).toHaveLength(1);
    expect(screen.queryByTestId('track-L')).toBeNull();
    fireEvent.change(slider,{target:{value:'35'}});
    expect(teacher.setVolume).toHaveBeenLastCalledWith(0.35,Track.Source.Microphone);
    expect(peer.setVolume).not.toHaveBeenCalled();
  });
  it('keeps zero mute when track reattaches and teacher participant reconnects', () => {
    const first = remote('owner','Teacher');
    hooks.participants=[first]; hooks.tracks=[track(first,'old')];
    const v=render(<RemotePlaybackMixer role="student" teacherIdentity="owner" grantedStudentIdentities={[]} />);
    fireEvent.change(screen.getByRole('slider'),{target:{value:'0'}});
    expect(first.setVolume).toHaveBeenLastCalledWith(0,Track.Source.Microphone);
    expect(screen.getByTestId('track-old')).toHaveAttribute('data-volume','0');
    const second=remote('owner','Teacher');
    hooks.participants=[second]; hooks.tracks=[track(second,'new')];
    v.rerender(<RemotePlaybackMixer role="student" teacherIdentity="owner" grantedStudentIdentities={[]} />);
    expect(screen.getByRole('slider')).toHaveValue('0');
    expect(second.setVolume).toHaveBeenLastCalledWith(0,Track.Source.Microphone);
    expect(screen.getByTestId('track-new')).toHaveAttribute('data-volume','0');
  });
  it('requires the server hand grant and current SDK microphone permission independently', () => {
    const granted=remote('granted','Granted',true,true);
    const sdkOnly=remote('sdk-only','SDK Only',true,true);
    const dbOnly=remote('db-only','DB Only',true,false);
    const blocked=remote('blocked','Blocked',false,true);
    hooks.participants=[granted,sdkOnly,dbOnly,blocked];
    hooks.tracks=hooks.participants.map(p=>track(p,p.identity));
    render(<RemotePlaybackMixer role="teacher" teacherIdentity="owner" grantedStudentIdentities={['granted','db-only','blocked']} />);
    expect(screen.getAllByRole('slider')).toHaveLength(1);
    expect(screen.getByRole('slider',{name:'Granted playback volume'})).toBeVisible();
  });
  it('removes slider on SDK revoke and removes stale local attenuation without changing others', () => {
    const granted=remote('granted','Granted',true,true);
    const other=remote('other','Other',true,true);
    hooks.participants=[granted,other]; hooks.tracks=[track(granted,'G'),track(other,'O')];
    const v=render(<RemotePlaybackMixer role="teacher" teacherIdentity="owner" grantedStudentIdentities={['granted']} />);
    fireEvent.change(screen.getByRole('slider'),{target:{value:'10'}});
    expect(granted.setVolume).toHaveBeenLastCalledWith(0.1,Track.Source.Microphone);
    granted.permissions.canPublish=false;
    hooks.participants=[granted,other];
    v.rerender(<RemotePlaybackMixer role="teacher" teacherIdentity="owner" grantedStudentIdentities={['granted']} />);
    expect(screen.queryByRole('slider')).toBeNull();
    expect(granted.setVolume).toHaveBeenLastCalledWith(1,Track.Source.Microphone);
    expect(other.setVolume).not.toHaveBeenCalled();
  });
});
