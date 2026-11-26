import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { SocketProvider } from "./context/SocketContext.jsx";
import AppErrorBoundary from "./components/common/AppErrorBoundary.jsx";
import CampusIntro from "./components/intro/CampusIntro.jsx";
import AppShell from "./components/layout/AppShell.jsx";
import AdminRoute from "./components/layout/AdminRoute.jsx";
import ProtectedRoute from "./components/layout/ProtectedRoute.jsx";
import AuthCallback from "./pages/AuthCallback.jsx";
import CompleteProfile from "./pages/CompleteProfile.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import PlaceholderPage from "./pages/PlaceholderPage.jsx";
import ProductDetail from "./pages/ProductDetail.jsx";
import Profile from "./pages/Profile.jsx";
import Search from "./pages/Search.jsx";
import Sell from "./pages/Sell.jsx";

const Chat = lazy(() => import("./pages/Chat.jsx"));
const ChatConversation = lazy(() => import("./pages/Chat.jsx").then((module) => ({ default: module.ChatConversation })));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.jsx"));
const PublicProfile = lazy(() => import("./pages/PublicProfile.jsx"));

function RouteLoading() {
  return <main className="mx-auto min-h-[50vh] max-w-7xl px-5 py-10" aria-label="Loading page"><div className="animate-pulse space-y-5"><div className="h-8 w-48 rounded-xl bg-slate-200" /><div className="h-4 w-72 max-w-full rounded bg-slate-100" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-52 rounded-2xl bg-slate-100" />)}</div></div></main>;
}

function AppRoutes() {
  return (
    <>
      <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="search" element={<Search />} />
          <Route path="product/:productId" element={<ProductDetail />} />
          <Route path="user/:userId" element={<PublicProfile />} />
          <Route element={<ProtectedRoute />}>
            <Route path="sell" element={<Sell />} />
            <Route path="chat" element={<Chat />} />
            <Route path="chat/:conversationId" element={<ChatConversation />} />
            <Route path="profile" element={<Profile />} />
            <Route element={<AdminRoute />}><Route path="admin" element={<AdminDashboard />} /></Route>
          </Route>
          <Route path="*" element={<PlaceholderPage eyebrow="Lost on campus?" title="We couldn't find that page." body="Head back to the marketplace and keep looking." />} />
        </Route>
        <Route path="login" element={<Login />} />
        <Route path="complete-profile" element={<CompleteProfile />} />
        <Route path="auth/callback" element={<AuthCallback />} />
        <Route path="/welcome" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <CampusIntro />
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <SocketProvider>
            <AppRoutes />
          </SocketProvider>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
