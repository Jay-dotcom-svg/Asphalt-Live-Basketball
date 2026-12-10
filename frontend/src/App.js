import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import AuthProvider from "@/components/auth/AuthProvider";
import { Toaster } from "@/components/ui/sonner";
import Layout from "@/components/Layout";
import { Loading } from "@/components/bits";

const Home = lazy(() => import("@/pages/Home"));
const Scores = lazy(() => import("@/pages/Scores"));
const Schedule = lazy(() => import("@/pages/Schedule"));
const Standings = lazy(() => import("@/pages/Standings"));
const News = lazy(() => import("@/pages/News"));
const Leaders = lazy(() => import("@/pages/Leaders"));
const Compare = lazy(() => import("@/pages/Compare"));
const Teams = lazy(() => import("@/pages/Teams"));
const TeamDetail = lazy(() => import("@/pages/TeamDetail"));
const Players = lazy(() => import("@/pages/Players"));
const PlayerDetail = lazy(() => import("@/pages/PlayerDetail"));
const GameDetail = lazy(() => import("@/pages/GameDetail"));
const ArticleDetail = lazy(() => import("@/pages/ArticleDetail"));
const Admin = lazy(() => import("@/pages/Admin"));
const SignInPage = lazy(() => import("@/pages/AuthPages").then((m) => ({ default: m.SignInPage })));
const SignUpPage = lazy(() => import("@/pages/AuthPages").then((m) => ({ default: m.SignUpPage })));

const Page = ({ children }) => <Suspense fallback={<Loading label="Loading page" />}>{children}</Suspense>;

export default function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="aa_theme">
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Navigate to="/nba" replace />} />
              <Route path="/sign-in/*" element={<Page><SignInPage /></Page>} />
              <Route path="/sign-up/*" element={<Page><SignUpPage /></Page>} />
              <Route path="/admin" element={<Page><Admin /></Page>} />
              <Route path="/article/:articleId" element={<Page><ArticleDetail /></Page>} />
              <Route path="/:league" element={<Page><Home /></Page>} />
              <Route path="/:league/scores" element={<Page><Scores /></Page>} />
              <Route path="/:league/schedule" element={<Page><Schedule /></Page>} />
              <Route path="/:league/standings" element={<Page><Standings /></Page>} />
              <Route path="/:league/news" element={<Page><News /></Page>} />
              <Route path="/:league/leaders" element={<Page><Leaders /></Page>} />
              <Route path="/:league/compare" element={<Page><Compare /></Page>} />
              <Route path="/:league/teams" element={<Page><Teams /></Page>} />
              <Route path="/:league/teams/:teamId" element={<Page><TeamDetail /></Page>} />
              <Route path="/:league/players" element={<Page><Players /></Page>} />
              <Route path="/:league/players/:playerId" element={<Page><PlayerDetail /></Page>} />
              <Route path="/:league/games/:gameId" element={<Page><GameDetail /></Page>} />
              <Route path="*" element={<Navigate to="/nba" replace />} />
            </Route>
          </Routes>
          <Toaster position="bottom-right" />
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
