import { Button } from '@astryxdesign/core/Button';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import { createContext, useContext } from 'react';
import { FEATURES, type Feature, type LocalAccess } from './entitlements';

export interface Access {
  mode: LocalAccess;
  has: (feature: Feature) => boolean;
  plans: () => void;
  explore?: () => void;
}
export const AccessContext = createContext<Access | null>(null);
export function useAccess(): Access {
  const value = useContext(AccessContext);
  if (!value) throw new Error('Workspace access is unavailable.');
  return value;
}

export function ProPrompt({ feature, compact }: { feature: Feature; compact?: boolean }) {
  const access = useAccess();
  if (compact) return <Button variant="ghost" size="sm" label={FEATURES[feature][1] + ' · Pro'} onClick={access.plans} />;
  return <VStack as="section" aria-label="SWDR Pro" hAlign="start" gap={3} style={{ padding: 'var(--spacing-6)' }}>
    <Text type="supporting">SWDR Pro</Text>
    <h2>{FEATURES[feature][1]}</h2>
    <Text>Explore these tools in a sample project. Your scripts, photos and project backups stay available in Free.</Text>
    <HStack gap={2} wrap="wrap">
      {access.explore && <Button label="Explore a Pro sample" variant="primary" onClick={access.explore} />}
      <Button label="Compare plans" onClick={access.plans} />
    </HStack>
  </VStack>;
}
