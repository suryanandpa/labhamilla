import { createContext, useContext } from 'react';

export const StageFullscreenContext = createContext<boolean>(false);

export function useInsideFullscreenStage(): boolean {
  return useContext(StageFullscreenContext);
}
