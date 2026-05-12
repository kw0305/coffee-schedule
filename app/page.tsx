import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-zinc-50">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Coffee Shop Scheduler</h1>
        <p className="text-zinc-500">排班系统 — Week 1 骨架搭建中</p>
      </div>
      <div className="flex gap-3">
        <Button>Day View</Button>
        <Button variant="outline">Matrix View</Button>
      </div>
    </main>
  );
}
