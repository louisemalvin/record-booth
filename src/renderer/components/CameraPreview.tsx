import { useEffect, useRef, type ReactElement } from 'react';
import {
  CAMERA_FRAME_RATE_WINDOW_MS,
  CAMERA_HEALTH_SAMPLE_MS,
  CAMERA_LOW_FPS_WARMUP_MS,
  MINIMUM_HEALTHY_CAMERA_FPS,
  CAMERA_STALL_TIMEOUT_MS,
  calculateRecentFrameRate
} from '../camera-frame-health';

interface CameraPreviewProps {
  stream: MediaStream | null;
  mirror?: boolean;
  className?: string;
  onChecking?: () => void;
  onHealthy?: () => void;
  onStalled?: () => void;
}

export function CameraPreview({
  stream,
  mirror = true,
  className = '',
  onChecking,
  onHealthy,
  onStalled
}: CameraPreviewProps): ReactElement {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return undefined;
    }

    video.srcObject = stream;

    if (!stream) {
      return () => {
        video.srcObject = null;
      };
    }

    const videoTrack = stream.getVideoTracks()[0];
    const monitoringStartedAt = performance.now();
    const supportsFrameCallbacks = Boolean(video.requestVideoFrameCallback);
    const frameTimestamps: number[] = [];
    let lastFrameAt = monitoringStartedAt;
    let frameCallbackId: number | null = null;
    let hasReportedHealthy = false;
    let hasReportedStall = false;

    onChecking?.();

    const markFrame = (): void => {
      const now = performance.now();
      lastFrameAt = now;
      frameTimestamps.push(now);

      while (
        frameTimestamps.length > 0 &&
        now - frameTimestamps[0] > CAMERA_FRAME_RATE_WINDOW_MS
      ) {
        frameTimestamps.shift();
      }

      hasReportedStall = false;

      const sampleDurationMs = now - monitoringStartedAt;
      const frameRate =
        sampleDurationMs >= CAMERA_FRAME_RATE_WINDOW_MS
          ? calculateRecentFrameRate(frameTimestamps, now)
          : frameTimestamps.length / (Math.max(1, sampleDurationMs) / 1_000);

      if (
        !hasReportedHealthy &&
        sampleDurationMs >= CAMERA_HEALTH_SAMPLE_MS &&
        (!supportsFrameCallbacks || frameRate >= MINIMUM_HEALTHY_CAMERA_FPS)
      ) {
        hasReportedHealthy = true;
        onHealthy?.();
      }
    };

    const requestNextFrame = (): void => {
      if (!video.requestVideoFrameCallback) {
        return;
      }

      frameCallbackId = video.requestVideoFrameCallback(() => {
        markFrame();
        requestNextFrame();
      });
    };

    const handleTimeUpdate = (): void => {
      markFrame();
    };

    if (!supportsFrameCallbacks) {
      video.addEventListener('timeupdate', handleTimeUpdate);
    }
    requestNextFrame();
    void video.play().catch(() => undefined);

    const watchdog = window.setInterval(() => {
      if (
        document.visibilityState !== 'visible' ||
        !videoTrack ||
        videoTrack.readyState !== 'live' ||
        hasReportedStall ||
        performance.now() - lastFrameAt < CAMERA_STALL_TIMEOUT_MS
      ) {
        return;
      }

      hasReportedStall = true;
      hasReportedHealthy = false;
      onStalled?.();
    }, 1_000);

    const frameRateWatchdog = window.setInterval(() => {
      const now = performance.now();

      if (
        !supportsFrameCallbacks ||
        document.visibilityState !== 'visible' ||
        !videoTrack ||
        videoTrack.readyState !== 'live' ||
        hasReportedStall ||
        now - monitoringStartedAt < CAMERA_LOW_FPS_WARMUP_MS ||
        calculateRecentFrameRate(frameTimestamps, now) >= MINIMUM_HEALTHY_CAMERA_FPS
      ) {
        return;
      }

      hasReportedStall = true;
      hasReportedHealthy = false;
      onStalled?.();
    }, 1_000);

    return () => {
      window.clearInterval(watchdog);
      window.clearInterval(frameRateWatchdog);
      if (!supportsFrameCallbacks) {
        video.removeEventListener('timeupdate', handleTimeUpdate);
      }

      if (frameCallbackId !== null && video.cancelVideoFrameCallback) {
        video.cancelVideoFrameCallback(frameCallbackId);
      }

      if (video.srcObject === stream) {
        video.srcObject = null;
      }
    };
  }, [onChecking, onHealthy, onStalled, stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`camera-preview ${className}`}
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
    />
  );
}
