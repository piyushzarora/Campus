import { Outlet } from "react-router-dom";
import FloatingNavBar from "./FloatingNavBar.jsx";
import TopBar from "./TopBar.jsx";

export default function AppShell() {
  return (
    <div className="min-h-screen bg-campus-paper text-campus-ink">
      <TopBar />
      <main className="mx-auto min-h-[calc(100vh_-_72px)] max-w-[1440px] px-4 pb-32 pt-5 sm:px-6 sm:pt-8 lg:px-10">
        <Outlet />
      </main>
      <FloatingNavBar />
    </div>
  );
}
