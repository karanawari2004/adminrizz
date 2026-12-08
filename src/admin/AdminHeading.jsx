import { Home } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function AdminHeading({ title, section = "Events", parent }) {
  const { t } = useTranslation();
  const translatedTitle = t(title, { defaultValue: title });
  const translatedSection = t(section, { defaultValue: section });
  const translatedParent = parent ? t(parent, { defaultValue: parent }) : null;

  return (
    <div className="admin-heading-row">
      <h1>{translatedTitle}</h1>
      <div className="admin-breadcrumb">
        <Home size={13} />
        <span>{translatedSection}</span>
        {translatedParent && <><b>/</b><span>{translatedParent}</span></>}
        <b>/</b>
        <span>{translatedTitle}</span>
      </div>
    </div>
  );
}
