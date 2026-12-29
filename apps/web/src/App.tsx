import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { AppShell } from "@/components/layout/AppShell";
import { homePathFor } from "@/components/layout/home-path";
import { MarketingLayout } from "@/components/layout/MarketingLayout";
import { ProtectedRoute, RoleRoute } from "@/components/layout/ProtectedRoute";
import { FullPageSpinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { VerifyOtpPage } from "@/features/auth/VerifyOtpPage";
import { OverviewPage } from "@/features/dashboard/OverviewPage";
import { CabinetPage } from "@/features/medicines/CabinetPage";
import { AddMedicinePage } from "@/features/medicines/AddMedicinePage";
import { MedicineDetailPage } from "@/features/medicines/MedicineDetailPage";
import { ScanPage } from "@/features/medicines/ScanPage";
import { SafeCollectionPage } from "@/features/collection/SafeCollectionPage";
import { CollectionsPage } from "@/features/collection/CollectionsPage";
import { CollectionDetailPage } from "@/features/collection/CollectionDetailPage";
import { PharmacyPage } from "@/features/pharmacy/PharmacyPage";
import { PharmacyDetailPage } from "@/features/pharmacy/PharmacyDetailPage";
import { CartPage } from "@/features/pharmacy/CartPage";
import { OrdersPage } from "@/features/orders/OrdersPage";
import { OrderDetailPage } from "@/features/orders/OrderDetailPage";
import { RewardsPage } from "@/features/rewards/RewardsPage";
import { InsightsPage } from "@/features/analytics/InsightsPage";
import { FamilyPage } from "@/features/family/FamilyPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { PharmacyPortalPage } from "@/features/partners/PharmacyPortalPage";
import { DeliveryPortalPage } from "@/features/partners/DeliveryPortalPage";
import { AdminDashboardPage } from "@/features/admin/AdminDashboardPage";
import { AdminUsersPage } from "@/features/admin/AdminUsersPage";
import { AdminPartnersPage } from "@/features/admin/AdminPartnersPage";
import { AdminCollectionsPage } from "@/features/admin/AdminCollectionsPage";
import { AdminOrdersPage } from "@/features/admin/AdminOrdersPage";
import { AdminAuditPage } from "@/features/admin/AdminAuditPage";
import { AdminCompliancePage } from "@/features/admin/AdminCompliancePage";
import { HomePage } from "@/features/marketing/HomePage";
import { HowItWorksPage } from "@/features/marketing/HowItWorksPage";
import { ForFamiliesPage } from "@/features/marketing/ForFamiliesPage";
import { ForPharmaciesPage } from "@/features/marketing/ForPharmaciesPage";
import { SafeCollectionInfoPage } from "@/features/marketing/SafeCollectionInfoPage";
import { MissionPage } from "@/features/marketing/MissionPage";
import { AboutPage } from "@/features/marketing/AboutPage";
import { ContactPage } from "@/features/marketing/ContactPage";
import { PrivacyPage } from "@/features/marketing/PrivacyPage";
import { TermsPage } from "@/features/marketing/TermsPage";
import { ArticlePage, LearnPage } from "@/features/marketing/LearnPage";
import { NotFoundPage } from "@/features/marketing/NotFoundPage";

function AppIndex() {
  const { user } = useAuth();
  if (!user) return <FullPageSpinner />;
  if (!user.roles.includes("CONSUMER")) return <Navigate to={homePathFor(user)} replace />;
  return <OverviewPage />;
}

function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="top-right"
      closeButton
      toastOptions={{ style: { borderRadius: "12px", fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" } }}
    />
  );
}

export default function App() {
  return (
    <>
      <Routes>
        {/* Public marketing website */}
        <Route element={<MarketingLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/for-families" element={<ForFamiliesPage />} />
          <Route path="/for-pharmacies" element={<ForPharmaciesPage />} />
          <Route path="/safe-collection" element={<SafeCollectionInfoPage />} />
          <Route path="/mission" element={<MissionPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/learn/:slug" element={<ArticlePage />} />
        </Route>

        {/* Authentication */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-otp" element={<VerifyOtpPage />} />
        </Route>

        {/* Consumer + partner app */}
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<AppIndex />} />
          <Route path="medicines" element={<CabinetPage />} />
          <Route path="medicines/new" element={<AddMedicinePage />} />
          <Route path="medicines/:id" element={<MedicineDetailPage />} />
          <Route path="medicines/:id/edit" element={<AddMedicinePage />} />
          <Route path="scan" element={<ScanPage />} />
          <Route path="collection" element={<SafeCollectionPage />} />
          <Route path="collections" element={<CollectionsPage />} />
          <Route path="collections/:id" element={<CollectionDetailPage />} />
          <Route path="pharmacy" element={<PharmacyPage />} />
          <Route path="pharmacy/:id" element={<PharmacyDetailPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="rewards" element={<RewardsPage />} />
          <Route path="insights" element={<InsightsPage />} />
          <Route path="family" element={<FamilyPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route
            path="partner/pharmacy"
            element={
              <RoleRoute roles={["PHARMACY_PARTNER", "PHARMACIST"]}>
                <PharmacyPortalPage />
              </RoleRoute>
            }
          />
          <Route
            path="partner/delivery"
            element={
              <RoleRoute roles={["DELIVERY_PARTNER"]}>
                <DeliveryPortalPage />
              </RoleRoute>
            }
          />
        </Route>

        {/* Admin console */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <RoleRoute roles={["OPERATIONS_ADMIN", "SUPER_ADMIN"]}>
                <AdminLayout />
              </RoleRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="partners" element={<AdminPartnersPage />} />
          <Route path="collections" element={<AdminCollectionsPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="audit" element={<AdminAuditPage />} />
          <Route path="compliance" element={<AdminCompliancePage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <AppToaster />
    </>
  );
}
