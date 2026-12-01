import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

type CloseLayer = () => void;

interface DismissalContextValue {
  push(close: CloseLayer): () => void;
}

const DismissalContext = createContext<DismissalContextValue | null>(null);

interface Props {
  children: ReactNode;
}

export function DismissalProvider({ children }: Props) {
  const layers = useRef<CloseLayer[]>([]);

  const push = useCallback((close: CloseLayer) => {
    layers.current.push(close);
    return () => {
      const index = layers.current.lastIndexOf(close);
      if (index !== -1) layers.current.splice(index, 1);
    };
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const close = layers.current[layers.current.length - 1];
      if (!close) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  return (
    <DismissalContext.Provider value={value}>
      {children}
    </DismissalContext.Provider>
  );
}

export function useDismissLayer(open: boolean, close: CloseLayer) {
  const context = useContext(DismissalContext);
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!context || !open) return;
    return context.push(() => closeRef.current());
  }, [context, open]);
}
