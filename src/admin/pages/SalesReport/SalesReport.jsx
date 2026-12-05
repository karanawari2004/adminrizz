import { useOutletContext } from "react-router-dom";
import SalesReportForm from "../../components/SalesReportForm";
import "./SalesReport.css";

export default function SalesReport() {
  const { theme, setTheme } = useOutletContext();

  return (
    <div className="admin-sales-report-page">
      <div className="admin-report-content">
        <SalesReportForm
          club="All Partners"
          onThemeChange={setTheme}
          theme={theme}
        />
      </div>
    </div>
  );
}
