interface PlaceholderPageProps {
  title: string;
}

export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <div className="bg-[#111827] border border-[#2D3748] rounded-[15px] h-full min-h-[420px] flex flex-col items-center justify-center p-8 text-center">
      <h2 className="text-[30px] font-bold text-[#00F5A0] mb-4">{title}</h2>
      <p className="text-lg text-[#A1A1AA]">This module is under development.</p>
      <p className="text-sm text-gray-500 mt-4">ImageEncryptionToolPro v3.0</p>
    </div>
  );
}
