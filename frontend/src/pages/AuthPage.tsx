import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { api } from "../api/client";

const input = "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2 outline-none focus:border-violet-400";

export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "EVENTEE" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key: string, value: string) => setForm({ ...form, [key]: value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const body = isRegister ? form : { email: form.email, password: form.password };
      const res = await api.post(`/auth/${mode}`, body);
      localStorage.setItem("token", res.data.token);
      window.location.href = "/";
    } catch (err) {
      setError((axios.isAxiosError(err) && err.response?.data?.error) || "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-16 max-w-md space-y-4 rounded-2xl border border-violet-500/20 bg-[#0e0c2a] p-8">
      <h1 className="text-2xl font-bold">{isRegister ? "Create your account" : "Welcome back"}</h1>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {isRegister && (
        <input className={input} placeholder="Full name" minLength={2} required value={form.name} onChange={(e) => set("name", e.target.value)} />
      )}
      <input className={input} type="email" placeholder="Email" required value={form.email} onChange={(e) => set("email", e.target.value)} />
      <input className={input} type="password" placeholder="Password" minLength={isRegister ? 8 : 1} required value={form.password} onChange={(e) => set("password", e.target.value)} />
      {isRegister && (
        <select className={input + " bg-[#0e0c2a]"} value={form.role} onChange={(e) => set("role", e.target.value)}>
          <option value="EVENTEE">I want to attend events</option>
          <option value="CREATOR">I want to create events</option>
        </select>
      )}
      <button disabled={busy} className="w-full rounded-full bg-gradient-to-r from-violet-600 to-purple-500 py-2 font-medium disabled:opacity-50">
        {busy ? "Please wait..." : isRegister ? "Sign Up" : "Log In"}
      </button>
      <Link to={isRegister ? "/login" : "/register"} className="block text-center text-sm text-violet-300">
        {isRegister ? "Already have an account? Log in" : "New here? Sign up"}
      </Link>
    </form>
  );
}
