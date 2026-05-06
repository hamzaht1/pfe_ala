import 'video.js/dist/video-js.css';

import { useEffect, useRef } from 'react';
import videojs from 'video.js';

/**
 * Wrapper Video.js. On détache/rattache proprement le player au mount/unmount
 * pour éviter les fuites mémoire lorsque l'utilisateur navigue entre modules.
 *
 * Props :
 *   - src : URL de la vidéo
 *   - type : MIME (défaut video/mp4)
 *   - subtitlesUrl : URL d'un fichier .vtt (optionnel, affiche CC)
 *   - subtitlesLang : code langue IETF (défaut 'fr')
 */
export default function VideoPlayer({
  src,
  type = 'video/mp4',
  poster = null,
  subtitlesUrl = null,
  subtitlesLang = 'fr',
  onReady = null,
}) {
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

    // Ajout d'une piste de sous-titres distante si fournie
    if (subtitlesUrl) {
      player.addRemoteTextTrack(
        {
          kind: 'subtitles',
          label: subtitlesLang === 'fr' ? 'Français (auto)' : subtitlesLang,
          srclang: subtitlesLang,
          src: subtitlesUrl,
          default: true,
        },
        false,
      );
    }

    if (onReady) {
      player.ready(() => onReady(player));
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [src, type, poster, subtitlesUrl, subtitlesLang, onReady]);

  return (
    <div data-vjs-player className="rounded-lg overflow-hidden">
      <video
        ref={videoElementRef}
        className="video-js vjs-big-play-centered"
        playsInline
        crossOrigin="anonymous"
      />
    </div>
  );
}
