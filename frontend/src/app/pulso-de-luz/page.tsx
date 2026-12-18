'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getAudioEngine } from '@/lib/audioEngine';
import { acquirePlaybackSession } from '@/lib/marina/backgroundPlayback';
import styles from './pulse.module.css';
import SacredGeometryScene from '@/components/practice/SacredGeometryScene';

const steps = [
  { title: 'Abrir posibilidades', question: '¿Qué quiero crear?', next: 'Concentrar mi intención' },
  { title: 'Elegir una idea', question: '¿Cuál de esas posibilidades quiero explorar hoy?', next: 'Iluminar mi siguiente paso' },
  { title: 'Dar forma', question: '¿Qué acción haré hoy para que esta idea tome forma?', next: 'Volver a empezar' },
] as const;

export default function LightPulse() {
  const [step, setStep] = useState(0);
  const [staticMotion, setStaticMotion] = useState(false);
  const [sound, setSound] = useState<'off' | 'starting' | 'on'>('off');
  const [notice, setNotice] = useState('');
  const playback = useRef<null | (() => void)>(null);
  const phase = steps[step];

  const stopTone = useCallback(() => {
    playback.current?.();
    playback.current = null;
    setSound('off');
  }, []);

  useEffect(() => {
    function onVisibility() {
      if (document.hidden) stopTone();
    }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', stopTone);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', stopTone);
      playback.current?.();
      playback.current = null;
    };
  }, [stopTone]);

  async function toggleTone() {
    if (playback.current) {
      stopTone();
      return;
    }
    const engine = getAudioEngine();
    const releaseSession = acquirePlaybackSession();
    const release = () => {
      engine.stop();
      releaseSession();
    };
    playback.current = release;
    setNotice('');
    setSound('starting');
    try {
      await engine.prepareForPlayback();
      if (playback.current !== release) return;
      engine.play(528, 'sine', 0.035);
      setSound('on');
    } catch {
      if (playback.current !== release) return;
      stopTone();
      setNotice('El tono no pudo iniciarse. Puedes reintentarlo o continuar en silencio.');
    }
  }

  function advance() {
    const next = (step + 1) % steps.length;
    if (next === 0) {
      stopTone();
      setNotice('');
    }
    setStep(next);
  }

  return (
    <section className={styles.practice} aria-labelledby="pulso-titulo">
      <header>
        <h1 id="pulso-titulo">Pulso de luz</h1>
        <p>Explora una intención, elige una idea y nombra tu siguiente acción. Tú marcas el ritmo.</p>
      </header>
      <div className={styles.instrument} data-phase={step}>
        <div className={styles.scene}>
          <SacredGeometryScene phase={step} staticMotion={staticMotion} />
        </div>
        <div className={styles.controls}>
          <div aria-live="polite" aria-atomic="true">
            <p className={styles.phase}>Etapa {step + 1} de {steps.length} · {phase.title}</p>
            <h2>{phase.question}</h2>
          </div>
          <button type="button" className="fh-action fh-action--primary" onClick={advance}>{phase.next}</button>
          <button type="button" className="fh-action fh-action--secondary"
            aria-pressed={sound === 'on'} onClick={() => void toggleTone()}>
            {sound === 'on' ? 'Silenciar tono de 528 Hz' : sound === 'starting' ? 'Cancelar inicio del tono' : 'Escuchar tono de 528 Hz'}
          </button>
          <button type="button" className="fh-action fh-action--secondary" aria-pressed={staticMotion} onClick={() => setStaticMotion(value => !value)}>Geometría estática</button>
          {notice && <p role="status">{notice}</p>}
        </div>
      </div>
      <p className={styles.note}>La geometría es una representación contemplativa. Puedes mantenerla estática o realizar toda la práctica en silencio. Si tu dispositivo solicita movimiento reducido, se mantiene inmóvil.</p>
    </section>
  );
}
