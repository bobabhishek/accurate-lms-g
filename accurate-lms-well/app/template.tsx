export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="w-full min-h-screen flex flex-col animate-page-enter">{children}</div>;
}
