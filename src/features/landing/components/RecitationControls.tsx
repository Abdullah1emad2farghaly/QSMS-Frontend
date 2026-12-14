import { LoaderCircle, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import type { Recitation } from '../hooks/useRecitation';

function RoundButton({ className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full border border-binding-foreground/20 text-binding-foreground transition-colors hover:border-gilt/70 hover:bg-binding-foreground/8 focus-visible:ring-2 focus-visible:ring-gilt focus-visible:outline-none',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Listen / pause, mute and replay for the ayah's recitation, plus what is
 * recited and by whom. The row keeps its height in every state (no layout
 * shift while the audio loads), and the state is announced politely.
 */
export function RecitationControls({ recitation }: { recitation: Recitation }) {
  const { t } = useTranslation('landing');
  const { status, muted, play, pause, replay, toggleMute } = recitation;
  const playing = status === 'playing';
  const started =
    status === 'playing' || status === 'paused' || status === 'ended' || status === 'loading';

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div
        role="group"
        aria-label={t('recitation.controls')}
        className="flex h-10 items-center gap-2"
      >
        {status === 'unavailable' ? (
          <p className="text-sm text-binding-foreground/60">{t('recitation.unavailable')}</p>
        ) : status === 'idle' ? null : !started ? (
          // Autoplay was refused (or not tried yet): the visitor starts it.
          <button
            type="button"
            onClick={play}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-gilt/60 ps-3 pe-4 text-sm font-medium text-binding-foreground transition-colors hover:bg-gilt/12 focus-visible:ring-2 focus-visible:ring-gilt focus-visible:outline-none"
          >
            <Play aria-hidden className="size-4 fill-current" />
            {t('recitation.listen')}
          </button>
        ) : (
          <>
            <RoundButton
              onClick={playing ? pause : play}
              aria-label={
                playing
                  ? t('recitation.pause')
                  : status === 'ended'
                    ? t('recitation.listen')
                    : t('recitation.resume')
              }
              disabled={status === 'loading'}
            >
              {status === 'loading' ? (
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
              ) : playing ? (
                <Pause aria-hidden className="size-4 fill-current" />
              ) : (
                <Play aria-hidden className="size-4 fill-current" />
              )}
            </RoundButton>
            <RoundButton
              onClick={toggleMute}
              aria-label={muted ? t('recitation.unmute') : t('recitation.mute')}
              aria-pressed={muted}
            >
              {muted ? (
                <VolumeX aria-hidden className="size-4" />
              ) : (
                <Volume2 aria-hidden className="size-4" />
              )}
            </RoundButton>
            <RoundButton onClick={replay} aria-label={t('recitation.replay')}>
              <RotateCcw aria-hidden className="size-4" />
            </RoundButton>
          </>
        )}
      </div>

      <p className="text-sm leading-relaxed text-binding-foreground/70">
        <span className="block font-medium text-binding-foreground/90">
          {t('mushaf.reference')}
        </span>
        {status !== 'unavailable' && <span className="block">{t('mushaf.reciter')}</span>}
      </p>

      <p aria-live="polite" className="sr-only">
        {status === 'loading' ? t('recitation.loading') : playing ? t('recitation.playing') : ''}
      </p>
    </div>
  );
}
