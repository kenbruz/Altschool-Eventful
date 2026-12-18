import { useEffect, useState } from "react";
import { api, fmtDate } from "../api/client";

type Ticket = { id: string; event: { title: string; venue: string; startsAt: string }; checkIn: { scannedAt: string } | null };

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
    const r = await api.get(`/tickets/${id}/qr`);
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
          </div>
        ))}
      </div>
    </div>
  );
}
