import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { api, naira, fmtDate, fallbackImage } from "../api/client";
import type { EventItem } from "../api/client";

type Detail = EventItem & { description: string; capacity: number; status: string; shareUrl: string };

export default function EventDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const [ev, setEv] = useState<Detail | null>(null);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/events/${id}`).then((r) => setEv(r.data)).catch(() => setMsg("Event not found"));
  }, [id]);

  async function buy() {
    if (!localStorage.getItem("token")) return nav("/login");
    setBusy(true);
    setMsg("");
    try {
      const r = await api.post("/payments/initialize", { eventId: id, quantity: qty });
      window.location.href = r.data.authorizationUrl;
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        localStorage.removeItem("token");
        return nav("/login");
      }
      setMsg((axios.isAxiosError(err) && err.response?.data?.error) || "Could not start payment");
      setBusy(false);
    }
  }

  async function remind(minutes: number) {
    if (!localStorage.getItem("token")) return nav("/login");
    try {
      await api.post("/reminders", { eventId: id, offsetMinutes: minutes });
      setMsg("Reminder saved. We will email you.");
    } catch {
      setMsg("Could not save the reminder");
    }
  }

  if (!ev) return <p className="p-10">{msg || "Loading..."}</p>;

  const left = ev.capacity - ev.ticketsSold;
  const url = encodeURIComponent(ev.shareUrl);
  const text = encodeURIComponent(ev.title);
  const links = [
    ["WhatsApp", `https://wa.me/?text=${text}%20${url}`],
    ["X", `https://twitter.com/intent/tweet?text=${text}&url=${url}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${url}`],
  ];
  const pill = "rounded-full border border-white/20 px-4 py-1.5 text-sm";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <img src={ev.imageUrl || fallbackImage} alt={ev.title} className="h-72 w-full rounded-2xl object-cover" />
      <h1 className="mt-6 text-3xl font-bold">{ev.title}</h1>
      <p className="mt-2 text-gray-400">{fmtDate(ev.startsAt)} | {ev.venue}, {ev.city}</p>
      <p className="mt-4 text-gray-300">{ev.description}</p>
      <p className="mt-4 text-2xl font-bold text-violet-300">{naira(ev.priceKobo)}</p>
      <p className="text-sm text-gray-400">{left} tickets left</p>

      {ev.status === "PUBLISHED" && left > 0 ? (
        <div className="mt-4 flex gap-3">
          <select value={qty} onChange={(e) => setQty(Number(e.target.value))} className="rounded-xl border border-white/20 bg-[#0e0c2a] px-3">
            {Array.from({ length: Math.min(10, left) }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          <button onClick={buy} disabled={busy} className="rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-6 py-2 font-medium disabled:opacity-50">
            {busy ? "Please wait..." : "Buy Tickets"}
          </button>
        </div>
      ) : (
        <p className="mt-4 text-red-400">Tickets are not available</p>
      )}
      {msg && <p className="mt-3 text-red-400">{msg}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-gray-400">Remind me:</span>
        {[[10080, "1 week before"], [1440, "1 day before"], [60, "1 hour before"], [30, "30 min before"]].map(([m, label]) => (
          <button key={m} onClick={() => remind(Number(m))} className="rounded-full border border-white/20 px-3 py-1">{label}</button>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        {links.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noreferrer" className={pill}>{name}</a>)}
        <button className={pill} onClick={() => navigator.clipboard.writeText(ev.shareUrl).then(() => setMsg("Link copied"))}>Copy link</button>
      </div>
    </div>
  );
}

