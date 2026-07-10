import { Routes, Route, Navigate } from "react-router-dom";
import Landing from "@/pages/Landing";
import Auth from "@/pages/Auth";
import Dashboard from "@/pages/Dashboard";
import CreateQuiz from "@/pages/CreateQuiz";
import TakeQuiz from "@/pages/TakeQuiz";
import QuizResult from "@/pages/QuizResult";
import History from "@/pages/History";
import Chat from "@/pages/Chat";
import Notes from "@/pages/Notes";
import Protected from "@/components/Protected";
import Layout from "@/components/Layout";

const Guarded = ({ children }) => (
  <Protected>
    <Layout>{children}</Layout>
  </Protected>
);

export default function App() {
  return (
    <div className="App">
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="/dashboard" element={<Guarded><Dashboard /></Guarded>} />
        <Route path="/create" element={<Guarded><CreateQuiz /></Guarded>} />
        <Route path="/quiz/:id" element={<Guarded><TakeQuiz /></Guarded>} />
        <Route path="/result/:id" element={<Guarded><QuizResult /></Guarded>} />
        <Route path="/history" element={<Guarded><History /></Guarded>} />
        <Route path="/chat" element={<Guarded><Chat /></Guarded>} />
        <Route path="/notes" element={<Guarded><Notes /></Guarded>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
