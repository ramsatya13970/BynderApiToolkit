import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { Layout } from "./components";
import { CategoryPage, ConnectionPage, EntityDetailPage, EventsPage, OverviewPage, SyncPage } from "./pages";

function DetailRoute({ type }: { type: "assets" | "users" | "collections" }) {
  const { id } = useParams();
  return id ? <EntityDetailPage entityType={type} id={id} /> : <Navigate to={`/${type}`} />;
}

export function App() {
  return <Layout><Routes>
    <Route path="/" element={<OverviewPage />} />
    <Route path="/assets" element={<CategoryPage category="assets" />} />
    <Route path="/assets/:id" element={<DetailRoute type="assets" />} />
    <Route path="/users" element={<CategoryPage category="users" />} />
    <Route path="/users/:id" element={<DetailRoute type="users" />} />
    <Route path="/search" element={<CategoryPage category="search" />} />
    <Route path="/collections" element={<CategoryPage category="collections" />} />
    <Route path="/collections/:id" element={<DetailRoute type="collections" />} />
    <Route path="/events" element={<EventsPage />} />
    <Route path="/sync" element={<SyncPage />} />
    <Route path="/connection" element={<ConnectionPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Layout>;
}
