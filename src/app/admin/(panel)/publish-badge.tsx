import { Badge } from "@/components/ui/badge";

/** Published / Draft pill, used beside page titles and in table status columns. */
export function PublishBadge({ published }: { published: boolean }) {
  return published ? (
    <Badge className="rounded">Published</Badge>
  ) : (
    <Badge className="rounded border-transparent bg-gold text-gold-foreground hover:bg-gold">Draft</Badge>
  );
}
