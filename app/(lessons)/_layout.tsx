import { Stack } from 'expo-router';

export default function LessonsLayout({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      {children}
    </>
  );
}
