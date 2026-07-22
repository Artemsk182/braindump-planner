import StoryDeck from '@/components/StoryDeck';

export default function Onboarding({ onDone }: { onDone: () => void }) {
  return <StoryDeck mode="onboarding" onDone={onDone} />;
}
