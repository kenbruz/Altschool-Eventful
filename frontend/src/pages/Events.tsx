import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import type { EventItem } from "../api/client";
import EventCard from "../components/EventCard";

type Cat = { id: number; name: string; slug: string };

export default function Events() {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const category = params.get("category") || "";
  const page = Number(params.get("page")) || 1;
  const [cats, setCats] = useState<Cat[]>([]);
  const [items, setItems] = useState<EventItem[]>([]);
  const [pages, setPages] = useState(1);
  const [msg, setMsg] = useState("Loading...");

  useEffect(() => {
    api.get("/events/categories").then((r) => setCats(r.data));
  }, []);

  useEffect(() => {
    setMsg("Loading...");
    api.get("/events", { params: { search: search || undefined, category: category || undefined, page } })
      .then((r) => {
        setItems(r.data.items);
        setPages(r.data.pages);
        setMsg(r.data.items.length ? "" : "No events found");
      })
      .catch(() => setMsg("Could not load events"));
  }, [search, category, page]);

  const update = (next: Record<string, string>) => {
    const all: Record<string, string> = { search, category, ...next };
    setParams(Object.fromEntries(Object.entries(all).filter(([, v]) => v)));
  };
  const tab = (active: boolean) => `rounded-full px-4 py-1.5 text-sm ${active ? "bg-violet-600" : "border border-white/20"}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-3xl font-bold">{search ? `Results for "${search}"` : "All Events"}</h1>
      <div className="my-6 flex flex-wrap gap-2">
        <button className={tab(!category)} onClick={() => update({ category: "" })}>All</button>
        {cats.map((c) => (
          <button key={c.id} className={tab(category === c.slug)} onClick={() => update({ category: c.slug })}>{c.name}</button>
        ))}
      </div>
      <p className="text-gray-400">{msg}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((e) => <EventCard key={e.id} ev={e} />)}
      </div>
      {pages > 1 && (
        <div className="mt-8 flex justify-center gap-3">
          <button disabled={page <= 1} className={tab(false)} onClick={() => update({ page: String(page - 1) })}>Previous</button>
          <span>{page} of {pages}</span>
          <button disabled={page >= pages} className={tab(false)} onClick={() => update({ page: String(page + 1) })}>Next</button>
        </div>
      )}
    </div>
  );
}
