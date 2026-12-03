import React from 'react';
import { ArrowRight, Film, Video } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { parsePromoVideoUrl } from '../lib/validation';

interface PromoVideoSectionProps {
  onExploreCatalog: () => void;
  onOpenAdminVideo: () => void;
}

export const PromoVideoSection: React.FC<PromoVideoSectionProps> = ({
  onExploreCatalog,
  onOpenAdminVideo,
}) => {
  const { isAdmin, promoVideo, promoVideoPlayableUrl, promoVideoLoading } = useStore();

  if (!promoVideo && !isAdmin) {
    return null;
  }

  if (!promoVideo && isAdmin) {
    return (
      <section className="bg-zinc-100 border-b border-zinc-200 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Film className="w-5 h-5 text-zinc-950 shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-950">
                Espaço de Publicidade · Mini Vídeo
              </p>
              <p className="text-xs text-zinc-600">
                Publique um mini vídeo da sua oficina ou scanners para os clientes assistirem logo na página inicial.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAdminVideo}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-zinc-950 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Publicar Mini Vídeo</span>
          </button>
        </div>
      </section>
    );
  }

  if (!promoVideo) return null;

  const parsedEmbed =
    promoVideo.sourceType === 'url'
      ? parsePromoVideoUrl(promoVideo.videoUrl)
      : null;

  return (
    <section
      id="publicidade"
      className="bg-zinc-50 text-zinc-950 border-b border-zinc-200 py-14 lg:py-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
              Publicidade · Oficina auto Scanner
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 text-balance">
              {promoVideo.title}
            </h2>
            {promoVideo.subtitle && (
              <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
                {promoVideo.subtitle}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="inline-flex items-center gap-2 px-5 py-3 bg-zinc-950 text-white text-xs sm:text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <span>Ver Scanners e Peças</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdminVideo}
                  className="inline-flex items-center gap-2 px-4 py-3 border border-zinc-300 text-zinc-950 text-xs sm:text-sm font-semibold hover:border-zinc-950 transition-colors cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  <span>Editar Vídeo</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="aspect-video w-full bg-zinc-950 border border-zinc-300 overflow-hidden relative flex items-center justify-center">
              {promoVideoLoading && !promoVideoPlayableUrl ? (
                <p className="text-xs text-zinc-400">Carregando vídeo de publicidade...</p>
              ) : parsedEmbed?.kind === 'iframe' ? (
                <iframe
                  src={parsedEmbed.src}
                  title={promoVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : promoVideoPlayableUrl ? (
                <video
                  key={promoVideoPlayableUrl}
                  src={promoVideoPlayableUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <p className="text-xs text-zinc-400">Vídeo indisponível.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
