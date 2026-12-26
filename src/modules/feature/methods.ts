import type { Feature } from '../catalog/features';

export type FeatureItem = { id: string; title: string; detail?: string };

export const featureMethods: Record<Extract<Feature, 'storage' | 'expiry'>, () => FeatureItem[]> = {
  storage: () => [],
  expiry: () => [],
};
