import { Metadata } from 'next';
import { ImageGeneratorTool } from '@/components/features/tools/ImageGeneratorTool';
import { OnlineOnlyGate } from '@/components/features/offline/OnlineOnlyGate';

export const metadata: Metadata = { title: 'Image Generator' };

export default function ImageGeneratorPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">AI Image Generator</h1>
        <p className="text-muted-foreground">
          Describe anything — scenes, diagrams, or study visuals — and turn it into an image in seconds.
        </p>
      </div>
      <OnlineOnlyGate feature="Image Generation" description="Generating images needs an internet connection.">
        <ImageGeneratorTool />
      </OnlineOnlyGate>
    </div>
  );
}
