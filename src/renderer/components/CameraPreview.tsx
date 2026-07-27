import { useEffect, useRef, type ReactElement } from 'react';

interface CameraPreviewProps {
  stream: MediaStream | null;
  mirror?: boolean;
  className?: string;
}

export function CameraPreview({
  stream,
  mirror = true,
  className = ''
}: CameraPreviewProps): ReactElement {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return undefined;
    }

    video.srcObject = stream;

    if (stream) {
      void video.play().catch(() => undefined);
    }

    return () => {
      if (video.srcObject === stream) {
        video.srcObject = null;
      }
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`aspect-video w-full bg-black object-contain ${className}`}
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
    />
  );
}
