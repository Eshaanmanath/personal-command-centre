export default function DashboardTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  // A template (unlike a layout) re-mounts on every navigation,
  // which replays the page-enter animation when you switch pages.
  return <div className="page-enter">{children}</div>;
}
