import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";

export default function Navbar() {
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const token = localStorage.getItem("token");

  const logout = () => {
    localStorage.removeItem("token");
    nav("/");
    location.reload();
  };

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#07061a]/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3">
        <Link to="/" className="text-xl font-extrabold">
          <span className="text-violet-400">&#9670;</span> Eventful
        </Link>
        <nav className="hidden gap-5 text-sm text-gray-300 md:flex">
          <Link to="/" className="hover:text-white">Home</Link>
          <Link to="/events" className="hover:text-white">Events</Link>
          <Link to="/about" className="hover:text-white">About</Link>
          <Link to="/community" className="hover:text-white">Community</Link>
          <Link to="/contact" className="hover:text-white">Contact</Link>
        </nav>
        <form
          className="ml-auto hidden flex-1 max-w-sm sm:block"
          onSubmit={(e) => { e.preventDefault(); nav(`/events?search=${encodeURIComponent(q)}`); }}
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search events..."
            className="w-full rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm outline-none focus:border-violet-400"
          />
        </form>
        <div className="ml-auto flex items-center gap-2 sm:ml-0">
          {token ? (
            <>
              <Link to="/my-tickets" className="text-sm text-gray-300 hover:text-white">My Tickets</Link>
              <button onClick={logout} className="rounded-full border border-white/20 px-4 py-1.5 text-sm">Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="rounded-full border border-white/20 px-4 py-1.5 text-sm">Log In</Link>
              <Link to="/register" className="rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-4 py-1.5 text-sm font-medium">Sign Up</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
