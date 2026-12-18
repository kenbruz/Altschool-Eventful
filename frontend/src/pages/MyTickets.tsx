import { useEffect, useState } from "react";
import axios from "axios";
import { api, fmtDate } from "../api/client";

type Ticket = {
  id: string;
  event: { id: string; title: string; venue: string; startsAt: string };
  checkIn: { scannedAt: string } | null;
};

const options: [string, string][] = [
  ["10080", "1 week before"],
  ["1440", "1 day before"],
  ["180", "3 hours before"],
  ["60", "1 hour before"],
  ["30", "30 minutes before"],
  ["custom", "Custom (minutes)"],
];

function ReminderBox({ eventId }: { eventId: string }) {
  const [choice, setChoice] = useState("1440");
  const [custom, setCustom] = useState("");
  const [msg, setMsg] = useState("");

  async function save() {
    const minutes = choice === "custom" ? Number(custom) : Number(choice);
    if (!Number.isInteger(minutes) || minutes < 5) return setMsg("Enter at least 5 minutes");
    try {
      await api.post("/reminders", { eventId, offsetMinutes: minutes });
      setMsg("Reminder saved. We will email you.");
    } catch (err) {
      setMsg((axios.isAxiosError(err) && err.response?.data?.error) || "Could not save the reminder");
    }
  }

  return (
    <div className="mt-3 border-t border-white/10 pt-3">
      <p className="mb-2 text-sm text-gray-300">Remind me</p>
      <div className="flex flex-wrap gap-2">
        <select value={choice} onChange={(e) => setChoice(e.target.value)} className="rounded-xl border border-white/20 bg-[#0e0c2a] px-2 py-1 text-sm">
          {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        {choice === "custom" && (
          <input type="number" min={5} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Minutes" className="w-24 rounded-xl border border-white/20 bg-white/5 px-2 py-1 text-sm" />
        )}
        <button onClick={save} className="rounded-full bg-violet-600 px-3 py-1 text-sm">Save</button>
      </div>
      {msg && <p className="mt-2 text-sm text-violet-300">{msg}</p>}
    </div>
  );
}

export default function MyTickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("Loading...");

  useEffect(() => {
    api.get("/tickets/mine")
      .then((r) => {
        setTickets(r.data);
        setMsg(r.data.length ? "" : "You have no tickets yet");
      })
      .catch(() => setMsg("Please log in to see your tickets"));
  }, []);

  async function showQr(id: string) {
    const r = await api.get("/tickets/" + id + "/qr");
    setQrs((old) => ({ ...old, [id]: r.data.qr }));
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-6 text-3xl font-bold">My Tickets</h1>
      <p>{msg}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {tickets.map((t) => (
          <div key={t.id} className="rounded-2xl border border-violet-500/20 bg-[#0e0c2a] p-5">
            <h2 className="font-semibold">{t.event.title}</h2>
            <p className="text-sm text-gray-400">{fmtDate(t.event.startsAt)} | {t.event.venue}</p>
            <p className="text-sm">{t.checkIn ? "Already used" : "Not used yet"}</p>
            {qrs[t.id] ? (
              <img src={qrs[t.id]} alt="Ticket QR code" className="mt-3 w-48 rounded-lg" />
            ) : (
              <button onClick={() => showQr(t.id)} className="mt-3 rounded-full bg-violet-600 px-4 py-1.5 text-sm">Show QR code</button>
            )}
            {!t.checkIn && <ReminderBox eventId={t.event.id} />}
          </div>
        ))}
      </div>
    </div>
  );
}
