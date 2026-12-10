import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';

const capabilities = [
  {
    title: 'Write and revise',
    description: 'Write screenplays, stage plays and timed AV scripts. Bring in editable Final Draft or Fountain files, then export your script or save a portable project archive.'
  },
  {
    title: 'Trace the story',
    description: 'Follow characters, relationships and continuity back to the script passage. Set an episode cutoff when you need a spoiler-safe view of a series.'
  },
  {
    title: 'Plan the shoot',
    description: 'Turn script scenes into a breakdown, shooting schedule and budget. Issue call sheets and review the effect of a new script revision on production plans.'
  }
];

// Uses the MIT-licensed Astryx documentation page layout by Meta Platforms, Inc. and affiliates.
export function AboutPage() {
  return <Layout contentWidth="68rem" content={<LayoutContent padding={8}>
      <VStack as="main" gap={10}>
        <Card variant="gray" padding={8}>
          <VStack gap={4}>
            <Text as="p" type="label" weight="semibold" color="accent">SWDR</Text>
            <Heading level={1} type="display-2" textWrap="balance"
              style={{ fontSize: 'clamp(var(--font-size-2xl), 4vw, var(--font-size-4xl))' }}>
              A writing workspace for screen and stage
            </Heading>
            <Text as="p" type="large" color="secondary" weight="normal" style={{ maxInlineSize: '62ch' }}>
              Write your script, keep track of the story and carry it into production. Local projects save on your device and stay editable offline.
            </Text>
            <HStack>
              <Button href="/" label="Open workspace" size="lg" variant="primary" />
            </HStack>
          </VStack>
        </Card>
        <VStack as="section" aria-labelledby="workspace-capabilities" gap={4}>
          <Heading id="workspace-capabilities" level={2}>In the workspace</Heading>
          {capabilities.map(({ title, description }) => <VStack key={title} as="article" gap={3}>
            <Divider />
            <VStack gap={1}>
              <Heading level={3}>{title}</Heading>
              <Text as="p" type="body" color="secondary" style={{ maxInlineSize: '70ch' }}>{description}</Text>
            </VStack>
          </VStack>)}
        </VStack>
      </VStack>
    </LayoutContent>} />;
}
