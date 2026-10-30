import { Badge } from '@/components/ui/badge';

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info';

const VARIANTS: Record<string, BadgeVariant> = {
  active: 'success',
  published: 'success',
  approved: 'success',
  accepted: 'success',
  paid: 'success',
  present: 'success',
  enrolled: 'success',
  completed: 'success',
  scheduled: 'info',
  submitted: 'info',
  under_review: 'info',
  pending: 'warning',
  pending_principal_approval: 'warning',
  waitlisted: 'warning',
  partial: 'warning',
  late: 'warning',
  draft: 'secondary',
  inactive: 'secondary',
  cancelled: 'secondary',
  excused: 'secondary',
  remote: 'secondary',
  leave: 'secondary',
  overdue: 'destructive',
  rejected: 'destructive',
  absent: 'destructive',
  urgent: 'destructive',
  high: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

function humanize(value: string) {
  return value
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function AdminStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant={VARIANTS[status] || 'outline'} className={className}>
      {humanize(status)}
    </Badge>
  );
}
