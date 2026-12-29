import React, { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useNavigate,
  useLocation,
} from "react-router-dom";

import SplashScreen from "./SplashScreen";
import SalesDashboard from "./SalesDashboard";
import SalesOrderData from "./SalesOrderData";
import SalesOrderForm from "./SalesOrderform";
import SalesOrderDetail from "./SalesOrderdetail";
import ProductionDetail from "./ProductionDetail";
import AllOrders from "./AllOrders";
import SampleDesignUpload from "./SampleDesignUpload";
// import BifurcateOrder from "./BifurcateOrder";
import FabricIssues from "./FabricIssue";
import JobOrderForm from "./JobOrder";
import JobOrders from "./AllJobOrder";
import EmbroideryChallan from "./EmbroideryChallan";
import PrintingChallan from "./PrintingChallan";
import GoogleSheetTable from "./CuttingBudgetMaker";
import JobOrderAllData from "./Details";

import Login from "./Login";
import Header from "./Header";
import GlobalAnnouncementBar from "./components/GlobalAnnouncementBar";
import { AuthProvider } from "./auth/AuthContext";
import { RequireAuth, RequireRole } from "./auth/Guards";
import PendingChallans from "./PendingChallan";
import PrintingPendingChallans from "./PendingPrintingChallan";
import TrainingandDevelopment from "./SOP";
import JobOrderCancellationForm from "./JobOrderCancellationform";
import BusinessHoursGate from "./BusinessHoursGate";
import SalesOrderCancellationForm from "./SalesOrderCancellationForm";
import IssueStitching from "./IssueStitching";
import RateCalculator from "./RateList";
import CuttingStatsReport from "./CuttingStats";
import KarigarAssignment from "./KarigarAssignment";
import IssuePacking from "./KarigarOrder";
import MaterialRequisitionForm from "./MaterialRequisitionform";
import Parta from "./Parta";
import MidProcessUrgentLot from "./MidProcessUrgentLot";

// 👇 IMPORT YOUR NEW COMPONENT HERE
import CutReadyLots from "./CutReadyLots";
import JobOrderAmendment from "./JobOrderAmendment";
import AdminPanel from "./AdminPanel";

import UpdatePackingReport from "./UpdatePackingReport";

function AppContent() {
  const [showSplash, setShowSplash] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.pathname === "/") {
      const splashTimer = setTimeout(() => {
        setShowSplash(false);
        navigate("/dashboard"); // redirect once after splash
      }, 2500);
      return () => clearTimeout(splashTimer);
    }
  }, [location.pathname, navigate]);

  if (location.pathname === "/") {
    return (
      <>
        <Header />
      <GlobalAnnouncementBar />
        {showSplash && <SplashScreen onLoadingComplete={() => { setShowSplash(false); navigate("/dashboard"); }} />}
      </>
    );
  }

  return (
    <>
      <Header />
      <GlobalAnnouncementBar />

      <Routes>
        <Route path="/login" element={<Login />} />

        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <SalesDashboard />
            </RequireAuth>
          }
        />
         <Route
          path="/parta-details"
          element={
            <RequireAuth>
              <Parta/>
            </RequireAuth>
          }
        />

        <Route
          path="/sales-order"
          element={
            <RequireRole roles={["admin", "sales", "production"]}>
              <SalesOrderForm />
            </RequireRole>
          }
        />

        <Route
          path="/sales-orders/:partyName"
          element={
            <RequireRole roles={["admin", "sales", "production"]}>
              <SalesOrderDetail />
            </RequireRole>
          }
        />

        <Route
          path="/sales-data"
          element={
            <RequireRole roles={["admin", "sales", "viewer", "production"]}>
              <SalesOrderData />
            </RequireRole>
          }
        />
         <Route
          path="/checking-packing"
          element={
            <RequireRole roles={["admin", "sales", "viewer", "production"]}>
              <IssuePacking />
            </RequireRole>
          }
        />
         <Route
          path="/Karigar-details"
          element={
            <RequireRole roles={["admin", "sales", "viewer", "production"]}>
              <KarigarAssignment />
            </RequireRole>
          }
        />

        <Route
          path="/production/:orderNo"
          element={
            <RequireRole roles={["admin", "production"]}>
              <ProductionDetail />
            </RequireRole>
          }
        />

        <Route
          path="/all-order-details"
          element={
            <RequireRole roles={["admin", "production", "sales"]}>
              <AllOrders />
            </RequireRole>
          }
        />

        <Route
          path="/sample-design-form"
          element={
            <RequireRole roles={["admin", "sales", "production"]}>
              <SampleDesignUpload />
            </RequireRole>
          }
        />

        {/* <Route
          path="/bifurcate-orders"
          element={
            <RequireRole roles={["admin", "production"]}>
              <BifurcateOrder />
            </RequireRole>
          }
        /> */}

        <Route
          path="/pending-fabric-issues"
          element={
            <RequireRole roles={["admin", "production", "production"]}>
              <FabricIssues />
            </RequireRole>
          }
        />

        <Route
          path="/emb-Pending-Challan"
          element={
            <RequireRole roles={["admin", "production", "design"]}>
              <PendingChallans />
            </RequireRole>
          }
        />
            <Route
          path="/material-requisition-form"
          element={
            <RequireRole roles={["admin", "production", "design"]}>
              <MaterialRequisitionForm />
            </RequireRole>
          }
        />

        <Route
          path="/issue-to-stitching"
          element={
            <RequireRole roles={["admin", "production"]}>
              <IssueStitching />
            </RequireRole>
          }
        />

        <Route
          path="/printing-Pending-Challan"
          element={
            <RequireRole roles={["admin", "production", "design"]}>
              <PrintingPendingChallans />
            </RequireRole>
          }
        />

        <Route
          path="/job-order-form"
          element={
            <RequireRole roles={["admin", "production"]}>
              <JobOrderForm />
            </RequireRole>
          }
        />

        <Route
          path="/embroidery-challan"
          element={
            <RequireRole roles={["admin", "production", "design"]}>
              <EmbroideryChallan />
            </RequireRole>
          }
        />

        <Route
          path="/printing-challan"
          element={
            <RequireRole roles={["admin", "production", "design"]}>
              <PrintingChallan />
            </RequireRole>
          }
        />

        <Route
          path="/all-job-orders"
          element={
            <RequireRole roles={["admin", "production", "sales"]}>
              <JobOrders />
            </RequireRole>
          }
        />

        <Route
          path="/ambulance-lots"
          element={
            <RequireRole roles={["admin", "production", "sales"]}>
              <JobOrders ambulanceOnly={true} />
            </RequireRole>
          }
        />

        <Route
          path="/mid-process-urgent"
          element={
            <RequireRole roles={["admin", "production", "sales"]}>
              <MidProcessUrgentLot />
            </RequireRole>
          }
        />

        <Route
          path="/admin"
          element={
            <RequireRole roles={["admin"]}>
              <AdminPanel />
            </RequireRole>
          }
        />

        <Route
          path="/job-order-amendment"
          element={
            <RequireRole roles={["admin"]}>
              <JobOrderAmendment />
            </RequireRole>
          }
        />

        <Route
          path="/cutting-budget"
          element={
            <RequireRole roles={["admin"]}>
              <GoogleSheetTable />
            </RequireRole>
          }
        />

        <Route
          path="/sop"
          element={
            <RequireRole roles={["admin", "production", "design"]}>
              <TrainingandDevelopment />
            </RequireRole>
          }
        />

        <Route
          path="/cancel-order/sales"
          element={
            <RequireRole roles={["admin", "production"]}>
              <SalesOrderCancellationForm />
            </RequireRole>
          }
        />

        <Route
          path="/cancel-order/job"
          element={
            <RequireRole roles={["production", "admin"]}>
              <JobOrderCancellationForm />
            </RequireRole>
          }
        />

        <Route
          path="/stitching-rate-list"
          element={
            <RequireRole roles={["production", "admin"]}>
              <RateCalculator />
            </RequireRole>
          }
        />

        <Route
          path="/details"
          element={
            <RequireRole roles={["admin", "production", "sales"]}>
              <JobOrderAllData />
            </RequireRole>
          }
        />

        <Route
          path="/cutting-stats-report"
          element={
            <RequireRole roles={["admin", "production", "sales"]}>
              <CuttingStatsReport />
            </RequireRole>
          }
        />

        {/* 👇 ADD YOUR NEW ROUTE HERE - choose an appropriate path and roles */}
        <Route
          path="/packing-report" // Replace with your desired URL path
          element={
            <RequireRole roles={["admin", "production", "sales"]}> {/* Adjust roles as needed */}
              <UpdatePackingReport />
            </RequireRole>
          }
        />

        <Route
          path="/cut-ready-lots"
          element={
            <RequireRole roles={["admin", "production", "design", "sales"]}>
              <CutReadyLots />
            </RequireRole>
          }
        />

        <Route path="*" element={<div>Page Not Found</div>} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        {/* 👇 white background wrapper for entire app */}
        <div style={{ backgroundColor: "white", minHeight: "100vh" }}>
          <AppContent />
        </div>
      </Router>
    </AuthProvider>
  );
}