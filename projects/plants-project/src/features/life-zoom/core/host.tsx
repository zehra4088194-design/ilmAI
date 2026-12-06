'use client';
import { createContext, useContext } from 'react';
import type { IlmAiHost } from './types';

export const HostContext = createContext<IlmAiHost>({});
/** DOM-side only. Inside <Canvas> use the zustand store instead. */
export const useHost = () => useContext(HostContext);
