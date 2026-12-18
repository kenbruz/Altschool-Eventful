import { BrowserRouter, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import AuthPage from "./pages/AuthPage";
import EventDetails from "./pages/EventDetails";
import PaymentCallback from "./pages/PaymentCallback";
import MyTickets from "./pages/MyTickets";
import Events from "./pages/Events";
import Scan from "./pages/Scan";
import Dashboard from "./pages/Dashboard";

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:id" element={<EventDetails />} />
          <Route path="/payment/callback" element={<PaymentCallback />} />
          <Route path="/my-tickets" element={<MyTickets />} />
          <Route path="/scan" element={<Scan />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="*" element={<p className="p-10">Page coming soon.</p>} />
        </Routes>
      </main>
      <Footer />
    </BrowserRouter>
  );
}
