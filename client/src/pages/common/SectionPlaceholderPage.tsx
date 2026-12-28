import { EmptyState } from '@/components/common/StateViews';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';

export function SectionPlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardContent>
        <EmptyState
          title={`${title} module`}
          description="This view is wired into the role layout and protected router, ready for feature implementation."
        />
      </CardContent>
    </Card>
  );
}
