import * as React from 'react';
import { AppShell, type NavSectionId } from '@/components/layout/AppShell';
import { InsightsPage } from '@/pages/InsightsPage';
import { MatchesPage } from '@/pages/MatchesPage';
import { NetworkPage } from '@/pages/NetworkPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { StudentsPage } from '@/pages/StudentsPage';
import { StudyGroupsPage } from '@/pages/StudyGroupsPage';
import { api } from '@/services/api';
import type { HealthResponse } from '@/types/api';

export function App() {
  const [activeSection, setActiveSection] = React.useState<NavSectionId>('overview');
  const [health, setHealth] = React.useState<HealthResponse | null>(null);

  const refreshHealth = React.useCallback(() => {
    api
      .getHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  React.useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      health={health}
    >
      {activeSection === 'overview' && (
        <OverviewPage onNavigate={setActiveSection} onDataMutated={refreshHealth} />
      )}
      {activeSection === 'students' && <StudentsPage onDataMutated={refreshHealth} />}
      {activeSection === 'matches' && <MatchesPage />}
      {activeSection === 'study-groups' && <StudyGroupsPage />}
      {activeSection === 'network' && <NetworkPage />}
      {activeSection === 'insights' && <InsightsPage />}
    </AppShell>
  );
}

export default App;
