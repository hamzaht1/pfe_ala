import 'video.js/dist/video-js.css';

import { useEffect, useRef } from 'react';
import videojs from 'video.js';

/**
 * Wrapper Video.js. On détache/rattache proprement le player au mount/unmount
 * pour éviter les fuites mémoire lorsque l'utilisateur navigue entre modules.
 */
export default function VideoPlayer({ src, type = 'video/mp4', poster = null }) {
  const videoElementRef = useRef(null);
  const playerRef = useRef(null);

  useEffect(() => {
    if (!videoElementRef.current) return undefined;

    const player = videojs(videoElementRef.current, {
      controls: true,
      fluid: true,
      preload: 'metadata',
      sources: [{ src, type }],
      poster,
    });

    playerRef.current = player;

    return () => {
      if (playerRef.current) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
    // On re-init seulement si la source change
  }, [src, type, poster]);

  return (
    <div data-vjs-player className="rounded-lg overflow-hidden">
      <video
        ref={videoElementRef}
        className="video-js vjs-big-play-centered vjs-theme-city"
        playsInline
      />
    </div>
  );
}
