// Progress kept on the device with AsyncStorage. No account, no sync.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Progress, Result, recordResult } from './progress';

const KEY = 'tsume-progress-v1';

interface Store {
  progress: Progress;
  loaded: boolean;
  record: (id: string, result: Result) => Progress;
}

const Ctx = createContext<Store | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>({});
  const [loaded, setLoaded] = useState(false);
  const latest = useRef<Progress>({});

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          latest.current = JSON.parse(raw) as Progress;
          setProgress(latest.current);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const record = useCallback((id: string, result: Result) => {
    const next = recordResult(latest.current, id, result, Date.now());
    latest.current = next;
    setProgress(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
    return next;
  }, []);

  return <Ctx.Provider value={{ progress, loaded, record }}>{children}</Ctx.Provider>;
}

export function useProgress(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useProgress outside ProgressProvider');
  return s;
}
