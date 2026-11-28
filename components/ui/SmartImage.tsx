import React, { useEffect, useRef, useState } from 'react';
import { ImageOff, RotateCw } from 'lucide-react';

interface SmartImageProps {
  /** URLs em ordem de preferência (ex.: [thumb, full]). Vazias são ignoradas. */
  sources: (string | undefined)[];
  alt: string;
  className?: string;
  /** "eager" para a imagem principal visível, "lazy" para o resto. */
  loading?: 'lazy' | 'eager';
}

const MAX_RETRIES_PER_SOURCE = 2;
const RETRY_DELAYS_MS = [800, 2500];

const withCacheBust = (url: string, attempt: number) => {
  if (attempt === 0 || url.startsWith('blob:') || url.startsWith('data:')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}r=${attempt}`;
};

/**
 * <img> com retry automático (cache-bust + backoff), fallback entre URLs
 * e placeholder com botão "tentar de novo" quando tudo falha.
 */
export const SmartImage: React.FC<SmartImageProps> = ({ sources, alt, className = '', loading = 'lazy' }) => {
  const urls = sources.filter((s): s is string => !!s);
  const key = urls.join('|');

  const [sourceIndex, setSourceIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [round, setRound] = useState(0); // incrementa no "Tentar de novo" manual para forçar URL nova
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reset = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSourceIndex(0);
    setAttempt(0);
    setLoaded(false);
    setFailed(false);
  };

  useEffect(() => {
    reset();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [key]);

  const handleError = () => {
    if (attempt < MAX_RETRIES_PER_SOURCE) {
      const delay = RETRY_DELAYS_MS[attempt] ?? 2500;
      timerRef.current = setTimeout(() => setAttempt(a => a + 1), delay);
    } else if (sourceIndex < urls.length - 1) {
      setSourceIndex(i => i + 1);
      setAttempt(0);
    } else {
      setFailed(true);
    }
  };

  if (urls.length === 0 || failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 bg-zinc-900 text-zinc-600 ${className}`}>
        <ImageOff size={28} />
        {urls.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              reset();
              setRound(r => r + 1);
            }}
            className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 px-2 py-1 rounded-md transition-colors"
          >
            <RotateCw size={12} /> Tentar de novo
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Skeleton: o pai precisa ser `relative` */}
      {!loaded && <div className="absolute inset-0 animate-pulse bg-zinc-800/60" />}
      <img
        key={`${round}-${sourceIndex}-${attempt}`}
        src={withCacheBust(urls[sourceIndex], round * 10 + attempt)}
        alt={alt}
        loading={loading}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={handleError}
        className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
};
