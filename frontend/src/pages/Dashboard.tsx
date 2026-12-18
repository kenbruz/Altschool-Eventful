import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import { api, naira, fmtDate } from "../api/client";

type Row = { id: string; title: string; status: string; startsAt: string; capacity: number; sold: number; scanned: number; attendees: number; revenueKobo: number };
type Data = { totals: { attendees: number; sold: number; scanned: number; revenueKobo: number }; events: Row[] };
type Payment = { id: string; quantity: number; amountKobo: number; status: string; user: { name: string; email: string } };

const input = "w-full rounded-xl border border-white/10 bg-[#0e0c2a] px-4 py-2";
const card = "rounded-2xl border border-violet-500/20 bg-[#0e0c2a] p-5";
const empty = { title: "", description: "", venue: "", city: "", startsAt: "", price: "", capacity: "", categoryId: "1", imageUrl: "" };
const reminders = [[10080, "1 week before"], [1440, "1 day before"], [60, "1 hour before"]] as const;

export default function Dashboard() {
  const [data, setData] = useState<Data | null>(null);
  const [cats, setCats] = useState<{ id: number; name: string }[]>([]);
  const [form, setForm] = useState(empty);
  const [offsets, setOffsets] = useState<number[]>([1440]);
  const [payments, setPayments] = useState<Record<string, Payment[]>>({});
  const [msg, setMsg] = useState("");

  const fail = (err: unknown) => setMsg((axios.isAxiosError(err) && err.response?.data?.error) || "Something went wrong");
  const load = () => api.get("/dashboard").then((r) => setData(r.data)).catch(fail);

  useEffect(() => {
    load();
    api.get("/events/categories").then((r) => setCats(r.data));
  }, []);

  const field = (key: keyof typeof empty, label: string, type = "text", extra = {}) => (
    <label className="block text-sm">{label}
      <input className={input} type={type} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} />
    </label>
  );

  async function create(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const { price, imageUrl, ...rest } = form;
    try {
      await api.post("/events", {
        ...rest,
        startsAt: new Date(form.startsAt).toISOString(),
        priceKobo: Math.round(Number(price) * 100),
        capacity: Number(form.capacity),
        categoryId: Number(form.categoryId),
        imageUrl: imageUrl || undefined,
        reminderOffsetsMinutes: offsets,
      });
      setForm(empty);
      setMsg("Event created");
      load();
    } catch (err) {
      fail(err);
    }
  }

  async function cancel(id: string) {
    if (!confirm("Cancel this event?")) return;
    await api.post(`/events/${id}/cancel`).then(load).catch(fail);
  }

  async function showPayments(id: string) {
    await api.get(`/dashboard/events/${id}/payments`).then((r) => setPayments({ ...payments, [id]: r.data })).catch(fail);
  }

  if (!data) return <p className="p-10">{msg || "Loading..."}</p>;
  const t = data.totals;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold">Creator Dashboard</h1>
      <div className="my-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {[["Attendees", t.attendees], ["Tickets sold", t.sold], ["Scanned", t.scanned], ["Revenue", naira(t.revenueKobo)]].map(([label, value]) => (
          <div key={label} className={card}><p className="text-2xl font-bold">{value}</p><p className="text-sm text-gray-400">{label}</p></div>
        ))}
      </div>

      <form onSubmit={create} className={card + " grid gap-3 sm:grid-cols-2"}>
        <h2 className="text-xl font-bold sm:col-span-2">Create an event</h2>
        {field("title", "Title", "text", { minLength: 3 })}
        {field("description", "Description", "text", { minLength: 10 })}
        {field("venue", "Venue", "text", { minLength: 2 })}
        {field("city", "City", "text", { minLength: 2 })}
        {field("startsAt", "Date and time", "datetime-local")}
        {field("price", "Price in naira", "number", { min: 100 })}
        {field("capacity", "Capacity", "number", { min: 1 })}
        <label className="block text-sm">Category
          <select className={input} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {field("imageUrl", "Image link (optional)", "url", { required: false })}
        <div className="flex flex-wrap gap-4 text-sm sm:col-span-2">
          Remind attendees:
          {reminders.map(([minutes, label]) => (
            <label key={minutes}>
              <input type="checkbox" checked={offsets.includes(minutes)} onChange={(e) => setOffsets(e.target.checked ? [...offsets, minutes] : offsets.filter((m) => m !== minutes))} /> {label}
            </label>
          ))}
        </div>
        <button className="rounded-full bg-violet-600 py-2 font-medium sm:col-span-2">Create event</button>
        {msg && <p className="text-violet-300 sm:col-span-2">{msg}</p>}
      </form>

      <h2 className="mb-4 mt-10 text-2xl font-bold">My events</h2>
      {data.events.map((e) => (
        <div key={e.id} className={card + " mb-4"}>
          <h3 className="font-semibold">{e.title} ({e.status})</h3>
          <p className="text-sm text-gray-400">{fmtDate(e.startsAt)}</p>
          <p className="text-sm">Sold {e.sold} of {e.capacity} | Scanned {e.scanned} | Attendees {e.attendees} | {naira(e.revenueKobo)}</p>
          <div className="mt-2 flex gap-3 text-sm">
            <button className="text-violet-300" onClick={() => showPayments(e.id)}>View payments</button>
            {e.status === "PUBLISHED" && <button className="text-red-400" onClick={() => cancel(e.id)}>Cancel event</button>}
          </div>
          {payments[e.id]?.map((p) => (
            <p key={p.id} className="mt-1 text-sm text-gray-300">{p.user.name} ({p.user.email}): {p.quantity} ticket(s), {naira(p.amountKobo)}, {p.status}</p>
          ))}
          {payments[e.id]?.length === 0 && <p className="text-sm text-gray-500">No payments yet</p>}
        </div>
      ))}
    </div>
  );
}
