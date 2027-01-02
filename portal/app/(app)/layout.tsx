import { Suspense } from "react";
import Nav from "@/components/Nav";
import StudyTimer from "@/components/StudyTimer";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <Nav />
      </Suspense>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <Suspense fallback={null}>
        <StudyTimer />
      </Suspense>
    </>
  );
}
