/** The centred, padded column the list and application screens use. The review workspace goes full width instead. */
export function PageContainer({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-[1280px] px-6 py-8">{children}</div>;
}
