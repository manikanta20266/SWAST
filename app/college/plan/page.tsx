import { buildNinetyDayPlan } from '@/lib/plan';
import { isIsoDate } from '@/lib/plan';
import { MAX_PRIORITIES, PLAN_LENGTH_DAYS } from '@/lib/plan';
import { adoptPlan } from '@/app/college/actions';
import { PrintButton } from '@/components/print-button';

export default async function CollegePlanPage() {
  const plan = await buildNinetyDayPlan();

  return (
    <StaffShell
      title="90-day plan"
      roleLabel="College focal person"
      nav={[
        { href: '/college', label: 'Dashboard' },
        { href: '/college/playbooks', label: 'Playbooks' },
        { href: '/demo', label: 'Demo guide' },
      ]}
    >
      <div className="prose max-w-none">
        <h1 className="text-2xl font-bold mb-6">{plan.title}</h1>

        <div className="grid grid-cols-2 gap-4 mb-6">
          {[...Array(PLAN_LENGTH_DAYS)].map((_, i) => (
            <div key={i} className="border rounded p-3">
              <h3 className="font-semibold">{`Day ${i + 1}`}</h3>
              <p>{plan.checkpoints[i] || '—'}</p>
            </div>
          ))}
        </div>

        <PriorityCards priorities={plan.priorities} max={MAX_PRIORITIES} />

        <AdoptForm adoptPlan={adoptPlan} planTitle={plan.title} />

        <PrintButton />
      </div>
    </StaffShell>
  );
}
