import TodayList from "@/components/TodayList";

export default function TodayPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Today's target</h1>
        <p className="text-slate-600">Write today's list, tick each item when it is done. The same list is in the study timer card.</p>
      </header>
      <section className="rounded-2xl bg-white p-6 text-slate-900 shadow">
        <TodayList />
      </section>
    </div>
  );
}
