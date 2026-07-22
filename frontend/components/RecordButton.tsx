'use client';
import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function RecordButton({ onText, size = 'md' }: { onText: (t: string) => void; size?: 'md' | 'lg' }) {
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<'idle' | 'rec' | 'busy'>('idle');

  useEffect(() => {
    return () => {
      if (rec.current && rec.current.state !== 'inactive') {
        try { rec.current.stop(); } catch (e) { console.error(e); }
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function toggle() {
    try {
      if (state === 'rec') { rec.current?.stop(); return; }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const r = new MediaRecorder(stream, { mimeType: mime });
      chunks.current = [];
      r.ondataavailable = (e) => chunks.current.push(e.data);
      r.onstop = async () => {
        setState('busy');
        stream.getTracks().forEach((t) => t.stop());
        try {
          const blob = new Blob(chunks.current, { type: mime });
          const form = new FormData();
          form.append('audio', blob, mime === 'audio/webm' ? 'dump.webm' : 'dump.mp4');
          const { data } = await supabase.auth.getSession();
          const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/transcribe`, {
            method: 'POST', body: form,
            headers: { Authorization: `Bearer ${data.session?.access_token}` },
          });
          const json = await res.json();
          onText(json.text ?? '');
        } catch (e) {
          console.error(e);
        } finally {
          setState('idle');
        }
      };
      r.start();
      rec.current = r;
      setState('rec');
    } catch (e) {
      console.error(e);
      setState('idle');
    }
  }

  const dims = size === 'lg' ? 'h-20 w-20' : 'h-14 w-14';
  const iconSize = size === 'lg' ? 32 : 24;
  return (
    <button onClick={toggle} disabled={state === 'busy'} aria-label="Диктувати"
      className={`${dims} flex shrink-0 items-center justify-center rounded-full text-white shadow-lg transition-transform active:scale-95 ${
        state === 'rec'
          ? 'animate-pulse bg-red-500 shadow-red-500/30 ring-4 ring-red-200'
          : 'bg-sky-950 shadow-sky-950/30'
      } disabled:opacity-50`}>
      {state === 'busy' ? <Loader2 size={iconSize} className="animate-spin" />
        : state === 'rec' ? <Square size={iconSize * 0.6} fill="currentColor" />
        : <Mic size={iconSize} />}
    </button>
  );
}
