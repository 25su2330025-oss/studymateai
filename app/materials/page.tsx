import { AppShell } from "@/components/ui";
import { MaterialLibrary } from "@/components/material-library";

export default function MaterialsPage() {
  return (
    <AppShell
      title="Study materials"
      description="Keep your course documents together in one private library."
    >
      <MaterialLibrary />
    </AppShell>
  );
}
