import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import AppLayout from "./components/AppLayout";
import Dashboard from "./pages/Dashboard";
import Groups from "./pages/Groups";
import GroupView from "./pages/GroupView";
import AllExpenses from "./pages/AllExpenses";
import Balances from "./pages/Balances";
import Activity from "./pages/Activity";
import About from "./pages/About";

function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  const location = useLocation();

  return (
    <AppLayout>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<PageTransition><Dashboard /></PageTransition>} />
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/groups" element={<PageTransition><Groups /></PageTransition>} />
          <Route path="/groups/:id" element={<PageTransition><GroupView /></PageTransition>} />
          <Route path="/expenses" element={<PageTransition><AllExpenses /></PageTransition>} />
          <Route path="/balances" element={<PageTransition><Balances /></PageTransition>} />
          <Route path="/activity" element={<PageTransition><Activity /></PageTransition>} />
          <Route path="/about" element={<PageTransition><About /></PageTransition>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </AppLayout>
  );
}
