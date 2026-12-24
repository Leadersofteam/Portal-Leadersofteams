// Dane wspólne ekranów panelu P3: kto patrzy, w jakiej roli i co pokazać w prawej kolumnie.
import { redirect } from 'next/navigation';

import type { SessionUser } from '@lot/contracts';

import type { LevelRule } from '@/lib/levels';
import { serverApi } from '@/lib/server-api';
import { levelsOrFallback } from '@/lib/v17';
import { loadJa, loadMojaDrabinka } from '@/lib/v17-data';

export async function loadPanel() {
  const ja = await loadJa();
  if (!ja) redirect('/logowanie');
  const [me, profil, firmy, moja, levels, onboarding, social] = await Promise.all([
    serverApi<{ user: SessionUser | null }>('/auth/me'),
    serverApi<{ profile: ProfilLidera | null }>('/me/leader-profile'),
    serverApi<{ companies: Array<{ id: string; name: string }> }>('/me/companies'),
    loadMojaDrabinka(),
    serverApi<{ levels: LevelRule[] }>('/ladder/levels'),
    serverApi<{ checklistDismissedAt: string | null; intent: string | null }>('/me/onboarding'),
    serverApi<{ handle: string; followers: number; following: number }>('/me/social'),
  ]);
  // Pusty profil przy błędzie API udawałby „nie masz profilu” — wolimy stan błędu.
  if (!me?.user || !profil || !firmy) throw new Error('Panel: API nie odpowiada');
  const user = me.user;
  const staff = user.role === 'MODERATOR' || user.role === 'ADMIN';
  const maProfil = Boolean(profil.profile);
  const firma = firmy.companies[0];
  // Ta sama reguła roli co app/panel/page.tsx (fala 2, 21.10).
  const panelFirmy =
    !staff &&
    !maProfil &&
    (onboarding?.intent === 'COMPANY' || (Boolean(firma) && onboarding?.intent !== 'LEADER'));
  const nowy =
    !panelFirmy && !staff && !onboarding?.checklistDismissedAt && (moja?.razem ?? 0) === 0;
  const rules = levelsOrFallback(levels?.levels);
  return { ja, user, profil: profil.profile, firma, panelFirmy, nowy, staff, moja, social, rules };
}

export interface ProfilLidera {
  id: string;
  industryId: string;
  headline: string;
  bio: string | null;
  isVisible: boolean;
  /** Data wyłączenia powiadomień o zleceniach z branży; null = włączone. */
  orderAlertsOptOutAt?: string | null;
  portfolioItems: Array<{
    id: string;
    title: string;
    url: string | null;
    imageFileId?: string | null;
  }>;
}
