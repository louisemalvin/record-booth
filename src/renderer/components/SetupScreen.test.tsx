import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EMPTY_AUDIO_LEVEL } from '../audio-level';
import { createDefaultSettings } from '../../shared/settings';
import { SetupScreen } from './SetupScreen';

describe('SetupScreen microphone selection', () => {
  it('hides pseudo-device aliases and disables Start Booth until exact readiness', () => {
    const markup = renderToStaticMarkup(
      <SetupScreen
        settings={createDefaultSettings('/tmp/wedding-booth')}
        videoDevices={[
          { kind: 'videoinput', deviceId: 'camera-1', label: 'Wedding camera' }
        ] as MediaDeviceInfo[]}
        audioDevices={[
          { kind: 'audioinput', deviceId: 'default', label: 'Default' },
          { kind: 'audioinput', deviceId: 'communications', label: 'Communications' },
          { kind: 'audioinput', deviceId: 'microphone-1', label: 'Wedding microphone' }
        ] as MediaDeviceInfo[]}
        videoStream={null}
        audioReading={EMPTY_AUDIO_LEVEL}
        videoDetails={null}
        isLoadingDevices={false}
        isLoadingStreams={false}
        canStart={false}
        isRecoveringCamera={false}
        technicalError={null}
        recoveryNotice={null}
        onVideoDeviceChange={vi.fn()}
        onAudioDeviceChange={vi.fn()}
        onSettingChange={vi.fn()}
        onChooseOutputDirectory={vi.fn()}
        onRefreshDevices={vi.fn()}
        onVideoChecking={vi.fn()}
        onVideoHealthy={vi.fn()}
        onVideoStalled={vi.fn()}
        onStartBooth={vi.fn()}
      />
    );

    expect(markup).toContain('Select a microphone');
    expect(markup).toContain('Wedding microphone');
    expect(markup).not.toContain('Default');
    expect(markup).not.toContain('Communications');
    expect(markup).toContain('Start booth');
    expect(markup).toContain('disabled=""');
  });

  it('keeps a recovered-partial notice separate from a blocking setup error', () => {
    const markup = renderToStaticMarkup(
      <SetupScreen
        settings={createDefaultSettings('/tmp/wedding-booth')}
        videoDevices={[]}
        audioDevices={[]}
        videoStream={null}
        audioReading={EMPTY_AUDIO_LEVEL}
        videoDetails={null}
        isLoadingDevices={false}
        isLoadingStreams={false}
        canStart={false}
        isRecoveringCamera={false}
        technicalError="Camera disconnected"
        recoveryNotice="1 incomplete recording preserved."
        onVideoDeviceChange={vi.fn()}
        onAudioDeviceChange={vi.fn()}
        onSettingChange={vi.fn()}
        onChooseOutputDirectory={vi.fn()}
        onRefreshDevices={vi.fn()}
        onVideoChecking={vi.fn()}
        onVideoHealthy={vi.fn()}
        onVideoStalled={vi.fn()}
        onStartBooth={vi.fn()}
      />
    );

    expect(markup).toContain('Camera disconnected');
    expect(markup).toContain('1 incomplete recording preserved.');
    expect(markup).toContain('class="setup-notice"');
    expect(markup).toContain('class="setup-error"');
  });
});
