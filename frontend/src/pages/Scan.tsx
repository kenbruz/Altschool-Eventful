import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";
import axios from "axios";
import { api } from "../api/client";

export default function Scan() {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function check(value: string) {
    try {
      const r = await api.post("/checkin/scan", { code: value });
      setResult({ ok: true, text: `Valid: ${r.data.attendee} for ${r.data.event}` });
    } catch (err) {
      setResult({ ok: false, text: (axios.isAxiosError(err) && err.response?.data?.error) || "Scan failed" });
    }
  }

  useEffect(() => {
    let scanner: Html5QrcodeScanner | undefined;
    let last = "";
    const timer = setTimeout(() => {
      scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: 250 }, false);
      scanner.render((text) => {
        if (text === last) return;
        last = text;
        check(text);
      }, () => {});
    }, 0);
    return () => {
      clearTimeout(timer);
      scanner?.clear().catch(() => {});
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    check(code.trim());
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="mb-4 text-3xl font-bold">Scan Tickets</h1>
      {result && (
        <p className={`mb-4 rounded-xl p-4 font-medium ${result.ok ? "bg-green-700" : "bg-red-700"}`}>{result.text}</p>
      )}
      <div id="reader" className="overflow-hidden rounded-xl bg-white text-black" />
      <form onSubmit={submit} className="mt-4 flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Or type the ticket code" className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2" />
        <button className="rounded-full bg-violet-600 px-5">Check</button>
      </form>
    </div>
  );
}
