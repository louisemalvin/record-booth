import type { BoothAPI } from '../../shared/types';

declare global {
  interface Window {
    booth: BoothAPI;
  }
}

export {};
